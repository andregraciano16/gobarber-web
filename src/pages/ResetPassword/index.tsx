import { useCallback, useRef } from 'react';
import { FiLock } from 'react-icons/fi';

import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { useToast } from '../../hooks/toast';

import logoImg from '../../assets/logo.svg';
import api from '../../services/api';

import Input from '../../components/Input';
import Button from '../../components/Button';

import { Container, Content, AnimationContainer, Background } from './styles';

import { schema } from './schema';

type ResetPasswordFormData = z.infer<typeof schema>;

const ResetPassword = () => {

  // Evita um segundo envio enquanto o primeiro não termina.
  const savingRef = useRef(false);

  const methods = useForm<ResetPasswordFormData>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', password_confirmation: '' },
  });

  const [searchParams] = useSearchParams();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = useCallback(
    async (data: ResetPasswordFormData) => {
      if (savingRef.current) {
        return;
      }
      savingRef.current = true;
      try {
        const { password, password_confirmation } = data;

        const token = searchParams.get('token');

        if(!token) {
          throw new Error();
        }
        await api.post('password/reset', {
          password,
          passwordConfirmation: password_confirmation,
          token
        })
        addToast({
          type: 'success',
          title: 'Senha alterada',
          description: 'Você já pode entrar no site ou no aplicativo.'
        });
        navigate('/')
      } catch {
        // Só o erro libera a trava: depois do sucesso a página está saindo.
        savingRef.current = false;
        addToast({
          type: 'error',
          title: 'Erro resetar senha',
          description: 'Ocorreu um erro ao resetar senha, tente novamente.'
        });
      }
  }, [ addToast, navigate, searchParams ]);
  return (
    <Container>
      <Content>
        <AnimationContainer>
          <img src={logoImg} alt="GoBaber" />

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(handleSubmit)}>
              <h1>Resetar Senha</h1>

              <Input name="password" icon={FiLock} type="password" placeholder="Nova senha" />

              <Input name="password_confirmation" icon={FiLock} type="password" placeholder="Confirmação da senha" />

              <Button type="submit">Alterar senha</Button>
            </form>
          </FormProvider>

        </AnimationContainer>
      </Content>

      <Background />
    </Container>
  );
};

export default ResetPassword;
