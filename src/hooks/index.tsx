import type { ReactNode } from 'react';

import { ToastProvider } from './toast';
import { AuthProvider } from './auth';

const AppProvider = ({ children }: { children: ReactNode }) => (
  <AuthProvider>
    <ToastProvider> {children} </ToastProvider>
  </AuthProvider>
);

export default AppProvider;
