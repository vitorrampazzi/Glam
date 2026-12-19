import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './passwords.js';

describe('senhas com Argon2id (D7)', () => {
  it('gera o hash no formato PHC com os parâmetros do plano e sem a senha', async () => {
    const hash = await hashPassword('Vento7Mar2026');
    expect(hash.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true);
    expect(hash).not.toContain('Vento7Mar2026');
  });

  it('a senha certa verifica e a errada não', async () => {
    const hash = await hashPassword('Vento7Mar2026');
    expect(await verifyPassword(hash, 'Vento7Mar2026')).toBe(true);
    expect(await verifyPassword(hash, 'Vento7Mar2027')).toBe(false);
    expect(await verifyPassword(hash, '')).toBe(false);
  });

  it('a mesma senha gera hashes diferentes (sal aleatório)', async () => {
    expect(await hashPassword('Kx9-praia-sol')).not.toBe(await hashPassword('Kx9-praia-sol'));
  });

  it('sem hash (e-mail sem conta) confere contra o hash fictício e devolve false', async () => {
    expect(await verifyPassword(null, 'Vento7Mar2026')).toBe(false);
    expect(await verifyPassword(null, '')).toBe(false);
  });
});
