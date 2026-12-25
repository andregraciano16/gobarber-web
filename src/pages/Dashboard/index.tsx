import { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import { 
    Container, 
    Schedule, 
    Calendar, 
    NextAppointment, 
    Content,
    Section,
    Appointment,
    CanceledTag,
    ActionButton,
    DayTitle,
    ClosedDay,
    LoadError
 } from './styles';
import CancelDialog from './CancelDialog';
import type { AppointmentTarget } from './CancelDialog';
import ReleaseDialog from './ReleaseDialog';
import { CloseDayDialog, ReopenDayDialog } from './DayDialog';
import type { DayTarget } from './DayDialog';
import type { ConfirmResult } from './ConfirmDialog';
import { isToday, format, parseISO, isAfter, addYears } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import { FiClock } from 'react-icons/fi';
import { useAuth } from '../../hooks/auth';
import { DayPicker } from 'react-day-picker';
import { ptBR as dayPickerPtBR } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import axios from 'axios';
import api from '../../services/api';
import { isUnauthorized } from '../../services/unauthorized';
import { rateLimitMessage } from '../../services/rateLimit';
import { useToast } from '../../hooks/toast';
import Avatar from '../../components/Avatar';
import Notifications from '../../components/Notifications';
import DashboardHeader from './DashboardHeader';

interface Appointment {
   id: string;
   date: string;
   time?: string; // "HH:mm" no fuso da barbearia
   hourFormatted: string;
   canceled_at?: string | null; // ausente na API antiga: ativo
   canceled_by_provider?: boolean; // ausente (API ou cache antigo): pelo cliente
   slot_released?: boolean; // ausente (API antiga): bloqueado
   authorUnknown?: boolean; // cancelado agora, antes de a agenda ser recarregada
   user: {
       name: string;
       avatar_url: string | null;
   } | null; // null: conta excluída
}

interface Agenda {
    day?: string; // "yyyy-MM-dd" da lista na tela
    loaded: boolean;
    list: Appointment[];
    error?: { detail?: string }; // a carga do dia falhou
}

type Confirmation =
    | { kind: 'cancel' | 'release'; target: AppointmentTarget }
    | { kind: 'close' | 'reopen'; target: DayTarget };

// Partes locais da data: sem conversão de fuso.
const dayKey = (date: Date) => format(date, 'yyyy-MM-dd');

const formatDay = (date: Date) =>
    format(date, "'Dia' dd 'de' MMMM, cccc", { locale: ptBR });

const isUpcoming = (appointment: Appointment) =>
    isAfter(parseISO(appointment.date), new Date());

// Cancelado por você que ainda segura o horário.
const holdsSlot = (appointment: Appointment) =>
    Boolean(appointment.canceled_at) &&
    Boolean(appointment.canceled_by_provider) &&
    !appointment.authorUnknown &&
    !appointment.slot_released;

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

// 403: a conta deixou de ser de barbeiro.
const isForbidden = (error: unknown) =>
    axios.isAxiosError(error) && error.response?.status === 403;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const ClientAvatar = ({ user }: Pick<Appointment, 'user'>) => (
    <Avatar url={user?.avatar_url} alt={user?.name} />
);

interface CanceledLabelProps {
    appointment: Appointment;
    dayClosed?: boolean;
}

const CanceledLabel = ({ appointment, dayClosed }: CanceledLabelProps) => {
    if (appointment.authorUnknown) {
        return <CanceledTag>Cancelado</CanceledTag>;
    }

    return appointment.canceled_by_provider ? (
        <CanceledTag>
            Cancelado por você
            {!appointment.slot_released && !dayClosed && <em>Horário bloqueado</em>}
        </CanceledTag>
    ) : (
        <CanceledTag>Cancelado pelo cliente</CanceledTag>
    );
};

interface AppointmentRowProps {
    appointment: Appointment;
    dayClosed?: boolean;
    releasable: boolean;
    onCancel(appointment: Appointment, button: HTMLButtonElement): void;
    onRelease(appointment: Appointment, button: HTMLButtonElement): void;
}

const AppointmentRow = ({
    appointment,
    dayClosed,
    releasable,
    onCancel,
    onRelease,
}: AppointmentRowProps) => {
    const canceled = Boolean(appointment.canceled_at);
    const name = appointment.user?.name ?? REMOVED_CLIENT_NAME;

    const cancelable = !canceled && isUpcoming(appointment);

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
                {canceled && <CanceledLabel appointment={appointment} dayClosed={dayClosed} />}
                {cancelable && (
                    <ActionButton
                        type="button"
                        aria-label={`Cancelar agendamento de ${name} às ${appointment.hourFormatted}`}
                        onClick={event => onCancel(appointment, event.currentTarget)}
                    >
                        Cancelar
                    </ActionButton>
                )}
                {releasable && (
                    <ActionButton
                        type="button"
                        aria-label={`Liberar horário de ${name} às ${appointment.hourFormatted}`}
                        onClick={event => onRelease(appointment, event.currentTarget)}
                    >
                        Liberar
                    </ActionButton>
                )}
            </div>
        </Appointment>
    );
};

