import { render, screen, within } from '@testing-library/react';
import type { InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import Dashboard from '../pages/Dashboard';
import api from '../services/api';

const originalAdapter = api.defaults.adapter;

// Data/hora no fuso de quem roda o teste (hoje = 22/12/2026).
const local = (hour: number, minute = 0) => new Date(2026, 11, 22, hour, minute).toISOString();

const CANCELED_AT = local(8);

interface Options {
  canceled_at?: string | null;
  removed?: boolean;
}

const appointment = (name: string, hour: number, { canceled_at, removed }: Options = {}) => ({
  id: name,
  date: local(hour),
  time: `${String(hour).padStart(2, '0')}:00`,
  canceled_at,
  user: removed ? null : { name, avatar_url: 'http://localhost/avatar.png' },
});

const renderDashboard = async (
  appointments: ReturnType<typeof appointment>[],
  loadedText: string,
) => {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
    status: 200,
    statusText: '',
    headers: {},
    config,
    data: config.url?.includes('appointments/me') ? appointments : [],
  });
  render(
    <AppProvider>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </AppProvider>,
  );
  await screen.findAllByText(loadedText);
};

const sectionElement = (title: 'Manhã' | 'Tarde') =>
  screen.getByText(title, { selector: 'strong' }).parentElement as HTMLElement;
const section = (title: 'Manhã' | 'Tarde') => within(sectionElement(title));
const nextAppointment = () =>
  within(screen.getByText('Agendamento a seguir').parentElement as HTMLElement);
const row = (name: string) =>
  section('Manhã').getByText(name).closest('div')!.parentElement as HTMLElement;

describe('agendamentos cancelados', () => {
  beforeEach(() => {
    // Só o relógio é falso; os timers seguem reais para o findBy.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 22, 7, 0));
    localStorage.setItem('@GoBarder:token', 'token');
    localStorage.setItem(
      '@GoBarber:user',
      JSON.stringify({ id: '1', name: 'João', avatar_url: 'http://localhost/avatar.png' }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    api.defaults.adapter = originalAdapter;
    delete api.defaults.headers.authorization;
    localStorage.clear();
  });

  it.each([undefined, null])('trata canceled_at %j como ativo', async (canceled_at) => {
    await renderDashboard([appointment('Ana', 9, { canceled_at })], 'Ana');

    expect(screen.queryByText(/^Cancelado/)).not.toBeInTheDocument();
    expect(section('Manhã').getByText('Ana').closest('s')).toBeNull();
    expect(nextAppointment().getByText('Ana')).toBeInTheDocument();
  });

  it('mostra o cancelado na seção certa, riscado e com etiqueta', async () => {
    await renderDashboard(
      [
        appointment('Ana', 9, { canceled_at: CANCELED_AT }),
        appointment('Bia', 14, { canceled_at: CANCELED_AT }),
      ],
      'Ana',
    );

    expect(section('Manhã').getByText('Ana').tagName).toBe('S');
    expect(section('Manhã').getByText('09:00').tagName).toBe('S');
    expect(section('Manhã').getByText('Cancelado pelo cliente').tagName).not.toBe('SPAN');
    expect(section('Tarde').getByText('Bia').tagName).toBe('S');
    expect(section('Tarde').getByText('14:00').tagName).toBe('S');
    expect(section('Tarde').getByText('Cancelado pelo cliente')).toBeInTheDocument();
    expect(row('Ana')).toHaveAttribute('data-canceled');
    expect(screen.getByText('Ana').closest('[aria-hidden="true"]')).toBeNull();
  });

  it('mostra cancelados e ativo no mesmo horário, uma linha cada', async () => {
    const errors = vi.spyOn(console, 'error');

    await renderDashboard(
      [
        appointment('Ana', 9, { canceled_at: CANCELED_AT }),
        appointment('Bia', 9, { canceled_at: CANCELED_AT }),
        appointment('Caio', 9),
      ],
      'Caio',
    );

    expect(section('Manhã').getAllByText('09:00')).toHaveLength(3);
    expect(section('Manhã').getAllByText('Cancelado pelo cliente')).toHaveLength(2);
    expect(row('Caio')).not.toHaveAttribute('data-canceled');
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('usa como próximo o ativo mais cedo, sem depender da ordem', async () => {
    await renderDashboard(
      [
        appointment('Caio', 15),
        appointment('Ana', 8, { canceled_at: CANCELED_AT }),
        appointment('Bia', 10),
      ],
      'Bia',
    );

    expect(nextAppointment().getByText('Bia')).toBeInTheDocument();
    expect(nextAppointment().queryByText('Ana')).not.toBeInTheDocument();
    expect(nextAppointment().queryByText('Caio')).not.toBeInTheDocument();
  });

  it('com só cancelados, não mostra o bloco nem a mensagem de período vazio', async () => {
    await renderDashboard([appointment('Ana', 9, { canceled_at: CANCELED_AT })], 'Ana');

    expect(screen.queryByText('Agendamento a seguir')).not.toBeInTheDocument();
    expect(
      section('Manhã').queryByText('Nenhum agendamento neste período'),
    ).not.toBeInTheDocument();
    expect(section('Tarde').getByText('Nenhum agendamento neste período')).toBeInTheDocument();
  });

  it('mostra "Cliente removido" com o avatar padrão, na lista e em "a seguir"', async () => {
    await renderDashboard([appointment('x', 9, { removed: true })], 'Cliente removido');

    expect(section('Manhã').getByText('Cliente removido')).toBeInTheDocument();
    expect(nextAppointment().getByText('Cliente removido')).toBeInTheDocument();
    expect(sectionElement('Manhã').querySelector('i[aria-hidden="true"] svg')).not.toBeNull();
    expect(sectionElement('Manhã').querySelector('img')).toBeNull();
  });

  it('mostra cliente removido em agendamento cancelado', async () => {
    await renderDashboard(
      [appointment('x', 14, { removed: true, canceled_at: CANCELED_AT })],
      'Cliente removido',
    );

    expect(section('Tarde').getByText('Cliente removido').tagName).toBe('S');
    expect(section('Tarde').getByText('Cancelado pelo cliente')).toBeInTheDocument();
  });

  it('mostra um nome de 100 caracteres inteiro', async () => {
    const name = 'N'.repeat(100);

    await renderDashboard([appointment(name, 9)], name);

    expect(section('Manhã').getByText(name)).toBeInTheDocument();
    expect(nextAppointment().getByText(name)).toBeInTheDocument();
  });
});
