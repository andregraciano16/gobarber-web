import { useCallback } from 'react';
import type { ChangeEvent } from 'react';
import { FiUser, FiMail, FiLock, FiCamera, FiArrowLeft } from 'react-icons/fi';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useNavigate, Link } from 'react-router-dom';

import Input from '../../components/Input';
import Button from '../../components/Button';
import api from '../../services/api';
import { useToast } from '../../hooks/toast';

import { Container, Content, AvatarInput } from './styles';
import { useAuth } from '../../hooks/auth';

import { schema } from './schema';

type ProfileFormData = z.infer<typeof schema>;

const Profile = () => {

  const { addToast } = useToast();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();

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

  const handleSubmit = useCallback(async (data: ProfileFormData) => {
    try {
      const { name, email, old_password, password, password_confirmation} = data;

      const formData = Object.assign({
        name,
        email,
      }, old_password ? {
        oldPassword: old_password,
        password,
        passwordConfirmation: password_confirmation,
      } : {});

      const response  = await api.put('/profile', formData);
      updateUser(response.data);

      addToast({
        type: 'success',
        title: 'Perfil atualizado!',
        description: 'Suas informações de perfil foram atualizadas com sucesso!'
      });
      navigate('/dashboard');

    } catch {
      addToast({
        type: 'error',
        title: 'Erro na atualização',
        description: 'Ocorreu um erro ao atualizar perfil, tente novamente'
      });
    }
  }, [addToast, navigate, updateUser]);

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
              <img src={user.avatar_url} alt={user.name}/>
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

      </Content>

    </Container>
  );
}

export default Profile;
