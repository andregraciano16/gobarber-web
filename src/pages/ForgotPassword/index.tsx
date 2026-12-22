import { useCallback, useState } from 'react';
import { FiLogIn, FiMail } from 'react-icons/fi';

import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';

import { useToast } from '../../hooks/toast';

import logoImg from '../../assets/logo.svg';

import Input from '../../components/Input';
import Button from '../../components/Button';

import { Container, Content, AnimationContainer, Background } from './styles';
import api from '../../services/api';
import { rateLimitMessage } from '../../services/rateLimit';

const schema = z.object({
  email: z.string().min(1, 'E-mail obrigatório').email('Digite um e-mail válido'),
});

type ForgotPasswordFormData = z.infer<typeof schema>;

const ForgotPassword = () => {
  const [loading, setLoading] =  useState(false);

  const methods = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  const { addToast } = useToast();

  const handleSubmit = useCallback(
    async (data: ForgotPasswordFormData) => {
      try {
        setLoading(true);

        await api.post('/password/forgot', {
          email: data.email,
        });

        addToast({
          type: 'success',
          title: 'E-mail de recuperação de senha',
          description: 'Se o e-mail estiver cadastrado, enviaremos um link de recuperação'
        });
      } catch (error) {
        addToast({
          type: 'error',
          title: 'Erro na recuperação de senha',
          description: rateLimitMessage(error) ?? 'Ocorreu um erro ao fazer a recuperação de senha',
        });
      } finally {
        setLoading(false);
      }
  }, [addToast]);

  return (
    <Container>
      <Content>
        <AnimationContainer>
          <img src={logoImg} alt="GoBaber" />

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(handleSubmit)}>
              <h1>Recupere sua senha</h1>

              <Input name="email" icon={FiMail} placeholder="E-mail" />

              <Button loading={loading} type="submit">Recuperar</Button>
            </form>
          </FormProvider>
          <Link to="/">
            <FiLogIn />
            Voltar ao login
          </Link>
        </AnimationContainer>
      </Content>

      <Background />
    </Container>
  );
};

export default ForgotPassword;
