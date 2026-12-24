import api from '../../services/api';
import ConfirmDialog from './ConfirmDialog';
import type { ConfirmResult } from './ConfirmDialog';

export interface DayTarget {
    day: string; // "yyyy-MM-dd"
    text: string;
    // Cortes na tela que ainda não começaram; ausente se a agenda do dia não carregou.
    pending?: number;
}

interface DayDialogProps {
    target: DayTarget;
    onClose(result: ConfirmResult): void;
}

const closingSummary = (pending?: number) => {
    if (pending === undefined) {
        return 'Os cortes deste dia que ainda não começaram serão cancelados, inclusive os agendados até a confirmação.';
    }
    if (pending === 0) {
        return 'Não há cortes a começar neste dia na sua tela. Se alguém agendar até a confirmação, esse corte será cancelado.';
    }

    const count = pending === 1
        ? '1 corte que ainda não começou será cancelado'
        : `${pending} cortes que ainda não começaram serão cancelados`;

    return `${count}. Agendamentos feitos até a confirmação também serão.`;
};

export const CloseDayDialog = ({ target, onClose }: DayDialogProps) => (
    <ConfirmDialog
        title="Fechar o dia"
        description={`${closingSummary(target.pending)} O cliente só verá o cancelamento ao abrir o aplicativo: se for urgente, avise por outro meio. Reabrir o dia não devolve os cortes.`}
        confirmLabel="Fechar o dia"
        sendingLabel="Fechando..."
        successTitle="Fechamento concluído"
        errorTitle="Erro ao fechar o dia"
        fallbackError="Não foi possível confirmar o fechamento, confira a agenda"
        statusErrors={{ 400: 'Só é possível fechar de hoje até um ano à frente' }}
        send={config => api.put(`/closed-days/${target.day}`, undefined, config)}
        onClose={onClose}
    >
        <time>{target.text}</time>
    </ConfirmDialog>
);

export const ReopenDayDialog = ({ target, onClose }: DayDialogProps) => (
    <ConfirmDialog
        title="Reabrir o dia"
        description="O dia volta a aceitar agendamentos. Os cortes cancelados não voltam, e os horários cancelados um a um seguem bloqueados."
        confirmLabel="Reabrir o dia"
        sendingLabel="Reabrindo..."
        successTitle="Dia reaberto"
        errorTitle="Erro ao reabrir o dia"
        fallbackError="Não foi possível confirmar a reabertura, confira a agenda"
        send={config => api.delete(`/closed-days/${target.day}`, config)}
        onClose={onClose}
    >
        <time>{target.text}</time>
    </ConfirmDialog>
);
