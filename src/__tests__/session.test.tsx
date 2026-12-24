import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import AppProvider from '../hooks';
import Routes from '../routes';
import api from '../services/api';

const TOKEN_KEY = '@GoBarder:token';
const USER_KEY = '@GoBarber:user';

const joao = {
  id: '1',
  name: 'João',
  email: 'joao@example.com',
  avatar_url: 'http://localhost/avatar.png',
};
const maria = { ...joao, id: '2', name: 'Maria', email: 'maria@example.com' };

interface Reply {
  status: number;
  data?: unknown;
}
type Handler = (config: InternalAxiosRequestConfig) => Reply | Promise<Reply>;

const originalAdapter = api.defaults.adapter;

// Adapter falso: as requisições passam pelos interceptors de verdade.
let requests: { route: string; authorization: unknown }[] = [];
let handler: Handler;

const routeOf = (config: InternalAxiosRequestConfig) =>
  `${config.method} ${(config.url ?? '').replace(/^\//, '')}`;
const authorizationOf = (config: InternalAxiosRequestConfig) =>
  config.headers.get('Authorization');
const requestsTo = (route: string) => requests.filter((request) => request.route === route);

// API que só aceita um token.
const acceptOnly = (token: string): Handler => (config) => {
  if (authorizationOf(config) !== `Bearer ${token}`) {
    return { status: 401 };
  }
  return routeOf(config) === 'get profile'
    ? { status: 200, data: joao }
    : { status: 200, data: [] };
};

const deferred = () => {
  let resolve: (reply: Reply) => void = () => undefined;
  const promise = new Promise<Reply>((r) => { resolve = r; });
  return { promise, resolve };
};

const store = (token: string, user: unknown) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};
const storedUser = () => JSON.parse(localStorage.getItem(USER_KEY) ?? 'null');

const settle = () => act(() => new Promise<void>((resolve) => { setTimeout(resolve, 30); }));

const renderAt = (path: string) =>
  render(
    <StrictMode>
      <AppProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes />
        </MemoryRouter>
      </AppProvider>
    </StrictMode>,
  );

// Tela de perfil já carregada, com a sessão 'antigo' do João.
const renderProfile = async () => {
  const view = renderAt('/profile');
  await waitFor(() => expect(requestsTo('get profile').length).toBeGreaterThan(0));
  await settle();
  return view;
};

const fill = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

const submitNewPassword = async () => {
  fill('Senha Atual', 'antiga');
  fill('Nova Senha', '123456');
  fill('Confirmar Senha', '123456');
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar mudanças' }));
  await waitFor(() => expect(requestsTo('put profile')).toHaveLength(1));
};

const uploadAvatar = (container: HTMLElement) =>
  userEvent.upload(
    container.querySelector('#avatar') as HTMLInputElement,
    new File(['x'], 'a.png', { type: 'image/png' }),
  );

const signInAs = async (token: string, user: unknown) => {
  handler = (config) =>
    routeOf(config) === 'post sessions'
      ? { status: 200, data: { token, user } }
      : { status: 200, data: [] };
  fill('E-mail', 'x@example.com');
  fill('Senha', '123456');
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  await screen.findByText('Horários agendados');
  await settle();
};

const goToDashboardAndSignOut = async (container: HTMLElement) => {
  fireEvent.click(container.querySelector('header a') as HTMLElement);
  await screen.findByText('Horários agendados');
  fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
  await screen.findByText('Faça seu login');
};

