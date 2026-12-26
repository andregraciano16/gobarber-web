import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { FiUser, FiMail, FiLock, FiCamera, FiArrowLeft } from 'react-icons/fi';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { useNavigate, Link } from 'react-router-dom';

import Input from '../../components/Input';
import Button from '../../components/Button';
import Avatar from '../../components/Avatar';
import api from '../../services/api';
import { useToast } from '../../hooks/toast';
import { rateLimitMessage } from '../../services/rateLimit';
import { isUnauthorized } from '../../services/unauthorized';

import { Container, Content, AvatarInput } from './styles';
import { useAuth } from '../../hooks/auth';

import DeleteAccountDialog from './DeleteAccountDialog';
import { createProfileSchema } from './schema';
import type { ProfileFormData } from './schema';

const GENERIC_ERROR = 'Ocorreu um erro ao atualizar perfil, tente novamente';

const API_ERRORS: Record<string, string> = {
  'Email already in use': 'Este e-mail já está em uso.',
  'Old password does not match': 'A senha atual está incorreta.',
  'You need to inform the old password to change the email':
    'Informe a senha atual para trocar o e-mail.',
};

function errorDescription(error: unknown): string {
  const rateLimit = rateLimitMessage(error);
  if (rateLimit) {
    return rateLimit;
  }
  if (isAxiosError(error) && error.response?.status === 400) {
    const message = (error.response.data as { message?: string } | undefined)?.message;
    if (message && API_ERRORS[message]) {
      return API_ERRORS[message];
    }
  }
  return GENERIC_ERROR;
}

const remoteProfileSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  email: z.string().email(),
});

const Profile = () => {

  const { addToast } = useToast();
  const navigate = useNavigate();
  const { user, updateUser, updateProfile } = useAuth();

  const [deleting, setDeleting] = useState(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const wasDeletingRef = useRef(false);

  // O foco só pode voltar depois que o modal sai da tela.
  useEffect(() => {
    if (wasDeletingRef.current && !deleting) {
      deleteButtonRef.current?.focus();
    }
    wasDeletingRef.current = deleting;
  }, [deleting]);

  // Usuário mais recente (o GET pode terminar depois de um upload de avatar).
  const userRef = useRef(user);
  const updateUserRef = useRef(updateUser);
  // Um envio do formulário já começou: respostas antigas do GET não valem mais.
  const submittedRef = useRef(false);
  // Evita um segundo envio enquanto o primeiro não termina.
  const savingRef = useRef(false);

  useEffect(() => {
    userRef.current = user;
    updateUserRef.current = updateUser;
  }, [user, updateUser]);

  const schema = useMemo(() => createProfileSchema(user.email), [user.email]);

  const methods = useForm<ProfileFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user.name,
      email: user.email,
      old_password: '',
      password: '',
      password_confirmation: '',
    },
  });

  const { reset } = methods;

  useEffect(() => {
    let active = true;

    api.get('/profile').then((response) => {
      if (!active || submittedRef.current) {
        return;
      }

      const parsed = remoteProfileSchema.safeParse(response.data);
      const current = userRef.current;

      if (!parsed.success || parsed.data.id !== current.id) {
        return;
      }

      const { name, email } = parsed.data;

      if (name !== current.name || email !== current.email) {
        // Só nome e e-mail: mantém o restante do usuário local.
        updateUserRef.current({ ...current, name, email });
      }

      // Sempre: o envio da foto pode já ter atualizado o usuário, mas não o formulário.
      reset(
        { name, email, old_password: '', password: '', password_confirmation: '' },
        { keepDirtyValues: true },
      );
    }).catch(() => {
      // Falha silenciosa: a tela segue com os dados locais.
    });

    return () => {
      active = false;
    };
  }, [reset]);

  const handleSubmit = useCallback(async (data: ProfileFormData) => {
    if (savingRef.current) {
      return;
    }
    savingRef.current = true;
    submittedRef.current = true;
    try {
      const { name, email, old_password, password, password_confirmation} = data;

      const formData: Record<string, string> = { name, email };

      if (old_password) {
        formData.oldPassword = old_password;
      }
      if (password) {
        formData.password = password;
        formData.passwordConfirmation = password_confirmation;
      }

      await updateProfile(formData);

      addToast({
        type: 'success',
        title: 'Perfil atualizado!',
        description: 'Suas informações de perfil foram atualizadas com sucesso!'
      });
      navigate('/dashboard');

    } catch (error) {
      if (isUnauthorized(error)) {
        return;
      }
      addToast({
        type: 'error',
        title: 'Erro na atualização',
        description: errorDescription(error)
      });
    } finally {
      savingRef.current = false;
    }
  }, [addToast, navigate, updateProfile]);

  const handleAvatarChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
         const data = new FormData();

         data.append('avatar', e.target.files[0]);

         api.patch('/users/avatar', data).then((response) => {
           updateUser(response.data);
           addToast({
             type: 'success',
             title: 'Avatar atualizado',
           });
         }).catch((error) => {
           // O 401 já foi avisado; os demais erros seguem como antes.
           if (!isUnauthorized(error)) {
             throw error;
           }
         });
      }
    },  [addToast, updateUser],
  );

  return (
    <Container>

        <header>
          <div>
            <Link to="/dashboard">
              <FiArrowLeft/>
            </Link>
          </div>
        </header>

      <Content>

          <FormProvider {...methods}>
          <form onSubmit={methods.handleSubmit(handleSubmit)}>

            <AvatarInput>
              <Avatar url={user.avatar_url} alt={user.name} />
              <label >
                <FiCamera/>
                <input type="file" id="avatar" onChange={handleAvatarChange}/>
              </label>
            </AvatarInput>

            <h1>Meu perfil</h1>

            <Input
              name="name"
              icon={FiUser}
              placeholder="Nome" />

            <Input
              name="email"
              icon={FiMail}
              placeholder="E-mail" />

            <Input
              containerStyle = {{ marginTop: 24}}
              name="old_password"
              icon={FiLock}
              type="password"
              placeholder="Senha Atual" />

            <Input
              name="password"
              icon={FiLock}
              type="password"
              placeholder="Nova Senha" />

            <Input
              name="password_confirmation"
              icon={FiLock}
              type="password"
              placeholder="Confirmar Senha" />

            <Button type="submit">Confirmar mudanças</Button>
          </form>
          </FormProvider>

          {/* Em outra aba: sair da tela descartaria o que foi digitado. */}
          <Link to="/privacidade" target="_blank" rel="noopener">
            Política de Privacidade
          </Link>

          <button type="button" ref={deleteButtonRef} onClick={() => setDeleting(true)}>
            Excluir minha conta
          </button>

      </Content>

      {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}

    </Container>
  );
}

export default Profile;
