import { z } from 'zod';

const REQUIRED = 'Campo obrigatório';

export const createProfileSchema = (currentEmail: string) =>
  z
    .object({
      name: z.string().min(1, 'Nome obrigatório').max(100, 'No máximo 100 caracteres'),
      email: z.string().min(1, 'E-mail obrigatório').email('Digite um e-mail válido'),
      old_password: z.string(),
      password: z.string(),
      password_confirmation: z.string(),
    })
    .superRefine((data, ctx) => {
      const emailChanged = data.email !== currentEmail;
      const newPasswordFilled = !!(data.password.length || data.password_confirmation.length);

      if (!data.old_password.length) {
        if (emailChanged) {
          ctx.addIssue({
            code: 'custom',
            message: 'Informe a senha atual para trocar o e-mail',
            path: ['old_password'],
          });
        } else if (newPasswordFilled) {
          ctx.addIssue({ code: 'custom', message: 'Senha atual obrigatória', path: ['old_password'] });
        }
      }

      // Senha atual sem troca de e-mail só faz sentido para trocar a senha.
      if (newPasswordFilled || (data.old_password.length && !emailChanged)) {
        if (!data.password.length) {
          ctx.addIssue({ code: 'custom', message: REQUIRED, path: ['password'] });
        }
        if (!data.password_confirmation.length) {
          ctx.addIssue({ code: 'custom', message: REQUIRED, path: ['password_confirmation'] });
        }
      }

      if (data.password_confirmation.length && data.password_confirmation !== data.password) {
        ctx.addIssue({
          code: 'custom',
          message: 'A senha informada é diferente',
          path: ['password_confirmation'],
        });
      }
    });

export type ProfileFormData = z.infer<ReturnType<typeof createProfileSchema>>;
