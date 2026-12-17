import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';

/** Redireciona para /entrar guardando a página de origem em ?voltar=. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    const voltar = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/entrar?voltar=${voltar}`} replace />;
  }
  return <>{children}</>;
}
