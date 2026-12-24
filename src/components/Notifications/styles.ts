import styled from 'styled-components';

export const Container = styled.div`
  position: relative;
`;

export const Toggle = styled.button`
  display: flex;
  position: relative;
  background: transparent;
  border: 0;

  svg {
    color: #999591;
    width: 20px;
    height: 20px;
  }

  &:focus-visible {
    outline: 2px solid #ff9000;
    outline-offset: 4px;
  }
`;

export const Badge = styled.span`
  position: absolute;
  top: -8px;
  right: -10px;
  min-width: 18px;
  padding: 0 4px;
  border-radius: 9px;
  background: #ff9000;
  color: #232129;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
`;

export const Panel = styled.section`
  position: absolute;
  top: calc(100% + 16px);
  right: 0;
  z-index: 10;
  width: 320px;
  max-height: 400px;
  overflow-y: auto;
  padding: 16px;
  border-radius: 10px;
  background: #3e3b47;
  color: #f4ede8;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);

  ul {
    list-style: none;
  }

  li {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid #28262e;
    overflow-wrap: anywhere;
  }

  time {
    display: block;
    margin: 4px 0 8px;
    color: #999591;
    font-size: 14px;
  }

  button {
    background: transparent;
    border: 0;
    color: #ff9000;
    font-size: 14px;

    &[aria-disabled='true'] {
      cursor: default;
      opacity: 0.5;
    }

    &:focus-visible {
      outline: 2px solid #ff9000;
      outline-offset: 2px;
    }
  }
`;

// Só para leitores de tela.
export const Announcement = styled.div`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
