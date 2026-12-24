import type { ReactNode } from 'react';
import { FiPower } from 'react-icons/fi';
import { Link } from 'react-router-dom';

import logoImg from '../../assets/logo.svg';
import Avatar from '../../components/Avatar';
import { useAuth } from '../../hooks/auth';
import { Header, HeaderContent, Profile, Actions } from './styles';

// children: ações antes do botão de sair.
const DashboardHeader = ({ children }: { children?: ReactNode }) => {
    const { signOut, user } = useAuth();

    return (
        <Header>
            <HeaderContent>
                <img src = {logoImg} alt= "GoBarber" />
                <Profile>
                    <Avatar url={user.avatar_url} alt={user.name} />
                    <div>
                        <span>Bem-vindo, </span>
                        <Link to="/profile">
                            <strong>{user.name}</strong>
                        </Link>
                    </div>
                </Profile>

                <Actions>
                    {children}
                    <button type="button" onClick={signOut} aria-label="Sair">
                        <FiPower />
                    </button>
                </Actions>
            </HeaderContent>
        </Header>
    );
};

export default DashboardHeader;
