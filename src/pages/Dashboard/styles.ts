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

    button {
        margin-left: auto;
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

    img {
        width: 56px;
        height: 56px;
        border-radius: 50%;
    }

    div {
        display: flex;
        flex-direction: column;
        margin-left: 16px;
        line-height: 24px;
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

    .rdp-day.rdp-available {
      background: #3e3b47;
      border-radius: 10px;
      color: #fff;
    }

    .rdp-day.rdp-available:not(.rdp-disabled):not(.rdp-selected):hover {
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

export const AvatarPlaceholder = styled.i`
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: #28262e;
    color: #999591;
    font-size: 24px;
`;

// Não é um span: os estilos de span do cartão não podem atingir a etiqueta.
export const CanceledTag = styled.small`
    flex-shrink: 0;
    margin-left: auto;
    padding: 4px 8px;
    border: 1px solid #f4ede8;
    border-radius: 6px;
    color: #f4ede8;
    font-size: 14px;
    font-weight: 500;
`;

export const Appointment = styled.div`
    display: flex;
    align-items: center;

    & + div {
        margin-top: 16px;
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
        gap: 0 16px;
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