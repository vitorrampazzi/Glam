import type { Address } from '../types.js';

export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

/** Valida CPF pelos dígitos verificadores. */
export function isValidCPF(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digits = cpf.split('').map(Number);
  const check = (len: number): number => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += (digits[i] ?? 0) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return check(9) === digits[9] && check(10) === digits[10];
}

export const isValidEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

/** Celular brasileiro com DDD: 11 dígitos, terceiro dígito 9. */
export function isValidCellphone(value: string): boolean {
  const digits = onlyDigits(value);
  return digits.length === 11 && digits[2] === '9';
}

/** CEP com 8 dígitos, com ou sem traço (01001-000 ou 01001000). */
export const isValidCEP = (value: string): boolean => /^\d{5}-?\d{3}$/.test(value.trim());

/** Senha: 8 a 64 caracteres, com pelo menos uma letra e um número. */
export function passwordProblem(value: string): string | null {
  if (value.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (value.length > 64) return 'A senha pode ter no máximo 64 caracteres.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Use letras e números na senha.';
  return null;
}

/** Idade completa em anos na data de referência. */
export function ageOn(birthISO: string, reference: Date = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthISO);
  if (!match) return null;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  let age = reference.getFullYear() - y;
  const beforeBirthday = reference.getMonth() + 1 < m || (reference.getMonth() + 1 === m && reference.getDate() < d);
  if (beforeBirthday) age--;
  return age;
}

/*
 * Regras compartilhadas entre o front e a API (/api). O servidor importa este
 * arquivo, por isso ele não usa nada do navegador.
 */

/** Tamanho máximo de cada texto (o banco usa os mesmos limites). */
export const MAX_LENGTH = {
  nome: 60,
  sobrenome: 60,
  email: 254,
  logradouro: 120,
  numero: 10,
  complemento: 60,
  bairro: 60,
  cidade: 60,
  // "Para mim" manda nome + espaço + sobrenome: 60 + 1 + 60.
  paraQuem: 121,
  busca: 60,
} as const;

/** Siglas das 27 unidades da federação. */
export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

export const isValidUF = (value: string): boolean => (UFS as readonly string[]).includes(value.trim().toUpperCase());

/** E-mail como é guardado e comparado: sem espaços nas pontas e em minúsculas. */
export const normalizeEmail = (value: string): string => value.trim().toLowerCase();

/** Idade mínima para criar conta. */
export const MIN_AGE = 18;

/** Texto de uma linha não aceita caractere de controle (quebra de linha, tab, nulo). */
export function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
}

/**
 * Problema de um texto de uma linha: obrigatório quando há mensagem de
 * obrigatório, sem caractere de controle e dentro do tamanho máximo.
 */
export function textProblem(value: string, max: number, requiredMessage?: string): string | null {
  const v = value.trim();
  if (!v) return requiredMessage ?? null;
  if (v.length > max) return `Use no máximo ${max} caracteres.`;
  if (hasControlChars(v)) return 'Use só letras, números e pontuação.';
  return null;
}

export function emailProblem(value: string): string | null {
  const v = value.trim();
  // O tamanho vale para o e-mail como é guardado: algumas letras crescem em minúsculas (İ vira 2 caracteres).
  if (!isValidEmail(v) || normalizeEmail(v).length > MAX_LENGTH.email || hasControlChars(v)) {
    return 'Informe um e-mail válido.';
  }
  return null;
}

/** Data real no formato AAAA-MM-DD (2026-02-30 não passa). */
export function isValidISODate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  if (y < 1900 || m < 1 || m > 12 || d < 1) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Idade completa entre duas datas AAAA-MM-DD válidas. */
function ageBetween(birthISO: string, todayISO: string): number {
  const [by, bm, bd] = birthISO.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = todayISO.split('-').map(Number) as [number, number, number];
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age--;
  return age;
}

/** Problema na data de nascimento, comparada com a data de hoje (AAAA-MM-DD). */
export function birthDateProblem(birthISO: string, todayISO: string): string | null {
  if (!birthISO.trim()) return 'Informe a data de nascimento.';
  if (!isValidISODate(birthISO) || !isValidISODate(todayISO)) return 'Data de nascimento inválida.';
  const age = ageBetween(birthISO, todayISO);
  if (age < 0 || age > 120) return 'Data de nascimento inválida.';
  if (age < MIN_AGE) return 'É preciso ter 18 anos ou mais.';
  return null;
}

export type AddressErrors = Partial<Record<keyof Address, string>>;

/** Erros de um endereço completo (cadastro ou atendimento em casa). Vazio quando está tudo certo. */
export function addressProblems(address: Address): AddressErrors {
  const errors: AddressErrors = {};
  if (!isValidCEP(address.cep)) errors.cep = 'Informe um CEP válido.';
  const checks: [keyof Address, number, string | undefined][] = [
    ['logradouro', MAX_LENGTH.logradouro, 'Informe a rua ou avenida.'],
    ['numero', MAX_LENGTH.numero, 'Informe o número.'],
    ['complemento', MAX_LENGTH.complemento, undefined],
    ['bairro', MAX_LENGTH.bairro, 'Informe o bairro.'],
    ['cidade', MAX_LENGTH.cidade, 'Informe a cidade.'],
  ];
  for (const [field, max, required] of checks) {
    const problem = textProblem(address[field], max, required);
    if (problem) errors[field] = problem;
  }
  if (!address.uf.trim()) errors.uf = 'Informe a UF.';
  else if (!isValidUF(address.uf)) errors.uf = 'Informe uma UF válida.';
  return errors;
}
