import { useState } from 'react';
import { FiUser } from 'react-icons/fi';

import { AvatarPlaceholder } from './styles';

interface AvatarProps {
  url?: string | null;
  alt?: string;
}

const AvatarImage = ({ url, alt }: AvatarProps) => {
  const [failed, setFailed] = useState(false);

  if (url && !failed) {
    return <img src={url} alt={alt} onError={() => setFailed(true)} />;
  }

  // <i>: os estilos de div/span dos cartões não podem atingir o desenho.
  return (
    <AvatarPlaceholder
      role={alt ? 'img' : undefined}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
    >
      <FiUser />
    </AvatarPlaceholder>
  );
};

// A key descarta o erro anterior quando a URL muda.
const Avatar = (props: AvatarProps) => <AvatarImage key={props.url ?? ''} {...props} />;

export default Avatar;
