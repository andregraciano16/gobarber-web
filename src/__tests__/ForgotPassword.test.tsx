import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AppProvider from '../hooks';
import ForgotPassword from '../pages/ForgotPassword';
import api from '../services/api';

const apiError = (status: number, data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    data,
    headers: {},
    config: {} as never,
  });

type User = ReturnType<typeof userEvent.setup>;

const fill = async () => {
  const user = userEvent.setup();

  render(
    <AppProvider>
      <MemoryRouter>
        <ForgotPassword />
      </MemoryRouter>
    </AppProvider>,
  );

  await user.type(screen.getByPlaceholderText('E-mail'), 'joao@example.com');

  return user;
};

const submit = async () => {
  const user = await fill();
  await user.click(screen.getByRole('button', { name: 'Recuperar' }));
};

describe('ForgotPassword', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sucesso não afirma que o e-mail foi enviado', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({});
    await submit();

    expect(
      await screen.findByText('Se o e-mail estiver cadastrado, enviaremos um link de recuperação'),
    ).toBeInTheDocument();
  });

  it.each([
    [429, { retryAfter: 30 }, 'Muitas tentativas. Tente novamente em 1 minuto.'],
    [429, {}, 'Muitas tentativas. Tente novamente mais tarde.'],
    [500, {}, 'Ocorreu um erro ao fazer a recuperação de senha'],
  ])('erro %i %j mostra o texto', async (status, data, expected) => {
    vi.spyOn(api, 'post').mockRejectedValue(apiError(status, data));
    await submit();

    expect(await screen.findByText(expected)).toBeInTheDocument();
  });

  it('depois de um erro o botão volta e um novo clique envia de novo', async () => {
    const post = vi
      .spyOn(api, 'post')
      .mockRejectedValueOnce(apiError(500, {}))
      .mockResolvedValue({});
    const user = await fill();

    await user.click(screen.getByRole('button', { name: 'Recuperar' }));
    await user.click(await screen.findByRole('button', { name: 'Recuperar' }));

    expect(
      await screen.findByText('Se o e-mail estiver cadastrado, enviaremos um link de recuperação'),
    ).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('com a API respondendo entre os dois cliques envia uma vez, e libera depois de 1 s', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({});
    const user = await fill();

    await user.click(screen.getByRole('button', { name: 'Recuperar' }));
    await screen.findByText('Se o e-mail estiver cadastrado, enviaremos um link de recuperação');
    await user.click(screen.getByRole('button', { name: 'Recuperar' }));

    expect(post).toHaveBeenCalledTimes(1);

    // Espera de verdade: os fake timers travariam o user-event.
    await act(() => new Promise((resolve) => setTimeout(resolve, 1100)));
    await user.click(screen.getByRole('button', { name: 'Recuperar' }));

    expect(post).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['clique duplo', (user: User) => user.dblClick(screen.getByRole('button', { name: 'Recuperar' }))],
    ['Enter duplo', (user: User) => user.keyboard('{Enter}{Enter}')],
  ])('%s envia uma única vez', async (_, send) => {
    let finish: (value: unknown) => void = () => {};
    const post = vi.spyOn(api, 'post').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = await fill();

    await send(user);

    expect(screen.getByRole('button', { name: 'Carregando ...' })).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);

    finish({});
    expect(await screen.findByRole('button', { name: 'Recuperar' })).toBeInTheDocument();
  });
});
