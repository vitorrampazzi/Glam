import { formatRating } from '../lib/format';
import { Icon } from './Icon';

export function Rating({ value }: { value: number }) {
  return (
    <span className="tag" aria-label={`Avaliação ${formatRating(value)} de 5`}>
      <Icon name="star" size={14} />
      {formatRating(value)}
    </span>
  );
}
