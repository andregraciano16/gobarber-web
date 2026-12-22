import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';

import { rateLimitMessage } from '../services/rateLimit';

const apiError = (status: number, data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data,
    headers: {},
    config: {} as never,
  });

describe('rateLimitMessage', () => {
  it.each([
    [1, '1 minuto'],
    [60, '1 minuto'],
    [61, '2 minutos'],
    [3600, '60 minutos'],
  ])('retryAfter %i vira "%s"', (retryAfter, time) => {
    expect(rateLimitMessage(apiError(429, { retryAfter }))).toBe(
      `Muitas tentativas. Tente novamente em ${time}.`,
    );
  });

  it.each([
    ['ausente', {}],
    ['zero', { retryAfter: 0 }],
    ['negativo', { retryAfter: -5 }],
    ['texto', { retryAfter: '60' }],
    ['NaN', { retryAfter: Number.NaN }],
    ['corpo vazio', undefined],
  ])('retryAfter %s usa o texto sem tempo', (_, data) => {
    expect(rateLimitMessage(apiError(429, data))).toBe(
      'Muitas tentativas. Tente novamente mais tarde.',
    );
  });

  it.each([
    ['401', apiError(401, {})],
    ['falha de conexão', new AxiosError('Network Error', 'ERR_NETWORK')],
    ['erro comum', new Error('x')],
  ])('não devolve texto para %s', (_, error) => {
    expect(rateLimitMessage(error)).toBeUndefined();
  });
});
