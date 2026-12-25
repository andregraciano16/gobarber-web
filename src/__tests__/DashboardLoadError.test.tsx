import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import Dashboard from '../pages/Dashboard';
import api from '../services/api';

interface Reply {
  status: number;
  data?: unknown;
}

const originalAdapter = api.defaults.adapter;
const EMPTY = 'Nenhum agendamento neste período';
const FAILURE = 'Não foi possível carregar os agendamentos deste dia.';

const booking = (name: string, day = 22) => ({
  id: name,
  date: new Date(2026, 11, day, 9).toISOString(),
  time: '09:00',
  user: { name, avatar_url: null },
});

let agenda: () => Reply | Promise<Reply>;

const ok = (...names: string[]) => () => ({ status: 200, data: names.map((name) => booking(name)) });
const fail = (status: number, data?: unknown) => () => ({ status, data });

const deferred = () => {
  let resolve: (reply: Reply) => void = () => undefined;
  const promise = new Promise<Reply>((r) => { resolve = r; });
  return { promise, resolve };
};

const settle = () => act(() => new Promise<void>((resolve) => { setTimeout(resolve, 20); }));
const renderDashboard = async () => {
  render(
    <AppProvider>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </AppProvider>,
  );
  await settle();
};
const pickDay = async (day: number) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`${day} de dezembro`) }));
  await settle();
};
const click = async (element: HTMLElement) => {
  await userEvent.click(element);
  await settle();
};
const retryButton = () => screen.getByRole('button', { name: /^(Tentar de novo|Tentando...)$/ });
const queryRetry = () => screen.queryByRole('button', { name: /^(Tentar de novo|Tentando...)$/ });
const closeDay = () => screen.queryByRole('button', { name: 'Fechar o dia' });
const toasts = () => screen.queryAllByTestId('toast').map((toast) => toast.textContent);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 22, 7, 0));
  localStorage.setItem('@GoBarder:token', 'token');
  localStorage.setItem('@GoBarber:user', JSON.stringify({ id: '1', name: 'João', avatar_url: null }));
  agenda = ok('Ana');

  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const reply: Reply = config.url === '/appointments/me'
      ? await agenda()
      : { status: 200, data: [] };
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

describe('falha ao carregar a agenda do dia', () => {
  const generic = 'Não foi possível carregar os agendamentos do dia';
  const limited = 'Muitas tentativas. Tente novamente em 1 minuto.';

  it.each([
    [429, { retryAfter: 60 }, limited],
    [500, undefined, generic],
    [0, undefined, generic],
  ])('status %i: não afirma agenda vazia e oferece nova tentativa', async (status, data, description) => {
    agenda = fail(status, data);
    await renderDashboard();

    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(FAILURE);
    if (status === 429) expect(screen.getByRole('alert')).toHaveTextContent(limited);
    expect(retryButton()).toHaveTextContent('Tentar de novo');
    expect(closeDay()).not.toBeInTheDocument();
    expect(toasts()).toEqual([`Erro ao carregar agendamentos${description}`]);
  });

  it('tentar de novo com sucesso mostra a agenda, o botão do dia e leva o foco ao título', async () => {
    agenda = fail(500);
    await renderDashboard();
    const reply = deferred();
    agenda = () => reply.promise;
    await click(retryButton());

    expect(retryButton()).toHaveTextContent('Tentando...');
    expect(retryButton()).toHaveAttribute('aria-disabled', 'true');
    reply.resolve(ok('Ana')());
    await settle();

    expect(queryRetry()).not.toBeInTheDocument();
    expect(screen.getAllByText('Ana').length).toBeGreaterThan(0);
    expect(closeDay()).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Horários agendados' })).toHaveFocus();
  });

  it('nova falha mantém o botão com foco e não empilha avisos iguais', async () => {
    agenda = fail(429, { retryAfter: 60 });
    await renderDashboard();
    await click(retryButton());
    await click(retryButton());

    expect(retryButton()).toHaveTextContent('Tentar de novo');
    expect(retryButton()).toHaveFocus();
    expect(toasts()).toEqual([`Erro ao carregar agendamentos${limited}`]);
  });

  it('enquanto carrega, não afirma que está vazia', async () => {
    agenda = () => deferred().promise;
    await renderDashboard();

    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
    expect(screen.getAllByText('Carregando...')).toHaveLength(2);
    expect(closeDay()).not.toBeInTheDocument();
  });

  it('trocar de dia durante a falha não leva o erro nem a lista para o outro dia', async () => {
    agenda = fail(500);
    await renderDashboard();
    const reply = deferred();
    agenda = () => reply.promise;
    await pickDay(23);

    expect(queryRetry()).not.toBeInTheDocument();
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
    reply.resolve({ status: 200, data: [] });
    await settle();
    expect(screen.getAllByText(EMPTY)).toHaveLength(2);
    expect(closeDay()).toBeInTheDocument();
  });

  it('voltar ao dia que falhou não mostra o erro antigo enquanto carrega', async () => {
    agenda = fail(500);
    await renderDashboard();
    expect(screen.getByText(FAILURE)).toBeInTheDocument();

    const reply = deferred();
    agenda = () => reply.promise;
    await pickDay(23);
    await pickDay(22);
    expect(screen.queryByText(FAILURE)).not.toBeInTheDocument();
    expect(queryRetry()).not.toBeInTheDocument();
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();

    reply.resolve(ok('Ana')());
    await settle();
    expect(screen.getAllByText('Ana').length).toBeGreaterThan(0);
  });

  it('o dia novo que falha não mostra os dados do anterior', async () => {
    await renderDashboard();
    agenda = fail(500);
    await pickDay(23);

    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    expect(retryButton()).toBeInTheDocument();
    expect(closeDay()).not.toBeInTheDocument();
  });

  it.each([
    ['sucesso', ok('Velho')()],
    ['falha', { status: 500 }],
  ])('resposta atrasada (%s) da nova tentativa não afeta o outro dia', async (_, late) => {
    agenda = fail(500);
    await renderDashboard();
    const reply = deferred();
    agenda = () => reply.promise;
    await click(retryButton());
    agenda = () => ({ status: 200, data: [booking('Caio', 23)] });
    await pickDay(23);
    reply.resolve(late);
    await settle();

    expect(screen.getByText('Caio')).toBeInTheDocument();
    expect(screen.queryByText('Velho')).not.toBeInTheDocument();
    expect(queryRetry()).not.toBeInTheDocument();
  });
});
