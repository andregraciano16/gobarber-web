import { useCallback, useRef, useState } from 'react';
import { FiUser, FiMail, FiLock, FiArrowLeft } from 'react-icons/fi';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';

import logoImg from '../../assets/logo.svg';

import Input from '../../components/Input';
import Button from '../../components/Button';
import api from '../../services/api';
import { useToast } from '../../hooks/toast';
import { rateLimitMessage } from '../../services/rateLimit';

import { Container, Content, AnimationContainer, Background } from './styles';

const schema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(100, 'No máximo 100 caracteres'),
  email: z.string().min(1, 'E-mail obrigatório').email('Digite um e-mail válido'),
  password: z.string().min(6, 'No minimo 6 dígitos'),
});

type SignUpFormData = z.infer<typeof schema>;

const GENERIC_ERROR = 'Ocorreu um erro ao fazer cadastro, tente novamente';

// Comparada com trim: a API devolve a mensagem com um espaço no fim.
const API_ERRORS: Record<string, string> = {
  'Email address already used.':
    'Este e-mail já tem cadastro. Entre na sua conta ou use Esqueci minha senha.',
};

function errorDescription(error: unknown): string {
  const rateLimit = rateLimitMessage(error);
  if (rateLimit) {
    return rateLimit;
  }
  if (isAxiosError(error) && error.response?.status === 400) {
    const message = (error.response.data as { message?: string } | undefined)?.message?.trim();
    if (message && API_ERRORS[message]) {
      return API_ERRORS[message];
    }
  }
  return GENERIC_ERROR;
}

const SignUp = () => {

  const [loading, setLoading] = useState(false);
  // Evita um segundo envio enquanto o primeiro não termina.
  const savingRef = useRef(false);

  const methods = useForm<SignUpFormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = useCallback(async (data: SignUpFormData) => {
    if (savingRef.current) {
      return;
    }
    savingRef.current = true;
    try {
      setLoading(true);

      await api.post('/users', data);

      addToast({
        type: 'success',
        title: 'Cadastro realizado!',
        description: 'Para usar o painel, peça a liberação da conta como barbeiro ao responsável pela barbearia.'
      });
      navigate('/');

    } catch (error) {
      addToast({
        type: 'error',
        title: 'Erro no cadastro',
        description: errorDescription(error)
      });
    } finally {
      savingRef.current = false;
      setLoading(false);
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
              <p>Para usar o painel, a conta nova precisa ser liberada como barbeiro.</p>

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

              <Button loading={loading} type="submit">Cadastrar</Button>
              <p className="privacy">
                Saiba como usamos seus dados na{' '}
                {/* Em outra aba: sair da tela descartaria o que foi digitado. */}
                <Link to="/privacidade" target="_blank" rel="noopener">Política de Privacidade</Link>.
              </p>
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
