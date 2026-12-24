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
    CanceledTag,
    CancelButton
 } from './styles';
import CancelDialog from './CancelDialog';
import type { CancelResult, CancelTarget } from './CancelDialog';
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
   canceled_by_provider?: boolean; // ausente (API ou cache antigo): pelo cliente
   authorUnknown?: boolean; // cancelado agora, antes de a agenda ser recarregada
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

const MAX_TIMEOUT = 2 ** 31 - 1;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const ClientAvatar = ({ user }: Pick<Appointment, 'user'>) => (
    <Avatar url={user?.avatar_url} alt={user?.name} />
);

const CanceledLabel = ({ appointment }: { appointment: Appointment }) => {
    if (appointment.authorUnknown) {
        return <CanceledTag>Cancelado</CanceledTag>;
    }

    return appointment.canceled_by_provider ? (
        <CanceledTag>
            Cancelado por você
            <em>Horário bloqueado</em>
        </CanceledTag>
    ) : (
        <CanceledTag>Cancelado pelo cliente</CanceledTag>
    );
};

interface AppointmentRowProps {
    appointment: Appointment;
    onCancel(appointment: Appointment, button: HTMLButtonElement): void;
}

const AppointmentRow = ({ appointment, onCancel }: AppointmentRowProps) => {
    const canceled = Boolean(appointment.canceled_at);
    const name = appointment.user?.name ?? REMOVED_CLIENT_NAME;

    const cancelable = !canceled && isAfter(parseISO(appointment.date), new Date());

    return (
        <Appointment
            data-canceled={canceled || undefined}
            data-appointment-id={appointment.id}
            tabIndex={-1}
        >
            <span>
                <FiClock/>
                {canceled ? <s>{appointment.hourFormatted}</s> : appointment.hourFormatted}
            </span>
            <div>
                <ClientAvatar user={appointment.user} />
                <strong>{canceled ? <s>{name}</s> : name}</strong>
                {canceled && <CanceledLabel appointment={appointment} />}
                {cancelable && (
                    <CancelButton
                        type="button"
                        aria-label={`Cancelar agendamento de ${name} às ${appointment.hourFormatted}`}
                        onClick={event => onCancel(appointment, event.currentTarget)}
                    >
                        Cancelar
                    </CancelButton>
                )}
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

    const [cancelTarget, setCancelTarget] = useState<CancelTarget | null>(null);
    // Para onde o foco vai quando o diálogo sai da tela.
    const focusAfterCloseRef = useRef<() => void>(undefined);
    const originRef = useRef<HTMLButtonElement | null>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const scheduleRef = useRef<HTMLDivElement>(null);
    // Só força o render quando um horário começa: o botão e o "a seguir" mudam.
    const [clock, setClock] = useState(0);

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

    useEffect(() => {
        const now = Date.now();
        const next = Math.min(...appointments
            .filter(appointment => !appointment.canceled_at)
            .map(appointment => parseISO(appointment.date).getTime())
            .filter(time => time > now));

        if (!Number.isFinite(next)) return;

        const timer = setTimeout(
            () => setClock(current => current + 1),
            Math.min(next - now, MAX_TIMEOUT),
        );

        return () => clearTimeout(timer);
    }, [appointments, clock]);

    useEffect(() => {
        if (cancelTarget) return;
        focusAfterCloseRef.current?.();
        focusAfterCloseRef.current = undefined;
    }, [cancelTarget]);

    const handleCancelRequest = useCallback((appointment: Appointment, button: HTMLButtonElement) => {
        originRef.current = button;
        setCancelTarget({
            id: appointment.id,
            name: appointment.user?.name ?? REMOVED_CLIENT_NAME,
            // Dia da lista na tela: o selecionado pode ainda estar carregando.
            day: format(shownDateRef.current ?? selectDate, "'Dia' dd 'de' MMMM, cccc", {
                locale: ptBR,
            }),
            hour: appointment.hourFormatted,
        });
    }, [selectDate]);

    const handleCancelClose = useCallback((result: CancelResult) => {
        const id = cancelTarget?.id;

        focusAfterCloseRef.current = () => {
            let element: HTMLElement | null | undefined;

            if (result === 'canceled') {
                element = Array.from(
                    scheduleRef.current?.querySelectorAll<HTMLElement>('[data-appointment-id]') ?? [],
                ).find(row => row.dataset.appointmentId === id);
            } else if (result !== 'reload' && originRef.current?.isConnected) {
                element = originRef.current;
            }

            (element ?? headingRef.current)?.focus();
        };
        setCancelTarget(null);

        if (result === 'canceled') {
            // Se a recarga falhar, o cartão não continua parecendo ativo.
            setAppointments(current => current.map(appointment =>
                appointment.id === id
                    ? { ...appointment, canceled_at: new Date().toISOString(), authorUnknown: true }
                    : appointment,
            ));
        }

        if (result === 'canceled' || result === 'reload') {
            setRefresh(current => current + 1);
        }
    }, [cancelTarget]);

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

    // Sem useMemo: depende do horário atual, como o botão de cancelar.
    const nextAppointment = appointments
        .filter(appointment =>
            !appointment.canceled_at && isAfter(parseISO(appointment.date), new Date()),
        )
        .sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime())[0];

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
                <Schedule ref={scheduleRef}>
                    <h1 ref={headingRef} tabIndex={-1}>Horários agendados</h1> 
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
                            <AppointmentRow
                                key={appointment.id}
                                appointment={appointment}
                                onCancel={handleCancelRequest}
                            />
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
                            <AppointmentRow
                                key={appointment.id}
                                appointment={appointment}
                                onCancel={handleCancelRequest}
                            />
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

            {cancelTarget && (
                <CancelDialog target={cancelTarget} onClose={handleCancelClose} />
            )}
        </Container>
    )
};

export default Dashboard;
