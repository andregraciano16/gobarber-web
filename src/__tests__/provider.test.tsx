import { act, fireEvent, render, screen } from '@testing-library/react';
import { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { format } from 'date-fns';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import AppProvider from '../hooks';
import Routes from '../routes';
import api from '../services/api';

const TOKEN_KEY = '@GoBarder:token';
const USER_KEY = '@GoBarber:user';
const NOTICE = 'Este painel é só para barbeiros';
const AGENDA = 'Horários agendados';
const AGENDA_ROUTES = ['get appointments/me', 'get closed-days', 'get notifications'];

const joao = {
  id: '1',
  name: 'João',
  email: 'joao@example.com',
  avatar_url: 'http://localhost/avatar.png' as string | null,
};
const client = { ...joao, is_provider: false };
const barber = { ...joao, is_provider: true };
const maria = { ...barber, id: '2', name: 'Maria', email: 'maria@example.com' };

interface Reply {
  status: number; // 0: sem resposta (API fora)
  data?: unknown;
}

const originalAdapter = api.defaults.adapter;

let requests: InternalAxiosRequestConfig[] = [];
let profile: () => Reply | Promise<Reply>;
let agenda: (route?: string) => Reply;
let session: unknown;

const routeOf = (config: InternalAxiosRequestConfig) =>
  `${config.method} ${(config.url ?? '').replace(/^\//, '')}`;
const requestsTo = (route: string) => requests.filter((config) => routeOf(config) === route);
const agendaRequests = () =>
  requests.filter((config) => AGENDA_ROUTES.includes(routeOf(config)));
const ok = (data: unknown) => (): Reply => ({ status: 200, data });

const deferred = () => {
  let resolve: (reply: Reply) => void = () => undefined;
  const promise = new Promise<Reply>((r) => { resolve = r; });
  return { promise, resolve };
};

const settle = () => act(() => new Promise<void>((resolve) => { setTimeout(resolve, 30); }));
const store = (user: unknown, token = 'token') => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};
const storedUser = () => JSON.parse(localStorage.getItem(USER_KEY) ?? 'null');

const renderAt = async (path = '/dashboard') => {
  const view = render(
    <StrictMode>
      <AppProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes />
        </MemoryRouter>
      </AppProvider>
    </StrictMode>,
  );
  await settle();
  return view;
};

const comeBack = async () => {
  fireEvent(document, new Event('visibilitychange'));
  await settle();
};

