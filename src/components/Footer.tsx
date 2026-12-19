import { Link } from 'react-router';
import { CATEGORIES } from '../data/categories';
import { Icon } from './Icon';
import './Footer.css';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div>
          <p className="footer__brand">Glam</p>
          <p className="footer__text">
            Reserve um horário e o profissional de beleza vai até você, com agendamento simples.
          </p>
          <a
            href="https://www.instagram.com/vitorrampazzi/"
            target="_blank"
            rel="noopener noreferrer"
            className="footer__social"
            aria-label="Instagram"
          >
            <Icon name="instagram" />
          </a>
        </div>
        <nav aria-label="Página inicial">
          <h2 className="footer__title">Página completa</h2>
          <ul className="footer__list">
            <li><Link to="/">Página inicial</Link></li>
            <li><Link to="/#como-funciona">Como funciona</Link></li>
            <li><Link to="/#vantagens">Vantagens</Link></li>
          </ul>
        </nav>
        <nav aria-label="Profissionais">
          <h2 className="footer__title">Profissionais</h2>
          <ul className="footer__list">
            {CATEGORIES.map((c) => (
              <li key={c.id}><Link to={`/profissionais/${c.id}`}>{c.plural}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Sobre a Glam">
          <h2 className="footer__title">Sobre a Glam</h2>
          <ul className="footer__list">
            <li><Link to="/quem-somos">Quem somos</Link></li>
            <li>
              <a href="https://www.instagram.com/vitorrampazzi/" target="_blank" rel="noopener noreferrer" className="btn btn--primary btn--sm">
                Contate-nos
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="container footer__bottom">
        <p>Projeto de portfólio. Profissionais, avaliações e preços são fictícios, e os profissionais não recebem pedidos. Contas e agendamentos ficam guardados no servidor da Glam.</p>
      </div>
    </footer>
  );
}
