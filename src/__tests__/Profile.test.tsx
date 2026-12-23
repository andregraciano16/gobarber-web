import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import Profile from '../pages/Profile';
import api from '../services/api';

const storedUser = {
  id: '1',
  name: 'João',
  email: 'joao@example.com',
  avatar_url: 'http://localhost/avatar.png',
};

const apiError = (message: string) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 400,
    statusText: 'Bad Request',
    data: { message },
    headers: {},
    config: {} as never,
  });

const renderProfile = () =>
  render(
    <AppProvider>
      <MemoryRouter>
        <Profile />
      </MemoryRouter>
    </AppProvider>,
  );

const submit = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Confirmar mudanças' }));

const replace = async (
  user: ReturnType<typeof userEvent.setup>,
  placeholder: string,
  value: string,
) => {
  const input = screen.getByPlaceholderText(placeholder);
  await user.clear(input);
  await user.type(input, value);
};

describe('Profile', () => {
  let put: ReturnType<typeof vi.spyOn>;
  let get: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.setItem('@GoBarder:token', 'token');
    localStorage.setItem('@GoBarber:user', JSON.stringify(storedUser));
    get = vi
      .spyOn(api, 'get')
      .mockResolvedValue({ data: { id: '1', name: storedUser.name, email: storedUser.email } });
    put = vi.spyOn(api, 'put').mockResolvedValue({ data: storedUser });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('envia apenas nome e e-mail quando não há senhas', async () => {
    const user = userEvent.setup();
    renderProfile();

    await replace(user, 'Nome', 'João Silva');
    await submit(user);

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledWith('/profile', { name: 'João Silva', email: storedUser.email });
  });

  it('troca de e-mail envia só a senha atual, sem password/passwordConfirmation', async () => {
    const user = userEvent.setup();
    renderProfile();

    await replace(user, 'E-mail', 'novo@example.com');
    await user.type(screen.getByPlaceholderText('Senha Atual'), 'antiga');
    await submit(user);

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledWith('/profile', {
      name: 'João',
      email: 'novo@example.com',
      oldPassword: 'antiga',
    });
  });

  it('troca de senha envia oldPassword, password e passwordConfirmation', async () => {
    const user = userEvent.setup();
    renderProfile();

    await user.type(screen.getByPlaceholderText('Senha Atual'), 'antiga');
    await user.type(screen.getByPlaceholderText('Nova Senha'), '123456');
    await user.type(screen.getByPlaceholderText('Confirmar Senha'), '123456');
    await submit(user);

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledWith('/profile', {
      name: 'João',
      email: storedUser.email,
      oldPassword: 'antiga',
      password: '123456',
      passwordConfirmation: '123456',
    });
  });

  it('e-mail trocado sem senha atual não chama a API', async () => {
    const user = userEvent.setup();
    renderProfile();

    await replace(user, 'E-mail', 'novo@example.com');
    await submit(user);

    expect(
      await screen.findByText('Informe a senha atual para trocar o e-mail'),
    ).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });

  it.each([
    ['Email already in use', 'Este e-mail já está em uso.'],
    ['Old password does not match', 'A senha atual está incorreta.'],
    [
      'You need to inform the old password to change the email',
      'Informe a senha atual para trocar o e-mail.',
    ],
    ['Qualquer outra', 'Ocorreu um erro ao atualizar perfil, tente novamente'],
  ])('mostra no toast o erro "%s"', async (message, expected) => {
    put.mockRejectedValue(apiError(message));
    const user = userEvent.setup();
    renderProfile();

    await replace(user, 'Nome', 'João Silva');
    await submit(user);

    expect(await screen.findByText('Erro na atualização')).toBeInTheDocument();
    expect(await screen.findByText(expected)).toBeInTheDocument();
  });

  it.each([
    [{ retryAfter: 3600 }, 'Muitas tentativas. Tente novamente em 60 minutos.'],
    [{}, 'Muitas tentativas. Tente novamente mais tarde.'],
  ])('429 %j avisa o bloqueio sem encerrar a sessão', async (data, expected) => {
    put.mockRejectedValue(
      new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 429,
        statusText: 'Too Many Requests',
        data,
        headers: {},
        config: {} as never,
      }),
    );
    const user = userEvent.setup();
    renderProfile();

    await replace(user, 'Nome', 'João Silva');
    await submit(user);

    expect(await screen.findByText(expected)).toBeInTheDocument();
    expect(localStorage.getItem('@GoBarder:token')).toBe('token');
    expect(localStorage.getItem('@GoBarber:user')).not.toBeNull();
  });

  it('troca de e-mail com nova senha envia os três campos de senha', async () => {
    const user = userEvent.setup();
    renderProfile();

    await replace(user, 'E-mail', 'novo@example.com');
    await user.type(screen.getByPlaceholderText('Senha Atual'), 'antiga');
    await user.type(screen.getByPlaceholderText('Nova Senha'), '123456');
    await user.type(screen.getByPlaceholderText('Confirmar Senha'), '123456');
    await submit(user);

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledWith('/profile', {
      name: 'João',
      email: 'novo@example.com',
      oldPassword: 'antiga',
      password: '123456',
      passwordConfirmation: '123456',
    });
  });

  const submitWithName = async (name: string) => {
    const user = userEvent.setup();
    renderProfile();

    await user.clear(screen.getByPlaceholderText('Nome'));
    await user.paste(name);
    await submit(user);
  };

  it('nome com 100 caracteres é enviado', async () => {
    await submitWithName('a'.repeat(100));

    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledWith('/profile', { name: 'a'.repeat(100), email: storedUser.email });
  });

  it('nome com 101 caracteres mostra a mensagem e não envia', async () => {
    await submitWithName('a'.repeat(101));

    expect(await screen.findByText('No máximo 100 caracteres')).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
  });

  describe('e-mail desatualizado neste aparelho', () => {
    const remote = { id: '1', name: 'João', email: 'b@example.com' };
    const localEmail = () => JSON.parse(localStorage.getItem('@GoBarber:user') ?? '{}').email;

    it('atualiza o campo e o usuário local, preservando avatar_url, e salvar só o nome envia o novo e-mail', async () => {
      get.mockResolvedValue({ data: remote });
      const user = userEvent.setup();
      renderProfile();

      await waitFor(() => expect(screen.getByPlaceholderText('E-mail')).toHaveValue(remote.email));
      const stored = JSON.parse(localStorage.getItem('@GoBarber:user') ?? '{}');
      expect(stored).toEqual({ ...storedUser, email: remote.email });

      await replace(user, 'Nome', 'João Silva');
      await submit(user);

      await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
      expect(put).toHaveBeenCalledWith('/profile', { name: 'João Silva', email: remote.email });
    });

    it('não sobrescreve o e-mail já digitado e o schema compara com o e-mail novo', async () => {
      let resolveGet: (value: unknown) => void = () => undefined;
      get.mockReturnValue(new Promise((resolve) => { resolveGet = resolve; }));
      const user = userEvent.setup();
      renderProfile();

      await replace(user, 'E-mail', 'c@example.com');
      resolveGet({ data: remote });

      await waitFor(() => expect(localEmail()).toBe(remote.email));
      expect(screen.getByPlaceholderText('E-mail')).toHaveValue('c@example.com');

      await submit(user);
      expect(
        await screen.findByText('Informe a senha atual para trocar o e-mail'),
      ).toBeInTheDocument();
      expect(put).not.toHaveBeenCalled();
    });

    it('GET falhando mantém a tela funcional', async () => {
      get.mockRejectedValue(new Error('network'));
      const user = userEvent.setup();
      renderProfile();

      await replace(user, 'Nome', 'João Silva');
      await submit(user);

      await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
      expect(put).toHaveBeenCalledWith('/profile', { name: 'João Silva', email: storedUser.email });
    });

    it('ignora a resposta do GET que chega depois de iniciar o PUT', async () => {
      let resolveGet: (value: unknown) => void = () => undefined;
      get.mockReturnValue(new Promise((resolve) => { resolveGet = resolve; }));
      put.mockReturnValue(new Promise(() => undefined));
      const user = userEvent.setup();
      renderProfile();

      await replace(user, 'Nome', 'João Silva');
      await submit(user);
      await waitFor(() => expect(put).toHaveBeenCalledTimes(1));

      resolveGet({ data: remote });
      await new Promise((resolve) => setTimeout(resolve, 20));

      expect(localEmail()).toBe(storedUser.email);
      expect(screen.getByPlaceholderText('E-mail')).toHaveValue(storedUser.email);
    });

    it('foto enviada antes de o GET responder: campo recebe o e-mail novo e a foto nova é mantida', async () => {
      let resolveGet: (value: unknown) => void = () => undefined;
      get.mockReturnValue(new Promise((resolve) => { resolveGet = resolve; }));
      const withNewAvatar = { ...remote, avatar_url: 'http://localhost/nova.png' };
      vi.spyOn(api, 'patch').mockResolvedValue({ data: withNewAvatar });
      const user = userEvent.setup();
      const { container } = renderProfile();

      await user.upload(
        container.querySelector('#avatar') as HTMLInputElement,
        new File(['x'], 'a.png', { type: 'image/png' }),
      );
      await waitFor(() => expect(localEmail()).toBe(remote.email));
      resolveGet({ data: remote });

      await waitFor(() => expect(screen.getByPlaceholderText('E-mail')).toHaveValue(remote.email));
      expect(JSON.parse(localStorage.getItem('@GoBarber:user') ?? '{}')).toEqual(withNewAvatar);
    });

    it.each([
      ['de outro id', { ...remote, id: '2' }],
      ['sem e-mail', { id: '1', name: 'João' }],
      ['vazia', undefined],
    ])('ignora resposta %s', async (_, data) => {
      get.mockResolvedValue({ data });
      renderProfile();

      await waitFor(() => expect(get).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 20));

      expect(localEmail()).toBe(storedUser.email);
      expect(screen.getByPlaceholderText('E-mail')).toHaveValue(storedUser.email);
    });
  });
});
