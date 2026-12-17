import { z } from 'zod';

export const schema = z
  .object({
    password: z.string().min(1, 'Senha obrigatória'),
    password_confirmation: z.string(),
  })
  .refine(data => data.password_confirmation === data.password, {
    message: 'A senha informada é diferente',
    path: ['password_confirmation'],
  });