const Dashboard = () => {
    const { refreshProfile } = useAuth();
    const { addToast } = useToast();
    
    const [selectDate, setSelectDate] = useState(new Date());
    const [agenda, setAgenda] = useState<Agenda>({ loaded: false, list: [] });
    const appointments = agenda.list;
    // Fechado ou aberto por dia; sem entrada, o estado não foi carregado.
    const [closedDays, setClosedDays] = useState<Record<string, boolean>>({});
    const [refresh, setRefresh] = useState(0);
    // Dia cuja carga já terminou: recarregar o mesmo dia não limpa nem avisa falha.
    const shownDateRef = useRef<Date | undefined>(undefined);
    // Agenda pode estar velha: recarrega na próxima consulta de avisos que funcionar.
    const staleRef = useRef(false);
    // "Tentar de novo" em andamento.
    const [retrying, setRetrying] = useState(false);
    const retryRef = useRef<HTMLButtonElement>(null);

    const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
    // Para onde o foco vai quando o diálogo sai da tela.
    const focusAfterCloseRef = useRef<() => void>(undefined);
    const originRef = useRef<HTMLButtonElement | null>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);
    const scheduleRef = useRef<HTMLDivElement>(null);
    // Só força o render quando um horário começa: o botão e o "a seguir" mudam.
    const [clock, setClock] = useState(0);

    const forgetDay = useCallback((day: string) => {
        setClosedDays(current => {
            const next = { ...current };
            delete next[day];
            return next;
        });
    }, []);

    const handleDateChange = useCallback((day: Date) => {
        // Ao voltar a um dia, o estado guardado não vale até ser recarregado.
        if (dayKey(day) !== dayKey(selectDate)) {
            forgetDay(dayKey(day));
            setAgenda(current => ({ ...current, error: undefined }));
        }
        setRetrying(false);
        setSelectDate(day);
    }, [selectDate, forgetDay])

    const handleRetry = useCallback(() => {
        if (retrying) return;
        // Sem isto a carga seria silenciosa e uma nova falha não avisaria.
        shownDateRef.current = undefined;
        setRetrying(true);
        setRefresh(current => current + 1);
    }, [retrying]);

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

            // O botão vai sumir: o foco não pode se perder.
            if (retryRef.current && document.activeElement === retryRef.current) {
                headingRef.current?.focus();
            }
            setRetrying(false);
            shownDateRef.current = selectDate;
            setAgenda({ day: dayKey(selectDate), loaded: true, list: appointmentsFormatted });
        })
        .catch(async err => {
            if (axios.isCancel(err) || isUnauthorized(err)) return;
            // Confirmado cliente, a tela troca sem avisar erro.
            if (isForbidden(err) && (await refreshProfile()) === false) return;
            if (controller.signal.aborted) return;
            if (silent) {
                staleRef.current = true;
                return;
            }
            const detail = rateLimitMessage(err);
            setRetrying(false);
            shownDateRef.current = selectDate;
            setAgenda({ day: dayKey(selectDate), loaded: false, list: [], error: { detail } });
            addToast({
                type: 'error',
                title: 'Erro ao carregar agendamentos',
                description: detail ?? 'Não foi possível carregar os agendamentos do dia',
            });
        });

        const day = dayKey(selectDate);

        api.get<string[]>('/closed-days', {
            params: { year: selectDate.getFullYear(), month: selectDate.getMonth() + 1 },
            signal: controller.signal,
        })
        .then(response => {
            if (!Array.isArray(response.data)) return;
            const closed = response.data.includes(day);
            setClosedDays(current => ({ ...current, [day]: closed }));
        })
        .catch(err => {
            // Sem aviso. 404 é a API antiga: repetir não adianta.
            if (controller.signal.aborted) return;
            if (axios.isAxiosError(err) && err.response?.status === 404) return;
            if (isForbidden(err)) {
                refreshProfile();
                return;
            }
            staleRef.current = true;
        });

        return () => controller.abort();
    }, [selectDate, refresh, addToast, refreshProfile]);

    useEffect(() => {
        const now = Date.now();
        const next = Math.min(...appointments
            .filter(appointment => !appointment.canceled_at || holdsSlot(appointment))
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
        if (confirmation) return;
        focusAfterCloseRef.current?.();
        focusAfterCloseRef.current = undefined;
    }, [confirmation]);

    const handleAppointmentRequest = useCallback((
        kind: 'cancel' | 'release',
        appointment: Appointment,
        button: HTMLButtonElement,
    ) => {
        originRef.current = button;
        setConfirmation({
            kind,
            target: {
                id: appointment.id,
                name: appointment.user?.name ?? REMOVED_CLIENT_NAME,
                // Dia da lista na tela: o selecionado pode ainda estar carregando.
                day: formatDay(shownDateRef.current ?? selectDate),
                hour: appointment.hourFormatted,
            },
        });
    }, [selectDate]);

    const handleDayRequest = useCallback((kind: 'close' | 'reopen', button: HTMLButtonElement) => {
        originRef.current = button;
        const day = dayKey(selectDate);

        setConfirmation({
            kind,
            target: {
                day,
                text: formatDay(selectDate),
                pending: agenda.loaded && agenda.day === day
                    ? agenda.list.filter(item => !item.canceled_at && isUpcoming(item)).length
                    : undefined,
            },
        });
    }, [selectDate, agenda]);

    // O diálogo chama a versão do momento do envio: só atualizações funcionais aqui.
    const handleConfirmationClose = useCallback((result: ConfirmResult) => {
        if (!confirmation) return;
        const { kind, target } = confirmation;

        focusAfterCloseRef.current = () => {
            let element: HTMLElement | null | undefined;
            const origin = originRef.current;

            if ('id' in target && result === 'done') {
                element = Array.from(
                    scheduleRef.current?.querySelectorAll<HTMLElement>('[data-appointment-id]') ?? [],
                ).find(row => row.dataset.appointmentId === target.id);
            } else if (result !== 'reload' && origin?.isConnected) {
                // O botão do dia é reaproveitado ao trocar de dia: só vale se for o mesmo.
                if ('id' in target || origin.dataset.day === target.day) element = origin;
            }

            (element ?? headingRef.current)?.focus();
        };
        setConfirmation(null);

        // Se a recarga falhar, a tela não continua mostrando o estado anterior.
        if (result === 'done') {
            const canceledNow = { canceled_at: new Date().toISOString(), authorUnknown: true };

            if ('id' in target) {
                const change = kind === 'cancel' ? canceledNow : { slot_released: true };

                setAgenda(current => ({
                    ...current,
                    list: current.list.map(item =>
                        item.id === target.id ? { ...item, ...change } : item,
                    ),
                }));
            } else {
                setClosedDays(current => ({ ...current, [target.day]: kind === 'close' }));
                setAgenda(current => current.day !== target.day ? current : {
                    ...current,
                    // Ativo futuro ao reabrir: a lista é anterior ao fechamento, que o cancelou.
                    list: current.list.map(item =>
                        !item.canceled_at && isUpcoming(item)
                            ? { ...item, ...canceledNow }
                            : item,
                    ),
                });
            }
        }

        // Resultado desconhecido: o estado do dia só volta se for recarregado.
        if (result === 'reload' && !('id' in target)) forgetDay(target.day);

        if (result === 'done' || result === 'reload') {
            setRefresh(current => current + 1);
        }
    }, [confirmation, forgetDay]);

    const selectedDay = dayKey(selectDate);
    const dayClosed: boolean | undefined = closedDays[selectedDay];
    // Os cartões seguem o dia da lista na tela, que pode não ser o selecionado.
    const listClosed: boolean | undefined = agenda.day ? closedDays[agenda.day] : undefined;

    // Só com a carga do dia selecionado dá para afirmar algo sobre ele.
    const dayLoaded = agenda.loaded && agenda.day === selectedDay;
    const loadError = agenda.day === selectedDay ? agenda.error : undefined;
    const emptyText = dayLoaded ? 'Nenhum agendamento neste período' : 'Carregando...';

    const renderRow = (appointment: Appointment) => (
        <AppointmentRow
            key={appointment.id}
            appointment={appointment}
            dayClosed={listClosed}
            releasable={
                agenda.day === selectedDay &&
                listClosed === false &&
                holdsSlot(appointment) &&
                isUpcoming(appointment)
            }
            onCancel={(item, button) => handleAppointmentRequest('cancel', item, button)}
            onRelease={(item, button) => handleAppointmentRequest('release', item, button)}
        />
    );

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
            <DashboardHeader>
                <Notifications onQuery={handleNotificationsQuery} />
            </DashboardHeader>

            <Content>
                <Schedule ref={scheduleRef}>
                    <DayTitle>
                        <h1 ref={headingRef} tabIndex={-1}>Horários agendados</h1>
                        {dayClosed !== undefined &&
                            selectedDay >= dayKey(new Date()) &&
                            // Fechar exige a agenda do dia; a API só fecha até um ano à frente.
                            // Reabrir não depende dela nem tem limite.
                            (dayClosed || (dayLoaded && selectedDay <= dayKey(addYears(new Date(), 1)))) && (
                            <ActionButton
                                type="button"
                                data-day={selectedDay}
                                onClick={event => handleDayRequest(
                                    dayClosed ? 'reopen' : 'close',
                                    event.currentTarget,
                                )}
                            >
                                {dayClosed ? 'Reabrir o dia' : 'Fechar o dia'}
                            </ActionButton>
                        )}
                    </DayTitle>
                    <p>
                       {isToday(selectDate) &&  <span>Hoje</span>}
                        <span>{selectedDateAsText}</span>
                        <span>{selectedWeekDay}</span>
                    </p>    
                    {dayClosed && <ClosedDay>Dia fechado</ClosedDay>}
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

                    {loadError ? (
                    <LoadError>
                        <div role="alert">
                            <p>Não foi possível carregar os agendamentos deste dia.</p>
                            {loadError.detail && <p>{loadError.detail}</p>}
                        </div>
                        {/* aria-disabled em vez de disabled: o foco continua no botão. */}
                        <ActionButton
                            ref={retryRef}
                            type="button"
                            aria-disabled={retrying}
                            onClick={handleRetry}
                        >
                            {retrying ? 'Tentando...' : 'Tentar de novo'}
                        </ActionButton>
                    </LoadError>
                    ) : (
                    <>
                    <Section>
                        <strong>Manhã</strong>
                        {morningAppointments.length === 0 && <p>{emptyText}</p>}
                        {morningAppointments.map(renderRow)}
                    
                    </Section>

                    <Section>
                        <strong>Tarde</strong>
                        {afternoomAppointments.length === 0 && <p>{emptyText}</p>}
                        {afternoomAppointments.map(renderRow)}
                    </Section>
                    </>
                    )}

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
                        disabled={{ before: new Date() }}
                        formatters={{
                            formatWeekdayName: (date) => WEEKDAYS[date.getDay()],
                            formatCaption: (date) =>
                                `${MONTHS[date.getMonth()]} ${date.getFullYear()}`,
                        }}
                    />
                </Calendar>
            </Content>

            {confirmation?.kind === 'cancel' && (
                <CancelDialog target={confirmation.target} onClose={handleConfirmationClose} />
            )}
            {confirmation?.kind === 'release' && (
                <ReleaseDialog target={confirmation.target} onClose={handleConfirmationClose} />
            )}
            {confirmation?.kind === 'close' && (
                <CloseDayDialog target={confirmation.target} onClose={handleConfirmationClose} />
            )}
            {confirmation?.kind === 'reopen' && (
                <ReopenDayDialog target={confirmation.target} onClose={handleConfirmationClose} />
            )}
        </Container>
    )
};

export default Dashboard;
