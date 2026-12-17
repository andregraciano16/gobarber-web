import { z } from 'zod';

const REQUIRED = 'Campo obrigatório';

export const schema = z
  .object({
    name: z.string().min(1, 'Nome obrigatório'),
    email: z.string().min(1, 'E-mail obrigatório').email('Digite um e-mail válido'),
    old_password: z.string(),
    password: z.string(),
    password_confirmation: z.string(),
  })
  .superRefine((data, ctx) => {
    if (
      !data.old_password.length &&
      (data.password.length || data.password_confirmation.length)
    ) {
      ctx.addIssue({ code: 'custom', message: 'Senha atual obrigatória', path: ['old_password'] });
    }
    if (data.old_password.length) {
      if (!data.password.length) {
        ctx.addIssue({ code: 'custom', message: REQUIRED, path: ['password'] });
      }
      if (!data.password_confirmation.length) {
        ctx.addIssue({ code: 'custom', message: REQUIRED, path: ['password_confirmation'] });
      }
    }
    if (
      data.password_confirmation.length &&
      data.password_confirmation !== data.password
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'A senha informada é diferente',
        path: ['password_confirmation'],
      });
    }
  });
