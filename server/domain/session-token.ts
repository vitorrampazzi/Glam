import { createHash, randomBytes } from 'node:crypto';

/** 32 bytes em base64url, sem preenchimento: 43 caracteres. */
const SESSION_TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** Token novo do cookie de sessão (D8). Nunca é gravado no banco. */
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function isSessionToken(value: string | undefined): value is string {
  return value !== undefined && SESSION_TOKEN.test(value);
}

/** Id da sessão no banco: SHA-256 do token, em hexadecimal (64 caracteres). */
export function sessionIdFromToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
