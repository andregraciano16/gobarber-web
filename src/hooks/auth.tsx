import { createContext, useCallback, useState, useContext } from 'react';
import type { ReactNode } from 'react';
import api from '../services/api';

interface User {
  id: string;
  name: string;
  email: string;
  avatar_url: string;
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
  updateUser(user: User): void
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

const AuthProvider = ({ children }: { children: ReactNode }) => {

  const [ data, setData ] = useState<AuthState>(() => {

    const token = localStorage.getItem('@GoBarder:token');
    const user = localStorage.getItem('@GoBarber:user');

    if (token && user) {
      api.defaults.headers.authorization = `Bearer ${token}`;
      return { token, user: JSON.parse(user) }
    }

    return {} as AuthState;
  });

  const signIn = useCallback(async ({ email, password }: SignInCredentials) => {
    const response = await api.post('sessions', {
      email,
      password,
    });

    const { token, user } = response.data;

    localStorage.setItem('@GoBarder:token', token);
    localStorage.setItem('@GoBarber:user', JSON.stringify(user));
    
    api.defaults.headers.authorization = `Bearer ${token}`;
    
    setData ({ token, user });
  }, []);

  const signOut = useCallback(() => {

    localStorage.removeItem('@GoBarder:token');
    localStorage.removeItem('@GoBarber:user');
    delete api.defaults.headers.authorization;

    setData({} as AuthState);

  }, []);

  const updateUser = useCallback((user: User) => {
    setData({
      token: data.token,
      user,
    })
    localStorage.setItem('@GoBarber:user', JSON.stringify(user));

  }, [setData, data.token]);

  return (
    <AuthContext.Provider value = {{ user: data.user, signIn, signOut, updateUser }}>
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

