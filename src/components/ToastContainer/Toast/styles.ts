import styled, { css, keyframes } from 'styled-components';

interface ContainerProps {
  $type?: 'success' | 'error' | 'info';
  $hasDescription: boolean;
  $leaving: boolean;
}

const toastTypeVariations = {
  info: css`
    background: #ebf8ff;
    color: #3172b7;
  `,
  success: css`
    background: #e6fffa;
    color: #2e656a;
  `,
  error: css`
    background: #fddede;
    color: #c53030;
  `,
};

const enter = keyframes`
  from {
    right: -120%;
    opacity: 0;
  }
  to {
    right: 0%;
    opacity: 1;
  }
`;

const leave = keyframes`
  from {
    right: 0%;
    opacity: 1;
  }
  to {
    right: -120%;
    opacity: 0;
  }
`;

export const Container = styled.div<ContainerProps>`
  width: 360px;
  max-width: calc(100vw - 60px);

  position: relative;
  padding: 16px 30px 16px 16px;
  border-radius: 10px;
  box-shadow: 2px 2px 8px rgba(0, 0, 0, 0.2);

  display: flex;

  animation: ${enter} 0.3s ease-out;

  & + div {
    margin-top: 8px;
  }

  background: #ebf8ff;
  color: #3172b7;

  ${(props) => toastTypeVariations[props.$type || 'info']}

  > svg {
    margin: 4px 12px 0 0;
  }

  div {
    flex: 1;

    p {
      margin-top: 4px;
      font-size: 14px;
      opacity: 0.8;
      line-height: 20px;
    }
  }

  button {
    position: absolute;
    right: 16px;
    top: 19px;
    opacity: 0.6;
    border: 0;
    background: transparent;
    color: inherit;
  }

  ${(props) => !props.$hasDescription && css`
    align-items: center;

    svg {
      margin-top: 0
    }

  `}

  ${(props) => props.$leaving && css`
    animation: ${leave} 0.3s ease-in forwards;
  `}
`;
