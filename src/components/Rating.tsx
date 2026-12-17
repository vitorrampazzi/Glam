import { formatRating } from '../lib/format';
import { Icon } from './Icon';

export function Rating({ value }: { value: number }) {
  return (
    <span className="tag">
      <Icon name="star" size={14} />
      <span aria-hidden="true">{formatRating(value)}</span>
      <span className="visually-hidden">Avaliação {formatRating(value)} de 5</span>
    </span>
  );
}
