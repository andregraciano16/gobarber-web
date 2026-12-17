import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../hooks/auth';

interface GuardProps {
  isPrivate?: boolean;
}

/**
 * Rota privada (isPrivate): exige usuário logado, senão redireciona para "/".
 * Rota pública: com usuário logado, redireciona para "/dashboard".
 */
export function RouteGuard({ isPrivate = false }: GuardProps) {
  const { user } = useAuth();
  const location = useLocation();

  if (isPrivate === !!user) {
    return <Outlet />;
  }

  return (
    <Navigate
      to={isPrivate ? '/' : '/dashboard'}
      replace
      state={{ from: location }}
    />
  );
}

export function PrivateRoute() {
  return <RouteGuard isPrivate />;
}

export function PublicRoute() {
  return <RouteGuard />;
}
