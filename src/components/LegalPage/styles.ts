import styled from 'styled-components';

export const Container = styled.div`
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  padding: 32px 20px 64px;
  color: #f4ede8;
  line-height: 1.6;
  overflow-wrap: anywhere;

  a {
    color: #ff9000;

    /* O estilo global tira o contorno; aqui ele mostra o foco do teclado. */
    &:focus-visible {
      outline: 2px solid #f4ede8;
      outline-offset: 2px;
    }
  }

  > a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 32px;
  }

  h1 {
    margin-bottom: 24px;
    font-size: 28px;
    line-height: 1.3;
  }

  h2 {
    margin: 32px 0 12px;
    font-size: 20px;
    line-height: 1.4;
  }

  p,
  ul,
  ol {
    margin-bottom: 16px;
  }

  ul,
  ol {
    padding-left: 24px;
  }

  li {
    margin-bottom: 8px;
  }
`;

export const Draft = styled.p`
  padding: 12px 16px;
  background: #ff9000;
  border-radius: 8px;
  color: #232129;
  font-weight: 500;
`;

export const ActionLink = styled.p`
  a {
    display: inline-block;
    padding: 16px 24px;
    background: #ff9000;
    border-radius: 10px;
    color: #312e38;
    font-weight: 500;
    text-decoration: none;
  }
`;