const signIn = async () => {
  fireEvent.change(screen.getByPlaceholderText('E-mail'), { target: { value: 'x@example.com' } });
  fireEvent.change(screen.getByPlaceholderText('Senha'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  await settle();
};

const expectNotice = () => {
  expect(screen.getByText(NOTICE)).toBeInTheDocument();
  expect(screen.queryByText(AGENDA)).not.toBeInTheDocument();
};
const expectAgenda = () => {
  expect(screen.getByText(AGENDA)).toBeInTheDocument();
  expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
};

beforeEach(() => {
  requests = [];
  profile = ok(barber);
  agenda = ok([]);
  session = barber;

  api.defaults.adapter = async (config) => {
    requests.push(config);
    const route = routeOf(config);
    const reply = route === 'get profile' ? await profile()
      : route === 'post sessions' ? { status: 200, data: { token: 'novo', user: session } }
      : route === 'get notifications' ? { status: 200, data: [] }
      : agenda(route);
    const { status, data } = reply;
    if (status === 0) {
      throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    }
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

describe('login', () => {
  it('cliente vê a explicação, sem consultar a agenda nem os avisos', async () => {
    session = client;
    profile = ok(client);
    await renderAt('/');
    await signIn();

    expectNotice();
    expect(screen.getByRole('link', { name: 'João' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(agendaRequests()).toHaveLength(0);
  });

  it('barbeiro vê a agenda', async () => {
    await renderAt('/');
    await signIn();

    expectAgenda();
    expect(requestsTo('get appointments/me').length).toBeGreaterThan(0);
  });
});

describe('sessão salva', () => {
  it.each([
    ['sem o campo', joao],
    ['como barbeiro', barber],
  ])('salvo %s, mas é cliente: não pisca a agenda nem a consulta', async (_, saved) => {
    const reply = deferred();
    profile = () => reply.promise;
    store(saved);
    await renderAt();

    expect(screen.getByRole('status')).toHaveTextContent('Carregando');
    expect(screen.queryByText(AGENDA)).not.toBeInTheDocument();
    await act(async () => reply.resolve({ status: 200, data: client }));
    await settle();

    expectNotice();
    expect(agendaRequests()).toHaveLength(0);
    expect(storedUser().is_provider).toBe(false);
    expect(requestsTo('get profile')).toHaveLength(1);
  });

  it('salvo como cliente, mas já liberado: não pisca a tela de cliente', async () => {
    const reply = deferred();
    profile = () => reply.promise;
    store(client);
    await renderAt();

    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    await act(async () => reply.resolve({ status: 200, data: barber }));
    await settle();

    expectAgenda();
    expect(storedUser().is_provider).toBe(true);
  });

  it('resposta sem avatar_url mantém a foto salva', async () => {
    profile = ok({ id: '1', name: 'João', email: joao.email, is_provider: true });
    store(barber);
    await renderAt();

    expect(storedUser().avatar_url).toBe(joao.avatar_url);
  });

  it('resposta com avatar_url atualiza a foto', async () => {
    profile = ok({ ...barber, avatar_url: 'http://localhost/nova.png' });
    store(barber);
    await renderAt();

    expect(screen.getByAltText('João')).toHaveAttribute('src', 'http://localhost/nova.png');
  });

  it.each([
    ['sem o campo', joao],
    ['como cliente', client],
  ])('API antiga, salvo %s: painel normal', async (_, saved) => {
    profile = ok(joao);
    store(saved);
    await renderAt();

    expectAgenda();
    expect(storedUser()).not.toHaveProperty('is_provider');
  });

  it.each([
    ['cliente', client, expectNotice],
    ['barbeiro', barber, expectAgenda],
    ['sem o campo', joao, expectAgenda],
  ])('API fora, salvo %s: usa o salvo, sem deslogar nem avisar', async (_, saved, expected) => {
    profile = () => ({ status: 0 });
    agenda = () => ({ status: 200, data: [] });
    store(saved);
    await renderAt();

    expected();
    expect(requestsTo('get profile')[0].timeout).toBe(5000);
    expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token');
  });

  it('401 na conferência encerra a sessão com um aviso só', async () => {
    profile = () => ({ status: 401 });
    store(barber);
    await renderAt();

    expect(screen.getByText('Faça seu login')).toBeInTheDocument();
    expect(screen.getAllByText('Sessão encerrada')).toHaveLength(1);
  });
});

describe('promoção', () => {
  it('ao voltar à aba, sai da tela de cliente com o mesmo token', async () => {
    profile = ok(client);
    store(client);
    await renderAt();
    expectNotice();

    profile = ok(barber);
    await comeBack();

    expectAgenda();
    expect(api.defaults.headers.authorization).toBe('Bearer token');
  });

  it('falha ao voltar à aba: fica na tela, sem aviso', async () => {
    profile = ok(client);
    store(client);
    await renderAt();

    profile = () => ({ status: 500 });
    await comeBack();

    expectNotice();
    expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
  });

  it('outra aba entrou com outra conta durante a releitura: não grava por cima', async () => {
    profile = ok(client);
    store(client);
    await renderAt();

    const reply = deferred();
    profile = () => reply.promise;
    await comeBack();
    store(maria, 'token-maria');
    await act(async () => reply.resolve({ status: 200, data: barber }));
    await settle();

    expectAgenda();
    expect(storedUser()).toEqual(maria);
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token-maria');
  });

  it('trocou de conta durante a releitura: a resposta antiga é ignorada', async () => {
    profile = ok(client);
    store(client);
    await renderAt();

    const reply = deferred();
    profile = () => reply.promise;
    await comeBack();
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    session = maria;
    await settle();
    await signIn();
    await act(async () => reply.resolve({ status: 200, data: client }));
    await settle();

    expectAgenda();
    expect(storedUser()).toEqual(maria);
  });
});

describe('releitura na tela do painel', () => {
  it('remoção com a agenda aberta: ao voltar à aba, vai para a tela de cliente', async () => {
    store(barber);
    await renderAt();
    expectAgenda();

    profile = ok(client);
    await comeBack();

    expectNotice();
  });

  it('promoção feita no perfil vale ao voltar para o painel', async () => {
    profile = ok(client);
    store(client);
    const { container } = await renderAt('/profile');

    profile = ok(barber);
    fireEvent.click(container.querySelector('header a') as HTMLElement);
    await settle();

    expectAgenda();
  });

  it('sem mudança, não mostra "Carregando" nem fecha o diálogo aberto', async () => {
    store(barber);
    await renderAt();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar o dia' }));
    await settle();

    const reply = deferred();
    profile = () => reply.promise;
    await comeBack();
    expect(screen.queryByText('Carregando...')).not.toBeInTheDocument();
    await act(async () => reply.resolve({ status: 200, data: barber }));
    await settle();

    expect(screen.getByRole('dialog', { hidden: true })).toBeInTheDocument();
    expectAgenda();
  });

  it('duas abas: a releitura não regrava nome e e-mail antigos', async () => {
    store(barber);
    await renderAt();

    const reply = deferred();
    profile = () => reply.promise;
    await comeBack();
    store({ ...barber, name: 'João Novo', email: 'novo@example.com' });
    await act(async () => reply.resolve({ status: 200, data: barber }));
    await settle();

    expect(storedUser()).toMatchObject({ name: 'João Novo', email: 'novo@example.com' });
    expect(screen.getByText('João Novo')).toBeInTheDocument();
  });

  it('duas abas: a foto trocada na outra durante a espera prevalece', async () => {
    store(barber);
    await renderAt();

    const reply = deferred();
    profile = () => reply.promise;
    await comeBack();
    store({ ...barber, avatar_url: 'http://localhost/outra.png' });
    await act(async () => reply.resolve({ status: 200, data: barber }));
    await settle();

    expect(storedUser().avatar_url).toBe('http://localhost/outra.png');
  });
});

describe('403 com a agenda aberta', () => {
  it('relê o perfil uma vez e troca de tela, sem toast', async () => {
    let reads = 0;
    profile = () => ({ status: 200, data: (reads += 1) === 1 ? barber : client });
    agenda = () => ({ status: 403 });
    store(barber);
    await renderAt();
    await settle();

    expectNotice();
    expect(screen.queryByTestId('toast')).not.toBeInTheDocument();
    expect(requestsTo('get profile')).toHaveLength(2);
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token');
  });

  it('se o perfil não confirma, avisa a falha como antes', async () => {
    agenda = () => ({ status: 403 });
    store(barber);
    await renderAt();

    expectAgenda();
    expect(screen.getAllByText('Erro ao carregar agendamentos').length).toBeGreaterThan(0);
  });
});

describe('perfil', () => {
  it.each([
    ['cliente', client, expectNotice],
    ['barbeiro', barber, expectAgenda],
  ])('%s abre o perfil e volta', async (_, user, expected) => {
    profile = ok(user);
    store(user);
    const { container } = await renderAt('/profile');

    expect(screen.getByText('Meu perfil')).toBeInTheDocument();
    fireEvent.click(container.querySelector('header a') as HTMLElement);
    await settle();

    expected();
  });
});

describe('ação da agenda logo depois de perder a liberação', () => {
  const closeDayAfterRemoval = async () => {
    store(barber);
    await renderAt();

    profile = ok(client);
    agenda = () => ({ status: 403 });
    fireEvent.click(screen.getByRole('button', { name: 'Fechar o dia' }));
    await settle();
    const buttons = screen.getAllByRole('button', { name: 'Fechar o dia', hidden: true });
    fireEvent.click(buttons[buttons.length - 1]);
    await settle();
    await settle();
  };

  it('fechar o dia com 403 leva à tela de cliente, sem deslogar', async () => {
    await closeDayAfterRemoval();

    expectNotice();
    expect(requestsTo(`put closed-days/${format(new Date(), 'yyyy-MM-dd')}`)).toHaveLength(1);
    expect(localStorage.getItem(TOKEN_KEY)).toBe('token');
  });

  it('fechar o dia com 403 não manda conferir a agenda', async () => {
    await closeDayAfterRemoval();

    expect(screen.queryByText('Erro ao fechar o dia')).not.toBeInTheDocument();
    expect(screen.queryByText(/confira a agenda/)).not.toBeInTheDocument();
    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(screen.getByText('Sua conta não tem mais acesso ao painel.')).toBeInTheDocument();
  });

  it('reabrir o dia com 403: um aviso só e a tela de cliente', async () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    agenda = (route) => ({ status: 200, data: route === 'get closed-days' ? [today] : [] });
    store(barber);
    await renderAt();

    profile = ok(client);
    agenda = () => ({ status: 403 });
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir o dia' }));
    await settle();
    const buttons = screen.getAllByRole('button', { name: 'Reabrir o dia', hidden: true });
    fireEvent.click(buttons[buttons.length - 1]);
    await settle();
    await settle();

    expectNotice();
    expect(requestsTo(`delete closed-days/${today}`)).toHaveLength(1);
    expect(screen.getAllByTestId('toast')).toHaveLength(1);
    expect(screen.getByText('Sem acesso ao painel')).toBeInTheDocument();
  });
});
