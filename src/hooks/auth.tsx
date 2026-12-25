import { createContext, useCallback, useState, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { isAxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import api from '../services/api';
import { isUnauthorized } from '../services/unauthorized';
import { useToast } from './toast';

interface User {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  is_provider?: boolean; // ausente (API antiga): painel normal
}

interface SignInCredentials {
  email: string;
  password: string;
}

interface AuthState {
  token: string;
  user: User;
}

interface AuthContextData {
  user: User;
  signIn(credentials: SignInCredentials): Promise<void>;
  signOut(): void;
  // Chame antes de pedir a exclusão; a função devolvida, quando ela terminar.
  startAccountDeletion(): () => void;
  endDeletedAccount(userId: string): void;
  updateUser(user: User): void
  updateProfile(formData: Record<string, string>): Promise<void>;
  // Verdadeiro só enquanto a sessão salva é conferida na abertura do app.
  checkingProfile: boolean;
  // Devolve o is_provider lido; undefined em falha ou na API antiga.
  refreshProfile(): Promise<boolean | undefined>;
}

// Com a API fora a tela não pode ficar presa esperando.
const PROFILE_TIMEOUT = 5_000;

type RequestConfig = InternalAxiosRequestConfig & { retried?: boolean };

function isAccountDeletion(config: InternalAxiosRequestConfig): boolean {
  return config.method === 'post' && /^\/?profile\/deletion\/?$/.test(config.url ?? '');
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

// Sessão salva no navegador, compartilhada entre as abas.
function readStoredSession(): AuthState | undefined {
  const token = localStorage.getItem('@GoBarder:token');
  const user = localStorage.getItem('@GoBarber:user');

  if (!token || !user) {
    return undefined;
  }

  try {
    const parsedUser = JSON.parse(user);
    return parsedUser ? { token, user: parsedUser } : undefined;
  } catch {
    return undefined;
  }
}

// Usuário antes do token: outra aba nunca lê um token novo com o usuário anterior.
function storeSession({ token, user }: AuthState): void {
  localStorage.setItem('@GoBarber:user', JSON.stringify(user));
  localStorage.setItem('@GoBarder:token', token);
}

function isSignInRequest(config: InternalAxiosRequestConfig): boolean {
  return config.method === 'post' && /^\/?sessions\/?$/.test(config.url ?? '');
}

function isProfileUpdate(config: InternalAxiosRequestConfig): boolean {
  return config.method === 'put' && /^\/?profile\/?$/.test(config.url ?? '');
}

const AuthProvider = ({ children }: { children: ReactNode }) => {

  const { addToast } = useToast();

  const [ data, setData ] = useState<AuthState>(() => {

    const session = readStoredSession();

    if (session) {
      api.defaults.headers.authorization = `Bearer ${session.token}`;
      return session;
    }

    return {} as AuthState;
  });

  const [ checkingProfile, setCheckingProfile ] = useState(() => Boolean(data.token));
  const profileRequestRef = useRef<{ token: string; promise: Promise<boolean | undefined> }>(undefined);

  // Sessão vigente, lida fora do ciclo de render.
  const sessionRef = useRef(data);
  // Token que a sessão vigente substituiu, do mesmo usuário (troca de senha).
  const replacedTokenRef = useRef<string | undefined>(undefined);
  // Troca de senha em andamento: termina depois de a sessão nova ser aplicada.
  const passwordChangeRef = useRef<Promise<void> | undefined>(undefined);

  // Exclusão em andamento e o token com que foi pedida.
  const deletionRef = useRef<{ token: string; done: Promise<unknown> }>(undefined);

  const applySession = useCallback((session: AuthState, replacedToken?: string) => {
    sessionRef.current = session;
    replacedTokenRef.current = replacedToken;

    if (session.token) {
      api.defaults.headers.authorization = `Bearer ${session.token}`;
    } else {
      delete api.defaults.headers.authorization;
    }

    setData(session);
  }, []);

  // useLayoutEffect: registra antes das requisições feitas nos useEffect das telas.
  useLayoutEffect(() => {
    const interceptorId = api.interceptors.response.use(undefined, async (error: unknown) => {
      const config: RequestConfig | undefined = isAxiosError(error) ? error.config : undefined;

      if (!config || !isUnauthorized(error) || isSignInRequest(config)) {
        throw error;
      }

      // Durante a troca de senha o token antigo já pode ter sido recusado: espera o
      // resultado (menos o próprio PUT, que esperaria por si mesmo).
      if (!isProfileUpdate(config)) {
        await passwordChangeRef.current;
      }

      const authorization = config.headers.get('Authorization');

      // Excluir a conta derruba o token antes do 204: o 401 das outras requisições
      // dessa sessão espera o fim. Se a exclusão falhar, ele vale normalmente.
      // A troca de senha fica de fora: a exclusão já espera por ela, e as duas travariam.
      const deletion = deletionRef.current;
      if (
        deletion
        && !isAccountDeletion(config)
        && !isProfileUpdate(config)
        && authorization === `Bearer ${deletion.token}`
      ) {
        await deletion.done;
      }

      const session = sessionRef.current;

      if (session.token && authorization === `Bearer ${session.token}`) {
        const stored = readStoredSession();

        if (stored && stored.token !== session.token && stored.user.id === session.user.id) {
          // A senha foi trocada em outra aba: passa a usar a sessão nova.
          applySession(stored, session.token);
        } else {
          // Só apaga o que é desta sessão; outra aba pode ter entrado com outro usuário.
          if (localStorage.getItem('@GoBarder:token') === session.token) {
            localStorage.removeItem('@GoBarder:token');
            localStorage.removeItem('@GoBarber:user');
          }
          applySession({} as AuthState);
          addToast({
            type: 'error',
            title: 'Sessão encerrada',
            description: 'Faça login novamente.',
          });
        }
      }

      // Enviada com o token que acabou de ser substituído: a sessão continua.
      if (replacedTokenRef.current && authorization === `Bearer ${replacedTokenRef.current}`) {
        if (config.method === 'get' && !config.retried) {
          config.headers.set('Authorization', `Bearer ${sessionRef.current.token}`);
          const retryConfig: RequestConfig = { ...config, retried: true };
          return api.request(retryConfig);
        }

        addToast({
          type: 'info',
          title: 'Sua sessão foi atualizada',
          description: 'A última ação não foi concluída, tente novamente.',
        });
      }

      throw error;
    });

    return () => api.interceptors.response.eject(interceptorId);
  }, [addToast, applySession]);

  const signIn = useCallback(async ({ email, password }: SignInCredentials) => {
    const response = await api.post('sessions', {
      email,
      password,
    });

    const { token, user } = response.data;

    storeSession({ token, user });
    applySession({ token, user });
    setCheckingProfile(false);
  }, [applySession]);

  const signOut = useCallback(() => {

    localStorage.removeItem('@GoBarder:token');
    localStorage.removeItem('@GoBarber:user');

    applySession({} as AuthState);
    setCheckingProfile(false);

  }, [applySession]);

  const startAccountDeletion = useCallback(() => {
    let finish: () => void = () => undefined;
    const own = new Promise<void>((resolve) => { finish = resolve; });
    const deletion = {
      token: sessionRef.current.token,
      done: Promise.all([deletionRef.current?.done, own]),
    };
    deletionRef.current = deletion;

    return () => {
      finish();
      deletion.done.then(() => {
        if (deletionRef.current === deletion) {
          deletionRef.current = undefined;
        }
      });
    };
  }, []);

  // Ao contrário do signOut, só encerra o que é da conta excluída: esta ou outra aba
  // pode ter entrado com outro usuário durante a espera.
  const endDeletedAccount = useCallback((userId: string) => {
    if (readStoredSession()?.user.id === userId) {
      localStorage.removeItem('@GoBarder:token');
      localStorage.removeItem('@GoBarber:user');
    }

    if (sessionRef.current.user?.id === userId) {
      applySession({} as AuthState);
      setCheckingProfile(false);
    }
  }, [applySession]);

  // requestToken: token vigente quando a requisição foi feita.
  const saveUser = useCallback((requestToken: string, user: User, newToken?: string) => {
    const session = sessionRef.current;
    const sameSession = session.token === requestToken;

    // Resposta atrasada de uma sessão anterior.
    if (
      !session.token ||
      (!sameSession && replacedTokenRef.current !== requestToken)
    ) {
      return;
    }

    const stored = readStoredSession();

    if (newToken && sameSession) {
      applySession({ token: newToken, user }, session.token);

      // Outra aba pode ter entrado com outro usuário: não toma o lugar dele.
      if (!stored || stored.user.id === user.id) {
        storeSession({ token: newToken, user });
      }
      return;
    }

    applySession({ token: session.token, user }, replacedTokenRef.current);

    if (stored?.user.id === user.id) {
      localStorage.setItem('@GoBarber:user', JSON.stringify(user));
    }
  }, [applySession]);

  const updateUser = useCallback((user: User) => {
    saveUser(data.token, user);
  }, [saveUser, data.token]);

  const updateProfile = useCallback(async (formData: Record<string, string>) => {
    const requestToken = sessionRef.current.token;

    const request = api.put('/profile', formData).then((response) => {
      // O token só vem quando a senha foi trocada e não faz parte do usuário.
      const { token, ...user } = response.data;
      saveUser(requestToken, user, token);
    });

    if (formData.password) {
      const passwordChange = request.catch(() => undefined).then(() => {
        if (passwordChangeRef.current === passwordChange) {
          passwordChangeRef.current = undefined;
        }
      });
      passwordChangeRef.current = passwordChange;
    }

    await request;
  }, [saveUser]);

  // O usuário salvo pode estar desatualizado. Falhas não avisam nem deslogam (o 401 segue o interceptor).
  const refreshProfile = useCallback((): Promise<boolean | undefined> => {
    const { token, user } = sessionRef.current;

    if (!token) {
      return Promise.resolve(undefined);
    }

    if (profileRequestRef.current?.token === token) {
      return profileRequestRef.current.promise;
    }

    // Outra aba pode ter salvo dados mais novos do mesmo usuário.
    const latestUser = () => {
      const stored = readStoredSession()?.user;
      return stored?.id === user.id ? stored : sessionRef.current.user;
    };
    const avatarBefore = latestUser().avatar_url;

    const promise = api.get('/profile', { timeout: PROFILE_TIMEOUT })
      .then((response) => {
        const remote = response.data as Partial<User> | null;

        if (remote?.id !== user.id) {
          return undefined;
        }

        const latest = latestUser();
        const isProvider = typeof remote.is_provider === 'boolean' ? remote.is_provider : undefined;
        // Foto trocada durante a espera prevalece.
        const avatarUrl = latest.avatar_url === avatarBefore ? remote.avatar_url : undefined;

        // Nome e e-mail ficam com a tela de perfil.
        saveUser(token, {
          ...latest,
          avatar_url: avatarUrl !== undefined ? avatarUrl : latest.avatar_url,
          is_provider: isProvider,
        });

        return isProvider;
      })
      .catch(() => undefined)
      .finally(() => {
        if (profileRequestRef.current?.promise === promise) {
          profileRequestRef.current = undefined;
        }
      });

    profileRequestRef.current = { token, promise };
    return promise;
  }, [saveUser]);

  useEffect(() => {
    if (sessionRef.current.token) {
      refreshProfile().finally(() => setCheckingProfile(false));
    }
  }, [refreshProfile]);

  return (
    <AuthContext.Provider
      value = {{ user: data.user, signIn, signOut, startAccountDeletion, endDeletedAccount, updateUser, updateProfile, checkingProfile, refreshProfile }}
    >
      { children }
    </AuthContext.Provider>
  );
};

function useAuth(): AuthContextData {

  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}

export { AuthProvider, useAuth };

