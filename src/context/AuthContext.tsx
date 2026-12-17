import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import * as auth from '../services/auth';
import type { SignUpInput, User } from '../types';

interface AuthValue {
  user: User | null;
  signIn: (email: string, senha: string) => Promise<User>;
  signUp: (input: SignUpInput) => Promise<User>;
  signOut: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => auth.currentUser());

  const signIn = useCallback(async (email: string, senha: string) => {
    const u = await auth.signIn(email, senha);
    setUser(u);
    return u;
  }, []);

  const signUp = useCallback(async (input: SignUpInput) => {
    const u = await auth.signUp(input);
    setUser(u);
    return u;
  }, []);

  const signOut = useCallback(() => {
    auth.signOut();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, signIn, signUp, signOut }), [user, signIn, signUp, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return ctx;
}
