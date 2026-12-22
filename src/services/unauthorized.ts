import { isAxiosError } from 'axios';

// Nas rotas autenticadas o AuthProvider já trata e avisa o 401: as telas não avisam de novo.
export function isUnauthorized(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 401;
}
