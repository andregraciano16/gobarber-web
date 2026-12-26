import { Link } from 'react-router-dom';

import LegalPage, { Field } from '../../components/LegalPage';

// Ao mudar o texto, atualize a vigência em src/config/privacy.ts.
const PrivacyPolicy = () => (
  <LegalPage title="Política de Privacidade do GoBarber">
    <p>Vigente desde <Field name="vigencia" />.</p>
    <p>
      Esta política explica quais dados o GoBarber guarda, para que servem, quem pode vê-los e
      como você pode corrigi-los ou excluí-los. Vale para o aplicativo e para o site.
    </p>

    <h2>Quem é o responsável</h2>
    <p>
      <Field name="responsavel" /> (<Field name="documento" />) é responsável pelos dados tratados
      no GoBarber. Para dúvidas ou pedidos sobre privacidade, escreva para <Field name="contato" />.
    </p>

    <h2>Quais dados guardamos</h2>
    <ul>
      <li>
        <strong>Conta:</strong> nome, e-mail, senha, se a conta é de barbeiro e as datas de criação e
        de alteração. A senha é guardada de forma embaralhada, que não permite lê-la.
      </li>
      <li>
        <strong>Foto de perfil:</strong> só se você enviar uma. Retiramos dela a localização e os
        outros dados gravados pela câmera.
      </li>
      <li>
        <strong>Agendamentos:</strong> quem agendou, com qual barbeiro, a data, o horário e os
        cancelamentos.
      </li>
      <li>
        <strong>Avisos:</strong> as mensagens sobre agendamentos e cancelamentos, que podem trazer
        o nome de quem agendou ou cancelou.
      </li>
      <li><strong>Dias fechados:</strong> os dias em que o barbeiro não atende.</li>
      <li>
        <strong>Segurança:</strong> o endereço de internet (IP), o código da conta e um código gerado a
        partir do e-mail, usados para limitar tentativas e excesso de acessos. Também registramos
        informações técnicas sobre o funcionamento do serviço, que em caso de erro podem trazer nome
        e e-mail. Os registros de acesso do servidor podem guardar o IP, a data e a página.
      </li>
    </ul>
    <p>Não coloque dados de terceiros no seu nome de perfil.</p>

    <h2>Para que usamos</h2>
    <ul>
      <li>Criar e proteger a sua conta.</li>
      <li>Marcar, mostrar e cancelar agendamentos, e avisar os envolvidos.</li>
      <li>Enviar o e-mail de redefinição de senha, quando alguém pedir com o seu e-mail.</li>
      <li>Evitar abusos e resolver falhas.</li>
    </ul>
    <p>
      Usamos os dados da conta e dos agendamentos porque são necessários para prestar o serviço que
      você pediu, e os de segurança pelo interesse legítimo de proteger o serviço e as contas. Nome,
      e-mail e senha são obrigatórios para usar o GoBarber; a foto é opcional. Não vendemos seus
      dados, não mostramos anúncios e não usamos ferramentas de rastreamento.
    </p>

    <h2>Quem pode ver</h2>
    <ul>
      <li><strong>Clientes com conta</strong> veem o nome e a foto dos barbeiros e os horários livres.</li>
      <li>
        <strong>O barbeiro</strong> vê o nome, a foto e os horários dos clientes que agendaram com
        ele.
      </li>
      <li>
        <strong>A foto de perfil</strong> tem um endereço público: quem tiver esse endereço consegue
        abri-la sem entrar na conta.
      </li>
      <li>
        <strong>O responsável pelo GoBarber</strong> tem acesso ao banco de dados para manter o
        serviço.
      </li>
    </ul>

    <h2>Com quem compartilhamos</h2>
    <ul>
      <li>
        <strong>Hospedagem:</strong> <Field name="hospedagem" />, que guarda o sistema e os dados
        (país: <Field name="pais" />).
      </li>
      <li>
        <strong>E-mail:</strong> <Field name="servicoEmail" />, que recebe o seu endereço e a
        mensagem para entregar a redefinição de senha (país: <Field name="paisEmail" />).
      </li>
    </ul>
    <p>
      Também podemos entregar dados quando a lei ou uma ordem judicial obrigar. Se algum desses
      serviços ficar fora do Brasil, seus dados são tratados lá.
    </p>

    <h2>Por quanto tempo guardamos</h2>
    <ul>
      <li>
        <strong>Conta, foto, avisos e dias fechados:</strong> até você excluir a conta. A foto
        também sai quando você a troca, e o dia fechado, quando é reaberto. Os avisos dos
        cancelamentos causados pela exclusão ficam com a outra pessoa, sem o seu nome.
      </li>
      <li>
        <strong>Agendamentos:</strong> sem prazo definido. Depois que a conta é excluída, ficam sem
        o seu nome.
      </li>
      <li>
        <strong>Links de redefinição de senha:</strong> valem por 2 horas. O registro do link sai
        quando ele é usado, quando a senha ou o e-mail muda ou quando a conta é excluída. Um link
        vencido e não usado fica registrado até lá.
      </li>
      <li><strong>Limites de tentativas e listas temporárias:</strong> cerca de 1 hora.</li>
      <li><strong>Cópias de segurança:</strong> <Field name="prazoBackup" />.</li>
      <li><strong>Registros de acesso e de funcionamento:</strong> <Field name="prazoLogs" />.</li>
    </ul>

    <h2>O que fica no seu aparelho</h2>
    <p>
      Para manter você conectado, o site e o aplicativo guardam no aparelho a chave da sessão, o
      código e as datas de criação e de alteração da conta, seu nome, seu e-mail, o endereço da sua
      foto e se a conta é de barbeiro. Isso sai quando você sai da
      conta ou, se a sessão acabar, quando você abrir de novo o site ou o aplicativo com internet. O
      navegador ou o celular também pode guardar cópias temporárias das fotos.
    </p>
    <p>O aplicativo só usa a câmera e as suas fotos quando você escolhe trocar a foto de perfil.</p>

    <h2>Seus direitos</h2>
    <p>Você pode, sem pagar nada:</p>
    <ul>
      <li>saber se tratamos seus dados e receber uma cópia deles;</li>
      <li>corrigir nome, e-mail e foto, direto no seu perfil;</li>
      <li>pedir que dados desnecessários sejam bloqueados ou apagados;</li>
      <li>pedir a transferência dos dados para outro serviço;</li>
      <li>saber com quem compartilhamos seus dados;</li>
      <li>discordar de um uso dos seus dados;</li>
      <li>excluir a sua conta.</li>
    </ul>
    <p>
      Para o que não der para fazer no perfil, escreva para <Field name="contato" />. Podemos
      confirmar que o pedido é seu antes de atender. Você também pode reclamar à Autoridade Nacional
      de Proteção de Dados (ANPD).
    </p>

    <h2>Exclusão da conta</h2>
    <p>
      Você pode excluir a conta no seu perfil, no aplicativo ou no site. Veja o que é apagado e o
      que fica em <Link to="/excluir-conta">Excluir a conta</Link>.
    </p>

    <h2>Menores de 18 anos</h2>
    <p>
      O GoBarber é para maiores de 18 anos. O corte de um menor deve ser agendado pelo responsável,
      na conta do próprio responsável. Não verificamos a idade no cadastro. Se você souber de uma
      conta de menor, escreva para <Field name="contato" />.
    </p>

    <h2>Segurança</h2>
    <p>
      Limitamos tentativas de senha, encerramos as sessões antigas quando a senha muda e
      restringimos o acesso aos dados. Nenhum sistema é totalmente seguro. Se um incidente puder
      causar risco ou dano relevante a você, avisaremos você e a ANPD.
    </p>

    <h2>Mudanças nesta política</h2>
    <p>Quando este texto mudar, a data do início será atualizada.</p>
  </LegalPage>
);

export default PrivacyPolicy;
