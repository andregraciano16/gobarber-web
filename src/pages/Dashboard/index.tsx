import { useCallback, useState, useEffect, useMemo, useRef } from 'react';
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
    Appointment,
    Actions,
    CanceledTag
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
import Avatar from '../../components/Avatar';
import Notifications from '../../components/Notifications';

interface Appointment {
   id: string;
   date: string;
   time?: string; // "HH:mm" no fuso da barbearia
   hourFormatted: string;
   canceled_at?: string | null; // ausente na API antiga: ativo
   user: {
       name: string;
       avatar_url: string | null;
   } | null; // null: conta excluída
}

const REMOVED_CLIENT_NAME = 'Cliente removido';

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

const ClientAvatar = ({ user }: Pick<Appointment, 'user'>) => (
    <Avatar url={user?.avatar_url} alt={user?.name} />
);

const AppointmentRow = ({ appointment }: { appointment: Appointment }) => {
    const canceled = Boolean(appointment.canceled_at);
    const name = appointment.user?.name ?? REMOVED_CLIENT_NAME;

    return (
        <Appointment data-canceled={canceled || undefined}>
            <span>
                <FiClock/>
                {canceled ? <s>{appointment.hourFormatted}</s> : appointment.hourFormatted}
            </span>
            <div>
                <ClientAvatar user={appointment.user} />
                <strong>{canceled ? <s>{name}</s> : name}</strong>
                {canceled && <CanceledTag>Cancelado</CanceledTag>}
            </div>
        </Appointment>
    );
};

const Dashboard = () => {
    const { signOut, user } = useAuth();
    const { addToast } = useToast();
    
    const [selectDate, setSelectDate] = useState(new Date());
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [refresh, setRefresh] = useState(0);
    // Dia cuja carga já terminou: recarregar o mesmo dia não limpa nem avisa falha.
    const shownDateRef = useRef<Date | undefined>(undefined);
    // Agenda pode estar velha: recarrega na próxima consulta de avisos que funcionar.
    const staleRef = useRef(false);

    const handleDateChange = useCallback((day: Date) => {
        setSelectDate(day);
    }, [])

    const handleNotificationsQuery = useCallback((mayBeStale: boolean) => {
        if (mayBeStale || staleRef.current) {
            staleRef.current = false;
            setRefresh(current => current + 1);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        const silent = shownDateRef.current === selectDate;
        // Esta carga substitui a pendência, inclusive ao trocar o dia.
        staleRef.current = false;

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

            shownDateRef.current = selectDate;
            setAppointments(appointmentsFormatted);
        })
        .catch(err => {
            if (axios.isCancel(err) || isUnauthorized(err)) return;
            if (silent) {
                staleRef.current = true;
                return;
            }
            shownDateRef.current = selectDate;
            setAppointments([]);
            addToast({
                type: 'error',
                title: 'Erro ao carregar agendamentos',
                description: 'Não foi possível carregar os agendamentos do dia',
            });
        });

        return () => controller.abort();
    }, [selectDate, refresh, addToast]);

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
        const now = new Date();

        return appointments
            .filter(appointment =>
                !appointment.canceled_at && isAfter(parseISO(appointment.date), now),
            )
            .sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime())[0];
    }, [appointments]);

    return (
        <Container>
            <Header>
                <HeaderContent>
                    <img src = {logoImg} alt= "GoBarber" />
                    <Profile>
                        <Avatar url={user.avatar_url} alt={user.name} />
                        <div>
                            <span>Bem-vindo, </span>
                            <Link to="/profile">
                                <strong>{user.name}</strong>
                            </Link>
                        </div>
                    </Profile>

                    <Actions>
                        <Notifications onQuery={handleNotificationsQuery} />
                        <button type="button" onClick={signOut} aria-label="Sair">
                            <FiPower />
                        </button>
                    </Actions>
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
                            <ClientAvatar user={nextAppointment.user} />

                            <strong>{nextAppointment.user?.name ?? REMOVED_CLIENT_NAME}</strong>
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
                            <AppointmentRow key={appointment.id} appointment={appointment} />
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
                            <AppointmentRow key={appointment.id} appointment={appointment} />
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
                        selected={selectDate}
                        onSelect={handleDateChange}
                        disabled={[
                            { dayOfWeek: [0, 6] },
                            { before: new Date() },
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
