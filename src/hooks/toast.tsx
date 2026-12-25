import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import ToastContainer from '../components/ToastContainer';

export interface ToastMessage {
  id: string;
  type?: 'success' | 'error' | 'info';
  title: string;
  description?: string;
  leaving?: boolean;
}

interface ToastContextData {
  addToast(messages: Omit<ToastMessage, 'id'>): void;
  removeToast(id: string): void;
}

export const TOAST_EXIT_DURATION = 300;

const ToastContext = createContext<ToastContextData>({} as ToastContextData);

const ToastProvider = ({ children }: { children: ReactNode }) => {

  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const removalTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const timers = removalTimers.current;
    return () => {
      timers.forEach(timer => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const addToast = useCallback(({type, title, description}: Omit<ToastMessage, 'id'>) => {
    const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const toast = {
      id,
      type,
      title,
      description,
    };
    // Um aviso igual ainda na tela dá lugar ao novo, em vez de empilhar (ex.: várias falhas seguidas).
    setMessages((oldMessages) => [...oldMessages.filter(message =>
      message.leaving || message.type !== type ||
      message.title !== title || message.description !== description,
    ), toast]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setMessages(state =>
      state.map(message =>
        message.id === id ? { ...message, leaving: true } : message,
      ),
    );

    setTimeout(() => {
      setMessages(state => state.filter(message => message.id !== id));
    }, TOAST_EXIT_DURATION);
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      { children }
      <ToastContainer messages={messages} />
    </ToastContext.Provider>
  );
};

function useToast(): ToastContextData {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }

  return context;
}

export { ToastProvider, useToast };


