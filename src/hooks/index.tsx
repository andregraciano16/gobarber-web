import type { ReactNode } from 'react';

import { ToastProvider } from './toast';
import { AuthProvider } from './auth';

// O AuthProvider usa o toast para avisar que a sessão foi encerrada.
const AppProvider = ({ children }: { children: ReactNode }) => (
  <ToastProvider>
    <AuthProvider> {children} </AuthProvider>
  </ToastProvider>
);

export default AppProvider;
