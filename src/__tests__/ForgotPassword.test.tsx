import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import ForgotPassword from '../pages/ForgotPassword';
import api from '../services/api';

const apiError = (status: number, data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data,
    headers: {},
    config: {} as never,
  });

const submit = async () => {
  const user = userEvent.setup();

  render(
    <AppProvider>
      <MemoryRouter>
        <ForgotPassword />
      </MemoryRouter>
    </AppProvider>,
  );

  await user.type(screen.getByPlaceholderText('E-mail'), 'joao@example.com');
  await user.click(screen.getByRole('button', { name: 'Recuperar' }));
};

describe('ForgotPassword', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sucesso não afirma que o e-mail foi enviado', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({});
    await submit();

    expect(
      await screen.findByText('Se o e-mail estiver cadastrado, enviaremos um link de recuperação'),
    ).toBeInTheDocument();
  });

  it.each([
    [429, { retryAfter: 30 }, 'Muitas tentativas. Tente novamente em 1 minuto.'],
    [429, {}, 'Muitas tentativas. Tente novamente mais tarde.'],
    [500, {}, 'Ocorreu um erro ao fazer a recuperação de senha'],
  ])('erro %i %j mostra o texto', async (status, data, expected) => {
    vi.spyOn(api, 'post').mockRejectedValue(apiError(status, data));
    await submit();

    expect(await screen.findByText(expected)).toBeInTheDocument();
  });
});
