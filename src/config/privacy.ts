// Dados da política de privacidade. Preencha antes de publicar (ver README).
// O repositório é público: tudo o que entrar aqui fica visível.
export const privacy = {
  // Nome completo ou razão social de quem responde pelos dados.
  responsavel: '',
  // Documento do responsável, como deve aparecer (ex.: "CNPJ ...").
  documento: '',
  // E-mail que recebe os pedidos sobre privacidade.
  contato: '',
  // Empresa que hospeda o sistema e o banco de dados.
  hospedagem: '',
  // País onde a hospedagem guarda os dados.
  pais: '',
  // Empresa que envia o e-mail de redefinição de senha.
  servicoEmail: '',
  // País onde o serviço de e-mail guarda os dados.
  paisEmail: '',
  // Por quanto tempo as cópias de segurança ficam guardadas, sem ponto final.
  prazoBackup: '',
  // Por quanto tempo os registros de acesso e de funcionamento ficam guardados, sem ponto final.
  prazoLogs: '',
  // Data em que este texto passa a valer, no formato AAAA-MM-DD.
  vigencia: '',
};

export type PrivacyFields = typeof privacy;
export type PrivacyField = keyof PrivacyFields;
