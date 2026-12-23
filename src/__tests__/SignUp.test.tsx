import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import SignUp from '../pages/SignUp';
import api from '../services/api';

const GENERIC_ERROR = 'Ocorreu um erro ao fazer cadastro, tente novamente';

const apiError = (status: number, data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data,
    headers: {},
    config: {} as never,
  });

const fill = async () => {
  const user = userEvent.setup();

  render(
    <AppProvider>
      <MemoryRouter initialEntries={['/signup']}>
        <Routes>
          <Route path="/" element={<p>Página de login</p>} />
          <Route path="/signup" element={<SignUp />} />
        </Routes>
      </MemoryRouter>
    </AppProvider>,
  );

  await user.type(screen.getByPlaceholderText('Nome'), 'João');
  await user.type(screen.getByPlaceholderText('E-mail'), 'joao@example.com');
  await user.type(screen.getByPlaceholderText('Senha'), '123456');

  return user;
};

const submit = async () => {
  const user = await fill();
  await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
};

describe('SignUp', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sucesso navega para o login e mostra o aviso', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({});
    await submit();

    expect(await screen.findByText('Página de login')).toBeInTheDocument();
    expect(screen.getByText('Cadastro realizado!')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/users', {
      name: 'João',
      email: 'joao@example.com',
      password: '123456',
    });
  });

  it.each([
    ['429', apiError(429, { retryAfter: 90 }), 'Muitas tentativas. Tente novamente em 2 minutos.'],
    [
      'e-mail repetido',
      apiError(400, { message: 'Email address already used. ' }),
      'Este e-mail já tem cadastro. Entre na sua conta ou use Esqueci minha senha.',
    ],
    ['400 de outra causa', apiError(400, { message: 'Validation failed' }), GENERIC_ERROR],
    ['500', apiError(500, {}), GENERIC_ERROR],
    ['sem conexão', new AxiosError('Network Error', 'ERR_NETWORK'), GENERIC_ERROR],
  ])('%s mostra o texto e mantém os dados', async (_, error, expected) => {
    vi.spyOn(api, 'post').mockRejectedValue(error);
    await submit();

    expect(await screen.findByText(expected)).toBeInTheDocument();
    expect(screen.getByText('Erro no cadastro')).toBeInTheDocument();
    expect(screen.queryByText('Página de login')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Nome')).toHaveValue('João');
    expect(screen.getByPlaceholderText('E-mail')).toHaveValue('joao@example.com');
    expect(screen.getByPlaceholderText('Senha')).toHaveValue('123456');
    expect(screen.getByRole('button', { name: 'Cadastrar' })).toBeInTheDocument();
  });

  it('depois de um erro o botão volta e um novo clique envia de novo', async () => {
    const post = vi
      .spyOn(api, 'post')
      .mockRejectedValueOnce(apiError(500, {}))
      .mockResolvedValue({});
    const user = await fill();

    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
    await user.click(await screen.findByRole('button', { name: 'Cadastrar' }));

    expect(await screen.findByText('Página de login')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
  });

  const submitWithName = async (name: string) => {
    const user = await fill();
    await user.clear(screen.getByPlaceholderText('Nome'));
    await user.paste(name);
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));
  };

  it('nome com 100 caracteres é enviado', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({});
    await submitWithName('a'.repeat(100));

    expect(await screen.findByText('Página de login')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/users', expect.objectContaining({ name: 'a'.repeat(100) }));
  });

  it('nome com 101 caracteres mostra a mensagem e não envia', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({});
    await submitWithName('a'.repeat(101));

    expect(await screen.findByText('No máximo 100 caracteres')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('clique duplo envia uma única vez', async () => {
    let finish: (value: unknown) => void = () => {};
    const post = vi.spyOn(api, 'post').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = await fill();

    await user.dblClick(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(screen.getByRole('button', { name: 'Carregando ...' })).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);

    finish({});
    expect(await screen.findByText('Página de login')).toBeInTheDocument();
  });
});
