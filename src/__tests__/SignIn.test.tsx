import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import SignIn from '../pages/SignIn';
import api from '../services/api';

const apiError = (status: number, data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data,
    headers: {},
    config: {} as never,
  });

const signInFailingWith = async (error: unknown) => {
  vi.spyOn(api, 'post').mockRejectedValue(error);
  const user = userEvent.setup();

  render(
    <AppProvider>
      <MemoryRouter>
        <SignIn />
      </MemoryRouter>
    </AppProvider>,
  );

  await user.type(screen.getByPlaceholderText('E-mail'), 'joao@example.com');
  await user.type(screen.getByPlaceholderText('Senha'), '123456');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
};

describe('SignIn', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [
      'com retryAfter',
      { retryAfter: 600 },
      'Muitas tentativas. Tente novamente em 10 minutos. Se esqueceu a senha, redefina em "Esqueci minha senha".',
    ],
    [
      'sem retryAfter',
      {},
      'Muitas tentativas. Tente novamente mais tarde. Se esqueceu a senha, redefina em "Esqueci minha senha".',
    ],
  ])('429 %s avisa o bloqueio', async (_, data, expected) => {
    await signInFailingWith(apiError(429, data));

    expect(await screen.findByText('Erro na autenticação')).toBeInTheDocument();
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it.each([
    [
      '401 mantém a mensagem atual',
      apiError(401, { message: 'Incorrect email/password combination.' }),
      'Ocorreu um erro ao fazer login, cheque as credenciais',
    ],
    [
      'outro erro mantém a mensagem atual',
      apiError(500, {}),
      'Ocorreu um erro ao fazer login, cheque as credenciais',
    ],
    [
      'falha de conexão',
      new AxiosError('Network Error', 'ERR_NETWORK'),
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    ],
  ])('%s', async (_, error, expected) => {
    await signInFailingWith(error);

    expect(await screen.findByText('Erro na autenticação')).toBeInTheDocument();
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it('mostra erro de validação com e-mail inválido', async () => {
    const user = userEvent.setup();

    render(
      <AppProvider>
        <MemoryRouter>
          <SignIn />
        </MemoryRouter>
      </AppProvider>,
    );

    await user.type(screen.getByPlaceholderText('E-mail'), 'email-invalido');
    await user.type(screen.getByPlaceholderText('Senha'), '123456');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Digite um e-mail válido')).toBeInTheDocument();
  });
});
