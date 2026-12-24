import { useEffect, useRef, useState } from 'react';
import { isAxiosError } from 'axios';

import api from '../../services/api';
import { isUnauthorized } from '../../services/unauthorized';
import { rateLimitMessage } from '../../services/rateLimit';
import { useToast } from '../../hooks/toast';
import { Dialog } from './styles';

// Sem limite, uma requisição pendurada deixaria o diálogo preso.
const REQUEST_TIMEOUT = 30_000;

export interface CancelTarget {
    id: string;
    name: string;
    day: string;
    hour: string;
}

// back: desistiu; canceled: 204; reload: a agenda pode ter mudado; failed: nada mudou.
export type CancelResult = 'back' | 'canceled' | 'reload' | 'failed';

interface CancelDialogProps {
    target: CancelTarget;
    onClose(result: CancelResult): void;
}

const CancelDialog = ({ target, onClose }: CancelDialogProps) => {
    const { addToast } = useToast();
    const [sending, setSending] = useState(false);
    // O estado só muda no próximo render: a ref barra o clique repetido.
    const sendingRef = useRef(false);
    const dialogRef = useRef<HTMLDialogElement>(null);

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
            await api.patch(`/appointments/${target.id}/cancel`, undefined, {
                timeout: REQUEST_TIMEOUT,
            });
            // O cliente pode ter cancelado antes: não afirma que o horário foi bloqueado.
            addToast({ type: 'success', title: 'Agendamento cancelado' });
            onClose('canceled');
        } catch (error) {
            // O 401 já é tratado pelo AuthProvider.
            if (isUnauthorized(error)) {
                onClose('failed');
                return;
            }

            const status = isAxiosError(error) ? error.response?.status : undefined;
            const rateLimit = rateLimitMessage(error);
            let description = 'Não foi possível confirmar o cancelamento, confira a agenda';

            if (status === 400) {
                description = 'Este horário já começou e não pode mais ser cancelado';
            } else if (status === 404) {
                description = 'Agendamento não encontrado';
            } else if (rateLimit) {
                description = rateLimit;
            }

            addToast({ type: 'error', title: 'Erro ao cancelar', description });
            onClose(rateLimit ? 'failed' : 'reload');
        }
    };

    return (
        <Dialog
            ref={dialogRef}
            aria-labelledby="cancel-dialog-title"
            aria-describedby="cancel-dialog-text"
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
            <h2 id="cancel-dialog-title">Cancelar agendamento</h2>
            <strong>{target.name}</strong>
            <time>{`${target.day}, às ${target.hour}`}</time>
            <p id="cancel-dialog-text">
                O horário fica bloqueado para novos agendamentos e não dá para desfazer. O
                cliente só verá o cancelamento ao abrir o aplicativo: se for urgente, avise
                por outro meio.
            </p>
            {/* aria-disabled em vez de disabled: o foco continua dentro do diálogo. */}
            <footer>
                <button type="button" onClick={handleBack} aria-disabled={sending}>
                    Voltar
                </button>
                <button type="button" onClick={handleConfirm} aria-disabled={sending}>
                    {sending ? 'Cancelando...' : 'Cancelar agendamento'}
                </button>
            </footer>
        </Dialog>
    );
};

export default CancelDialog;