describe('sessão', () => {
  beforeEach(() => {
    requests = [];
    handler = acceptOnly('antigo');
    store('antigo', joao);

    api.defaults.adapter = async (config) => {
      requests.push({ route: routeOf(config), authorization: authorizationOf(config) });
      const { status, data } = await handler(config);
      const response = { status, data, statusText: '', headers: {}, config };
      if (status >= 400) {
        throw new AxiosError('Request failed', undefined, config, undefined, response);
      }
      return response;
    };
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    delete api.defaults.headers.authorization;
    localStorage.clear();
  });

  describe('401', () => {
    it('vários 401 simultâneos: um aviso só, sem o erro da tela, e volta para o login', async () => {
      // O perfil responde: a agenda só pede os dados depois dele.
      handler = (config) =>
        routeOf(config) === 'get profile' ? { status: 200, data: joao } : { status: 401 };
      renderAt('/dashboard');

      expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
      await settle();

      expect(requestsTo('get appointments/me').length).toBeGreaterThan(0);
      expect(requestsTo('get notifications').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Sessão encerrada')).toHaveLength(1);
      expect(screen.getByText('Faça login novamente.')).toBeInTheDocument();
      expect(screen.queryByText(/Erro ao carregar/)).not.toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
      expect(localStorage.getItem(USER_KEY)).toBeNull();
      expect(api.defaults.headers.authorization).toBeUndefined();
    });

    it('StrictMode mantém um interceptor só, removido ao desmontar', async () => {
      const count = () => {
        let total = 0;
        (api.interceptors.response as unknown as { forEach(fn: () => void): void })
          .forEach(() => { total += 1; });
        return total;
      };
      const before = count();
      const { unmount } = renderAt('/dashboard');
      await settle();

      expect(count()).toBe(before + 1);
      unmount();
      expect(count()).toBe(before);
    });

    it('401 do login mostra só o erro de credenciais', async () => {
      localStorage.clear();
      handler = () => ({ status: 401 });
      renderAt('/');

      fill('E-mail', 'joao@example.com');
      fill('Senha', 'errada');
      fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

      expect(await screen.findByText('Erro na autenticação')).toBeInTheDocument();
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
    });

    it('401 do login não encerra nem com um token vigente no header', async () => {
      renderAt('/dashboard');
      await settle();
      handler = () => ({ status: 401 });

      await act(() => expect(api.post('sessions', {})).rejects.toThrow());

      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('antigo');
    });

    it.each([429, 500])('%i não encerra a sessão', async (status) => {
      handler = () => ({ status });
      renderAt('/dashboard');

      expect((await screen.findAllByText('Erro ao carregar agendamentos')).length)
        .toBeGreaterThan(0);
      expect(screen.getByText('Horários agendados')).toBeInTheDocument();
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('antigo');
    });

    it('401 ao salvar o perfil não mostra o erro genérico', async () => {
      await renderProfile();
      handler = () => ({ status: 401 });
      await submitNewPassword();

      expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
      await settle();
      expect(screen.getAllByText('Sessão encerrada')).toHaveLength(1);
      expect(screen.queryByText('Erro na atualização')).not.toBeInTheDocument();
    });

    it('401 ao enviar a foto avisa uma vez só', async () => {
      const { container } = await renderProfile();
      handler = () => ({ status: 401 });
      await uploadAvatar(container);

      expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
      expect(screen.getAllByText('Sessão encerrada')).toHaveLength(1);
    });
  });

  describe('troca de senha nesta aba', () => {
    it('guarda o token novo, sem gravá-lo no usuário, e o usa nas próximas requisições', async () => {
      await renderProfile();
      handler = (config) =>
        routeOf(config) === 'put profile'
          ? { status: 200, data: { ...joao, name: 'João Silva', token: 'novo' } }
          : acceptOnly('novo')(config);
      await submitNewPassword();

      expect(await screen.findByText('Perfil atualizado!')).toBeInTheDocument();
      expect(await screen.findByText('João Silva')).toBeInTheDocument();
      await settle();

      expect(localStorage.getItem(TOKEN_KEY)).toBe('novo');
      expect(storedUser()).toEqual({ ...joao, name: 'João Silva' });
      expect(requestsTo('get appointments/me').at(-1)?.authorization).toBe('Bearer novo');
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
    });

    it('resposta sem token (API atual) mantém a sessão', async () => {
      await renderProfile();
      handler = (config) =>
        routeOf(config) === 'put profile'
          ? { status: 200, data: { ...joao, name: 'João Silva' } }
          : acceptOnly('antigo')(config);
      await submitNewPassword();

      expect(await screen.findByText('Perfil atualizado!')).toBeInTheDocument();
      await settle();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('antigo');
      expect(storedUser()).toEqual({ ...joao, name: 'João Silva' });
      expect(requestsTo('get appointments/me').at(-1)?.authorization).toBe('Bearer antigo');
    });

    it('401 antes da resposta do PUT não desloga: o GET é repetido com o token novo', async () => {
      await renderProfile();
      const put = deferred();
      handler = (config) =>
        routeOf(config) === 'put profile' ? put.promise : acceptOnly('novo')(config);
      await submitNewPassword();

      const get = api.get('/appointments/me');
      await settle();
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();

      await act(async () => {
        put.resolve({ status: 200, data: { ...joao, token: 'novo' } });
        await expect(get).resolves.toMatchObject({ status: 200 });
      });

      expect(await screen.findByText('Perfil atualizado!')).toBeInTheDocument();
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('novo');
    });

    it('401 de um envio de foto durante a troca: pede para repetir, sem deslogar', async () => {
      const { container } = await renderProfile();
      const put = deferred();
      handler = (config) =>
        routeOf(config) === 'put profile' ? put.promise : acceptOnly('novo')(config);
      await submitNewPassword();
      await uploadAvatar(container);
      await act(async () => put.resolve({ status: 200, data: { ...joao, token: 'novo' } }));

      expect(await screen.findByText('Sua sessão foi atualizada')).toBeInTheDocument();
      expect(requestsTo('patch users/avatar')).toHaveLength(1);
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('novo');
    });

    it('401 com o token antigo depois da resposta do PUT não desloga', async () => {
      await renderProfile();
      const late = deferred();
      handler = (config) => {
        if (routeOf(config) === 'put profile') {
          return { status: 200, data: { ...joao, token: 'novo' } };
        }
        return authorizationOf(config) === 'Bearer antigo'
          ? late.promise
          : acceptOnly('novo')(config);
      };
      const get = api.get('/appointments/me');
      await submitNewPassword();
      await screen.findByText('Perfil atualizado!');

      await act(async () => {
        late.resolve({ status: 401 });
        await expect(get).resolves.toMatchObject({ status: 200 });
      });
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
    });

    it('troca de senha recusada: o 401 que esperava encerra a sessão', async () => {
      await renderProfile();
      const put = deferred();
      handler = (config) =>
        routeOf(config) === 'put profile' ? put.promise : { status: 401 };
      await submitNewPassword();
      const get = api.get('/appointments/me').catch(() => undefined);
      await settle();
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();

      await act(async () => {
        put.resolve({ status: 400, data: { message: 'Old password does not match' } });
        await get;
      });

      expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
      expect(screen.getAllByText('Sessão encerrada')).toHaveLength(1);
    });

    it('dois cliques em salvar enviam um PUT só', async () => {
      await renderProfile();
      handler = () => new Promise(() => undefined);
      await submitNewPassword();
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar mudanças' }));
      await settle();

      expect(requestsTo('put profile')).toHaveLength(1);
    });
  });

  describe('outra aba', () => {
    it('trocou a senha do mesmo usuário: adota a sessão nova e repete os GETs', async () => {
      await renderProfile();
      store('novo', { ...joao, name: 'João Silva' });
      handler = acceptOnly('novo');
      requests = [];

      await act(async () => {
        await Promise.all([api.get('/appointments/me'), api.get('/providers')]);
      });

      expect(requestsTo('get appointments/me').map((r) => r.authorization))
        .toEqual(['Bearer antigo', 'Bearer novo']);
      expect(api.defaults.headers.authorization).toBe('Bearer novo');
      expect(screen.getByAltText('João Silva')).toBeInTheDocument();
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('novo');
      expect(storedUser().name).toBe('João Silva');
    });

    it('token novo também recusado: repete uma vez só e encerra', async () => {
      await renderProfile();
      store('novo', joao);
      handler = () => ({ status: 401 });
      requests = [];

      await act(() => expect(api.get('/appointments/me')).rejects.toThrow());

      expect(requestsTo('get appointments/me')).toHaveLength(2);
      expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
      expect(screen.getAllByText('Sessão encerrada')).toHaveLength(1);
      expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    });

    it('não repete de novo se a sessão mudar outra vez durante a repetição', async () => {
      await renderProfile();
      let changes = 0;
      handler = () => {
        changes += 1;
        if (changes <= 3) {
          store(`novo-${changes}`, joao);
        }
        return { status: 401 };
      };
      requests = [];

      await act(() => expect(api.get('/appointments/me')).rejects.toThrow());

      expect(requestsTo('get appointments/me')).toHaveLength(2);
      expect(await screen.findByText('Sua sessão foi atualizada')).toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('novo-2');
    });

    it('PUT recusado não é repetido: avisa, preserva a sessão nova e o reenvio funciona', async () => {
      await renderProfile();
      store('novo', joao);
      handler = (config) =>
        authorizationOf(config) === 'Bearer novo' && routeOf(config) === 'put profile'
          ? { status: 200, data: joao }
          : acceptOnly('novo')(config);
      fill('Nome', 'João Silva');
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar mudanças' }));

      expect(await screen.findByText('Sua sessão foi atualizada')).toBeInTheDocument();
      await settle();
      expect(requestsTo('put profile')).toHaveLength(1);
      expect(screen.queryByText('Erro na atualização')).not.toBeInTheDocument();
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
      expect(screen.getByPlaceholderText('Nome')).toHaveValue('João Silva');
      expect(localStorage.getItem(TOKEN_KEY)).toBe('novo');

      fireEvent.click(screen.getByRole('button', { name: 'Confirmar mudanças' }));
      expect(await screen.findByText('Perfil atualizado!')).toBeInTheDocument();
      expect(requestsTo('put profile').at(-1)?.authorization).toBe('Bearer novo');
    });

    it('entrou com outro usuário: encerra só esta aba e não usa nem apaga a sessão dele', async () => {
      await renderProfile();
      store('token-maria', maria);
      handler = () => ({ status: 401 });

      await act(() => expect(api.get('/appointments/me')).rejects.toThrow());

      expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
      expect(screen.getAllByText('Sessão encerrada')).toHaveLength(1);
      expect(requests.some((r) => r.authorization === 'Bearer token-maria')).toBe(false);
      expect(localStorage.getItem(TOKEN_KEY)).toBe('token-maria');
      expect(storedUser()).toEqual(maria);
    });

    it('saiu da conta: encerra também esta aba', async () => {
      await renderProfile();
      localStorage.clear();
      handler = () => ({ status: 401 });

      await act(() => expect(api.get('/appointments/me')).rejects.toThrow());

      expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
      expect(screen.getAllByText('Sessão encerrada')).toHaveLength(1);
    });

    it('limpou o localStorage antes da resposta do PUT: grava a sessão nova e recarregar mantém o login', async () => {
      const { unmount } = await renderProfile();
      const put = deferred();
      handler = (config) =>
        routeOf(config) === 'put profile' ? put.promise : acceptOnly('novo')(config);
      await submitNewPassword();

      // A outra aba levou 401 com o token antigo e encerrou a sessão dela.
      localStorage.clear();
      await act(async () => put.resolve({ status: 200, data: { ...joao, token: 'novo' } }));

      expect(await screen.findByText('Perfil atualizado!')).toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('novo');
      expect(storedUser()).toEqual(joao);

      // Recarregar a página: a sessão vem só do localStorage.
      unmount();
      delete api.defaults.headers.authorization;
      requests = [];
      renderAt('/dashboard');
      await settle();

      expect(screen.getByText('Horários agendados')).toBeInTheDocument();
      expect(requestsTo('get appointments/me').at(-1)?.authorization).toBe('Bearer novo');
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
    });

    it.each([
      ['sem token', {}],
      ['com token', { token: 'novo' }],
    ])('salvar o perfil (%s) não mistura com a sessão salva de outro usuário', async (_, extra) => {
      await renderProfile();
      store('token-maria', maria);
      handler = (config) =>
        routeOf(config) === 'put profile'
          ? { status: 200, data: { ...joao, ...extra } }
          : { status: 200, data: [] };
      await submitNewPassword();

      expect(await screen.findByText('Perfil atualizado!')).toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('token-maria');
      expect(storedUser()).toEqual(maria);
    });
  });

  describe('resposta atrasada de uma sessão anterior', () => {
    it.each([
      ['outro usuário', maria],
      ['o mesmo usuário', { ...joao, name: 'João Atual' }],
    ])('PUT com token não sobrescreve a sessão de %s', async (_, current) => {
      const { container } = await renderProfile();
      const put = deferred();
      handler = (config) =>
        routeOf(config) === 'put profile' ? put.promise : acceptOnly('antigo')(config);
      await submitNewPassword();
      await goToDashboardAndSignOut(container);
      await signInAs('atual', current);

      await act(async () => put.resolve({ status: 200, data: { ...joao, token: 'novo' } }));
      await settle();

      expect(localStorage.getItem(TOKEN_KEY)).toBe('atual');
      expect(storedUser()).toEqual(current);
      expect(api.defaults.headers.authorization).toBe('Bearer atual');
    });

    it('PUT com token não reabre a sessão de quem saiu', async () => {
      const { container } = await renderProfile();
      const put = deferred();
      handler = (config) =>
        routeOf(config) === 'put profile' ? put.promise : acceptOnly('antigo')(config);
      await submitNewPassword();
      await goToDashboardAndSignOut(container);

      await act(async () => put.resolve({ status: 200, data: { ...joao, token: 'novo' } }));
      await settle();

      expect(screen.getByText('Faça seu login')).toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
      expect(localStorage.getItem(USER_KEY)).toBeNull();
    });

    it('foto enviada antes não altera a sessão atual', async () => {
      const { container } = await renderProfile();
      const patch = deferred();
      handler = (config) =>
        routeOf(config) === 'patch users/avatar' ? patch.promise : acceptOnly('antigo')(config);
      await uploadAvatar(container);
      await goToDashboardAndSignOut(container);
      const current = { ...joao, name: 'João Atual' };
      await signInAs('atual', current);

      await act(async () => patch.resolve({ status: 200, data: joao }));
      await settle();

      expect(storedUser()).toEqual(current);
      expect(screen.getByText('João Atual')).toBeInTheDocument();
    });

    it('401 não encerra a sessão atual nem repete com o token de outro usuário', async () => {
      const { container } = await renderProfile();
      const late = deferred();
      handler = (config) =>
        routeOf(config) === 'get atrasada' ? late.promise : acceptOnly('antigo')(config);
      const get = api.get('/atrasada').catch(() => undefined);
      await settle();
      await goToDashboardAndSignOut(container);
      await signInAs('atual', maria);

      await act(async () => {
        late.resolve({ status: 401 });
        await get;
      });

      expect(requestsTo('get atrasada')).toHaveLength(1);
      expect(screen.queryByText('Sessão encerrada')).not.toBeInTheDocument();
      expect(localStorage.getItem(TOKEN_KEY)).toBe('atual');
    });
  });
});
