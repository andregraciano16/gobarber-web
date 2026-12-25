# GoBarber web

Vite, React e styled-components. Publicada como site estático.

## Desenvolvimento

```sh
yarn install
yarn dev    # http://localhost:3000
yarn test
yarn lint
```

Sem `VITE_API_URL`, o dev e os testes usam `http://localhost:3333`.

## Variáveis

| Variável | Uso |
|---|---|
| `VITE_API_URL` | URL da API. Obrigatória no `build`, com `https`. |

O valor é gravado no build: para mudar de API, refaça o build. O `vite build` lê o ambiente,
`.env.production.local`, `.env.production`, `.env.local` e `.env`, nessa ordem de prioridade.

Na API:

- `APP_API_URL` precisa ter a mesma origem de `VITE_API_URL`, senão a CSP bloqueia as fotos.
- `APP_WEB_URL` é o endereço desta web, usado no link de redefinição de senha.

## Build

```sh
VITE_API_URL=https://api.example.com yarn build    # gera dist/
```

No PowerShell: `$env:VITE_API_URL = 'https://api.example.com'; yarn build`.

O build falha sem a variável, com URL inválida ou com `http` fora de `localhost`, `127.0.0.1`
e `[::1]`. Endereço local passa com aviso.

O `index.html` gerado leva uma Content-Security-Policy (`src/config/csp.ts`). Um novo serviço
externo (script, fonte, imagem, chamada) precisa entrar nela.

## Hospedagem

- Rota desconhecida (ex.: `/reset-password`, `/dashboard`) devolve `index.html` com status 200.
- Cabeçalhos:
  - `Content-Security-Policy: frame-ancestors 'none'` (não funciona em `<meta>`);
  - `X-Content-Type-Options: nosniff`;
  - `Strict-Transport-Security: max-age=31536000`;
  - `Cache-Control: public, max-age=31536000, immutable` somente em `/assets/*` (nomes com hash);
  - `Cache-Control: no-cache` no `index.html`, inclusive quando servido em outra rota.
- O link de redefinição leva o token na URL: restrinja o acesso aos logs do servidor.
