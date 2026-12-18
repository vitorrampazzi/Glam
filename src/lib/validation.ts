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

export const isValidCEP = (value: string): boolean => onlyDigits(value).length === 8;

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
