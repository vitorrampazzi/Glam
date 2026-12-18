import { newId, readJSON, writeJSON } from '../lib/storage';
import { onlyDigits } from '../lib/validation';
import type { SignUpInput, User } from '../types';

/**
 * Contas de DEMONSTRAÇÃO guardadas só no navegador (localStorage).
 * Não é autenticação real: não existe servidor nem banco ainda.
 * A senha nunca é guardada em texto: guardamos um hash SHA-256 com sal.
 * O CPF não é guardado (só é validado no formulário).
 */

const USERS_KEY = 'glam:users';
const SESSION_KEY = 'glam:session';

interface StoredUser extends User {
  senhaHash: string;
  sal: string;
}

export class AuthError extends Error {}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

const readUsers = (): StoredUser[] => readJSON<StoredUser[]>(USERS_KEY, []);

function toPublic(u: StoredUser): User {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { senhaHash, sal, ...user } = u;
  return user;
}

export async function signUp(input: SignUpInput): Promise<User> {
  const email = input.email.trim().toLowerCase();
  const users = readUsers();
  if (users.some((u) => u.email === email)) throw new AuthError('Já existe uma conta com este e-mail.');
  const sal = newId();
  const stored: StoredUser = {
    id: newId(),
    nome: input.nome.trim(),
    sobrenome: input.sobrenome.trim(),
    email,
    celular: onlyDigits(input.celular),
    nascimento: input.nascimento,
    endereco: input.endereco,
    criadoEm: new Date().toISOString(),
    sal,
    senhaHash: await hashPassword(input.senha, sal),
  };
  writeJSON(USERS_KEY, [...users, stored]);
  writeJSON(SESSION_KEY, stored.id);
  return toPublic(stored);
}

export async function signIn(email: string, senha: string): Promise<User> {
  const user = readUsers().find((u) => u.email === email.trim().toLowerCase());
  if (!user || (await hashPassword(senha, user.sal)) !== user.senhaHash) {
    throw new AuthError('E-mail ou senha incorretos.');
  }
  writeJSON(SESSION_KEY, user.id);
  return toPublic(user);
}

export function signOut(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function currentUser(): User | null {
  const id = readJSON<string | null>(SESSION_KEY, null);
  const user = id ? readUsers().find((u) => u.id === id) : undefined;
  return user ? toPublic(user) : null;
}
