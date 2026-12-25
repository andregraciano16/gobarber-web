import styled from 'styled-components';

export const Container = styled.div`
  // Fixo: o aviso aparece mesmo com a página rolada.
  position: fixed;
  right: 0;
  top: 0;
  z-index: 20;
  max-height: 100vh;
  padding: 30px;
  // Com muitos avisos, rola só na vertical; a horizontal esconde a animação.
  overflow: hidden auto;
  // A área vazia não pode bloquear cliques no que está atrás.
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
`;

