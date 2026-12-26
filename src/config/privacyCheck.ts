import type { PrivacyField, PrivacyFields } from './privacy.ts';

export const PRIVACY_LABELS: Record<PrivacyField, string> = {
  responsavel: 'responsável',
  documento: 'documento do responsável',
  contato: 'e-mail de contato',
  hospedagem: 'empresa de hospedagem',
  pais: 'país da hospedagem',
  servicoEmail: 'serviço de e-mail',
  paisEmail: 'país do serviço de e-mail',
  prazoBackup: 'prazo das cópias de segurança',
  prazoLogs: 'prazo dos registros',
  vigencia: 'data de vigência',
};

const FILE = 'src/config/privacy.ts';

export const emptyPrivacyFields = (fields: PrivacyFields) =>
  (Object.keys(PRIVACY_LABELS) as PrivacyField[]).filter((name) => !fields[name].trim());

const isEmail = (value: string) => /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(value);

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  // A volta ao texto recusa datas como 2026-02-30.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Só troca a ordem do texto: passar por Date mudaria o dia conforme o fuso.
export const formatDate = (value: string) =>
  isDate(value) ? value.split('-').reverse().join('/') : value;

// Regras do build: lança erro quando a política não pode ser publicada; devolve os avisos.
export function checkPrivacy(
  fields: PrivacyFields,
  { local, allowDraft }: { local: boolean; allowDraft: boolean },
): string[] {
  const warnings: string[] = [];
  const contato = fields.contato.trim();
  const vigencia = fields.vigencia.trim();
  const invalid: string[] = [];

  if (contato && !isEmail(contato)) {
    invalid.push(`${PRIVACY_LABELS.contato} (não parece um e-mail)`);
  }
  if (vigencia && !isDate(vigencia)) {
    invalid.push(`${PRIVACY_LABELS.vigencia} (use uma data válida, AAAA-MM-DD)`);
  }

  // Valor errado não é rascunho: ALLOW_PRIVACY_DRAFT não libera.
  if (invalid.length) {
    const message = `Política de privacidade com valor inválido em ${FILE}: ${invalid.join(', ')}.`;
    if (!local) {
      throw new Error(message);
    }
    warnings.push(message);
  }

  const empty = emptyPrivacyFields(fields);

  if (empty.length) {
    const message =
      `Política de privacidade incompleta em ${FILE}. Campos vazios: ` +
      `${empty.map((name) => PRIVACY_LABELS[name]).join(', ')}.`;
    if (!local && !allowDraft) {
      throw new Error(
        `${message} Preencha antes de publicar. Só para rascunho ou CI: ALLOW_PRIVACY_DRAFT=true.`,
      );
    }
    warnings.push(`${message} Este build é um rascunho: não publique.`);
  }

  return warnings;
}
