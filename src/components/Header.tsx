import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES } from '../data/categories';
import { Icon } from './Icon';
import './Header.css';

export function Header() {
  const { user, carregando } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [prosOpen, setProsOpen] = useState(false);
  const prosRef = useRef<HTMLLIElement>(null);

  // Fecha os menus ao trocar de página.
  useEffect(() => {
    setOpen(false);
    setProsOpen(false);
  }, [location.pathname, location.hash]);

  // Fecha o submenu ao clicar fora ou apertar Esc.
  useEffect(() => {
    if (!prosOpen) return;
    const onClick = (e: MouseEvent) => {
      if (prosRef.current && !prosRef.current.contains(e.target as Node)) setProsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setProsOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [prosOpen]);

  return (
    <header className="header">
      <div className="container header__inner">
        <Link to="/" className="header__brand" aria-label="Glam, página inicial">
          Glam
        </Link>

        <button
          type="button"
          className="header__toggle"
          aria-expanded={open}
          aria-controls="menu-principal"
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name={open ? 'close' : 'menu'} size={24} />
        </button>

        <nav id="menu-principal" className={`header__nav${open ? ' is-open' : ''}`} aria-label="Principal">
          <ul className="header__list">
            <li>
              <Link to="/#como-funciona" className="header__link">Como funciona</Link>
            </li>
            <li>
              <Link to="/#vantagens" className="header__link">Vantagens</Link>
            </li>
            <li className="header__dropdown" ref={prosRef}>
              <button
                type="button"
                className="header__link header__dropdown-toggle"
                aria-expanded={prosOpen}
                aria-controls="submenu-profissionais"
                onClick={() => setProsOpen((v) => !v)}
              >
                Profissionais <Icon name="chevronDown" size={16} />
              </button>
              <ul id="submenu-profissionais" className={`header__submenu${prosOpen ? ' is-open' : ''}`}>
                {CATEGORIES.map((c) => (
                  <li key={c.id}>
                    <NavLink to={`/profissionais/${c.id}`} className="header__sublink">
                      {c.plural}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </li>
            <li>
              <NavLink to="/quem-somos" className="header__link">Quem somos</NavLink>
            </li>
            {/* Enquanto a sessão carrega, nenhum dos dois estados aparece, para não piscar o errado. */}
            {!carregando && user && (
              <li>
                <NavLink to="/minha-conta" className="btn btn--primary btn--sm header__cta">
                  Olá, {user.nome}
                </NavLink>
              </li>
            )}
            {!carregando && !user && (
              <>
                <li>
                  <NavLink to="/criar-conta" className="header__link">Criar conta</NavLink>
                </li>
                <li>
                  <NavLink to="/entrar" className="btn btn--primary btn--sm header__cta">Entrar</NavLink>
                </li>
              </>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
