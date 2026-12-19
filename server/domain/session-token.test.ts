import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { isSessionToken, newSessionToken, sessionIdFromToken } from './session-token.js';

describe('token de sessão (D8)', () => {
  it('tem 43 caracteres base64url e muda a cada chamada', () => {
    const tokens = new Set(Array.from({ length: 50 }, () => newSessionToken()));
    expect(tokens.size).toBe(50);
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(isSessionToken(token)).toBe(true);
    }
  });

  it('o id no banco é o SHA-256 hexadecimal do token (64 caracteres)', () => {
    const token = newSessionToken();
    const id = sessionIdFromToken(token);
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(id).toBe(createHash('sha256').update(token).digest('hex'));
    expect(id).not.toContain(token);
  });

  it('recusa token fora do formato', () => {
    const token = newSessionToken();
    for (const value of [undefined, '', token.slice(1), `${token}a`, `${token.slice(1)}=`, `${token.slice(1)}+`, `${token.slice(1)} `]) {
      expect(isSessionToken(value)).toBe(false);
    }
  });
});
