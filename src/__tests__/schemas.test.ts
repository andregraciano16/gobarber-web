import { createProfileSchema } from '../pages/Profile/schema';
import { schema as resetSchema } from '../pages/ResetPassword/schema';

const profileSchema = createProfileSchema('joao@example.com');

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

  const changed = { ...profileBase, email: 'novo@example.com' };
  const messages = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
    result.error?.issues.map(i => `${i.path.join('.')}:${i.message}`) ?? [];

  it('e-mail trocado sem senha atual gera erro em old_password', () => {
    const result = profileSchema.safeParse(changed);
    expect(result.success).toBe(false);
    expect(messages(result)).toEqual([
      'old_password:Informe a senha atual para trocar o e-mail',
    ]);
  });

  it('e-mail trocado com senha atual e sem nova senha é válido', () => {
    expect(profileSchema.safeParse({ ...changed, old_password: 'antiga' }).success).toBe(true);
  });

  it('e-mail não trocado com senha atual exige nova senha e confirmação', () => {
    const result = profileSchema.safeParse({ ...profileBase, old_password: 'antiga' });
    expect(issuePaths(result)).toEqual(['password', 'password_confirmation']);
  });

  it('nova senha sem senha atual dá Senha atual obrigatória', () => {
    const result = profileSchema.safeParse({
      ...profileBase,
      password: '123456',
      password_confirmation: '123456',
    });
    expect(messages(result)).toContain('old_password:Senha atual obrigatória');
  });

  it('nova senha preenchida com confirmação vazia não passa (com e sem troca de e-mail)', () => {
    for (const base of [profileBase, changed]) {
      const result = profileSchema.safeParse({ ...base, old_password: 'antiga', password: '123456' });
      expect(result.success).toBe(false);
      expect(issuePaths(result)).toContain('password_confirmation');
    }
  });

  it('confirmação preenchida com nova senha vazia não passa (com e sem troca de e-mail)', () => {
    for (const base of [profileBase, changed]) {
      const result = profileSchema.safeParse({
        ...base,
        old_password: 'antiga',
        password_confirmation: '123456',
      });
      expect(result.success).toBe(false);
      expect(issuePaths(result)).toContain('password');
    }
  });

  it('troca de e-mail com nova senha divergente gera erro de confirmação', () => {
    const result = profileSchema.safeParse({
      ...changed,
      old_password: 'antiga',
      password: '123456',
      password_confirmation: 'outra',
    });
    expect(issuePaths(result)).toContain('password_confirmation');
  });

  it('troca de e-mail com troca de senha completa é válida', () => {
    expect(
      profileSchema.safeParse({
        ...changed,
        old_password: 'antiga',
        password: '123456',
        password_confirmation: '123456',
      }).success,
    ).toBe(true);
  });

  it('comparação de e-mail é exata (diferença de caixa conta como troca)', () => {
    const result = profileSchema.safeParse({ ...profileBase, email: 'Joao@example.com' });
    expect(issuePaths(result)).toContain('old_password');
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
