import { isAxiosError } from 'axios';

// Texto para o HTTP 429. O header Retry-After não é legível pelo navegador: usa o corpo.
export function rateLimitMessage(error: unknown): string | undefined {
  if (!isAxiosError(error) || error.response?.status !== 429) {
    return undefined;
  }

  const retryAfter = (error.response.data as { retryAfter?: unknown } | undefined)?.retryAfter;

  if (typeof retryAfter !== 'number' || !Number.isFinite(retryAfter) || retryAfter <= 0) {
    return 'Muitas tentativas. Tente novamente mais tarde.';
  }

  const minutes = Math.ceil(retryAfter / 60);

  return `Muitas tentativas. Tente novamente em ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`;
}
