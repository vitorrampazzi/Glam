import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';

const AVISO_SESSAO_EXPIRADA = 'Sua sessão expirou. Entre de novo para continuar.';

/** Espera a sessão carregar e, sem usuário, redireciona para /entrar guardando a página de origem em ?voltar=. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, carregando, sessaoExpirada } = useAuth();
  const location = useLocation();
  if (carregando) {
    return (
      <section className="container section">
        <p role="status">Carregando...</p>
      </section>
    );
  }
  if (!user) {
    const voltar = encodeURIComponent(location.pathname + location.search);
    return (
      <Navigate
        to={`/entrar?voltar=${voltar}`}
        replace
        state={sessaoExpirada ? { aviso: AVISO_SESSAO_EXPIRADA } : undefined}
      />
    );
  }
  return <>{children}</>;
}
