import styled from 'styled-components';
import { shade } from 'polished';

import signInBackgroundImg from '../../assets/sign-in-background.png';

export const Container = styled.div`
  > header {
    height: 144px;
    background: #28262e;

    display: flex;
    align-items: center;

    div{
      width: 100%;
      max-width: 1120px;
      margin: 0 auto;

      svg {
        color: #999591;
        width: 24px;
        height: 24px;
      }
    }
  }
`;

export const Content = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  place-content: center;

  width: 100%;
  margin: -176px auto 0;

  form {
 
    margin: 80px 0 32px;
    width: 340px;
    text-align: center;
    display: flex;
    flex-direction: column;
    h1 {
      margin-bottom: 24px;
      font-size: 20px;
      text-align: left;
    }

    a {
      color: #f4ede8;
      display: block;
      margin-top: 24px;
      text-decoration: none;
      transition: color 0.2s;

      &:hover {
        color: ${shade(0.2, '#f4ede8')}
      }
    }
     
    input [name='old_password'] {
      margin-top: 24px;
    }

  }
  // Ação perigosa: discreta, separada do formulário.
  > button {
    margin-bottom: 48px;
    padding: 8px;
    background: transparent;
    border: 0;
    color: #f08080;
    font-size: 14px;
    text-decoration: underline;

    &:focus-visible {
      outline: 2px solid #f08080;
      outline-offset: 2px;
    }
  }

  > a {
    color: #ff9000;
    display: block;
    margin-top: 24px;
    text-decoration: none;
    transition: color 0.2s;

    display: flex;
    align-items: center;

    svg {
      margin-right: 16px;
    }

    &:hover {
      color: ${shade(0.2, '#ff9000')};
    }
  }
`;

export const PasswordField = styled.div`
  margin-top: 24px;

  label {
    display: block;
    margin-bottom: 8px;
  }

  input {
    width: 100%;
    padding: 14px 16px;
    background: #232129;
    border: 2px solid #232129;
    border-radius: 10px;
    color: #f4ede8;

    &:focus {
      border-color: #ff9000;
    }

    &[aria-invalid='true'] {
      border-color: #c53030;
    }
  }

  span {
    display: block;
    margin-top: 8px;
    color: #f08080;
    font-size: 14px;
  }
`;

export const Background = styled.div`
  flex: 1;
  background: url(${signInBackgroundImg}) no-repeat center;
  background-size: cover;
`;

export const AvatarInput = styled.div`
  margin-bottom: 32px;
  position: relative;
  align-self:  center;
  img,
  > i {
    width: 186px;
    height: 186px;
    border-radius: 50%;
  }

  > i {
    font-size: 64px;
  }

  // O cabeçalho atrás tem a cor de fundo do desenho padrão.
  i {
    background: #3e3b47;
  }

  label {
    position: absolute;
    width: 48px;
    height: 48px;
    background: #ff9000;
    border-radius:50%;
    right: 0;
    bottom: 0;
    border: 0;
    transition: background-color 0.2s;

    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    input {
      display: none;
    }

    svg {
      width: 20px;
      height: 20px;
      color: #312e38;
    }
    
    &:hover {
      background: ${shade(0.2, '#ff9000')}
    }
  }
`;
