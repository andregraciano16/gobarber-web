import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { z } from 'zod';

import api from '../../services/api';
import { rateLimitMessage } from '../../services/rateLimit';
import { isUnauthorized } from '../../services/unauthorized';
import { useToast } from '../../hooks/toast';
import { useAuth } from '../../hooks/auth';
import BaseDialog from '../Dashboard/BaseDialog';
import { PasswordField } from './styles';

// Sem limite, uma requisição pendurada deixaria o diálogo preso.
const REQUEST_TIMEOUT = 30_000;

const countsSchema = z.object({
  as_client: z.number().int().nonnegative(),
  as_provider: z.number().int().nonnegative(),
});

type Counts = z.infer<typeof countsSchema>;

const canceledText = (count: number) =>
  count === 1
    ? '1 agendamento futuro será cancelado.'
    : `${count} agendamentos futuros serão cancelados.`;

function countsText(counts: Counts | undefined) {
  if (!counts) {
    return <p>Se você tiver agendamentos futuros, eles serão cancelados.</p>;
  }

  if (!counts.as_client && !counts.as_provider) {
    return <p>No momento, você não tem agendamentos futuros.</p>;
  }

  return (
    <>
      {counts.as_client > 0 && <p>Como cliente: {canceledText(counts.as_client)}</p>}
      {counts.as_provider > 0 && <p>Como barbeiro: {canceledText(counts.as_provider)}</p>}
    </>
  );
}

// Sem status conhecido (rede, timeout, 5xx) a API pode ter concluído a exclusão.
function failureToast(error: unknown) {
  const title = 'Erro ao excluir conta';
  const rateLimit = rateLimitMessage(error);

  if (rateLimit) {
    return { title, description: rateLimit };
  }

  const status = isAxiosError(error) ? error.response?.status : undefined;

  if (status === 404) {
    return { title, description: 'A exclusão de conta ainda não está disponível.' };
  }

  if (status && status < 500) {
    return { title, description: 'Não foi possível excluir a conta, tente novamente.' };
  }

  return {
    title: 'Exclusão não confirmada',
    description: 'A conta pode ter sido excluída. Entre de novo para conferir.',
  };
}

const DeleteAccountDialog = ({ onClose }: { onClose(): void }) => {
  const { addToast } = useToast();
  const { user, startAccountDeletion, endDeletedAccount } = useAuth();
  const [counts, setCounts] = useState<Counts>();
  const [sending, setSending] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const sendingRef = useRef(false);
  // Campo não controlado: a senha não passa pelo estado.
  const passwordRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const textId = useId();
  const passwordId = useId();
  const errorId = useId();

  useEffect(() => {
    let active = true;

    api.get('/profile/deletion', { timeout: REQUEST_TIMEOUT }).then((response) => {
      const parsed = countsSchema.safeParse(response.data);
      if (active && parsed.success) {
        setCounts(parsed.data);
      }
    }).catch(() => {
      // Só informativo: fica o texto genérico.
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const input = passwordRef.current;

    if (sendingRef.current || !input) return;

    if (!input.value) {
      setPasswordError('Informe sua senha.');
      input.focus();
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setPasswordError('');
    // Guardado antes do envio: a sessão pode mudar durante a espera.
    const userId = user.id;
    const finishDeletion = startAccountDeletion();

    try {
      await api.post('/profile/deletion', { password: input.value }, { timeout: REQUEST_TIMEOUT });
      addToast({ type: 'success', title: 'Conta excluída' });
      endDeletedAccount(userId);
      onClose();
    } catch (error) {
      input.value = '';

      const message = isAxiosError(error) && error.response?.status === 400
        ? (error.response.data as { message?: string } | undefined)?.message
        : undefined;

      if (message === 'Old password does not match') {
        sendingRef.current = false;
        setSending(false);
        setPasswordError('A senha está incorreta.');
        input.focus();
        return;
      }

      // O 401 já é tratado e avisado pelo AuthProvider.
      if (!isUnauthorized(error)) {
        addToast({ type: 'error', ...failureToast(error) });
      }
      onClose();
    } finally {
      finishDeletion();
    }
  };

  return (
    <BaseDialog
      titleId={titleId}
      textId={textId}
      busy={sending}
      busyRef={sendingRef}
      onDismiss={onClose}
    >
      <h2 id={titleId}>Excluir minha conta</h2>
      <div id={textId}>
        <p>Seu nome, e-mail, senha e foto são apagados na hora. Não há como desfazer.</p>
        <p>
          Os cortes futuros são cancelados e a outra pessoa é avisada. Os cortes passados
          ficam no histórico, sem seu nome, e-mail ou foto. O e-mail pode ser usado em um
          novo cadastro, que começa do zero.
        </p>
        {countsText(counts)}
      </div>
      <form onSubmit={handleSubmit} noValidate>
        <PasswordField>
          <label htmlFor={passwordId}>Sua senha</label>
          <input
            id={passwordId}
            ref={passwordRef}
            type="password"
            autoComplete="current-password"
            readOnly={sending}
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? errorId : undefined}
          />
          {passwordError && <span id={errorId} role="alert">{passwordError}</span>}
        </PasswordField>
        {/* aria-disabled em vez de disabled: o foco continua dentro do diálogo. */}
        <footer>
          <button
            type="button"
            onClick={() => { if (!sendingRef.current) onClose(); }}
            aria-disabled={sending}
          >
            Voltar
          </button>
          <button type="submit" aria-disabled={sending}>
            {sending ? 'Excluindo...' : 'Excluir minha conta'}
          </button>
        </footer>
      </form>
    </BaseDialog>
  );
};

export default DeleteAccountDialog;
