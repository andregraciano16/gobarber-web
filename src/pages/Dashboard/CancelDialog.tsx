import api from '../../services/api';
import ConfirmDialog from './ConfirmDialog';
import type { ConfirmResult } from './ConfirmDialog';

export interface AppointmentTarget {
    id: string;
    name: string;
    day: string;
    hour: string;
}

interface CancelDialogProps {
    target: AppointmentTarget;
    onClose(result: ConfirmResult): void;
}

const CancelDialog = ({ target, onClose }: CancelDialogProps) => (
    <ConfirmDialog
        title="Cancelar agendamento"
        description="O horário fica bloqueado para novos agendamentos. O corte não volta, mas você pode liberar o horário depois. O cliente só verá o cancelamento ao abrir o aplicativo: se for urgente, avise por outro meio."
        confirmLabel="Cancelar agendamento"
        sendingLabel="Cancelando..."
        // O cliente pode ter cancelado antes: não afirma que o horário foi bloqueado.
        successTitle="Agendamento cancelado"
        errorTitle="Erro ao cancelar"
        fallbackError="Não foi possível confirmar o cancelamento, confira a agenda"
        statusErrors={{
            400: 'Este horário já começou e não pode mais ser cancelado',
            404: 'Agendamento não encontrado',
        }}
        send={config => api.patch(`/appointments/${target.id}/cancel`, undefined, config)}
        onClose={onClose}
    >
        <strong>{target.name}</strong>
        <time>{`${target.day}, às ${target.hour}`}</time>
    </ConfirmDialog>
);

export default CancelDialog;
