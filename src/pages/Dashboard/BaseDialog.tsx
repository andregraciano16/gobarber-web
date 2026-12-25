import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';

import { Dialog } from './styles';

interface BaseDialogProps {
    titleId: string;
    textId: string;
    busy: boolean;
    // Lida na hora do evento: o estado "busy" só muda no próximo render.
    busyRef: RefObject<boolean>;
    onDismiss(): void;
    children: ReactNode;
}

// Modal que não se deixa fechar (Esc ou navegador) enquanto há um envio em andamento.
const BaseDialog = ({ titleId, textId, busy, busyRef, onDismiss, children }: BaseDialogProps) => {
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
    }, []);

    const handleDismiss = () => {
        if (!busyRef.current) onDismiss();
    };

    return (
        <Dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            aria-describedby={textId}
            aria-busy={busy}
            onCancel={event => {
                event.preventDefault();
                handleDismiss();
            }}
            // Impede o Esc já na tecla: o navegador pode ignorar o preventDefault do cancel.
            onKeyDown={event => {
                if (event.key === 'Escape' && busyRef.current) event.preventDefault();
            }}
            onClose={() => {
                // Fechado pelo navegador no meio do envio: reabre.
                if (busyRef.current) dialogRef.current?.showModal();
                else onDismiss();
            }}
        >
            {children}
        </Dialog>
    );
};

export default BaseDialog;
