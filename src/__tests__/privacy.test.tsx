import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { privacy } from '../config/privacy';
import type { PrivacyFields } from '../config/privacy';
import { checkPrivacy, formatDate } from '../config/privacyCheck';
import AppProvider from '../hooks';
import ClientNotice from '../pages/Dashboard/ClientNotice';
import Routes from '../routes';
import api from '../services/api';

const EMPTY: PrivacyFields = {
  responsavel: '',
  documento: '',
  contato: '',
  hospedagem: '',
  pais: '',
  servicoEmail: '',
  paisEmail: '',
  prazoBackup: '',
  prazoLogs: '',
  vigencia: '',
};

const FILLED: PrivacyFields = {
  responsavel: 'Fulano de Teste',
  documento: 'Documento de teste',
  contato: 'privacidade@example.com',
  hospedagem: 'Hospedagem Teste',
  pais: 'Brasil',
  servicoEmail: 'Correio Teste',
  paisEmail: 'Portugal',
  prazoBackup: '7 dias',
  prazoLogs: '30 dias',
  vigencia: '2026-03-01',
};

const DRAFT = 'Rascunho: esta política ainda não está em vigor.';
const PAGES = ['/privacidade', '/excluir-conta'];
const original = { ...privacy };

const open = (path: string) =>
  render(
    <AppProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes />
      </MemoryRouter>
    </AppProvider>,
  );

const signIn = () => {
  const user = { id: '1', name: 'João', email: 'joao@example.com', avatar_url: null };
  localStorage.setItem('@GoBarder:token', 'token');
  localStorage.setItem('@GoBarber:user', JSON.stringify(user));
  vi.spyOn(api, 'get').mockResolvedValue({ data: user });
};

const headings = (level: number) =>
  screen.getAllByRole('heading', { level }).map((heading) => heading.textContent);

const policyLink = () => screen.getByRole('link', { name: 'Política de Privacidade' });

beforeEach(() => {
  localStorage.clear();
  // Os testes não dependem do que estiver preenchido no arquivo.
  Object.assign(privacy, EMPTY);
});

afterEach(() => {
  Object.assign(privacy, original);
  vi.restoreAllMocks();
});

