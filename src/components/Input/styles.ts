import styled, { css } from 'styled-components';
import Tooltip from '../Tooltip';

interface ContainerProps {
  $isFocused: boolean;
  $isFilled: boolean;
  $isErrored: boolean;
}

export const Container = styled.div<ContainerProps>`
  background: #232129;
  border-radius: 10px;
  border: 2px solid #232129;
  padding: 16px;
  width: 100%;

  display: flex;
  align-items: center;

  & + div {
    margin-top: 8px;
  }

  ${(props) => props.$isErrored &&
    css`
      border-color: #c53030;
    `
  }

  ${(props) => props.$isFocused &&
    css`
      color: #ff9000;
      border-color: #ff9000;
    `
  }

  ${(props) => props.$isFilled &&
    css`
      color: #ff9000;
    `
  }

  input {
    flex: 1;
    background: transparent;
    border: 0;
    color: #f4ede8;

    &::placeholder {
      color: #636360
    }

    /* O Chrome pinta o campo preenchido por ele e ignora background e color: a sombra cobre o fundo. */
    &:-webkit-autofill {
      box-shadow: 0 0 0 100px #232129 inset;
      -webkit-text-fill-color: #f4ede8;
      caret-color: #f4ede8;
      /* O Firefox usa um filtro no lugar do fundo. */
      filter: none;
    }
  }

  svg {
    margin-right: 16px;
  }
`;

export const Error = styled(Tooltip)`
  height: 20px;
  margin-left: 16px;

  svg {
    margin: 0;
  }

  span {
    background: #c53030;
    color: #fff;

    &::before {
      border-color: #c53030 transparent;
    }
  }
`
