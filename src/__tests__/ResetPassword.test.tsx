import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import ResetPassword from '../pages/ResetPassword';
import api from '../services/api';

const submit = async (url: string) => {
  const user = userEvent.setup();

  render(
    <AppProvider>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/" element={<p>Página de login</p>} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Routes>
      </MemoryRouter>
    </AppProvider>,
  );

  await user.type(screen.getByPlaceholderText('Nova senha'), '123456');
  await user.type(screen.getByPlaceholderText('Confirmação da senha'), '123456');
  await user.click(screen.getByRole('button', { name: 'Alterar senha' }));
};

describe('ResetPassword', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sucesso navega para o login e mostra o aviso', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({});
    await submit('/reset-password?token=abc');

    expect(await screen.findByText('Página de login')).toBeInTheDocument();
    expect(screen.getByText('Senha alterada')).toBeInTheDocument();
    expect(screen.getByText('Você já pode entrar no site ou no aplicativo.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('password/reset', {
      password: '123456',
      passwordConfirmation: '123456',
      token: 'abc',
    });
  });

  it.each([
    ['erro da API', '/reset-password?token=abc', 1],
    ['link sem token', '/reset-password', 0],
  ])('%s não mostra sucesso', async (_, url, calls) => {
    const post = vi.spyOn(api, 'post').mockRejectedValue(new AxiosError('Request failed'));
    await submit(url);

    expect(await screen.findByText('Erro resetar senha')).toBeInTheDocument();
    expect(screen.queryByText('Senha alterada')).not.toBeInTheDocument();
    expect(screen.queryByText('Página de login')).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(calls);
  });
});
