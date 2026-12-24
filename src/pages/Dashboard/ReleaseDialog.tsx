import api from '../../services/api';
import ConfirmDialog from './ConfirmDialog';
import type { ConfirmResult } from './ConfirmDialog';
import type { AppointmentTarget } from './CancelDialog';

interface ReleaseDialogProps {
    target: AppointmentTarget;
    onClose(result: ConfirmResult): void;
}

const ReleaseDialog = ({ target, onClose }: ReleaseDialogProps) => (
    <ConfirmDialog
        title="Liberar horário"
        description="Qualquer cliente, inclusive o mesmo, poderá agendar este horário."
        confirmLabel="Liberar horário"
        sendingLabel="Liberando..."
        successTitle="Horário liberado"
        errorTitle="Erro ao liberar"
        fallbackError="Não foi possível confirmar a liberação, confira a agenda"
        statusErrors={{
            400: 'Este horário já começou ou o agendamento está ativo',
            404: 'Agendamento não encontrado',
        }}
        send={config => api.patch(`/appointments/${target.id}/release`, undefined, config)}
        onClose={onClose}
    >
        <strong>{target.name}</strong>
        <time>{`${target.day}, às ${target.hour}`}</time>
    </ConfirmDialog>
);

export default ReleaseDialog;
