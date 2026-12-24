import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { isAxiosError } from 'axios';

import { isUnauthorized } from '../../services/unauthorized';
import { rateLimitMessage } from '../../services/rateLimit';
import { useToast } from '../../hooks/toast';
import { useAuth } from '../../hooks/auth';
import { Dialog } from './styles';

// Sem limite, uma requisição pendurada deixaria o diálogo preso.
const REQUEST_TIMEOUT = 30_000;

// back: desistiu; done: 204; reload: a agenda pode ter mudado; failed: nada mudou.
export type ConfirmResult = 'back' | 'done' | 'reload' | 'failed';

interface ConfirmDialogProps {
    title: string;
    children: ReactNode;
    description: string;
    confirmLabel: string;
    sendingLabel: string;
    successTitle: string;
    errorTitle: string;
    // Mensagem sem status conhecido (rede, timeout, 500).
    fallbackError: string;
    statusErrors?: Record<number, string>;
    send(config: { timeout: number }): Promise<unknown>;
    onClose(result: ConfirmResult): void;
}

const ConfirmDialog = ({
    title,
    children,
    description,
    confirmLabel,
    sendingLabel,
    successTitle,
    errorTitle,
    fallbackError,
    statusErrors,
    send,
    onClose,
}: ConfirmDialogProps) => {
    const { addToast } = useToast();
    const { refreshProfile } = useAuth();
    const [sending, setSending] = useState(false);
    // O estado só muda no próximo render: a ref barra o clique repetido.
    const sendingRef = useRef(false);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const textId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
    }, []);

    const handleBack = () => {
        if (!sendingRef.current) onClose('back');
    };

    const handleConfirm = async () => {
        if (sendingRef.current) return;
        sendingRef.current = true;
        setSending(true);

        try {
            await send({ timeout: REQUEST_TIMEOUT });
            addToast({ type: 'success', title: successTitle });
            onClose('done');
        } catch (error) {
            // O 401 já é tratado pelo AuthProvider.
            if (isUnauthorized(error)) {
                onClose('failed');
                return;
            }

            const status = isAxiosError(error) ? error.response?.status : undefined;

            // Marca de barbeiro removida: a releitura troca a tela.
            if (status === 403 && (await refreshProfile()) === false) {
                addToast({
                    type: 'error',
                    title: 'Sem acesso ao painel',
                    description: 'Sua conta não tem mais acesso ao painel.',
                });
                return;
            }

            const rateLimit = rateLimitMessage(error);

            addToast({
                type: 'error',
                title: errorTitle,
                description: (status && statusErrors?.[status]) || rateLimit || fallbackError,
            });
            onClose(rateLimit ? 'failed' : 'reload');
        }
    };

    return (
        <Dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            aria-describedby={textId}
            aria-busy={sending}
            onCancel={event => {
                event.preventDefault();
                handleBack();
            }}
            // Impede o Esc já na tecla: o navegador pode ignorar o preventDefault do cancel.
            onKeyDown={event => {
                if (event.key === 'Escape' && sendingRef.current) event.preventDefault();
            }}
            onClose={() => {
                // Fechado pelo navegador no meio do envio: reabre.
                if (sendingRef.current) dialogRef.current?.showModal();
                else onClose('back');
            }}
        >
            <h2 id={titleId}>{title}</h2>
            {children}
            <p id={textId}>{description}</p>
            {/* aria-disabled em vez de disabled: o foco continua dentro do diálogo. */}
            <footer>
                <button type="button" onClick={handleBack} aria-disabled={sending}>
                    Voltar
                </button>
                <button type="button" onClick={handleConfirm} aria-disabled={sending}>
                    {sending ? sendingLabel : confirmLabel}
                </button>
            </footer>
        </Dialog>
    );
};

export default ConfirmDialog;
