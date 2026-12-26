import { Link } from 'react-router-dom';

import DashboardHeader from './DashboardHeader';
import { Container, Notice } from './styles';

const ClientNotice = () => (
    <Container>
        <DashboardHeader />
        <Notice>
            <h1>Este painel é só para barbeiros</h1>
            <p>Para agendar um horário, use o aplicativo GoBarber.</p>
            <p>Se você é barbeiro, peça a liberação ao responsável pela barbearia.</p>
            <p>Para ver seu perfil ou excluir sua conta, clique no seu nome, no topo.</p>
            <p><Link to="/privacidade">Política de Privacidade</Link></p>
        </Notice>
    </Container>
);

export default ClientNotice;
