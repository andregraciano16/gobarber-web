import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import Routes from '../routes';
import api from '../services/api';

const TOKEN_KEY = '@GoBarder:token';
const USER_KEY = '@GoBarber:user';
const SECRET = 'segredo-123';

const joao = { id: '1', name: 'João', email: 'joao@example.com', avatar_url: null };
const maria = { ...joao, id: '2', name: 'Maria', email: 'maria@example.com' };

interface Reply {
  status: number;
  data?: unknown;
  code?: string;
}

const originalAdapter = api.defaults.adapter;

let requests: InternalAxiosRequestConfig[];
let counts: () => Reply | Promise<Reply>;
let deletion: () => Reply | Promise<Reply>;
let profile: typeof joao & { is_provider?: boolean };

const posts = () =>
  requests.filter((config) => config.method === 'post' && config.url === '/profile/deletion');

const deferred = () => {
  let resolve: (reply: Reply) => void = () => undefined;
  const promise = new Promise<Reply>((r) => { resolve = r; });
  return { promise, resolve };
};

const settle = () => act(() => new Promise<void>((resolve) => { setTimeout(resolve, 20); }));

const store = (token: string, user: unknown) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};
const storedUser = () => JSON.parse(localStorage.getItem(USER_KEY) ?? 'null');

const renderAt = async (path = '/profile') => {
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

const trigger = () => screen.getByRole('button', { name: 'Excluir minha conta' });
const dialog = () => screen.getByRole('dialog', { name: 'Excluir minha conta' });
const queryDialog = () => screen.queryByRole('dialog');
const password = () => within(dialog()).getByLabelText('Sua senha') as HTMLInputElement;
const back = () => within(dialog()).getByRole('button', { name: 'Voltar' });
const confirm = () =>
  within(dialog()).getByRole('button', { name: /^(Excluir minha conta|Excluindo)/ });
const toasts = () => screen.queryAllByTestId('toast').map((toast) => toast.textContent ?? '');

const open = async () => {
  await userEvent.click(trigger());
  await settle();
};
const send = async (value = SECRET) => {
  fireEvent.change(password(), { target: { value } });
  fireEvent.click(confirm());
  await settle();
};

beforeEach(() => {
  store('token', joao);
  requests = [];
  profile = joao;
  counts = () => ({ status: 200, data: { as_client: 0, as_provider: 0 } });
  deletion = () => ({ status: 204 });

  api.defaults.adapter = async (config) => {
    requests.push(config);
    let reply: Reply = { status: 200, data: [] };
    if (config.url === '/profile/deletion') {
      reply = await (config.method === 'get' ? counts() : deletion());
    } else if (config.url === '/profile') reply = { status: 200, data: profile };
    else if (config.url === 'sessions') reply = { status: 200, data: { token: 'novo', user: maria } };
    const response = { ...reply, data: reply.data, statusText: '', headers: {}, config };
    if (reply.status === 0) throw new AxiosError('Network Error', reply.code ?? 'ERR_NETWORK', config);
    if (reply.status >= 400) {
      throw new AxiosError('Request failed', undefined, config, undefined, response);
    }
    return response;
  };
});

afterEach(() => {
  api.defaults.adapter = originalAdapter;
  delete api.defaults.headers.authorization;
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('excluir conta: tela e diálogo', () => {
  it.each([[true], [false]])('botão fora do formulário (is_provider %s)', async (isProvider) => {
    profile = { ...joao, is_provider: isProvider };
    await renderAt();

    expect(trigger().closest('form')).toBeNull();
    await open();

    expect(dialog()).toHaveTextContent('são apagados na hora. Não há como desfazer.');
    expect(dialog()).toHaveTextContent('Os cortes passados ficam no histórico');
    expect(dialog()).toHaveTextContent('começa do zero');
    expect(password()).toHaveAttribute('type', 'password');
    expect(password()).toHaveAttribute('autocomplete', 'current-password');
    expect(back()).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it.each([
    [{ as_client: 1, as_provider: 0 }, ['Como cliente: 1 agendamento futuro será cancelado.'], 'Como barbeiro'],
    [{ as_client: 0, as_provider: 3 }, ['Como barbeiro: 3 agendamentos futuros serão cancelados.'], 'Como cliente'],
    [
      { as_client: 2, as_provider: 1 },
      [
        'Como cliente: 2 agendamentos futuros serão cancelados.',
        'Como barbeiro: 1 agendamento futuro será cancelado.',
      ],
      'Se você tiver',
    ],
    [{ as_client: 0, as_provider: 0 }, ['você não tem agendamentos futuros'], 'Como '],
  ])('contagens %j', async (data, expected, absent) => {
    counts = () => ({ status: 200, data });
    await renderAt();
    await open();

    expected.forEach((text) => expect(dialog()).toHaveTextContent(text));
    expect(dialog()).not.toHaveTextContent(absent);
  });

  it.each([
    ['500', { status: 500 }],
    ['API antiga', { status: 404 }],
    ['rede', { status: 0 }],
    ['corpo inesperado', { status: 200, data: [] }],
  ])('contagem com falha (%s) mostra o texto genérico e não bloqueia', async (_, reply) => {
    counts = () => reply;
    await renderAt();
    await open();

    expect(dialog()).toHaveTextContent('Se você tiver agendamentos futuros, eles serão cancelados.');
    expect(toasts()).toEqual([]);
    await send();
    expect(posts()).toHaveLength(1);
  });

  it('contagem atrasada atualiza o diálogo aberto; depois de fechado é ignorada', async () => {
    const first = deferred();
    counts = () => first.promise;
    await renderAt();
    await open();
    expect(dialog()).toHaveTextContent('Se você tiver agendamentos futuros');

    first.resolve({ status: 200, data: { as_client: 1, as_provider: 0 } });
    await settle();
    expect(dialog()).toHaveTextContent('Como cliente: 1 agendamento');

    fireEvent.click(back());
    const late = deferred();
    counts = () => late.promise;
    await open();
    fireEvent.click(back());
    late.resolve({ status: 200, data: { as_client: 5, as_provider: 0 } });
    await settle();
    expect(queryDialog()).not.toBeInTheDocument();
  });

  it('Voltar e Esc fecham, devolvem o foco e descartam a senha', async () => {
    await renderAt();
    await open();
    fireEvent.change(password(), { target: { value: SECRET } });
    fireEvent.click(back());

    expect(queryDialog()).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();

    await open();
    expect(password()).toHaveValue('');
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    expect(queryDialog()).not.toBeInTheDocument();
  });

  it('senha vazia não envia', async () => {
    await renderAt();
    await open();
    fireEvent.click(confirm());

    expect(within(dialog()).getByRole('alert')).toHaveTextContent('Informe sua senha.');
    expect(posts()).toHaveLength(0);
  });
});

describe('excluir conta: envio', () => {
  it('sucesso: envia a senha com timeout, encerra a sessão e vai ao login', async () => {
    const log = vi.spyOn(console, 'log');
    const error = vi.spyOn(console, 'error');
    await renderAt();
    await open();
    await send();

    expect(posts()).toHaveLength(1);
    expect(JSON.parse(posts()[0].data)).toEqual({ password: SECRET });
    expect(posts()[0].timeout).toBe(30_000);
    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
    expect(toasts()).toEqual(['Conta excluída']);
    expect(localStorage.length).toBe(0);
    expect(api.defaults.headers.authorization).toBeUndefined();
    expect(JSON.stringify([log.mock.calls, error.mock.calls])).not.toContain(SECRET);
  });

  it('clique duplo, Enter, Esc e Voltar durante o envio: um POST e diálogo aberto', async () => {
    const pending = deferred();
    deletion = () => pending.promise;
    await renderAt();
    await open();
    fireEvent.change(password(), { target: { value: SECRET } });
    await userEvent.dblClick(confirm());
    fireEvent.submit(password().closest('form') as HTMLFormElement);
    await settle();

    expect(posts()).toHaveLength(1);
    expect(confirm()).toHaveTextContent('Excluindo...');
    expect(password()).toHaveAttribute('readonly');
    expect(fireEvent.keyDown(password(), { key: 'Escape' })).toBe(false);
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    fireEvent.click(back());
    const element = dialog() as HTMLDialogElement;
    element.open = false;
    fireEvent(element, new Event('close'));
    expect(element.open).toBe(true);

    pending.resolve({ status: 204 });
    await settle();
    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
  });

  it('senha errada: erro no campo, diálogo aberto, campo limpo e nova tentativa funciona', async () => {
    deletion = () => ({ status: 400, data: { message: 'Old password does not match' } });
    await renderAt();
    await open();
    await send('errada');

    expect(within(dialog()).getByRole('alert')).toHaveTextContent('A senha está incorreta.');
    expect(password()).toHaveValue('');
    expect(password()).toHaveFocus();
    expect(password()).toHaveAttribute('aria-invalid', 'true');
    expect(toasts()).toEqual([]);
    expect(storedUser()).toEqual(joao);

    deletion = () => ({ status: 204 });
    await send();
    expect(posts()).toHaveLength(2);
    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
  });

  const UNSURE = 'A conta pode ter sido excluída. Entre de novo para conferir.';

  it.each([
    ['429', { status: 429, data: { retryAfter: 120 } }, 'Tente novamente em 2 minutos.'],
    ['404', { status: 404 }, 'ainda não está disponível'],
    ['400 desconhecido', { status: 400, data: {} }, 'Não foi possível excluir a conta'],
    ['rede', { status: 0 }, UNSURE],
    ['timeout', { status: 0, code: 'ECONNABORTED' }, UNSURE],
    ['500', { status: 500 }, UNSURE],
    ['503', { status: 503 }, UNSURE],
  ])('falha %s: avisa, fecha e mantém a sessão', async (_, reply, text) => {
    deletion = () => reply;
    await renderAt();
    await open();
    await send();

    expect(queryDialog()).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toContain(text);
    expect(toasts()[0]).not.toContain('Conta excluída');
    expect(storedUser()).toEqual(joao);
  });

  it('401: só o aviso de sessão encerrada', async () => {
    deletion = () => ({ status: 401 });
    await renderAt();
    await open();
    await send();

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
    expect(toasts()).toEqual(['Sessão encerradaFaça login novamente.']);
  });
});

describe('excluir conta: 401 de outra requisição durante a exclusão', () => {
  const sendWithSlowCounts = async () => {
    const slowCounts = deferred();
    const pending = deferred();
    counts = () => slowCounts.promise;
    deletion = () => pending.promise;
    await renderAt();
    await open();
    await send();
    slowCounts.resolve({ status: 401 });
    await settle();
    return pending;
  };

  it('espera o 204 e avisa só "Conta excluída"', async () => {
    const pending = await sendWithSlowCounts();

    expect(toasts()).toEqual([]);
    expect(dialog()).toBeInTheDocument();
    expect(storedUser()).toEqual(joao);

    pending.resolve({ status: 204 });
    await settle();

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
    expect(toasts()).toEqual(['Conta excluída']);
  });

  it.each([
    ['500', { status: 500 }],
    ['rede', { status: 0 }],
    ['senha errada', { status: 400, data: { message: 'Old password does not match' } }],
  ])('exclusão com erro (%s): o 401 guardado encerra a sessão', async (_, reply) => {
    const pending = await sendWithSlowCounts();

    pending.resolve(reply);
    await settle();

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
    expect(toasts().filter((text) => text.startsWith('Sessão encerrada'))).toHaveLength(1);
    expect(toasts().join()).not.toContain('Conta excluída');
    expect(localStorage.length).toBe(0);
  });

  it('não afeta a sessão salva por outra aba com outro usuário', async () => {
    const pending = await sendWithSlowCounts();
    store('outro', maria);

    pending.resolve({ status: 204 });
    await settle();

    expect(toasts()).toEqual(['Conta excluída']);
    expect(storedUser()).toEqual(maria);
  });

  it('depois de terminar, um 401 volta a valer na hora', async () => {
    deletion = () => ({ status: 500 });
    await renderAt();
    await open();
    await send();

    counts = () => ({ status: 401 });
    await open();

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
  });

  it('troca de senha e exclusão recusadas juntas: nenhuma fica esperando a outra', async () => {
    const pendingUpdate = deferred();
    const pending = deferred();
    deletion = () => pending.promise;
    const answer = api.defaults.adapter as (config: InternalAxiosRequestConfig) => Promise<unknown>;
    api.defaults.adapter = (async (config: InternalAxiosRequestConfig) => {
      if (config.method !== 'put') return answer(config);
      const { status } = await pendingUpdate.promise;
      throw new AxiosError('x', undefined, config, undefined, {
        status, statusText: '', data: {}, headers: {}, config,
      });
    }) as typeof api.defaults.adapter;

    await renderAt();
    fireEvent.change(screen.getByPlaceholderText('Senha Atual'), { target: { value: 'antiga1' } });
    fireEvent.change(screen.getByPlaceholderText('Nova Senha'), { target: { value: 'nova123' } });
    fireEvent.change(screen.getByPlaceholderText('Confirmar Senha'), { target: { value: 'nova123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar mudanças' }));
    await settle();
    await open();
    await send();
    expect(posts()).toHaveLength(1);

    pendingUpdate.resolve({ status: 401 });
    pending.resolve({ status: 401 });
    await settle();

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
    expect(toasts().filter((text) => text.startsWith('Sessão encerrada'))).toHaveLength(1);
  });

  it('401 de outra conta aberta nesta aba não espera a exclusão', async () => {
    const pending = deferred();
    deletion = () => pending.promise;
    const view = await renderAt();
    await open();
    await send();

    fireEvent.click(view.container.querySelector('header a') as HTMLElement);
    await screen.findByText('Horários agendados');
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    await screen.findByText('Faça seu login');
    fireEvent.change(screen.getByPlaceholderText('E-mail'), { target: { value: maria.email } });
    fireEvent.change(screen.getByPlaceholderText('Senha'), { target: { value: '123456' } });
    profile = maria;
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByText('Horários agendados');
    await settle();

    await act(async () => {
      api.defaults.adapter = async (config) => {
        throw new AxiosError('x', undefined, config, undefined, {
          status: 401, statusText: '', data: {}, headers: {}, config,
        });
      };
      await api.get('/appointments/me').catch(() => undefined);
    });

    expect(toasts().join()).toContain('Sessão encerrada');
    pending.resolve({ status: 204 });
    await settle();
  });
});

it('o aviso fica fixo na tela e a área vazia não bloqueia cliques', async () => {
  deletion = () => ({ status: 500 });
  await renderAt();
  await open();
  await send();

  const toast = screen.getByTestId('toast');
  const container = getComputedStyle(toast.parentElement as HTMLElement);
  expect(container.position).toBe('fixed');
  expect(Number(container.zIndex)).toBeGreaterThan(10);
  expect(container.pointerEvents).toBe('none');
  expect(getComputedStyle(toast).pointerEvents).toBe('auto');
});

describe('excluir conta: outras abas e troca de conta', () => {
  const sendPending = async () => {
    const pending = deferred();
    deletion = () => pending.promise;
    const view = await renderAt();
    await open();
    await send();
    return { pending, view };
  };

  it('outra aba com outro usuário continua logada', async () => {
    const { pending } = await sendPending();
    store('outro', maria);

    pending.resolve({ status: 204 });
    await settle();

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBe('outro');
    expect(storedUser()).toEqual(maria);
  });

  it('mesmo usuário com token mais novo em outra aba: apaga a sessão salva', async () => {
    const { pending } = await sendPending();
    store('mais-novo', joao);

    pending.resolve({ status: 204 });
    await settle();

    expect(localStorage.length).toBe(0);
  });

  it('esta aba trocou de conta durante a espera: a nova sessão fica', async () => {
    const { pending, view } = await sendPending();

    fireEvent.click(view.container.querySelector('header a') as HTMLElement);
    await screen.findByText('Horários agendados');
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    await screen.findByText('Faça seu login');
    fireEvent.change(screen.getByPlaceholderText('E-mail'), { target: { value: maria.email } });
    fireEvent.change(screen.getByPlaceholderText('Senha'), { target: { value: '123456' } });
    profile = maria;
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByText('Horários agendados');

    pending.resolve({ status: 204 });
    await settle();

    expect(screen.getByText('Horários agendados')).toBeInTheDocument();
    expect(localStorage.getItem(TOKEN_KEY)).toBe('novo');
    expect(storedUser()).toEqual(maria);
  });
});

it('aviso do cliente aponta onde ficam o perfil e a exclusão', async () => {
  profile = { ...joao, is_provider: false };
  await renderAt('/dashboard');

  expect(
    await screen.findByText('Para ver seu perfil ou excluir sua conta, clique no seu nome, no topo.'),
  ).toBeInTheDocument();
});
