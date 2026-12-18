import { Link } from 'react-router';
import { getCategory } from '../data/categories';
import { formatCurrency } from '../lib/format';
import type { Professional } from '../types';
import { ProfilePhoto } from './ProfilePhoto';
import { Rating } from './Rating';
import './ProfessionalCard.css';

export function ProfessionalCard({ professional: p }: { professional: Professional }) {
  const category = getCategory(p.categoria);
  return (
    <article className="card card--hover pro-card">
      <ProfilePhoto src={p.foto} name={p.nome} size={88} decorative />
      <h3 className="pro-card__name">{p.nome}</h3>
      <p className="pro-card__category">{category?.label}</p>
      <div className="pro-card__meta">
        <Rating value={p.avaliacao} />
        <span className="tag">Preço médio {formatCurrency(p.precoMedio)}</span>
        {p.locais.includes('domicilio') && <span className="tag tag--accent">Vai até você</span>}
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
