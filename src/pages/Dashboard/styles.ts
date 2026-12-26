import styled from 'styled-components';
import { shade } from 'polished';
export const Container = styled.div`

`;

export const Header = styled.header`
    padding: 32px 0;
    background: #28262e;
`;

export const HeaderContent = styled.div`
    max-width:1120px;
    margin: 0 auto;
    display: flex;
    align-items: center;

    > img {
        height:80px;
    }
`;

export const Actions = styled.div`
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 24px;

    > button {
        display: flex;
        background: transparent;
        border:0;

        svg {
            color: #999591;
            width: 20px;
            height: 20px;
        }
    }
`;

export const Profile = styled.div`
    display: flex;
    align-items: center;
    margin-left: 80px;
    min-width: 0;
    margin-right: 24px;

    img {
        width: 56px;
        height: 56px;
        border-radius: 50%;
    }

    // O cabeçalho tem a cor de fundo do desenho padrão.
    i {
        background: #3e3b47;
    }

    div {
        display: flex;
        flex-direction: column;
        margin-left: 16px;
        line-height: 24px;
        min-width: 0;
        overflow-wrap: anywhere;
    }

    span {
        color #f4ede8;
    }

    a {
        text-decoration: none;
        color: #ff9000;
        
        &:hover {
            opacity: 0.8;
        }
    }
`;

export const Notice = styled.main`
    max-width: 640px;
    margin: 64px auto;
    padding: 0 16px;
    text-align: center;
    overflow-wrap: anywhere;

    h1 {
        margin-bottom: 24px;
        font-size: 36px;
    }

    p {
        margin-top: 16px;
        color: #f4ede8;
        line-height: 24px;
    }

    a {
        color: #ff9000;
    }
`;

export const Content = styled.main`
    max-width: 1120px;
    margin: 64px auto;
    display:flex;
`;

export const Schedule = styled.div`
    flex: 1;
    min-width: 0;
    margin-right: 120px;

    h1 {
        font-size: 36px;
    }

    p {
        margin-top: 8px;
        color: #ff9000;
        display: flex;
        align-items: center;
        font-weight: 500;

        span {
            display: flex;
            align-items: center;
        }

        span + span::before {
            content: '';
            width: 1px;
            height: 12px;
            background: #ff9000;
            margin: 0 8px;
        }
    }

`;

export const Calendar = styled.aside`
    width: 380px;

    .rdp-root {
      --rdp-accent-color: #ff9000;
      --rdp-day-height: 40px;
      --rdp-day-width: 40px;
      --rdp-day_button-height: 40px;
      --rdp-day_button-width: 40px;
      --rdp-day_button-border-radius: 10px;
      --rdp-day_button-border: 0;
      --rdp-selected-border: 0;
      --rdp-disabled-opacity: 1;
      --rdp-today-color: inherit;
      --rdp-weekday-opacity: 1;

      width: 100%;
      background: #3e3b47;
      border-radius: 10px;
      color: #f4ede8;
    }

    .rdp-months {
      width: 100%;
      max-width: none;
    }

    .rdp-month {
      width: 100%;
    }

    .rdp-month_caption {
      height: 3rem;
      align-items: center;
      font-size: 16px;
      font-weight: 500;
      color: #f4ede8;
    }

    .rdp-button_previous,
    .rdp-button_next {
      color: #999591;
    }

    .rdp-chevron {
      fill: #999591;
    }

    .rdp-month_grid {
      width: 100%;
      border-collapse: separate;
      border-spacing: 8px;
      padding: 16px;
      background: #28262e;
      border-radius: 0 0 10px 10px;
    }

    .rdp-weekday {
      color: #f4ede8;
      font-weight: 500;
    }

    .rdp-day {
      width: 40px;
      height: 40px;
    }

    .rdp-day_button {
      width: 100%;
      height: 100%;
    }

    .rdp-day:not(.rdp-disabled) {
      background: #3e3b47;
      border-radius: 10px;
      color: #fff;
    }

    .rdp-day:not(.rdp-disabled):not(.rdp-selected):hover {
      background: ${shade(0.2, '#3e3b47')};
    }

    .rdp-day.rdp-today {
      font-weight: normal;
    }

    .rdp-day.rdp-disabled {
      color: #666360 !important;
      background: transparent !important;
    }

    .rdp-day.rdp-selected {
      background: #ff9000 !important;
      border-radius: 10px;
      color: #232129 !important;
      font-weight: normal;
      font-size: inherit;
    }
`;
export const Section = styled.section`
      margin-top: 48px;

      > strong {
          color: #999591;
          font-size: 20px;
          line-height: 26px;
          border-bottom: 1px solid #3e3b47;
          display: block;
          padding-bottom: 16px;
          margin-bottom: 16px;
      }
      > p {
        color: #999591;
      }
`;

export const LoadError = styled.div`
    margin-top: 48px;

    p {
        color: #f4ede8;
        line-height: 24px;
    }

    button {
        margin-top: 16px;
    }

    button[aria-disabled='true'] {
        cursor: wait;
        opacity: 0.6;
    }
`;

