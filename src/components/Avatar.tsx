import { initials } from '../lib/format';
import './Avatar.css';

interface AvatarProps {
  name: string;
  size?: number;
}

/** Avatar com iniciais. As fotos do protótipo original nunca foram versionadas. */
export function Avatar({ name, size = 96 }: AvatarProps) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = hash % 360;
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.36, ['--avatar-angle' as string]: `${angle}deg` }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
