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
type Handler = (config: InternalAxiosRequestConfig) => Reply | Promise<Reply>;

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
const byMe = (name: string, hour: number, extra: object = {}) =>
  appointment(name, hour, { canceled_at: local(6), canceled_by_provider: true, ...extra });

let requests: InternalAxiosRequestConfig[] = [];
let notices: unknown[];
let agenda: Handler;
let closedDays: Handler;
let action: Handler;

const serve = (...list: ReturnType<typeof appointment>[]) => {
  agenda = () => ({ status: 200, data: list });
};
const closed = (...days: string[]) => {
  closedDays = () => ({ status: 200, data: days });
};
const sent = () =>
  requests
    .filter((config) => config.method !== 'get')
    .map((config) => `${config.method} ${config.url}`);
const gets = (url: string) => requests.filter((config) => config.url === url);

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
  render(
    <AppProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        {routes ? <Routes /> : <Dashboard />}
      </MemoryRouter>
    </AppProvider>,
  );
  await settle();
};

const pickDay = async (day: number) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`${day} de dezembro`) }));
  await settle();
};
const dayButton = () => screen.getByRole('button', { name: /^(Fechar|Reabrir) o dia$/ });
const queryDayButton = () => screen.queryByRole('button', { name: /^(Fechar|Reabrir) o dia$/ });
const releaseButtons = () => screen.queryAllByRole('button', { name: /^Liberar horário de/ });
const releaseButton = (name: string, hour = '09:00') =>
  screen.getByRole('button', { name: `Liberar horário de ${name} às ${hour}` });
