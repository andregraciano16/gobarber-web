/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

import { checkApiUrl } from './src/config/apiUrl.ts';
import { buildCsp } from './src/config/csp.ts';

// Só no build: o dev segue com a API local e sem CSP (o HMR usa script inline).
function productionGuard(): Plugin {
  let apiOrigin = '';

  return {
    name: 'gobarber:production-guard',
    apply: 'build',
    configResolved(config) {
      const { origin, warnings } = checkApiUrl(config.env.VITE_API_URL);
      apiOrigin = origin;
      warnings.forEach((warning) => config.logger.warn(warning));
    },
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCsp(apiOrigin) },
          // Antes de qualquer script ou estilo, senão eles escapam da política.
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig({
  plugins: [react(), productionGuard()],
  server: {
    port: 3000,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
    css: false,
    testTimeout: 20_000,
  },
});
