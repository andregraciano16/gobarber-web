import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import AppProvider from '../hooks';
import Routes from '../routes';

describe('rotas', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('rota privada sem usuário redireciona para "/"', async () => {
    render(
      <AppProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes />
        </MemoryRouter>
      </AppProvider>,
    );

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
  });

  it('rota desconhecida redireciona para "/"', async () => {
    render(
      <AppProvider>
        <MemoryRouter initialEntries={['/nao-existe']}>
          <Routes />
        </MemoryRouter>
      </AppProvider>,
    );

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
  });
});
