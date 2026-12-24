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

interface Reply {
  status: number;
  data?: unknown;
}
type Handler = (config: InternalAxiosRequestConfig) => Reply | Promise<Reply>;

const originalAdapter = api.defaults.adapter;

let requests: InternalAxiosRequestConfig[] = [];
let notifications: Handler;
let appointments: Handler;
let patch: Handler;
let visibility: DocumentVisibilityState;

const GET = 'get /notifications';
const PATCH = 'patch /notifications/read';
const AGENDA = 'get /appointments/me';
const requestsTo = (route: string) =>
  requests.filter((config) => `${config.method} ${config.url}` === route);

const text = (id: string) => `Novo agendamento para 29/12/2026 às 09:00: Cliente ${id}`;

// Hoje = 22/12/2026, 10h.
const notice = (id: string, minutes = 5) => ({
  id,
  content: text(id),
  created_at: new Date(2026, 11, 22, 10, -minutes).toISOString(),
});
const list = (...ids: string[]): Handler => () => ({
  status: 200,
  data: ids.map((id) => notice(id)),
});
const booking = (name: string) => ({
  id: name,
  date: new Date(2026, 11, 22, 14).toISOString(),
  time: '14:00',
  user: { name, avatar_url: null },
});
const day = (name: string): Handler => () => ({ status: 200, data: [booking(name)] });
const fail = (status: number): Handler => () => ({ status });

const deferred = () => {
  let resolve: (reply: Reply) => void = () => undefined;
  const promise = new Promise<Reply>((r) => { resolve = r; });
  return { promise, resolve };
};

const settle = () => act(() => new Promise<void>((resolve) => { setTimeout(resolve, 20); }));
const advance = async (ms: number) => {
  await act(() => vi.advanceTimersByTimeAsync(ms));
  await settle();
};
const setVisibility = async (state: DocumentVisibilityState) => {
  visibility = state;
  fireEvent(document, new Event('visibilitychange'));
  await settle();
};

const renderDashboard = async (strict = false) => {
  const tree = (
    <AppProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes />
      </MemoryRouter>
    </AppProvider>
  );
  const view = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  await settle();
  return view;
};

const bell = () => screen.getByRole('button', { name: /^Avisos/ });
const queryBell = () => screen.queryByRole('button', { name: /^Avisos/ });
const panel = () => screen.getByRole('region', { name: 'Avisos' });
const queryPanel = () => screen.queryByRole('region', { name: 'Avisos' });
const markButtons = () => within(panel()).getAllByRole('button', { name: 'Marcar como lido' });
const markAll = () => screen.getByRole('button', { name: 'Marcar todos como lidos' });
const click = async (element: HTMLElement) => {
  await userEvent.click(element);
  await settle();
};
const toasts = () => screen.queryAllByTestId('toast');
const announcement = () => document.querySelector('header [role="status"]');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(2026, 11, 22, 10, 0));
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  requests = [];
  notifications = list('a', 'b');
  appointments = day('Ana');
  patch = () => ({ status: 204 });
  localStorage.setItem('@GoBarder:token', 'token');
  localStorage.setItem('@GoBarber:user', JSON.stringify({ id: '1', name: 'João', avatar_url: null }));

  api.defaults.adapter = async (config) => {
    requests.push(config);
    const handler = config.url === '/appointments/me'
      ? appointments
      // A conferência do perfil responde logo: a agenda espera por ela.
      : config.url === '/profile' ? () => ({ status: 200, data: { id: '1' } })
      : config.url === '/closed-days' ? () => ({ status: 200, data: [] })
      : config.method === 'patch' ? patch : notifications;
    const { status, data } = await handler(config);
    const response = { status, data, statusText: '', headers: {}, config };
    if (status >= 400) {
      throw new AxiosError('Request failed', undefined, config, undefined, response);
    }
    return response;
  };
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  api.defaults.adapter = originalAdapter;
  delete api.defaults.headers.authorization;
  localStorage.clear();
});

