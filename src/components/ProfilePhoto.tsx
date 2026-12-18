import { useState } from 'react';
import { Avatar } from './Avatar';
import './ProfilePhoto.css';

interface ProfilePhotoProps {
  src: string;
  name: string;
  size?: number; // padrão 96, igual ao Avatar
  className?: string; // só vale para a <img>; o Avatar de reserva não recebe
  decorative?: boolean; // true quando o nome já aparece no texto ao lado: alt vazio
  eager?: boolean; // true para foto acima da dobra (carregamento imediato); padrão lazy
}

/** Foto do profissional ou da equipe. Se a imagem não carregar, mostra o Avatar de iniciais. */
export function ProfilePhoto({ src, name, size = 96, className, decorative = false, eager = false }: ProfilePhotoProps) {
  // Guarda o src que falhou (não um booleano): uma nova foto aparece sem useEffect.
  const [falhou, setFalhou] = useState<string | null>(null);

  if (falhou === src) return <Avatar name={name} size={size} />;

  return (
    <img
      src={src}
      alt={decorative ? '' : name}
      width={size}
      height={size}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={className ? `profile-photo ${className}` : 'profile-photo'}
      onError={() => setFalhou(src)}
    />
  );
}