// Não é um span: os estilos de span do cartão não podem atingir a etiqueta.
export const CanceledTag = styled.small`
    flex-shrink: 0;
    max-width: 100%;
    margin-left: auto;
    padding: 4px 8px;
    border: 1px solid #f4ede8;
    border-radius: 6px;
    color: #f4ede8;
    font-size: 14px;
    font-weight: 500;

    em {
        display: block;
        font-size: 12px;
        font-style: normal;
        font-weight: 400;
    }
`;

export const DayTitle = styled.div`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 24px;
`;

export const ClosedDay = styled.strong`
    display: block;
    margin-top: 16px;
    padding: 12px 16px;
    border: 1px solid #ff9000;
    border-radius: 10px;
    color: #f4ede8;
`;

export const ActionButton = styled.button`
    flex-shrink: 0;
    max-width: 100%;
    margin-left: auto;
    padding: 8px 12px;
    background: transparent;
    border: 1px solid #999591;
    border-radius: 6px;
    color: #f4ede8;
    font-size: 14px;

    &:hover {
        border-color: #ff9000;
    }

    &:focus-visible {
        outline: 2px solid #ff9000;
        outline-offset: 2px;
    }
`;

export const Dialog = styled.dialog`
    /* O reset global zera a margem que centraliza o diálogo. */
    margin: auto;
    width: min(440px, calc(100vw - 32px));
    padding: 32px;
    background: #28262e;
    border: 1px solid #3e3b47;
    border-radius: 10px;
    color: #f4ede8;
    overflow-wrap: anywhere;

    &::backdrop {
        background: rgba(0, 0, 0, 0.7);
    }

    h2 {
        margin-bottom: 16px;
        font-size: 24px;
    }

    strong,
    time {
        display: block;
    }

    time {
        margin-top: 4px;
        color: #ff9000;
    }

    p {
        margin-top: 16px;
        line-height: 24px;
    }

    footer {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 12px;
        margin-top: 24px;
    }

    button {
        padding: 12px 16px;
        background: transparent;
        border: 1px solid #999591;
        border-radius: 10px;
        color: #f4ede8;
        font-weight: 500;
    }

    button:last-child {
        background: #ff9000;
        border-color: #ff9000;
        color: #312e38;
    }

    button:focus-visible {
        outline: 2px solid #f4ede8;
        outline-offset: 2px;
    }

    button[aria-disabled='true'] {
        cursor: wait;
        opacity: 0.6;
    }
`;

export const Appointment = styled.div`
    display: flex;
    align-items: center;

    & + div {
        margin-top: 16px;
    }

    &:focus-visible {
        outline: 2px solid #ff9000;
        outline-offset: 4px;
        border-radius: 10px;
    }

    span {
        margin-left: auto;
        display: flex;
        align-items: center;
        color: #F4EDE8;
        width: 70px;
        svg {
            color: #ff9000;
            margin-right: 8px;
        }
    }  
    div {
        flex:1;
        min-width: 0;
        flex-wrap: wrap;
        gap: 8px 16px;
        background: #3e3b47;
        display: flex;
        align-items: center;
        padding: 16px 24px;
        border-radius: 10px;
        margin-left: 24px;
        
        img {
            width: 56px;
            height: 56px;
            border-radius: 50%;
            flex-shrink: 0;
        }

        strong {
            /* Base fixa: nome longo quebra ao lado do botão; sem espaço, o botão desce. */
            flex: 1 1 56px;
            margin-left: 8px;
            min-width: 0;
            overflow-wrap: anywhere;
            color: #fff;
            font-size: 20px;
        } 
    } 

    &[data-canceled] {
        span,
        span svg,
        div strong {
            color: #999591;
        }

        div {
            background: transparent;
            box-shadow: inset 0 0 0 1px #3e3b47;
        }

        div img,
        div i {
            opacity: 0.5;
            filter: grayscale(1);
        }
    }
`;

export const NextAppointment = styled.div`
    margin-top: 64px;

    strong {
        color: #999591;
        font-size: 20px;
        font-weight: 400;
    }

    div {
        background: #3e3b47;
        display: flex;
        align-items: center;
        padding: 16px 24px;
        border-radius: 10px;
        margin-top: 24px;
        position: relative;

        &::before {
            position: absolute;
            height: 80%;
            width: 1px;
            left: 0;
            top: 10%;
            content: '';
            background: #ff9000;
        }

        img,
        i {
            width: 80px;
            height: 80px;
            border-radius: 50%;
            flex-shrink: 0;
        }

        strong {
            margin-left: 24px;
            min-width: 0;
            overflow-wrap: anywhere;
            color: #fff;
        } 

        span {
            flex-shrink: 0;
            margin-left: auto;
            padding-left: 16px;
            display: flex;
            align-items: center;
            color: #999591;

            svg {
                color: #ff9000;
                margin-right: 8px;
            }
        }       
    }
`;