describe('sininho', () => {
  it.each([
    [[], 'Avisos, nenhum não lido', null],
    [['a'], 'Avisos, 1 não lido', '1'],
    [['1', '2', '3', '4', '5', '6', '7', '8', '9'], 'Avisos, 9 não lidos', '9'],
    [['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], 'Avisos, 10 não lidos', '9+'],
  ])('com %j: nome "%s" e selo %j', async (ids, name, badge) => {
    notifications = list(...ids);
    await renderDashboard();

    expect(bell()).toHaveAccessibleName(name);
    expect(bell().textContent).toBe(badge ?? '');
  });

  it('abre o painel com texto e tempo; vazio tem mensagem própria', async () => {
    await renderDashboard();
    expect(bell()).toHaveAttribute('aria-expanded', 'false');

    await click(bell());

    expect(bell()).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel()).getByText(text('a'))).toBeInTheDocument();
    expect(within(panel()).getAllByText('há 5 minutos')).toHaveLength(2);
    expect(markButtons()).toHaveLength(2);
    await click(bell());
    expect(queryPanel()).not.toBeInTheDocument();
  });

  it('mostra "Nenhum aviso novo"', async () => {
    notifications = list();
    await renderDashboard();
    await click(bell());

    expect(screen.getByText('Nenhum aviso novo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Marcar/ })).not.toBeInTheDocument();
  });

  it('fecha com Esc devolvendo o foco, e com clique fora', async () => {
    await renderDashboard();

    bell().focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.tab();
    expect(markAll()).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(queryPanel()).not.toBeInTheDocument();
    expect(bell()).toHaveFocus();

    await click(bell());
    await click(within(panel()).getByText(text('a')));
    expect(queryPanel()).toBeInTheDocument();
    await click(screen.getByText('Horários agendados'));
    expect(queryPanel()).not.toBeInTheDocument();
  });

  it('API antiga (404) não mostra o sininho nem aviso', async () => {
    notifications = fail(404);
    await renderDashboard();

    expect(queryBell()).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(toasts()).toHaveLength(0);
  });

  it('404 depois de carregar esconde o sininho', async () => {
    await renderDashboard();
    expect(bell()).toBeInTheDocument();
    notifications = fail(404);
    await advance(60_000);

    expect(queryBell()).not.toBeInTheDocument();
    expect(toasts()).toHaveLength(0);
  });

  it.each([
    [49, 'Avisos, 49 não lidos'],
    [50, 'Avisos, 50 ou mais não lidos'],
  ])('com %i avisos o nome é "%s"', async (count, name) => {
    notifications = list(...Array.from({ length: count }, (_, index) => String(index)));
    await renderDashboard();

    expect(bell()).toHaveAccessibleName(name);
  });

  it('Esc com o foco fora do painel fecha sem puxar o foco', async () => {
    await renderDashboard();
    await click(bell());
    const signOut = screen.getByRole('button', { name: 'Sair' });
    act(() => signOut.focus());
    await userEvent.keyboard('{Escape}');

    expect(queryPanel()).not.toBeInTheDocument();
    expect(signOut).toHaveFocus();
  });

  it.each([429, 500, 0])('falha %i na consulta é silenciosa e mantém a lista', async (status) => {
    await renderDashboard();
    notifications = status ? fail(status) : () => Promise.reject(new AxiosError('Network Error'));
    await advance(60_000);

    expect(requestsTo(GET)).toHaveLength(2);
    expect(bell()).toHaveAccessibleName('Avisos, 2 não lidos');
    expect(toasts()).toHaveLength(0);
  });
});

describe('consulta', () => {
  it('ao abrir, a cada 60 s visível, ao voltar para a aba; oculta não consulta', async () => {
    await renderDashboard();
    expect(requestsTo(GET)).toHaveLength(1);

    await advance(59_000);
    expect(requestsTo(GET)).toHaveLength(1);
    await advance(1_000);
    expect(requestsTo(GET)).toHaveLength(2);

    await setVisibility('hidden');
    await advance(180_000);
    expect(requestsTo(GET)).toHaveLength(2);

    await setVisibility('visible');
    expect(requestsTo(GET)).toHaveLength(3);
    await advance(60_000);
    expect(requestsTo(GET)).toHaveLength(4);
  });

  it('aberta com a aba oculta só consulta quando ela aparece', async () => {
    visibility = 'hidden';
    await renderDashboard();
    await advance(120_000);
    expect(requestsTo(GET)).toHaveLength(0);

    await setVisibility('visible');
    expect(requestsTo(GET)).toHaveLength(1);
  });

  it('não sobrepõe consultas', async () => {
    notifications = () => deferred().promise;
    await renderDashboard();
    await advance(120_000);
    await setVisibility('visible');

    expect(requestsTo(GET)).toHaveLength(1);
  });

  it('ao desmontar aborta a requisição e remove timer e listener', async () => {
    notifications = () => deferred().promise;
    const { unmount } = await renderDashboard();
    unmount();

    expect(requestsTo(GET)[0].signal?.aborted).toBe(true);
    await advance(120_000);
    await setVisibility('visible');
    expect(requestsTo(GET)).toHaveLength(1);
  });

  it('funciona em StrictMode com um intervalo só', async () => {
    await renderDashboard(true);
    const before = requestsTo(GET).length;
    await advance(60_000);

    expect(requestsTo(GET)).toHaveLength(before + 1);
    expect(bell()).toHaveAccessibleName('Avisos, 2 não lidos');
  });
});

describe('aviso inédito', () => {
  it('a primeira carga não recarrega nem anuncia; só id nunca visto recarrega', async () => {
    await renderDashboard();
    expect(requestsTo(AGENDA)).toHaveLength(1);
    expect(announcement()).toHaveTextContent('');

    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(1);

    notifications = list('c', 'a', 'b');
    appointments = day('Bia');
    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(2);
    expect(announcement()).toHaveTextContent(`Novo aviso: ${text('c')}`);
    expect(screen.getAllByText('Bia').length).toBeGreaterThan(0);

    notifications = list('b');
    await advance(60_000);
    notifications = list('c', 'b');
    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(2);
  });

  it('anuncia a quantidade quando chegam vários', async () => {
    notifications = list();
    await renderDashboard();
    notifications = list('a', 'b');
    await advance(60_000);

    expect(announcement()).toHaveTextContent('2 novos avisos');
    expect(requestsTo(AGENDA)).toHaveLength(2);
  });

  it.each([429, 500])('recarga automática com %i mantém a agenda sem toast', async (status) => {
    await renderDashboard();
    notifications = list('c');
    appointments = fail(status);
    await advance(60_000);

    expect(requestsTo(AGENDA)).toHaveLength(2);
    expect(screen.getAllByText('Ana').length).toBeGreaterThan(0);
    expect(toasts()).toHaveLength(0);
  });

  it('recarga do dia anterior não sobrepõe o dia escolhido depois', async () => {
    await renderDashboard();
    const reload = deferred();
    notifications = list('c');
    appointments = () => reload.promise;
    await advance(60_000);

    appointments = day('Caio');
    await click(screen.getByRole('button', { name: /23 de dezembro/ }));
    await act(async () => reload.resolve({ status: 200, data: [booking('Velho')] }));
    await settle();

    expect(screen.getByText('Caio')).toBeInTheDocument();
    expect(screen.queryByText('Velho')).not.toBeInTheDocument();
  });

  it('aviso durante a carga de outro dia: a falha continua avisando e limpando', async () => {
    await renderDashboard();
    appointments = () => deferred().promise;
    await click(screen.getByRole('button', { name: /23 de dezembro/ }));

    appointments = fail(500);
    notifications = list('c');
    await advance(60_000);

    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    expect(screen.getByText('Erro ao carregar agendamentos')).toBeInTheDocument();
  });
});

describe('agenda possivelmente velha', () => {
  it('aba aberta oculta: ao voltar, recarrega a agenda sem anunciar', async () => {
    visibility = 'hidden';
    await renderDashboard();
    appointments = day('Bia');
    await setVisibility('visible');

    expect(requestsTo(AGENDA)).toHaveLength(2);
    expect(screen.getAllByText('Bia').length).toBeGreaterThan(0);
    expect(announcement()).toHaveTextContent('');
  });

  it.each([500, 404, 0])('primeira consulta falha (%i): a seguinte recarrega sem anunciar', async (status) => {
    notifications = status ? fail(status) : () => Promise.reject(new AxiosError('Network Error'));
    await renderDashboard();
    notifications = list('a');
    await advance(60_000);

    expect(requestsTo(AGENDA)).toHaveLength(2);
    expect(announcement()).toHaveTextContent('');
  });

  it('sem avisos, a espera não recarrega', async () => {
    visibility = 'hidden';
    notifications = list();
    await renderDashboard();
    await setVisibility('visible');

    expect(requestsTo(AGENDA)).toHaveLength(1);
  });

  it.each([false, true])('abertura normal (StrictMode %s) não duplica o GET da agenda', async (strict) => {
    await renderDashboard(strict);

    expect(requestsTo(AGENDA)).toHaveLength(strict ? 2 : 1);
  });

  it('recarga silenciosa que falha é repetida na próxima consulta com sucesso', async () => {
    await renderDashboard();
    notifications = list('c', 'a', 'b');
    appointments = fail(500);
    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(2);

    notifications = fail(500);
    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(2);

    notifications = list('c', 'a', 'b');
    appointments = day('Bia');
    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(3);
    expect(screen.getAllByText('Bia').length).toBeGreaterThan(0);
    expect(toasts()).toHaveLength(0);

    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(3);
  });

  it('trocar o dia zera a pendência', async () => {
    await renderDashboard();
    notifications = list('c');
    appointments = fail(500);
    await advance(60_000);

    appointments = day('Caio');
    await click(screen.getByRole('button', { name: /23 de dezembro/ }));
    await advance(60_000);

    expect(requestsTo(AGENDA)).toHaveLength(3);
  });

  it('aviso mais antigo que o mais recente conhecido não é inédito; empate é', async () => {
    const at = (entries: [string, number][]): Handler => () => ({
      status: 200,
      data: entries.map(([id, minutes]) => notice(id, minutes)),
    });
    notifications = at([['a', 5], ['b', 10]]);
    await renderDashboard();

    notifications = at([['b', 10], ['antigo', 20]]);
    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(1);
    expect(announcement()).toHaveTextContent('');

    notifications = at([['empate', 5], ['b', 10]]);
    await advance(60_000);
    expect(requestsTo(AGENDA)).toHaveLength(2);
    expect(announcement()).toHaveTextContent(text('empate'));
  });
});

describe('marcar como lido', () => {
  const sentIds = () => requestsTo(PATCH).map((config) => JSON.parse(config.data).ids);

  it('envia o id clicado, consulta após o 204 e passa o foco ao vizinho', async () => {
    await renderDashboard();
    await click(bell());
    notifications = list('b');
    await click(markButtons()[0]);

    expect(sentIds()).toEqual([['a']]);
    expect(requestsTo(GET)).toHaveLength(2);
    expect(screen.queryByText(text('a'))).not.toBeInTheDocument();
    expect(markButtons()[0]).toHaveFocus();

    notifications = list();
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(panel()).toHaveFocus();
    expect(screen.getByText('Nenhum aviso novo')).toBeInTheDocument();
  });

  it('o último da lista passa o foco ao anterior', async () => {
    await renderDashboard();
    await click(bell());
    notifications = list('a');
    await click(markButtons()[1]);

    expect(markButtons()[0]).toHaveFocus();
  });

  it('"todos" envia só os ids mostrados', async () => {
    await renderDashboard();
    await click(bell());
    notifications = list();
    await click(markAll());

    expect(sentIds()).toEqual([['a', 'b']]);
    expect(bell()).toHaveAccessibleName('Avisos, nenhum não lido');
    expect(panel()).toHaveFocus();
  });

  it('cancela a consulta em andamento: a resposta antiga não traz os avisos de volta', async () => {
    await renderDashboard();
    await click(bell());
    const old = deferred();
    notifications = () => old.promise;
    await advance(60_000);

    const sent = deferred();
    patch = () => sent.promise;
    await click(markAll());
    expect(requestsTo(GET)[1].signal?.aborted).toBe(true);

    // Com o PATCH pendente não há nova consulta.
    await advance(60_000);
    expect(requestsTo(GET)).toHaveLength(2);

    notifications = list();
    await act(async () => sent.resolve({ status: 204 }));
    await act(async () => old.resolve({ status: 200, data: [notice('a'), notice('b')] }));
    await settle();

    expect(requestsTo(GET)).toHaveLength(3);
    expect(screen.getByText('Nenhum aviso novo')).toBeInTheDocument();
  });

  it('impede envio duplo', async () => {
    await renderDashboard();
    await click(bell());
    patch = () => deferred().promise;
    await click(markButtons()[0]);
    await click(markButtons()[0]);
    await click(markAll());

    expect(requestsTo(PATCH)).toHaveLength(1);
    expect(markAll()).toHaveAttribute('aria-disabled', 'true');
  });

  it.each([429, 500])('falha %i mantém os avisos, mostra erro e permite repetir', async (status) => {
    await renderDashboard();
    await click(bell());
    patch = fail(status);
    await click(markAll());

    expect(markButtons()).toHaveLength(2);
    expect(screen.getByText('Erro ao marcar avisos')).toBeInTheDocument();
    await click(markAll());
    expect(requestsTo(PATCH)).toHaveLength(2);
  });

  it('401 só mostra o aviso de sessão', async () => {
    await renderDashboard();
    await click(bell());
    patch = fail(401);
    await click(markAll());

    expect(screen.getByText('Sessão encerrada')).toBeInTheDocument();
    expect(toasts()).toHaveLength(1);
  });

  it('401 com token substituído não duplica o toast', async () => {
    await renderDashboard();
    await click(bell());
    localStorage.setItem('@GoBarder:token', 'novo');
    patch = fail(401);
    await click(markAll());

    expect(screen.getByText('Sua sessão foi atualizada')).toBeInTheDocument();
    expect(toasts()).toHaveLength(1);
    expect(markButtons()).toHaveLength(2);
  });

  it('404 esconde o sininho sem aviso', async () => {
    await renderDashboard();
    await click(bell());
    patch = fail(404);
    await click(markAll());

    expect(queryBell()).not.toBeInTheDocument();
    expect(toasts()).toHaveLength(0);
  });
});

describe('calendário', () => {
  it('não consulta disponibilidade; futuro clicável, inclusive fim de semana, e passado não', async () => {
    await renderDashboard();

    expect(requests.some((config) => config.url?.includes('month-availability'))).toBe(false);
    expect(screen.getByRole('button', { name: /23 de dezembro/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /21 de dezembro/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /26 de dezembro/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /27 de dezembro/ })).toBeEnabled();
  });
});
