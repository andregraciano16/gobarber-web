import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';

import { ToastProvider, useToast } from '../hooks/toast';

const AddToastOnMount = () => {
  const { addToast } = useToast();

  useEffect(() => {
    addToast({ type: 'success', title: 'Salvo!' });
  }, [addToast]);

  return null;
};

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('some após 3s', () => {
    render(
      <ToastProvider>
        <AddToastOnMount />
      </ToastProvider>,
    );

    expect(screen.getByText('Salvo!')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2900);
    });
    expect(screen.getByText('Salvo!')).toBeInTheDocument();

    // 3s de exibição + animação de saída
    act(() => {
      vi.advanceTimersByTime(100 + 300);
    });
    expect(screen.queryByText('Salvo!')).not.toBeInTheDocument();
  });

  it('repetido: um só na tela, com o tempo contado de novo', () => {
    const Repeat = () => {
      const { addToast } = useToast();
      return <button onClick={() => addToast({ type: 'error', title: 'Falhou' })}>repetir</button>;
    };
    render(<ToastProvider><Repeat /></ToastProvider>);

    fireEvent.click(screen.getByText('repetir'));
    act(() => { vi.advanceTimersByTime(2800); });
    fireEvent.click(screen.getByText('repetir'));
    expect(screen.getAllByText('Falhou')).toHaveLength(1);

    act(() => { vi.advanceTimersByTime(2900); });
    expect(screen.getAllByText('Falhou')).toHaveLength(1);

    act(() => { vi.advanceTimersByTime(100 + 300); });
    expect(screen.queryByText('Falhou')).not.toBeInTheDocument();
  });
});
