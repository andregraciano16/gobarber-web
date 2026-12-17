import { useRef, useState, useCallback } from 'react';
import type { CSSProperties, ComponentType, FocusEvent, InputHTMLAttributes } from 'react';
import type { IconBaseProps } from 'react-icons';
import { FiAlertCircle } from 'react-icons/fi';
import { useFormContext } from 'react-hook-form';

import { Container, Error } from './styles';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  name: string;
  containerStyle?: CSSProperties;
  icon?: ComponentType<IconBaseProps>;
}

const Input = ({ name, containerStyle = {}, icon: Icon, ...rest }: InputProps) => {

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [ isFocused, setIsFocused ] = useState(false);
  const [ isFilled, setIsFilled ] = useState(false);

  const { register, formState: { errors } } = useFormContext();
  const error = errors[name]?.message as string | undefined;

  const { ref, onBlur, ...field } = register(name);

  const handleInputBlur = useCallback((event: FocusEvent<HTMLInputElement>) => {
    onBlur(event);
    setIsFocused(false);
    setIsFilled(!!inputRef.current?.value);
  }, [onBlur]);

  const handleInputFocus = useCallback(() => {
    setIsFocused(true);
  }, []);

  return (
    <Container style={containerStyle} $isErrored={ !!error } $isFilled={ isFilled } $isFocused={ isFocused } >
      { Icon && <Icon size={20} />}
      <input
        {...rest}
        {...field}
        onFocus={ handleInputFocus }
        onBlur={ handleInputBlur }
        ref={(element) => {
          ref(element);
          inputRef.current = element;
        }} />
        { error &&
          <Error title={error}>
            <FiAlertCircle color="c53030" size={20} />
          </Error>
        }
    </Container>
  );
};

export default Input;