describe('páginas públicas', () => {
  it.each([
    ['sem', () => {}],
    ['com', signIn],
  ])('abrem %s login, sem redirecionar', (_, prepare) => {
    prepare();

    const privacyPage = open('/privacidade');
    expect(headings(1)).toEqual(['Política de Privacidade do GoBarber']);
    expect(document.title).toBe('Política de Privacidade do GoBarber');
    privacyPage.unmount();

    open('/excluir-conta');
    expect(headings(1)).toEqual(['Excluir a conta do GoBarber']);
    expect(document.title).toBe('Excluir a conta do GoBarber');
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/');
  });

  it('mostram todas as seções', () => {
    const privacyPage = open('/privacidade');
    expect(headings(2)).toEqual([
      'Quem é o responsável',
      'Quais dados guardamos',
      'Para que usamos',
      'Quem pode ver',
      'Com quem compartilhamos',
      'Por quanto tempo guardamos',
      'O que fica no seu aparelho',
      'Seus direitos',
      'Exclusão da conta',
      'Menores de 18 anos',
      'Segurança',
      'Mudanças nesta política',
    ]);
    privacyPage.unmount();

    open('/excluir-conta');
    expect(headings(2)).toEqual([
      'Como excluir',
      'Não consegue entrar?',
      'O que é apagado',
      'O que fica',
    ]);
  });

  it('vão de uma à outra, voltando ao topo', async () => {
    const user = userEvent.setup();
    open('/privacidade');
    document.documentElement.scrollTop = 500;

    await user.click(screen.getByRole('link', { name: 'Excluir a conta' }));

    expect(headings(1)).toEqual(['Excluir a conta do GoBarber']);
    expect(document.documentElement.scrollTop).toBe(0);
    expect(screen.getByRole('link', { name: 'Ir para o meu perfil' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('link', { name: 'crie uma nova senha' })).toHaveAttribute('href', '/forgot-password');
  });

  it('manda o deslogado ao login ao pedir o perfil', async () => {
    const user = userEvent.setup();
    open('/excluir-conta');

    await user.click(screen.getByRole('link', { name: 'Ir para o meu perfil' }));

    expect(await screen.findByText('Faça seu login')).toBeInTheDocument();
  });

  it.each(PAGES)('marcam os campos vazios como rascunho (%s)', (path) => {
    privacy.contato = '   ';
    const { container } = open(path);

    expect(screen.getByRole('note')).toHaveTextContent(DRAFT);
    expect(container).toHaveTextContent('[A PREENCHER: e-mail de contato]');
    expect(container).toHaveTextContent('[A PREENCHER: prazo das cópias de segurança]');
    expect(container.textContent).not.toMatch(/\{\w*\}/);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it.each(PAGES)('mostram os valores preenchidos, sem rascunho (%s)', (path) => {
    Object.assign(privacy, FILLED);
    const { container } = open(path);

    expect(screen.queryByText(DRAFT)).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/A PREENCHER|\{\w*\}/);
    expect(container).toHaveTextContent('7 dias');
    expect(screen.getAllByRole('link', { name: FILLED.contato })[0]).toHaveAttribute(
      'href',
      `mailto:${FILLED.contato}`,
    );
    if (path === '/privacidade') {
      expect(container).toHaveTextContent('Vigente desde 01/03/2026.');
      expect(container).toHaveTextContent('Fulano de Teste (Documento de teste)');
      expect(container).toHaveTextContent('Hospedagem Teste, que guarda o sistema e os dados (país: Brasil).');
      expect(container).toHaveTextContent(/Correio Teste.*\(país: Portugal\)/);
    }
  });
});

describe('links para a política', () => {
  it.each(['/', '/signup'])('nas telas sem login (%s)', (path) => {
    open(path);
    expect(policyLink()).toHaveAttribute('href', '/privacidade');
  });

  it('no cadastro, com a frase e sem caixa de aceite', () => {
    const { container } = open('/signup');
    expect(container).toHaveTextContent('Saiba como usamos seus dados na Política de Privacidade.');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    // Em outra aba, para não perder o que foi digitado.
    expect(policyLink()).toHaveAttribute('target', '_blank');
  });

  it('no perfil, em outra aba', () => {
    signIn();
    open('/profile');
    expect(policyLink()).toHaveAttribute('href', '/privacidade');
    expect(policyLink()).toHaveAttribute('target', '_blank');
    expect(policyLink()).toHaveAttribute('rel', 'noopener');
  });

  it('no aviso ao cliente', () => {
    signIn();
    render(
      <AppProvider>
        <MemoryRouter>
          <ClientNotice />
        </MemoryRouter>
      </AppProvider>,
    );
    expect(policyLink()).toHaveAttribute('href', '/privacidade');
  });
});

describe('trava do build', () => {
  const published = { local: false, allowDraft: false };

  it('falha com API pública e campo vazio, listando os rótulos e o arquivo', () => {
    expect(() => checkPrivacy({ ...FILLED, contato: '', pais: '  ' }, published)).toThrow(
      /src\/config\/privacy\.ts\. Campos vazios: e-mail de contato, país da hospedagem\./,
    );
  });

  it.each([
    ['com API local', { local: true, allowDraft: false }],
    ['com a variável', { local: false, allowDraft: true }],
  ])('só avisa %s', (_, options) => {
    expect(checkPrivacy(EMPTY, options)).toEqual([expect.stringMatching(/rascunho: não publique/)]);
  });

  it('passa com tudo preenchido', () => {
    expect(checkPrivacy(FILLED, published)).toEqual([]);
  });

  it.each([
    ['contato', 'fulano', /e-mail de contato/],
    ['contato', 'a@b', /e-mail de contato/],
    ['vigencia', '01/03/2026', /data de vigência/],
    ['vigencia', '2026-02-30', /data de vigência/],
    ['vigencia', '2026-13-01', /data de vigência/],
  ] as const)('recusa %s inválido (%s), mesmo com a variável', (name, value, message) => {
    const fields = { ...FILLED, [name]: value };
    expect(() => checkPrivacy(fields, { local: false, allowDraft: true })).toThrow(message);
    expect(checkPrivacy(fields, { local: true, allowDraft: false })).toEqual([
      expect.stringMatching(message),
    ]);
  });

  it('formata a data sem depender do fuso', () => {
    expect(formatDate('2026-01-01')).toBe('01/01/2026');
  });
});
