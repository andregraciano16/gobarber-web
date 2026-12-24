import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FocusEvent } from 'react';
import { FiBell } from 'react-icons/fi';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';

import { useNotifications } from './useNotifications';
import { Container, Toggle, Badge, Panel, Announcement } from './styles';

interface NotificationsProps {
  onQuery: (mayBeStale: boolean) => void;
}

const PANEL_ID = 'notifications-panel';

// Máximo que a API devolve: pode haver mais.
const LIST_LIMIT = 50;

const unreadLabel = (count: number) => {
  if (count >= LIST_LIMIT) return `Avisos, ${LIST_LIMIT} ou mais não lidos`;
  if (count === 0) return 'Avisos, nenhum não lido';
  return `Avisos, ${count} ${count === 1 ? 'não lido' : 'não lidos'}`;
};

const Notifications = ({ onQuery }: NotificationsProps) => {
  const { items, marking, announcement, markRead } = useNotifications(onQuery);
  const [open, setOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const focusedRef = useRef<HTMLElement | null>(null);
  const previousItemsRef = useRef(items);

  if (open && !items) {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Só devolve o foco se ele estava no sininho ou no painel.
      if (containerRef.current?.contains(document.activeElement)) {
        toggleRef.current?.focus();
      }
      setOpen(false);
    };
    const handlePointerDown = (event: Event) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  // O botão focado sumiu com o aviso: passa o foco ao vizinho ou ao painel.
  useLayoutEffect(() => {
    const previous = previousItemsRef.current ?? [];
    previousItemsRef.current = items;

    const focused = focusedRef.current;
    if (!focused || focused.isConnected || document.activeElement !== document.body) {
      return;
    }
    focusedRef.current = null;

    const index = previous.findIndex(({ id }) => id === focused.dataset.id);
    const neighbors = index < 0
      ? []
      : [...previous.slice(index + 1), ...previous.slice(0, index).reverse()];
    const next = neighbors.find(({ id }) => items?.some(item => item.id === id));
    const buttons = panelRef.current?.querySelectorAll<HTMLElement>('button[data-id]');
    const target = Array.from(buttons ?? []).find(button => button.dataset.id === next?.id);

    (target ?? panelRef.current)?.focus();
  }, [items]);

  if (!items) {
    return null;
  }

  const handleFocus = (event: FocusEvent<HTMLElement>) => {
    focusedRef.current = event.target;
  };

  return (
    <Container ref={containerRef}>
      <Toggle
        ref={toggleRef}
        type="button"
        aria-label={unreadLabel(items.length)}
        aria-expanded={open}
        aria-controls={open ? PANEL_ID : undefined}
        onClick={() => setOpen(current => !current)}
      >
        <FiBell />
        {items.length > 0 && (
          <Badge aria-hidden="true">{items.length > 9 ? '9+' : items.length}</Badge>
        )}
      </Toggle>

      {open && (
        <Panel
          ref={panelRef}
          id={PANEL_ID}
          aria-label="Avisos"
          tabIndex={-1}
          onFocus={handleFocus}
        >
          {items.length === 0 ? (
            <p>Nenhum aviso novo</p>
          ) : (
            <>
              <button
                type="button"
                aria-disabled={marking}
                onClick={() => markRead(items.map(({ id }) => id))}
              >
                Marcar todos como lidos
              </button>
              <ul>
                {items.map(({ id, content, created_at }) => (
                  <li key={id}>
                    <p id={`notification-${id}`}>{content}</p>
                    <time dateTime={created_at}>
                      {formatDistanceToNow(parseISO(created_at), { addSuffix: true, locale: ptBR })}
                    </time>
                    <button
                      type="button"
                      data-id={id}
                      aria-describedby={`notification-${id}`}
                      aria-disabled={marking}
                      onClick={() => markRead([id])}
                    >
                      Marcar como lido
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      )}

      <Announcement role="status">
        <span key={announcement.id}>{announcement.text}</span>
      </Announcement>
    </Container>
  );
};

export default Notifications;