const dialog = () => screen.getByRole('dialog');
const queryDialog = () => screen.queryByRole('dialog');
const inDialog = (name: string | RegExp) => within(dialog()).getByRole('button', { name });
const confirm = () => within(dialog()).getAllByRole('button')[1];
const indicator = () => screen.queryByText('Dia fechado');
const heading = () => screen.getByRole('heading', { name: 'Horários agendados' });
const row = (id: string) => document.querySelector(`[data-appointment-id="${id}"]`) as HTMLElement;
const toasts = () => screen.queryAllByTestId('toast').map((toast) => toast.textContent);
const bell = async () => {
  notices = [{ id: `n${requests.length}`, content: 'Aviso', created_at: new Date().toISOString() }];
  fireEvent(document, new Event('visibilitychange'));
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 22, 7, 0));
  localStorage.setItem('@GoBarder:token', 'token');
  localStorage.setItem('@GoBarber:user', JSON.stringify({ id: '1', name: 'João', avatar_url: null }));
  requests = [];
  notices = [];
  serve(appointment('Ana', 9), appointment('Bia', 14));
  closed();
  action = () => ({ status: 204 });

  api.defaults.adapter = async (config) => {
    requests.push(config);
    let handler: Handler = () => ({ status: 200, data: notices });
    if (config.method !== 'get') handler = action;
    else if (config.url === '/appointments/me') handler = agenda;
    else if (config.url === '/closed-days') handler = closedDays;
    const reply = await handler(config);
    const response = { status: reply.status, data: reply.data, statusText: '', headers: {}, config };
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

describe('botão do dia', () => {
  it('pede o mês e mostra "Fechar o dia" sem indicação', async () => {
    await renderDashboard();

    expect(gets('/closed-days')[0].params).toEqual({ year: 2026, month: 12 });
    expect(dayButton()).toHaveTextContent('Fechar o dia');
    expect(indicator()).not.toBeInTheDocument();
  });

  it('em dia fechado mostra a indicação e "Reabrir o dia"', async () => {
    closed('2026-12-22');
    await renderDashboard();

    expect(dayButton()).toHaveTextContent('Reabrir o dia');
    expect(indicator()).toBeInTheDocument();
  });

  const query = async () => {
    // Consulta de avisos sem novidade: só recarrega se a tela estiver marcada como velha.
    fireEvent(document, new Event('visibilitychange'));
    await settle();
  };

  it.each([404, 500, 0])('falha %i: sem botão, sem aviso, agenda normal', async (status) => {
    closedDays = () => ({ status });
    serve(appointment('Ana', 9), byMe('Caio', 10));
    await renderDashboard();

    expect(queryDayButton()).not.toBeInTheDocument();
    expect(releaseButtons()).toHaveLength(0);
    expect(toasts()).toEqual([]);
    expect(row('Ana')).toBeInTheDocument();
    expect(within(row('Caio')).getByText('Horário bloqueado')).toBeInTheDocument();
  });

  it('404 não é tentado de novo', async () => {
    closedDays = () => ({ status: 404 });
    await renderDashboard();
    await query();
    await query();

    expect(gets('/closed-days')).toHaveLength(1);
  });

  it.each([500, 0])('falha %i é tentada de novo na próxima consulta', async (status) => {
    closedDays = () => ({ status });
    await renderDashboard();
    closed();
    await query();

    expect(gets('/closed-days')).toHaveLength(2);
    expect(dayButton()).toHaveTextContent('Fechar o dia');
  });

  it.each([
    [new Date(2027, 11, 22, 7), [], 'Fechar o dia'],
    [new Date(2027, 11, 23, 7), [], null],
    [new Date(2027, 11, 23, 7), ['2027-12-23'], 'Reabrir o dia'],
  ])('limite de um ano à frente (%#)', async (selected, days, label) => {
    // A tela abre no dia escolhido; o relógio volta para hoje em seguida.
    vi.setSystemTime(selected);
    closed(...days);
    await renderDashboard();
    vi.setSystemTime(new Date(2026, 11, 22, 7, 0));
    await bell();

    if (label) expect(dayButton()).toHaveTextContent(label);
    else expect(queryDayButton()).not.toBeInTheDocument();
  });

  it('não aparece em dia passado', async () => {
    await renderDashboard();
    vi.setSystemTime(new Date(2026, 11, 23, 7, 0));
    await bell();

    expect(queryDayButton()).not.toBeInTheDocument();
  });

  it('resposta atrasada de outro dia não vale', async () => {
    const late = deferred();
    closedDays = () => late.promise;
    await renderDashboard();
    closed();
    await pickDay(23);
    late.resolve({ status: 200, data: ['2026-12-22', '2026-12-23'] });
    await settle();

    expect(dayButton()).toHaveTextContent('Fechar o dia');
    expect(indicator()).not.toBeInTheDocument();
  });

  it('ao trocar o dia, não usa o estado do anterior enquanto carrega ou se falhar', async () => {
    closed('2026-12-22');
    await renderDashboard();
    closedDays = () => ({ status: 500 });
    await pickDay(23);

    expect(queryDayButton()).not.toBeInTheDocument();
    expect(indicator()).not.toBeInTheDocument();
    await pickDay(22);
    expect(queryDayButton()).not.toBeInTheDocument();
  });

  it('o estado é relido na recarga silenciosa e mantido se ela falhar', async () => {
    await renderDashboard();
    closed('2026-12-22');
    await bell();
    expect(indicator()).toBeInTheDocument();

    closedDays = () => ({ status: 500 });
    await bell();
    expect(dayButton()).toHaveTextContent('Reabrir o dia');
    expect(toasts()).toEqual([]);

    closed();
    await bell();
    expect(dayButton()).toHaveTextContent('Fechar o dia');
  });
});

describe('fechar o dia', () => {
  const open = async () => click(dayButton());

  it.each([
    [[appointment('Ana', 9), appointment('Bia', 14), byMe('Caio', 15)], '2 cortes que ainda não começaram serão cancelados. Agendamentos feitos até a confirmação também serão.'],
    [[appointment('Ana', 6), appointment('Bia', 14)], '1 corte que ainda não começou será cancelado. Agendamentos feitos até a confirmação também serão.'],
    [[], 'Não há cortes a começar neste dia na sua tela. Se alguém agendar até a confirmação, esse corte será cancelado.'],
  ])('a confirmação conta os cortes da tela (%#)', async (list, summary) => {
    serve(...list);
    await renderDashboard();
    await open();

    expect(within(dialog()).getByText('Dia 22 de dezembro, terça-feira')).toBeInTheDocument();
    expect(dialog()).toHaveAccessibleDescription(
      `${summary} O cliente só verá o cancelamento ao abrir o aplicativo: se for urgente, avise por outro meio. Reabrir o dia não devolve os cortes.`,
    );
  });

  it('sem a agenda carregada, não oferece fechar', async () => {
    agenda = () => ({ status: 500 });
    await renderDashboard();

    expect(queryDayButton()).not.toBeInTheDocument();
  });

  it('dia fechado pode ser reaberto mesmo sem a agenda', async () => {
    closed('2026-12-22');
    agenda = () => ({ status: 500 });
    await renderDashboard();

    expect(dayButton()).toHaveTextContent('Reabrir o dia');
  });

  it('Voltar não envia nada e devolve o foco', async () => {
    await renderDashboard();
    await open();
    await click(inDialog('Voltar'));

    expect(sent()).toEqual([]);
    expect(dayButton()).toHaveFocus();
  });

  it('manda um único PUT, trava o Esc e recarrega em silêncio', async () => {
    const reply = deferred();
    action = () => reply.promise;
    await renderDashboard();
    await open();
    await click(confirm());
    await click(confirm());

    expect(sent()).toEqual(['put /closed-days/2026-12-22']);
    expect(confirm()).toHaveTextContent('Fechando...');
    expect(fireEvent.keyDown(dialog(), { key: 'Escape' })).toBe(false);

    closed('2026-12-22');
    serve(byMe('Ana', 9, { slot_released: true }), byMe('Bia', 14, { slot_released: true }));
    reply.resolve({ status: 204 });
    await settle();

    expect(queryDialog()).not.toBeInTheDocument();
    expect(toasts()).toEqual(['Fechamento concluído']);
    expect(gets('/appointments/me')).toHaveLength(2);
    expect(gets('/closed-days')).toHaveLength(2);
    expect(indicator()).toBeInTheDocument();
    expect(dayButton()).toHaveFocus();
    expect(screen.queryByText('Horário bloqueado')).not.toBeInTheDocument();
    expect(releaseButtons()).toHaveLength(0);
  });

  it('se as recargas falharem, mostra fechado e os cortes cancelados', async () => {
    serve(appointment('Ana', 6), appointment('Bia', 14), byMe('Caio', 15));
    await renderDashboard();
    await open();
    agenda = () => ({ status: 500 });
    closedDays = () => ({ status: 500 });
    await click(confirm());

    expect(indicator()).toBeInTheDocument();
    expect(row('Bia')).toHaveAttribute('data-canceled');
    expect(row('Ana')).not.toHaveAttribute('data-canceled');
    expect(screen.queryByText('Horário bloqueado')).not.toBeInTheDocument();
    expect(releaseButtons()).toHaveLength(0);
  });

  it.each([
    [400, 'Só é possível fechar de hoje até um ano à frente'],
    [0, 'Não foi possível confirmar o fechamento, confira a agenda'],
  ])('status %i: avisa e relê; sem releitura, some o botão', async (status, message) => {
    action = () => ({ status });
    await renderDashboard();
    await open();
    closedDays = () => ({ status: 500 });
    await click(confirm());

    expect(toasts()).toEqual([`Erro ao fechar o dia${message}`]);
    expect(queryDayButton()).not.toBeInTheDocument();
    expect(indicator()).not.toBeInTheDocument();
    expect(heading()).toHaveFocus();
    expect(row('Bia')).not.toHaveAttribute('data-canceled');
    // A próxima consulta de avisos tenta de novo.
    closed();
    await bell();
    expect(dayButton()).toBeInTheDocument();
  });

  it('429 não recarrega e devolve o foco', async () => {
    action = () => ({ status: 429, data: { retryAfter: 60 } });
    await renderDashboard();
    await open();
    await click(confirm());

    expect(toasts()).toEqual(['Erro ao fechar o diaMuitas tentativas. Tente novamente em 1 minuto.']);
    expect(gets('/closed-days')).toHaveLength(1);
    expect(dayButton()).toHaveFocus();
  });

  it('401 fica só com o aviso de sessão', async () => {
    action = () => ({ status: 401 });
    await renderDashboard(true);
    await open();
    await click(confirm());

    expect(toasts()).toEqual(['Sessão encerradaFaça login novamente.']);
  });

  it('trocar de dia durante o envio não marca a outra agenda', async () => {
    const reply = deferred();
    action = () => reply.promise;
    await renderDashboard();
    await open();
    await click(confirm());
    serve(appointment('Edu', 9, { date: new Date(2026, 11, 23, 9).toISOString() }));
    await pickDay(23);
    reply.resolve({ status: 204 });
    await settle();

    expect(sent()).toEqual(['put /closed-days/2026-12-22']);
    expect(row('Edu')).not.toHaveAttribute('data-canceled');
    expect(indicator()).not.toBeInTheDocument();
    expect(dayButton()).toHaveTextContent('Fechar o dia');
    expect(heading()).toHaveFocus();
  });
});

describe('reabrir o dia', () => {
  it('confirma, manda DELETE e volta a mostrar o dia aberto', async () => {
    closed('2026-12-22');
    serve(byMe('Ana', 9, { slot_released: true }), byMe('Bia', 14));
    await renderDashboard();
    await click(dayButton());

    expect(dialog()).toHaveAccessibleDescription(
      'O dia volta a aceitar agendamentos. Os cortes cancelados não voltam, e os horários cancelados um a um seguem bloqueados.',
    );
    closed();
    await click(confirm());

    expect(sent()).toEqual(['delete /closed-days/2026-12-22']);
    expect(toasts()).toEqual(['Dia reaberto']);
    expect(indicator()).not.toBeInTheDocument();
    expect(dayButton()).toHaveFocus();
    expect(releaseButtons()).toHaveLength(1);
  });

  it('se as recargas falharem, só o cancelado um a um segue bloqueado', async () => {
    closed('2026-12-22');
    // Ana: cancelada pelo fechamento; Bia: uma a uma; Caio: lista anterior ao fechamento.
    serve(byMe('Ana', 9, { slot_released: true }), byMe('Bia', 14), appointment('Caio', 15));
    await renderDashboard();
    await click(dayButton());
    agenda = () => ({ status: 500 });
    closedDays = () => ({ status: 500 });
    await click(confirm());

    expect(dayButton()).toHaveTextContent('Fechar o dia');
    expect(within(row('Bia')).getByText('Horário bloqueado')).toBeInTheDocument();
    expect(within(row('Ana')).queryByText('Horário bloqueado')).not.toBeInTheDocument();
    expect(within(row('Caio')).getByText('Cancelado')).toBeInTheDocument();
    expect(within(row('Caio')).queryByText('Horário bloqueado')).not.toBeInTheDocument();
    expect(releaseButtons()).toHaveLength(1);
  });
});

describe('liberar horário', () => {
  it('só aparece no cancelado por você, futuro e preso', async () => {
    serve(
      byMe('Passado', 6),
      byMe('Livre', 10, { slot_released: true }),
      appointment('Cliente', 12, { canceled_at: local(6), canceled_by_provider: false }),
      byMe('Caio', 15),
    );
    await renderDashboard();

    expect(releaseButtons()).toHaveLength(1);
    expect(releaseButton('Caio', '15:00')).toHaveTextContent('Liberar');
    expect(within(row('Livre')).getByText('Cancelado por você')).toBeInTheDocument();
    expect(within(row('Livre')).queryByText('Horário bloqueado')).not.toBeInTheDocument();
    expect(within(row('Caio')).getByText('Horário bloqueado')).toBeInTheDocument();
  });

  it('em dia fechado não há Liberar nem bloqueio, e o ativo ainda pode ser cancelado', async () => {
    closed('2026-12-22');
    serve(byMe('Caio', 15), appointment('Ana', 9));
    await renderDashboard();

    expect(releaseButtons()).toHaveLength(0);
    expect(screen.queryByText('Horário bloqueado')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar agendamento de Ana às 09:00' })).toBeInTheDocument();
  });

  it('some quando o horário começa com a tela aberta', async () => {
    serve(byMe('Caio', 15, { date: new Date(2026, 11, 22, 7, 0, 0, 50).toISOString() }));
    await renderDashboard();
    vi.setSystemTime(new Date(2026, 11, 22, 7, 1));
    await act(() => new Promise<void>((resolve) => { setTimeout(resolve, 80); }));

    expect(releaseButtons()).toHaveLength(0);
  });

  it('confirma, manda um PATCH e o cartão fica liberado mesmo sem recarga', async () => {
    serve(byMe('Caio', 15));
    await renderDashboard();
    await click(releaseButton('Caio', '15:00'));

    expect(dialog()).toHaveAccessibleName('Liberar horário');
    expect(dialog()).toHaveAccessibleDescription(
      'Qualquer cliente, inclusive o mesmo, poderá agendar este horário.',
    );
    agenda = () => ({ status: 500 });
    await click(confirm());

    expect(sent()).toEqual(['patch /appointments/Caio/release']);
    expect(toasts()).toEqual(['Horário liberado']);
    expect(releaseButtons()).toHaveLength(0);
    expect(screen.queryByText('Horário bloqueado')).not.toBeInTheDocument();
    expect(row('Caio')).toHaveFocus();
  });

  it.each([
    [400, 'Este horário já começou ou o agendamento está ativo'],
    [404, 'Agendamento não encontrado'],
    [0, 'Não foi possível confirmar a liberação, confira a agenda'],
  ])('status %i: avisa e recarrega', async (status, message) => {
    action = () => ({ status });
    serve(byMe('Caio', 15));
    await renderDashboard();
    await click(releaseButton('Caio', '15:00'));
    await click(confirm());

    expect(toasts()).toEqual([`Erro ao liberar${message}`]);
    expect(gets('/appointments/me')).toHaveLength(2);
    expect(heading()).toHaveFocus();
  });

  it('trocar de dia durante o envio não altera a outra agenda', async () => {
    const reply = deferred();
    action = () => reply.promise;
    serve(byMe('Caio', 15));
    await renderDashboard();
    await click(releaseButton('Caio', '15:00'));
    await click(confirm());
    serve(byMe('Edu', 9, { date: new Date(2026, 11, 23, 9).toISOString() }));
    await pickDay(23);
    reply.resolve({ status: 204 });
    await settle();

    expect(sent()).toEqual(['patch /appointments/Caio/release']);
    expect(releaseButtons()).toHaveLength(1);
    expect(within(row('Edu')).getByText('Horário bloqueado')).toBeInTheDocument();
  });

  it('com a agenda do novo dia ainda carregando, a lista antiga não oferece Liberar', async () => {
    serve(byMe('Caio', 15));
    await renderDashboard();
    agenda = () => deferred().promise;
    await pickDay(23);

    expect(row('Caio')).toBeInTheDocument();
    expect(releaseButtons()).toHaveLength(0);
  });
});

describe('calendário', () => {
  it('permite escolher sábado e domingo e fechar o dia, sem conversão de fuso', async () => {
    await renderDashboard();
    await pickDay(26);
    await click(dayButton());
    await click(confirm());

    expect(sent()).toEqual(['put /closed-days/2026-12-26']);
    expect(screen.getByRole('button', { name: /27 de dezembro/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /21 de dezembro/ })).toBeDisabled();
  });
});
