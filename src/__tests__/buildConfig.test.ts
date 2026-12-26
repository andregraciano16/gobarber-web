import { checkApiUrl, normalizeApiUrl } from '../config/apiUrl';
import { buildCsp } from '../config/csp';
import indexHtml from '../../index.html?raw';

describe('VITE_API_URL no build', () => {
  it.each([undefined, '', '   '])('exige a variável (%j)', (value) => {
    expect(() => checkApiUrl(value)).toThrow(/VITE_API_URL não definida.*\.env\.local/);
  });

  it.each([
    'api.example.com',
    'localhost:3333',
    '/api',
    'https:api.example.com',
    'ftp://api.example.com',
    'https://',
    'https://user:senha@api.example.com',
    'https://api.example.com?x=1',
    'https://api.example.com#x',
    "https://a.com;script-src.b",
  ])('recusa URL inválida (%s)', (value) => {
    expect(() => checkApiUrl(value)).toThrow(/VITE_API_URL inválida/);
  });

  it.each([
    'http://api.example.com',
    'http://192.168.0.10:3333',
    'http://localhost.example.com',
    'http://127.0.0.1.example.com',
  ])('recusa http fora da máquina local (%s)', (value) => {
    expect(() => checkApiUrl(value)).toThrow(/precisa usar https/);
  });

  it('aceita https sem avisos e devolve só a origem', () => {
    expect(checkApiUrl('https://api.example.com/v1/')).toEqual({
      origin: 'https://api.example.com',
      warnings: [],
    });
  });

  it.each(['http://localhost:3333', 'http://127.0.0.1:3333', 'https://localhost'])(
    'avisa sobre endereço local (%s)',
    (value) => {
      const { origin, warnings } = checkApiUrl(value);
      expect(origin).toBe(value);
      expect(warnings).toEqual([expect.stringMatching(/máquina local/)]);
    },
  );

  it('avisa que a CSP não aceita IPv6', () => {
    expect(checkApiUrl('http://[::1]:3333').warnings).toEqual([
      expect.stringMatching(/máquina local/),
      expect.stringMatching(/IPv6/),
    ]);
  });

  it('tira as barras do fim', () => {
    expect(normalizeApiUrl(' https://api.example.com// ')).toBe('https://api.example.com');
  });
});

describe('CSP', () => {
  const directives = Object.fromEntries(
    buildCsp('https://api.example.com')
      .split('; ')
      .map((directive) => {
        const [name, ...sources] = directive.split(' ');
        return [name, sources.join(' ')];
      }),
  );

  it('libera a API só para chamadas e imagens', () => {
    expect(directives['connect-src']).toBe("'self' https://api.example.com");
    expect(directives['img-src']).toBe("'self' https://api.example.com");
  });

  it('não permite script inline nem eval', () => {
    expect(directives['script-src']).toBe("'self'");
  });

  it('restringe o restante', () => {
    expect(directives['default-src']).toBe("'self'");
    expect(directives['object-src']).toBe("'none'");
    expect(directives['base-uri']).toBe("'self'");
    expect(directives['form-action']).toBe("'self'");
  });

  it('serve fontes e estilos sem terceiros', () => {
    expect(directives['font-src']).toBe("'self'");
    expect(directives['style-src']).toBe("'self' 'unsafe-inline'");
  });
});

describe('index.html', () => {
  it('não envia referrer, antes de carregar qualquer recurso', () => {
    const referrer = indexHtml.indexOf('<meta name="referrer" content="no-referrer"');
    expect(referrer).toBeGreaterThan(-1);
    expect(referrer).toBeLessThan(indexHtml.indexOf('<script'));
  });

  it('não carrega nada do Google', () => {
    expect(indexHtml).not.toMatch(/googleapis|gstatic|<link/);
  });
});
