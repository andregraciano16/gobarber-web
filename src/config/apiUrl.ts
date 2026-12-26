export const DEFAULT_API_URL = 'http://localhost:3333';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

const HOW_TO_FIX =
  'Defina no ambiente do build ou em .env.production.local a URL pública da API ' +
  '(ex.: VITE_API_URL=https://api.example.com). O build também lê .env.local: ' +
  'um valor local lá é sobreposto por essas duas opções.';

export const normalizeApiUrl = (value: string | undefined) =>
  (value ?? '').trim().replace(/\/+$/, '');

export const isLocalUrl = (url: string) => LOCAL_HOSTS.includes(new URL(url).hostname);

// Regras do build de produção: lança erro quando a URL não pode ser publicada.
export function checkApiUrl(value: string | undefined): { origin: string; warnings: string[] } {
  const apiUrl = normalizeApiUrl(value);

  if (!apiUrl) {
    throw new Error(`VITE_API_URL não definida. ${HOW_TO_FIX}`);
  }

  let url: URL | undefined;
  try {
    url = new URL(apiUrl);
  } catch {
    url = undefined;
  }

  // O hostname vai para a CSP: caracteres como ";" abririam outra diretiva.
  if (
    !url ||
    !/^https?:\/\//i.test(apiUrl) ||
    !/^([a-z0-9.-]+|\[[0-9a-f:.]+\])$/.test(url.hostname) ||
    url.username ||
    url.password ||
    /[?#]/.test(apiUrl)
  ) {
    throw new Error(`VITE_API_URL inválida: "${apiUrl}". ${HOW_TO_FIX}`);
  }

  const local = LOCAL_HOSTS.includes(url.hostname);

  if (url.protocol === 'http:' && !local) {
    throw new Error(`VITE_API_URL precisa usar https fora da máquina local: "${apiUrl}". ${HOW_TO_FIX}`);
  }

  const warnings: string[] = [];

  if (local) {
    warnings.push(
      `VITE_API_URL aponta para a máquina local (${apiUrl}): este build não serve para publicação. ${HOW_TO_FIX}`,
    );
  }

  if (url.hostname.startsWith('[')) {
    warnings.push('A CSP não aceita endereço IPv6: o navegador vai bloquear a API. Use localhost ou um nome.');
  }

  return { origin: url.origin, warnings };
}
