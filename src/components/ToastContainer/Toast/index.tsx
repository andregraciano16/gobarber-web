import { useEffect } from 'react';
import { FiAlertCircle, FiXCircle, FiCheckCircle, FiInfo } from 'react-icons/fi';

import { Container } from './styles';
import { useToast } from '../../../hooks/toast';
import type { ToastMessage } from '../../../hooks/toast';

interface ToastProps {
  message: ToastMessage;
}

const icons = {
  info: <FiInfo size={24} />,
  error: <FiAlertCircle size={24} />,
  success: <FiCheckCircle size={24} />
};

const Toast = ({ message }: ToastProps) => {

  const { removeToast } = useToast();

  useEffect(() => {

    const timer = setTimeout(() => {
      removeToast(message.id);
    }, 3000);

    return () => {
      clearTimeout(timer);
    };

  }, [removeToast, message.id]);

  return (

    <Container $type={message.type}
      $hasDescription={!!message.description}
      $leaving={!!message.leaving}
      data-testid="toast">
      { icons[message.type || 'info']}
      <FiAlertCircle size={20} />

      <div>
        <strong>{message.title}</strong>
        {message.description && <p>{message.description}</p>}
      </div>

      <button type="button" onClick={() => removeToast(message.id)}>
        <FiXCircle size={18} />
      </button>
    </Container>
  );
}

export default Toast;
