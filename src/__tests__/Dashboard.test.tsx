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

const appointment = (name: string, date: string, time?: string) => ({
  id: name,
  date,
  time,
  user: { name, avatar_url: 'http://localhost/avatar.png' },
});

const renderDashboard = async (appointments: ReturnType<typeof appointment>[]) => {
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
  await screen.findAllByText(appointments[0].user.name);
};

const section = (title: 'Manhã' | 'Tarde') =>
  within(screen.getByText(title, { selector: 'strong' }).parentElement as HTMLElement);
const nextAppointment = () =>
  within(screen.getByText('Agendamento a seguir').parentElement as HTMLElement);

describe('horários da agenda', () => {
  beforeEach(() => {
    // Só o relógio é falso; os timers seguem reais para o findBy.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 22, 10, 0));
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

  it('mostra o time da API, não a hora local', async () => {
    await renderDashboard([appointment('Ana', local(9), '14:37')]);

    expect(section('Tarde').getByText('14:37')).toBeInTheDocument();
    expect(screen.queryByText('09:00')).not.toBeInTheDocument();
  });

  it('separa 11:00 e 12:00 pelo time, mesmo com a hora local no outro período', async () => {
    await renderDashboard([
      appointment('Ana', local(15), '11:00'),
      appointment('Bia', local(9), '12:00'),
    ]);

    expect(section('Manhã').getByText('Ana')).toBeInTheDocument();
    expect(section('Manhã').getByText('11:00')).toBeInTheDocument();
    expect(section('Manhã').queryByText('Bia')).not.toBeInTheDocument();
    expect(section('Tarde').getByText('Bia')).toBeInTheDocument();
    expect(section('Tarde').getByText('12:00')).toBeInTheDocument();
    expect(section('Tarde').queryByText('Ana')).not.toBeInTheDocument();
  });

  it.each([undefined, '', '25:00', '9:30'])(
    'usa a hora local quando time é %j',
    async (time) => {
      await renderDashboard([
        appointment('Ana', local(9, 30), time),
        appointment('Bia', local(12, 15), time),
      ]);

      expect(section('Manhã').getByText('09:30')).toBeInTheDocument();
      expect(section('Tarde').getByText('12:15')).toBeInTheDocument();
    },
  );

  it('escolhe o próximo atendimento pelo instante e mostra o time dele', async () => {
    await renderDashboard([
      appointment('Ana', local(9), '23:00'),
      appointment('Bia', local(11), '08:00'),
    ]);

    expect(nextAppointment().getByText('Bia')).toBeInTheDocument();
    expect(nextAppointment().getByText('08:00')).toBeInTheDocument();
    expect(nextAppointment().queryByText('Ana')).not.toBeInTheDocument();
  });
});
