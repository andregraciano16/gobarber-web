import { useCallback, useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';

import api from '../../services/api';
import { isUnauthorized } from '../../services/unauthorized';
import { rateLimitMessage } from '../../services/rateLimit';
import { useToast } from '../../hooks/toast';

export interface Notification {
  id: string;
  content: string;
  created_at: string;
}

const POLL_INTERVAL = 60_000;
// Sem limite, uma requisição pendurada travaria as próximas consultas.
const REQUEST_TIMEOUT = 30_000;

// API antiga não tem as rotas de avisos.
const isNotFound = (error: unknown) => isAxiosError(error) && error.response?.status === 404;

// mayBeStale: a agenda na tela pode não refletir os avisos.
export function useNotifications(onQuery: (mayBeStale: boolean) => void) {
  const { addToast } = useToast();

  // null: ainda sem resposta ou API sem avisos.
  const [items, setItems] = useState<Notification[] | null>(null);
  const [marking, setMarking] = useState(false);
  const [announcement, setAnnouncement] = useState({ id: 0, text: '' });

  const onQueryRef = useRef(onQuery);
  const seenRef = useRef(new Set<string>());
  const loadedRef = useRef(false);
  const newestRef = useRef(-Infinity);
  // A primeira resposta demorou (aba oculta ou falha): a agenda pode ser anterior a ela.
  const delayedRef = useRef(false);
  const queryRef = useRef<AbortController | undefined>(undefined);
  const markRef = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    onQueryRef.current = onQuery;
  }, [onQuery]);

  const load = useCallback(async () => {
    if (document.visibilityState !== 'visible' || queryRef.current || markRef.current) {
      return;
    }
    const controller = new AbortController();
    queryRef.current = controller;

    try {
      const { data } = await api.get<Notification[]>('/notifications', {
        signal: controller.signal,
        timeout: REQUEST_TIMEOUT,
      });

      if (controller.signal.aborted || !Array.isArray(data)) {
        return;
      }

      // Antigo nunca visto (além do limite de 50) não é inédito; empate conta como novo.
      const unseen = data.filter(({ id, created_at }) =>
        !seenRef.current.has(id) && Date.parse(created_at) >= newestRef.current);
      data.forEach(({ id, created_at }) => {
        seenRef.current.add(id);
        newestRef.current = Math.max(newestRef.current, Date.parse(created_at));
      });
      setItems(data);

      const arrived = loadedRef.current && unseen.length > 0;
      if (arrived) {
        const text = unseen.length === 1
          ? `Novo aviso: ${unseen[0].content}`
          : `${unseen.length} novos avisos`;
        setAnnouncement(({ id }) => ({ id: id + 1, text }));
      }
      onQueryRef.current(arrived || (!loadedRef.current && delayedRef.current && data.length > 0));
      loadedRef.current = true;
    } catch (error) {
      // Demais falhas são silenciosas: a lista atual continua.
      if (controller.signal.aborted) {
        return;
      }
      delayedRef.current = true;
      if (isNotFound(error)) {
        setItems(null);
      }
    } finally {
      if (queryRef.current === controller) {
        queryRef.current = undefined;
      }
    }
  }, []);

  useEffect(() => {
    let timer: number | undefined;

    const handleVisibility = () => {
      window.clearInterval(timer);
      if (document.visibilityState !== 'visible') {
        delayedRef.current = true;
        return;
      }
      load();
      timer = window.setInterval(load, POLL_INTERVAL);
    };

    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
      queryRef.current?.abort();
      queryRef.current = undefined;
      markRef.current?.abort();
      markRef.current = undefined;
    };
  }, [load]);

  const markRead = useCallback(async (ids: string[]) => {
    if (markRef.current || ids.length === 0) {
      return;
    }
    const controller = new AbortController();
    markRef.current = controller;
    // Uma resposta anterior ao PATCH traria os avisos de volta.
    queryRef.current?.abort();
    queryRef.current = undefined;
    setMarking(true);

    let marked = false;
    try {
      await api.patch('/notifications/read', { ids }, {
        signal: controller.signal,
        timeout: REQUEST_TIMEOUT,
      });
      if (!controller.signal.aborted) {
        setItems(current => current && current.filter(({ id }) => !ids.includes(id)));
        marked = true;
      }
    } catch (error) {
      // O 401 (inclusive o de token substituído) já é avisado pelo AuthProvider.
      if (!controller.signal.aborted && !isUnauthorized(error)) {
        if (isNotFound(error)) {
          setItems(null);
        } else {
          addToast({
            type: 'error',
            title: 'Erro ao marcar avisos',
            description: rateLimitMessage(error) ?? 'Não foi possível marcar como lido',
          });
        }
      }
    } finally {
      if (markRef.current === controller) {
        markRef.current = undefined;
        setMarking(false);
      }
    }

    if (marked) {
      load();
    }
  }, [addToast, load]);

  return { items, marking, announcement, markRead };
}
