import { act, render, screen } from '@testing-library/react';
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
});
