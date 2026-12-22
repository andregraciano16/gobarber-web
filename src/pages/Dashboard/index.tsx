import { useCallback, useState, useEffect, useMemo } from 'react';
import { 
    Container, 
    Header, 
    HeaderContent, 
    Profile, 
    Schedule, 
    Calendar, 
    NextAppointment, 
    Content,
    Section,
    Appointment
 } from './styles';
import { isToday, format, parseISO, isAfter } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import logoImg from '../../assets/logo.svg';
import { FiPower, FiClock } from 'react-icons/fi';
import { useAuth } from '../../hooks/auth';
import { DayPicker } from 'react-day-picker';
import { ptBR as dayPickerPtBR } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import axios from 'axios';
import api from '../../services/api';
import { isUnauthorized } from '../../services/unauthorized';
import { useToast } from '../../hooks/toast';
import { Link } from 'react-router-dom';

interface MonthAvailabilityItem {
    day: number;
    available: boolean;
}

interface Appointment {
   id: string;
   date: string;
   time?: string; // "HH:mm" no fuso da barbearia
   hourFormatted: string;
   user: {
       name: string;
       avatar_url: string;
   } 
}

const MONTHS = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
];

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const Dashboard = () => {
    const { signOut, user } = useAuth();
    const { addToast } = useToast();
    
    const [selectDate, setSelectDate] = useState(new Date());
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [monthAvailability, setMonthAvailability] = useState<MonthAvailabilityItem[]>([]);
    const [appointments, setAppointments] = useState<Appointment[]>([]);

    const handleDateChange = useCallback((day: Date) => {
        setSelectDate(day);
    }, [])
    
    const handleMonthChange = useCallback((month: Date) => {
        setCurrentMonth(month);
    }, []);
    
    useEffect(() => {
        const controller = new AbortController();

        api.get(`/providers/${user.id}/month-availability`, {
            params: {
                year: currentMonth.getFullYear(),
                month:currentMonth.getMonth() + 1,
            },
            signal: controller.signal,
        }).then(response => {
            setMonthAvailability(response.data);
        }).catch(err => {
            if (axios.isCancel(err) || isUnauthorized(err)) return;
            setMonthAvailability([]);
            addToast({
                type: 'error',
                title: 'Erro ao carregar disponibilidade',
                description: 'Não foi possível carregar os dias disponíveis do mês',
            });
        });

        return () => controller.abort();
    }, [currentMonth, user.id, addToast])

    useEffect(() => {
        const controller = new AbortController();

        api.get<Appointment[]>('/appointments/me', {
            params: {
                year: selectDate.getFullYear(),
                month: selectDate.getMonth() + 1,
                day: selectDate.getDate(),
            },
            signal: controller.signal,
        })
        .then(response => {
            const appointmentsFormatted = response.data.map(appointment => {
                return {
                    ...appointment,
                    // Sem `time` válido (API antiga), usa o fuso do navegador.
                    hourFormatted: appointment.time && TIME_PATTERN.test(appointment.time)
                        ? appointment.time
                        : format(parseISO(appointment.date), 'HH:mm'),
                }
            });

            setAppointments(appointmentsFormatted);
        })
        .catch(err => {
            if (axios.isCancel(err) || isUnauthorized(err)) return;
            setAppointments([]);
            addToast({
                type: 'error',
                title: 'Erro ao carregar agendamentos',
                description: 'Não foi possível carregar os agendamentos do dia',
            });
        });

        return () => controller.abort();
    }, [selectDate, addToast]);
    const disabledDays = useMemo(() => {
        const dates = monthAvailability
            .filter(monthDay => monthDay.available === false)
            .map(monthDay => {
                const year = currentMonth.getFullYear();
                const month = currentMonth.getMonth();

                return new Date(year, month, monthDay.day);
            });
        return dates;
    }, [currentMonth, monthAvailability])
    
    const selectedDateAsText = useMemo(() => {
        return format(selectDate, "'Dia' dd 'de' MMMM",  {
            locale: ptBR,
        });
    }, [selectDate]);

    const selectedWeekDay = useMemo(() => {
        return format(selectDate, 'cccc', {locale: ptBR })
    }, [selectDate]);

    const morningAppointments = useMemo(() => {
        return appointments.filter(appointments => {
            return Number(appointments.hourFormatted.slice(0, 2)) < 12;
        });
    }, [appointments]);

    const afternoomAppointments = useMemo(() => {
        return appointments.filter(appointments => {
            return Number(appointments.hourFormatted.slice(0, 2)) >= 12;
        });
    }, [appointments]);

    const nextAppointment = useMemo(() => {
        return appointments.find(appointment => 
            isAfter(parseISO(appointment.date), new Date()),
        );
    }, [appointments]);

    return (
        <Container>
            <Header>
                <HeaderContent>
                    <img src = {logoImg} alt= "GoBarber" />
                    <Profile>
                        <img
                        src={user.avatar_url}
                        alt={user.name}/>
                        <div>
                            <span>Bem-vindo, </span>
                            <Link to="/profile">
                                <strong>{user.name}</strong>
                            </Link>
                        </div>
                    </Profile>
                
                    <button type="button" onClick={signOut} >
                        <FiPower />
                    </button>
                </HeaderContent>
            </Header>

            <Content>
                <Schedule>
                    <h1>Horários agendados</h1> 
                    <p>
                       {isToday(selectDate) &&  <span>Hoje</span>}
                        <span>{selectedDateAsText}</span>
                        <span>{selectedWeekDay}</span>
                    </p>    
                    {isToday(selectDate) && nextAppointment && (
                    <NextAppointment>
                        <strong>Agendamento a seguir</strong>
                        <div>
                            <img 
                                src={nextAppointment.user.avatar_url}
                                alt={nextAppointment.user.name} />

                            <strong>{nextAppointment.user.name}</strong>
                            <span>
                                <FiClock />
                                {nextAppointment.hourFormatted}
                            </span>
                        </div>
                    </NextAppointment>
                    )}

                    <Section>
                        <strong>Manhã</strong>
                        {
                            morningAppointments.length === 0 && (
                                <p>Nenhum agendamento neste período</p>
                            )
                        }
                        {morningAppointments.map(appointment => (
                            <Appointment key={appointment.id}>
                                <span>
                                    <FiClock/>
                                    {appointment.hourFormatted}
                                </span>
                                <div>
                                    <img 
                                        src={appointment.user.avatar_url}
                                        alt={appointment.user.name} />
                                    <strong>{appointment.user.name}</strong>
                                </div>
                            </Appointment>
                        ))}
                    
                    </Section>

                    <Section>
                        <strong>Tarde</strong>
                        {
                            afternoomAppointments.length === 0 && (
                                <p>Nenhum agendamento neste período</p>
                            )
                        }
                        {afternoomAppointments.map(appointment => (
                            <Appointment key={appointment.id}>
                                <span>
                                    <FiClock/>
                                    {appointment.hourFormatted}
                                </span>
                                <div>
                                    <img 
                                        src={appointment.user.avatar_url}
                                        alt={appointment.user.name} />
                                    <strong>{appointment.user.name}</strong>
                                </div>
                            </Appointment>
                        ))}
                    </Section>

                </Schedule>
                
                <Calendar>
                    <DayPicker
                        mode="single"
                        required
                        locale={dayPickerPtBR}
                        navLayout="around"
                        startMonth={new Date()}
                        month={currentMonth}
                        onMonthChange={handleMonthChange}
                        selected={selectDate}
                        onSelect={handleDateChange}
                        disabled={[
                            { dayOfWeek: [0, 6] },
                            { before: new Date() },
                            ...disabledDays,
                        ]}
                        modifiers={{
                            available: { dayOfWeek: [1, 2, 3, 4, 5] },
                        }}
                        modifiersClassNames={{ available: 'rdp-available' }}
                        formatters={{
                            formatWeekdayName: (date) => WEEKDAYS[date.getDay()],
                            formatCaption: (date) =>
                                `${MONTHS[date.getMonth()]} ${date.getFullYear()}`,
                        }}
                    />
                </Calendar>
            </Content>

        </Container>
    )
};

export default Dashboard;
