import { apiRequest } from '../lib/api';
import type { SessionResponse, SignUpInput, User, UserResponse } from '../types';

/*
 * Conta e sessão, guardadas no servidor da Glam. O cookie de sessão é
 * HttpOnly: o front nunca lê nem guarda token ou senha.
 */

export async function signUp(input: SignUpInput): Promise<User> {
  const { usuario } = await apiRequest<UserResponse>('POST', '/contas', {
    nome: input.nome,
    sobrenome: input.sobrenome,
    email: input.email,
    celular: input.celular,
    cpf: input.cpf,
    nascimento: input.nascimento,
    senha: input.senha,
    endereco: input.endereco,
  });
  return usuario;
}

export async function signIn(email: string, senha: string): Promise<User> {
  const { usuario } = await apiRequest<UserResponse>('POST', '/sessao', { email, senha });
  return usuario;
}

export async function signOut(): Promise<void> {
  await apiRequest<void>('DELETE', '/sessao');
}

/** Usuário da sessão atual, ou null quando não há sessão válida. */
export async function currentUser(): Promise<User | null> {
  const resposta = await apiRequest<SessionResponse>('GET', '/sessao');
  return resposta.usuario ?? null;
}

/** Exclui a conta e todos os agendamentos dela. Pede a senha de novo. */
export async function deleteAccount(senha: string): Promise<void> {
  await apiRequest<void>('DELETE', '/contas/eu', { senha });
}
