import { useCallback } from 'react';
import { FiLogIn, FiMail, FiLock } from 'react-icons/fi';

import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';

import { useAuth } from '../../hooks/auth';
import { useToast } from '../../hooks/toast';
import { rateLimitMessage } from '../../services/rateLimit';

import logoImg from '../../assets/logo.svg';

import Input from '../../components/Input';
import Button from '../../components/Button';

import { Container, Content, AnimationContainer, Background } from './styles';

const schema = z.object({
  email: z.string().min(1, 'E-mail obrigatório').email('Digite um e-mail válido'),
  password: z.string().min(1, 'Senha obrigatória'),
});

type SignInFormData = z.infer<typeof schema>;

function errorToast(error: unknown) {
  const rateLimit = rateLimitMessage(error);
  if (rateLimit) {
    return {
      title: 'Erro na autenticação',
      description: `${rateLimit} Se esqueceu a senha, redefina em "Esqueci minha senha".`,
    };
  }
  if (isAxiosError(error) && !error.response) {
    return {
      title: 'Erro na autenticação',
      description: 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    };
  }
  return {
    title: 'Erro na autenticação',
    description: 'Ocorreu um erro ao fazer login, cheque as credenciais',
  };
}

const SignIn = () => {

  const methods = useForm<SignInFormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const { signIn } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = useCallback(
    async (data: SignInFormData) => {
      try {
        await signIn({
          email: data.email,
          password: data.password
        });
        navigate('/dashboard');
      } catch (error) {
        addToast({
          type: 'error',
          ...errorToast(error),
        });
      }
  }, [ signIn, addToast, navigate ]);
  return (
    <Container>
      <Content>
        <AnimationContainer>
          <img src={logoImg} alt="GoBaber" />

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(handleSubmit)}>
              <h1>Faça seu login</h1>
              <p>Painel dos barbeiros: conta nova precisa ser liberada para usar.</p>

              <Input name="email" icon={FiMail} placeholder="E-mail" />

              <Input name="password" icon={FiLock} type="password" placeholder="Senha" />

              <Button type="submit">Entrar</Button>
              <Link to="/forgot-password">Esqueci minha senha</Link>
              <Link to="/privacidade">Política de Privacidade</Link>
            </form>
          </FormProvider>
          <Link to="/signup">
            <FiLogIn />
            Criar conta
          </Link>
        </AnimationContainer>
      </Content>

      <Background />
    </Container>
  );
};

export default SignIn;
