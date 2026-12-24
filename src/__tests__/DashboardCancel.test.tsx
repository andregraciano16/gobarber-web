import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import Dashboard from '../pages/Dashboard';
import Routes from '../routes';
import api from '../services/api';

interface Reply {
  status: number;
  data?: unknown;
}

const originalAdapter = api.defaults.adapter;

// Data/hora no fuso de quem roda o teste (hoje = 22/12/2026).
const local = (hour: number, minute = 0) => new Date(2026, 11, 22, hour, minute).toISOString();

const appointment = (name: string, hour: number, extra: object = {}) => ({
  id: name,
  date: local(hour),
  time: `${String(hour).padStart(2, '0')}:00`,
  canceled_at: null as string | null,
  user: { name, avatar_url: null },
  ...extra,
});

let requests: InternalAxiosRequestConfig[] = [];
let notices: unknown[];
let agenda: () => Reply | Promise<Reply>;
let patch: () => Reply | Promise<Reply>;

const gets = () => requests.filter((config) => config.url === '/appointments/me');
const patches = () =>
  requests.filter((config) => config.method === 'patch' && config.url?.endsWith('/cancel'));
const serve = (...list: ReturnType<typeof appointment>[]) => {
  agenda = () => ({ status: 200, data: list });
};

const deferred = () => {
  let resolve: (reply: Reply) => void = () => undefined;
  const promise = new Promise<Reply>((r) => { resolve = r; });
  return { promise, resolve };
};

const settle = () => act(() => new Promise<void>((resolve) => { setTimeout(resolve, 20); }));
const click = async (element: HTMLElement) => {
  await userEvent.click(element);
  await settle();
};

const renderDashboard = async (routes = false) => {
  const view = render(
    <AppProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        {routes ? <Routes /> : <Dashboard />}
      </MemoryRouter>
    </AppProvider>,
  );
  await settle();
  return view;
};

const cancelButton = (name: string, hour = '09:00') =>
  screen.getByRole('button', { name: `Cancelar agendamento de ${name} às ${hour}` });
const queryCancelButtons = () => screen.queryAllByRole('button', { name: /^Cancelar agendamento de/ });
const dialog = () => screen.getByRole('dialog', { name: 'Cancelar agendamento' });
const queryDialog = () => screen.queryByRole('dialog');
const back = () => within(dialog()).getByRole('button', { name: 'Voltar' });
const confirm = () => within(dialog()).getByRole('button', { name: /^(Cancelar agendamento|Cancelando)/ });
const heading = () => screen.getByRole('heading', { name: 'Horários agendados' });
const row = (id: string) => document.querySelector(`[data-appointment-id="${id}"]`) as HTMLElement;
const toasts = () => screen.queryAllByTestId('toast').map((toast) => toast.textContent);

const open = async (name = 'Ana', hour = '09:00') => click(cancelButton(name, hour));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 22, 7, 0));
  localStorage.setItem('@GoBarder:token', 'token');
  localStorage.setItem('@GoBarber:user', JSON.stringify({ id: '1', name: 'João', avatar_url: null }));
  requests = [];
  notices = [];
  serve(appointment('Ana', 9), appointment('Bia', 14));
  patch = () => ({ status: 204 });

  api.defaults.adapter = async (config) => {
    requests.push(config);
    let reply: Reply = { status: 200, data: notices };
    if (config.url === '/appointments/me') reply = await agenda();
    else if (config.url?.endsWith('/cancel')) reply = await patch();
    const response = { ...reply, data: reply.data, statusText: '', headers: {}, config };
    if (reply.status === 0) throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    if (reply.status >= 400) {
      throw new AxiosError('Request failed', undefined, config, undefined, response);
    }
    return response;
  };
});

afterEach(() => {
  vi.useRealTimers();
  api.defaults.adapter = originalAdapter;
  delete api.defaults.headers.authorization;
  localStorage.clear();
});

