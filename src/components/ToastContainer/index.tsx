import { Container } from './styles';
import type { ToastMessage } from '../../hooks/toast';
import Toast from './Toast';

interface ToastContainerProps {
  messages: ToastMessage[];
}

const ToastContainer = ({ messages }: ToastContainerProps) => (
  <Container>
    {messages.map(message => (
      <Toast key={message.id} message={message} />
    ))}
  </Container>
);

export default ToastContainer;
