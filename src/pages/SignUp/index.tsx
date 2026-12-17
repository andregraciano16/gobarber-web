import { useCallback } from 'react';
import { FiUser, FiMail, FiLock, FiArrowLeft } from 'react-icons/fi';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';

import logoImg from '../../assets/logo.svg';

import Input from '../../components/Input';
import Button from '../../components/Button';
import api from '../../services/api';
import { useToast } from '../../hooks/toast';

import { Container, Content, AnimationContainer, Background } from './styles';

const schema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  email: z.string().min(1, 'E-mail obrigatório').email('Digite um e-mail válido'),
  password: z.string().min(6, 'No minimo 6 dígitos'),
});

type SignUpFormData = z.infer<typeof schema>;

const SignUp = () => {

  const methods = useForm<SignUpFormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = useCallback(async (data: SignUpFormData) => {
    try {
      await api.post('/users', data);

      addToast({
        type: 'success',
        title: 'Cadastro realizado!',
        description: 'Você já pode fazer seu logon no GoBarber'
      });
      navigate('/');

    } catch {
      addToast({
        type: 'error',
        title: 'Erro no cadastro',
        description: 'Ocorreu um erro ao fazer cadastro, tente novamente'
      });
    }
  }, [addToast, navigate]);

  return (
    <Container>
      <Background />
      <Content>
        <AnimationContainer>
          <img src={logoImg} alt="GoBaber" />

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(handleSubmit)}>
              <h1>Faça seu Cadastro</h1>

              <Input
                name="name"
                icon={FiUser}
                placeholder="Nome" />

              <Input
                name="email"
                icon={FiMail}
                placeholder="E-mail" />

              <Input
                name="password"
                icon={FiLock}
                type="password"
                placeholder="Senha" />

              <Button type="submit">Cadastrar</Button>
            </form>
          </FormProvider>

          <Link to="/">
            <FiArrowLeft />
            Voltar para Logon
          </Link>
        </AnimationContainer>
      </Content>

    </Container>
  );
}

export default SignUp;
