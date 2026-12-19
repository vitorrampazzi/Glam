import { z } from 'zod';
import { businessNow } from '../../src/lib/calendar.js';
import {
  addressProblems,
  birthDateProblem,
  emailProblem,
  isValidCellphone,
  isValidCPF,
  MAX_LENGTH,
  normalizeEmail,
  onlyDigits,
  passwordProblem,
  textProblem,
} from '../../src/lib/validation.js';
import type { Address } from '../../src/types.js';
import { invalidData, type FieldErrors } from '../http/errors.js';
import { COMMON_PASSWORD_MESSAGE, isCommonPassword } from './common-passwords.js';

/*
 * Corpos da API (D11): estrutura com zod estrito (campo a mais, tipo errado ou
 * null no lugar de texto = 400 sem `campos`) e, depois, o conteúdo com as
 * mesmas funções e mensagens do front (400 com `campos`).
 */

export const AddressSchema = z.strictObject({
  cep: z.string(),
  logradouro: z.string(),
  numero: z.string(),
  complemento: z.string(),
  bairro: z.string(),
  cidade: z.string(),
  uf: z.string(),
});

export const SignUpSchema = z.strictObject({
  nome: z.string(),
  sobrenome: z.string(),
  email: z.string(),
  celular: z.string(),
  cpf: z.string(),
  nascimento: z.string(),
  senha: z.string(),
  endereco: AddressSchema.nullable(),
});

export const SignInSchema = z.strictObject({
  email: z.string(),
  senha: z.string(),
});

export const DeleteAccountSchema = z.strictObject({
  senha: z.string(),
});

export const NewBookingSchema = z.strictObject({
  professionalId: z.string(),
  servico: z.string(),
  data: z.string(),
  horario: z.string(),
  local: z.string(),
  endereco: AddressSchema.nullable(),
  paraQuem: z.string(),
});

export type SignUpBody = z.infer<typeof SignUpSchema>;
export type NewBookingBody = z.infer<typeof NewBookingSchema>;

/** Mensagem de senha vazia no login e na exclusão de conta. */
export const EMPTY_PASSWORD_MESSAGE = 'Informe a senha.';

/** Erros do endereço com os nomes simples (cep, logradouro...). */
export function addressFieldErrors(address: Address): FieldErrors {
  const errors: FieldErrors = {};
  for (const [field, message] of Object.entries(addressProblems(address))) {
    if (message) errors[field] = message;
  }
  return errors;
}

/** Endereço como é gravado: textos sem espaços nas pontas, CEP só com dígitos, UF em maiúsculas. */
export function normalizeAddress(address: Address): Address {
  return {
    cep: onlyDigits(address.cep),
    logradouro: address.logradouro.trim(),
    numero: address.numero.trim(),
    complemento: address.complemento.trim(),
    bairro: address.bairro.trim(),
    cidade: address.cidade.trim(),
    uf: address.uf.trim().toUpperCase(),
  };
}

export interface NewUserData {
  nome: string;
  sobrenome: string;
  email: string;
  /** Só dígitos. */
  celular: string;
  nascimento: string;
  senha: string;
  endereco: Address | null;
}

function put(errors: FieldErrors, field: string, message: string | null): void {
  if (message) errors[field] = message;
}

/**
 * Cadastro: junta todos os erros de campo numa resposta 400 só. O CPF é só
 * conferido e não sai daqui (nunca é gravado nem registrado).
 */
export function validateSignUp(input: SignUpBody, now: Date): NewUserData {
  const errors: FieldErrors = {};
  put(errors, 'nome', textProblem(input.nome, MAX_LENGTH.nome, 'Informe o nome.'));
  put(errors, 'sobrenome', textProblem(input.sobrenome, MAX_LENGTH.sobrenome, 'Informe o sobrenome.'));
  put(errors, 'email', emailProblem(input.email));
  put(errors, 'celular', isValidCellphone(input.celular) ? null : 'Informe um celular válido com DDD.');
  put(errors, 'cpf', isValidCPF(input.cpf) ? null : 'CPF inválido.');
  put(errors, 'nascimento', birthDateProblem(input.nascimento, businessNow(now).date));
  put(errors, 'senha', passwordProblem(input.senha) ?? (isCommonPassword(input.senha) ? COMMON_PASSWORD_MESSAGE : null));
  if (input.endereco) Object.assign(errors, addressFieldErrors(input.endereco));
  if (Object.keys(errors).length > 0) throw invalidData(errors);
  return {
    nome: input.nome.trim(),
    sobrenome: input.sobrenome.trim(),
    email: normalizeEmail(input.email),
    celular: onlyDigits(input.celular),
    nascimento: input.nascimento,
    senha: input.senha,
    endereco: input.endereco ? normalizeAddress(input.endereco) : null,
  };
}

/** Login: e-mail com formato válido e senha não vazia. Devolve o e-mail normalizado. */
export function validateSignIn(input: z.infer<typeof SignInSchema>): { email: string; senha: string } {
  const errors: FieldErrors = {};
  put(errors, 'email', emailProblem(input.email));
  put(errors, 'senha', input.senha === '' ? EMPTY_PASSWORD_MESSAGE : null);
  if (Object.keys(errors).length > 0) throw invalidData(errors);
  return { email: normalizeEmail(input.email), senha: input.senha };
}

/** Exclusão de conta: senha não vazia. */
export function validateDeleteAccount(input: z.infer<typeof DeleteAccountSchema>): { senha: string } {
  if (input.senha === '') throw invalidData({ senha: EMPTY_PASSWORD_MESSAGE });
  return { senha: input.senha };
}
