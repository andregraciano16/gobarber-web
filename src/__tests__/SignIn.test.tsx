import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import AppProvider from '../hooks';
import SignIn from '../pages/SignIn';

describe('SignIn', () => {
  it('mostra erro de validação com e-mail inválido', async () => {
    const user = userEvent.setup();

    render(
      <AppProvider>
        <MemoryRouter>
          <SignIn />
        </MemoryRouter>
      </AppProvider>,
    );

    await user.type(screen.getByPlaceholderText('E-mail'), 'email-invalido');
    await user.type(screen.getByPlaceholderText('Senha'), '123456');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Digite um e-mail válido')).toBeInTheDocument();
  });
});
