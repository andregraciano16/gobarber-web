import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Avatar from '../components/Avatar';

const URL_A = 'http://localhost/a.png';
const URL_B = 'http://localhost/b.png';

describe('Avatar', () => {
  it.each([null, undefined, ''])('com URL %j mostra o desenho com o nome', (url) => {
    const { container } = render(<Avatar url={url} alt="Ana" />);

    expect(screen.getByRole('img', { name: 'Ana' }).tagName).toBe('I');
    expect(container.querySelector('img')).toBeNull();
  });

  it('sem alt, o desenho fica escondido do leitor de tela', () => {
    const { container } = render(<Avatar />);

    expect(container.querySelector('i')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('troca a foto que falhou pelo desenho e tenta de novo quando a URL muda', () => {
    const { rerender } = render(<Avatar url={URL_A} alt="Ana" />);
    expect(screen.getByAltText('Ana')).toHaveAttribute('src', URL_A);

    fireEvent.error(screen.getByAltText('Ana'));
    expect(screen.getByRole('img', { name: 'Ana' }).tagName).toBe('I');

    rerender(<Avatar url={URL_B} alt="Ana" />);
    expect(screen.getByAltText('Ana')).toHaveAttribute('src', URL_B);

    rerender(<Avatar url={URL_A} alt="Ana" />);
    expect(screen.getByAltText('Ana').tagName).toBe('IMG');
  });
});
