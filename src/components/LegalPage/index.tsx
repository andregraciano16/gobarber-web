import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { FiArrowLeft } from 'react-icons/fi';
import { Link } from 'react-router-dom';

import { privacy } from '../../config/privacy';
import type { PrivacyField } from '../../config/privacy';
import { emptyPrivacyFields, formatDate, PRIVACY_LABELS } from '../../config/privacyCheck';

import { Container, Draft } from './styles';

export const Field = ({ name }: { name: PrivacyField }) => {
  const value = privacy[name].trim();

  if (!value) {
    return <>[A PREENCHER: {PRIVACY_LABELS[name]}]</>;
  }
  if (name === 'contato') {
    return <a href={`mailto:${value}`}>{value}</a>;
  }
  return <>{name === 'vigencia' ? formatDate(value) : value}</>;
};

const LegalPage = ({ title, children }: { title: string; children: ReactNode }) => {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title;
    document.documentElement.scrollTop = 0;

    return () => {
      document.title = previousTitle;
    };
  }, [title]);

  return (
    <Container>
      <Link to="/">
        <FiArrowLeft aria-hidden />
        Voltar
      </Link>

      <main>
        {emptyPrivacyFields(privacy).length > 0 && (
          <Draft role="note">Rascunho: esta política ainda não está em vigor.</Draft>
        )}
        <h1>{title}</h1>
        {children}
      </main>
    </Container>
  );
};

export default LegalPage;
