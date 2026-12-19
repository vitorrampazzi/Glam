import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Footer } from './Footer';
import { Header } from './Header';

/** Aviso de texto que uma navegação deixou em location.state ({ aviso }), ou null. */
export function avisoDaNavegacao(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('aviso' in state)) return null;
  const { aviso } = state as { aviso: unknown };
  return typeof aviso === 'string' && aviso.trim() !== '' ? aviso : null;
}

/** Rola para o topo ao trocar de página, ou até a âncora quando houver #. */
function ScrollManager() {
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash, key]);
  return null;
}

export function Layout() {
  const aviso = avisoDaNavegacao(useLocation().state);
  return (
    <>
      <a href="#conteudo" className="visually-hidden">Pular para o conteúdo</a>
      <ScrollManager />
      <Header />
      <main id="conteudo">
        {aviso && (
          <div className="container">
            <p className="alert alert--info" role="status">{aviso}</p>
          </div>
        )}
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
