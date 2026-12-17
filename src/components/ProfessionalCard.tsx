import { Link } from 'react-router';
import { getCategory } from '../data/categories';
import { formatCurrency } from '../lib/format';
import type { Professional } from '../types';
import { Avatar } from './Avatar';
import { Rating } from './Rating';
import './ProfessionalCard.css';

export function ProfessionalCard({ professional: p }: { professional: Professional }) {
  const category = getCategory(p.categoria);
  return (
    <article className="card card--hover pro-card">
      <Avatar name={p.nome} size={88} />
      <h3 className="pro-card__name">{p.nome}</h3>
      <p className="pro-card__category">{category?.label}</p>
      <div className="pro-card__meta">
        <Rating value={p.avaliacao} />
        <span className="tag">Preço médio {formatCurrency(p.precoMedio)}</span>
      </div>
      <div className="pro-card__actions">
        <Link to={`/profissional/${p.id}`} className="btn btn--outline btn--sm">
          Detalhes
        </Link>
        <Link to={`/reservar/${p.id}`} className="btn btn--primary btn--sm">
          Reservar
        </Link>
      </div>
    </article>
  );
}
