import { Link } from 'react-router-dom';

import LegalPage, { Field } from '../../components/LegalPage';
import { ActionLink } from '../../components/LegalPage/styles';

const AccountDeletion = () => (
  <LegalPage title="Excluir a conta do GoBarber">
    <p>Você pode excluir a sua conta quando quiser, sem precisar do aplicativo.</p>

    <h2>Como excluir</h2>
    <ol>
      <li>Entre na sua conta.</li>
      <li>Abra o seu perfil.</li>
      <li>Escolha "Excluir minha conta" e confirme com a sua senha.</li>
    </ol>
    <ActionLink>
      <Link to="/profile">Ir para o meu perfil</Link>
    </ActionLink>
    <p>
      Esqueceu a senha? Se estiver conectado, saia da conta. Depois,{' '}
      <Link to="/forgot-password">crie uma nova senha</Link> e volte aqui.
    </p>

    <h2>Não consegue entrar?</h2>
    <p>
      Se você não tem mais acesso ao e-mail da conta, escreva para <Field name="contato" /> com o
      assunto "Excluir conta do GoBarber". Vamos confirmar que a conta é sua antes de excluir.
    </p>

    <h2>O que é apagado</h2>
    <ul>
      <li>Nome, e-mail, senha e foto.</li>
      <li>Avisos que você recebeu ou que foram gerados quando você agendou ou cancelou.</li>
      <li>Links de redefinição de senha e, para barbeiros, os dias fechados.</li>
    </ul>
    <p>
      Os agendamentos futuros são cancelados. O cancelamento aparece no aplicativo do cliente ou no
      painel do barbeiro; não enviamos e-mail.
    </p>

    <h2>O que fica</h2>
    <ul>
      <li>
        As datas dos agendamentos antigos e dos cancelados, sem o seu nome. A outra pessoa ainda
        pode lembrar de quem se tratava.
      </li>
      <li>
        O código da conta e as datas de criação, de alteração e de exclusão.
      </li>
      <li>Avisos sem o seu nome, como os dos cancelamentos causados pela exclusão.</li>
      <li>Cópias de segurança: <Field name="prazoBackup" />.</li>
      <li>
        Registros de acesso e de funcionamento, que podem ter IP, código da conta e, em caso de
        erro, nome e e-mail:{' '}
        <Field name="prazoLogs" />.
      </li>
      <li>E-mails que já enviamos a você e os registros do serviço que os enviou.</li>
    </ul>

    <p>A exclusão não pode ser desfeita.</p>
    <p>Mais detalhes na <Link to="/privacidade">Política de Privacidade</Link>.</p>
  </LegalPage>
);

export default AccountDeletion;
