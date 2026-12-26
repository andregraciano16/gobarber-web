import { Navigate, Route, Routes as RouterRoutes } from 'react-router-dom';

import { PrivateRoute, PublicRoute } from './PrivateRoute';

import SignIn from '../pages/SignIn';
import SignUp from '../pages/SignUp';
import ResetPassword from '../pages/ResetPassword';
import ForgotPassword from '../pages/ForgotPassword';

import DashboardGate from '../pages/Dashboard/DashboardGate';
import Profile from '../pages/Profile';

import PrivacyPolicy from '../pages/PrivacyPolicy';
import AccountDeletion from '../pages/AccountDeletion';

const Routes = () => (
  <RouterRoutes>
    {/* Fora dos guardas: abrem com e sem login. */}
    <Route path="/privacidade" element={<PrivacyPolicy />} />
    <Route path="/excluir-conta" element={<AccountDeletion />} />

    <Route element={<PublicRoute />}>
      <Route path="/" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
    </Route>

    <Route element={<PrivateRoute />}>
      <Route path="/dashboard" element={<DashboardGate />} />
      <Route path="/profile" element={<Profile />} />
    </Route>

    <Route path="*" element={<Navigate to="/" replace />} />
  </RouterRoutes>
);

export default Routes;