describe('botão de cancelar', () => {
  it('só aparece em agendamento ativo que ainda não começou, e não no "a seguir"', async () => {
    vi.setSystemTime(new Date(2026, 11, 22, 10, 0));
    serve(
      appointment('Ana', 9),
      appointment('Eva', 10),
      appointment('Bia', 14),
      appointment('Caio', 15, { canceled_at: local(8) }),
    );
    await renderDashboard();

    expect(queryCancelButtons()).toHaveLength(1);
    expect(cancelButton('Bia', '14:00')).toHaveTextContent('Cancelar');
    const next = screen.getByText('Agendamento a seguir').parentElement as HTMLElement;
    expect(within(next).queryByRole('button')).not.toBeInTheDocument();
  });

  it('some quando o horário começa com a tela aberta', async () => {
    serve(
      appointment('Ana', 9, { date: new Date(2026, 11, 22, 7, 0, 0, 50).toISOString() }),
      appointment('Bia', 14),
    );
    await renderDashboard();
    const next = () =>
      within(screen.getByText('Agendamento a seguir').parentElement as HTMLElement);
    expect(next().getByText('Ana')).toBeInTheDocument();
    // O settle espera 20 ms reais; o relógio falso só anda à mão.
    vi.setSystemTime(new Date(2026, 11, 22, 7, 1));
    await act(() => new Promise<void>((resolve) => { setTimeout(resolve, 80); }));

    expect(queryCancelButtons()).toHaveLength(1);
    expect(cancelButton('Bia', '14:00')).toBeInTheDocument();
    expect(next().getByText('Bia')).toBeInTheDocument();
    expect(next().queryByText('Ana')).not.toBeInTheDocument();
  });
});

describe('confirmação', () => {
  it('mostra cliente, dia, time da API e o aviso', async () => {
    serve(appointment('Ana', 9, { time: '11:30' }));
    await renderDashboard();
    await open('Ana', '11:30');

    expect(within(dialog()).getByText('Ana')).toBeInTheDocument();
    expect(within(dialog()).getByText('Dia 22 de dezembro, terça-feira, às 11:30')).toBeInTheDocument();
    expect(dialog()).toHaveAccessibleDescription(
      'O horário fica bloqueado para novos agendamentos. O corte não volta, mas você pode liberar o horário depois. O cliente só verá o cancelamento ao abrir o aplicativo: se for urgente, avise por outro meio.',
    );
  });

  it.each(['Voltar', 'Esc'])('%s não envia nada e devolve o foco', async (how) => {
    await renderDashboard();
    await open();

    if (how === 'Voltar') await click(back());
    else {
      // O jsdom não transforma Esc no evento cancel do navegador.
      fireEvent(dialog(), new Event('cancel', { cancelable: true }));
      await settle();
    }

    expect(queryDialog()).not.toBeInTheDocument();
    expect(patches()).toHaveLength(0);
    expect(cancelButton('Ana')).toHaveFocus();
  });
});

describe('envio', () => {
  it('manda um único PATCH sem corpo, trava o diálogo e recarrega em silêncio', async () => {
    const reply = deferred();
    patch = () => reply.promise;
    await renderDashboard();
    await open();
    const button = confirm();
    act(() => {
      fireEvent.click(button);
      fireEvent.click(button);
    });
    await settle();
    await click(button);

    expect(patches()).toHaveLength(1);
    expect(patches()[0].url).toBe('/appointments/Ana/cancel');
    expect(patches()[0].data).toBeUndefined();
    expect(back()).toHaveAttribute('aria-disabled', 'true');
    expect(confirm()).toHaveAttribute('aria-disabled', 'true');
    expect(dialog()).toHaveAttribute('aria-busy', 'true');
    await click(back());
    const escape = new Event('cancel', { cancelable: true });
    act(() => { dialog().dispatchEvent(escape); });
    expect(escape.defaultPrevented).toBe(true);
    expect(fireEvent.keyDown(dialog(), { key: 'Escape' })).toBe(false);
    // Navegador que fecha mesmo assim: o diálogo reabre.
    act(() => {
      (dialog() as HTMLDialogElement).open = false;
      screen.getByRole('dialog', { hidden: true }).dispatchEvent(new Event('close'));
    });
    expect(dialog()).toBeInTheDocument();

    serve(
      appointment('Ana', 9, { canceled_at: local(7), canceled_by_provider: true }),
      appointment('Bia', 14),
    );
    reply.resolve({ status: 204 });
    await settle();

    expect(queryDialog()).not.toBeInTheDocument();
    expect(gets()).toHaveLength(2);
    expect(toasts()).toEqual(['Agendamento cancelado']);
    expect(within(row('Ana')).getByText('Cancelado por você')).toBeInTheDocument();
    expect(within(row('Ana')).getByText('Horário bloqueado')).toBeInTheDocument();
    expect(row('Ana')).toHaveFocus();
    expect(cancelButton('Bia', '14:00')).toBeInTheDocument();
  });

  it('com o cliente tendo cancelado antes, mostra "pelo cliente" sem falar em bloqueio', async () => {
    await renderDashboard();
    await open();
    serve(appointment('Ana', 9, { canceled_at: local(6), canceled_by_provider: false }));
    await click(confirm());

    expect(within(row('Ana')).getByText('Cancelado pelo cliente')).toBeInTheDocument();
    expect(screen.queryByText(/bloqueado/i)).not.toBeInTheDocument();
  });

  it('se a recarga falhar, o cartão não continua ativo e nada é limpo', async () => {
    await renderDashboard();
    await open();
    agenda = () => ({ status: 500 });
    await click(confirm());

    expect(row('Ana')).toHaveAttribute('data-canceled');
    expect(within(row('Ana')).getByText('Cancelado')).toBeInTheDocument();
    expect(queryCancelButtons()).toHaveLength(1);
    expect(toasts()).toEqual(['Agendamento cancelado']);
  });
});

