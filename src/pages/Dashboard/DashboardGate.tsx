import { useEffect } from 'react';

import { useAuth } from '../../hooks/auth';
import ClientNotice from './ClientNotice';
import Dashboard from '.';
import { Notice } from './styles';

// Espera a conferência do perfil: o dado salvo pode mostrar a tela errada.
const DashboardGate = () => {
    const { user, checkingProfile, refreshProfile } = useAuth();

    // Liberação e remoção valem na hora: relê ao entrar e ao voltar à aba.
    // Na abertura do app, reaproveita a releitura já em andamento.
    useEffect(() => {
        const handleVisibility = () => {
            if (document.visibilityState === 'visible') refreshProfile();
        };

        refreshProfile();
        document.addEventListener('visibilitychange', handleVisibility);
        return () => document.removeEventListener('visibilitychange', handleVisibility);
    }, [refreshProfile]);

    if (checkingProfile) {
        return <Notice><p role="status">Carregando...</p></Notice>;
    }

    return user.is_provider === false ? <ClientNotice /> : <Dashboard />;
};

export default DashboardGate;
