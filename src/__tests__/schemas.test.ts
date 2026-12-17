import { schema as profileSchema } from '../pages/Profile/schema';
import { schema as resetSchema } from '../pages/ResetPassword/schema';

const profileBase = {
  name: 'João',
  email: 'joao@example.com',
  old_password: '',
  password: '',
  password_confirmation: '',
};

const issuePaths = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map(issue => issue.path.join('.')) ?? [];

describe('schema do Profile', () => {
  it('aceita apenas nome e e-mail', () => {
    expect(profileSchema.safeParse(profileBase).success).toBe(true);
  });

  it('nova senha sem a senha atual gera erro em old_password', () => {
    const result = profileSchema.safeParse({
      ...profileBase,
      password: '123456',
      password_confirmation: '123456',
    });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContain('old_password');
  });

  it('confirmação diferente gera erro em password_confirmation', () => {
    const result = profileSchema.safeParse({
      ...profileBase,
      old_password: 'antiga',
      password: '123456',
      password_confirmation: '654321',
    });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContain('password_confirmation');
  });

  it('aceita troca de senha completa', () => {
    const result = profileSchema.safeParse({
      ...profileBase,
      old_password: 'antiga',
      password: '123456',
      password_confirmation: '123456',
    });

    expect(result.success).toBe(true);
  });
});

describe('schema do ResetPassword', () => {
  it('confirmação diferente gera erro', () => {
    const result = resetSchema.safeParse({
      password: '123456',
      password_confirmation: 'outra',
    });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContain('password_confirmation');
  });

  it('senhas iguais são aceitas', () => {
    expect(
      resetSchema.safeParse({ password: '123456', password_confirmation: '123456' }).success,
    ).toBe(true);
  });
});
