import { z } from 'zod';

// A CSP proíbe eval: sem isto o zod testa `new Function` e gera violação no console.
// Precisa rodar antes de qualquer schema ser criado.
z.config({ jitless: true });
