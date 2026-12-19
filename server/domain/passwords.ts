import { randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

/**
 * Senhas (D7): Argon2id no formato PHC. O padrão da biblioteca já é o
 * Argon2id; `Algorithm` é um `const enum` só de tipo e não é usado aqui.
 */
export const ARGON2_OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(senha: string): Promise<string> {
  return hash(senha, ARGON2_OPTIONS);
}

let dummyHash: Promise<string> | null = null;

/** Hash de uma senha aleatória, calculado uma vez, para e-mail sem conta. */
function getDummyHash(): Promise<string> {
  dummyHash ??= hash(randomBytes(32).toString('base64url'), ARGON2_OPTIONS);
  return dummyHash;
}

/**
 * Confere a senha. Sem hash (e-mail sem conta), verifica o hash fictício e
 * devolve false: o tempo de resposta não denuncia quais e-mails têm conta.
 * Hash inválido no banco lança erro (vira 500 sem detalhe).
 */
export async function verifyPassword(senhaHash: string | null, senha: string): Promise<boolean> {
  if (senhaHash === null) {
    await verify(await getDummyHash(), senha);
    return false;
  }
  return verify(senhaHash, senha);
}
