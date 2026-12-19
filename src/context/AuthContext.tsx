import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { onSessionExpired } from '../lib/api';
import * as auth from '../services/auth';
import type { SignUpInput, User } from '../types';

interface AuthValue {
  user: User | null;
  /** true até a primeira resposta de GET /api/sessao. */
  carregando: boolean;
  /** true quando a API avisou que a sessão expirou (até a pessoa entrar de novo). */
  sessaoExpirada: boolean;
  signIn: (email: string, senha: string) => Promise<User>;
  signUp: (input: SignUpInput) => Promise<User>;
  /** Sai da conta. `depois` (a navegação) entra junto com o usuário nulo, na mesma transição. */
  signOut: (depois?: () => void) => Promise<void>;
  /** Exclui a conta. `depois` (a navegação) entra junto com o usuário nulo, na mesma transição. */
  deleteAccount: (senha: string, depois?: () => void) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [sessaoExpirada, setSessaoExpirada] = useState(false);
  // Muda a cada entrada, saída ou expiração: a resposta da sessão inicial que chegar depois disso fica velha.
  const versao = useRef(0);

  useEffect(() => {
    const inicio = versao.current;
    let ativo = true;
    auth
      .currentUser()
      .catch(() => null) // API fora do ar: segue sem usuário; a tela de login mostra o erro quando a pessoa tentar entrar.
      .then((u) => {
        if (!ativo) return;
        if (versao.current === inicio) setUser(u);
        setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(
    () =>
      onSessionExpired(() => {
        versao.current += 1;
        setUser(null);
        setSessaoExpirada(true);
        setCarregando(false);
      }),
    [],
  );

  const entrou = useCallback((u: User) => {
    versao.current += 1;
    setUser(u);
    setSessaoExpirada(false);
    setCarregando(false);
  }, []);

  /** A API já confirmou a saída: navegação e usuário nulo na mesma transição, sem passar pelo RequireAuth. */
  const saiu = useCallback((depois?: () => void) => {
    versao.current += 1;
    startTransition(() => {
      depois?.();
      setUser(null);
      setSessaoExpirada(false);
    });
  }, []);

  const signIn = useCallback(
    async (email: string, senha: string) => {
      const u = await auth.signIn(email, senha);
      entrou(u);
      return u;
    },
    [entrou],
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      const u = await auth.signUp(input);
      entrou(u);
      return u;
    },
    [entrou],
  );

  const signOut = useCallback(
    async (depois?: () => void) => {
      await auth.signOut();
      saiu(depois);
    },
    [saiu],
  );

  const deleteAccount = useCallback(
    async (senha: string, depois?: () => void) => {
      await auth.deleteAccount(senha);
      saiu(depois);
    },
    [saiu],
  );

  const value = useMemo(
    () => ({ user, carregando, sessaoExpirada, signIn, signUp, signOut, deleteAccount }),
    [user, carregando, sessaoExpirada, signIn, signUp, signOut, deleteAccount],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return ctx;
}