describe('falhas', () => {
  it.each([
    [400, 'Este horário já começou e não pode mais ser cancelado'],
    [404, 'Agendamento não encontrado'],
    [0, 'Não foi possível confirmar o cancelamento, confira a agenda'],
    [500, 'Não foi possível confirmar o cancelamento, confira a agenda'],
  ])('status %i: avisa, fecha e recarrega', async (status, message) => {
    patch = () => ({ status });
    await renderDashboard();
    await open();
    await click(confirm());

    expect(queryDialog()).not.toBeInTheDocument();
    expect(toasts()).toEqual([`Erro ao cancelar${message}`]);
    expect(gets()).toHaveLength(2);
    expect(heading()).toHaveFocus();
    expect(row('Ana')).not.toHaveAttribute('data-canceled');
  });

  it('429 usa a mensagem de limite e devolve o foco sem recarregar', async () => {
    patch = () => ({ status: 429, data: { retryAfter: 120 } });
    await renderDashboard();
    await open();
    await click(confirm());

    expect(toasts()).toEqual(['Erro ao cancelarMuitas tentativas. Tente novamente em 2 minutos.']);
    expect(gets()).toHaveLength(1);
    expect(cancelButton('Ana')).toHaveFocus();
  });

  it('401 fica só com o aviso de sessão', async () => {
    patch = () => ({ status: 401 });
    await renderDashboard(true);
    await open();
    await click(confirm());

    expect(toasts()).toEqual(['Sessão encerradaFaça login novamente.']);
    expect(queryDialog()).not.toBeInTheDocument();
  });
});

describe('mudanças com o diálogo aberto', () => {
  it('trocar o dia com o diálogo aberto não troca o alvo', async () => {
    await renderDashboard();
    await open('Bia', '14:00');
    serve(appointment('Caio', 9));
    const nextDay = screen.getByRole('button', { name: /23 de dezembro/ });
    fireEvent.click(nextDay);
    await settle();

    expect(within(dialog()).getByText('Bia')).toBeInTheDocument();
    expect(within(dialog()).getByText(/^Dia 22 de dezembro/)).toBeInTheDocument();
    await click(confirm());

    expect(patches().map((config) => config.url)).toEqual(['/appointments/Bia/cancel']);
    expect(row('Caio')).not.toHaveAttribute('data-canceled');
    expect(heading()).toHaveFocus();
  });

  it('recarga do sininho que tira o item não fecha o diálogo nem troca o alvo', async () => {
    await renderDashboard();
    await open('Bia', '14:00');
    serve(appointment('Caio', 9));
    notices = [{ id: 'n', content: 'Aviso', created_at: new Date().toISOString() }];
    fireEvent(document, new Event('visibilitychange'));
    await settle();

    expect(gets()).toHaveLength(2);
    expect(row('Bia')).toBeNull();
    expect(within(dialog()).getByText('Bia')).toBeInTheDocument();
    await click(confirm());

    expect(patches().map((config) => config.url)).toEqual(['/appointments/Bia/cancel']);
    expect(row('Caio')).not.toHaveAttribute('data-canceled');
  });

  it('trocar o dia durante o envio não marca outro item', async () => {
    const reply = deferred();
    patch = () => reply.promise;
    await renderDashboard();
    await open();
    await click(confirm());
    serve(appointment('Caio', 9));
    fireEvent.click(screen.getByRole('button', { name: /23 de dezembro/ }));
    await settle();
    reply.resolve({ status: 204 });
    await settle();

    expect(patches()).toHaveLength(1);
    expect(row('Caio')).not.toHaveAttribute('data-canceled');
    expect(gets().at(-1)?.params).toEqual({ year: 2026, month: 12, day: 23 });
  });

  it('sair da tela durante o envio não quebra', async () => {
    const reply = deferred();
    patch = () => reply.promise;
    const errors = vi.spyOn(console, 'error');
    const view = await renderDashboard();
    await open();
    await click(confirm());
    view.unmount();
    reply.resolve({ status: 204 });
    await settle();

    expect(patches()).toHaveLength(1);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
