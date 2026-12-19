import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RATE_LIMITS, rateLimitKey, rateLimitSubject, rateLimitWindow } from './rate-limit.js';

describe('limites de tentativa (D10)', () => {
  it('tem os máximos e as janelas do plano', () => {
    expect(RATE_LIMITS.login).toMatchObject({ maximo: 30, janelaSegundos: 900 });
    expect(RATE_LIMITS.loginFalhoEmailIp).toMatchObject({ maximo: 5, janelaSegundos: 900 });
    expect(RATE_LIMITS.loginFalhoEmail).toMatchObject({ maximo: 50, janelaSegundos: 3600 });
    expect(RATE_LIMITS.cadastro).toMatchObject({ maximo: 10, janelaSegundos: 3600 });
    expect(RATE_LIMITS.excluirConta).toMatchObject({ maximo: 5, janelaSegundos: 900 });
    expect(RATE_LIMITS.criarAgendamento).toMatchObject({ maximo: 30, janelaSegundos: 3600 });
    expect(RATE_LIMITS.cancelarAgendamento).toMatchObject({ maximo: 60, janelaSegundos: 3600 });
  });

  it('janela = floor(epoch em segundos / duração), expira no fim dela', () => {
    const now = new Date('2026-12-18T13:05:30.250Z');
    const seconds = now.getTime() / 1000;
    const window = rateLimitWindow(RATE_LIMITS.login, now);
    expect(window.indice).toBe(Math.floor(seconds / 900));
    expect(window.expiraEm.getTime()).toBe((window.indice + 1) * 900 * 1000);
    expect(window.expiraEm.toISOString()).toBe('2026-12-18T13:15:00.000Z');
    // 9 min 29,75 s até o fim: arredonda para cima.
    expect(window.retryAfter).toBe(570);
  });

  it('Retry-After fica entre 1 e a duração da janela', () => {
    const start = rateLimitWindow(RATE_LIMITS.login, new Date('2026-12-18T13:00:00.000Z'));
    expect(start.retryAfter).toBe(900);
    const end = rateLimitWindow(RATE_LIMITS.login, new Date('2026-12-18T13:14:59.999Z'));
    expect(end.retryAfter).toBe(1);
  });

  it('chave = HMAC-SHA256(segredo, acao|sujeito|janela) em hexadecimal, sem o sujeito em claro', () => {
    const subject = rateLimitSubject('pessoa@exemplo.com', '203.0.113.7');
    const key = rateLimitKey('segredo-de-teste-com-32-caracteres!', RATE_LIMITS.loginFalhoEmailIp, subject, 1234);
    const expected = createHmac('sha256', 'segredo-de-teste-com-32-caracteres!')
      .update(`login-falho-email-ip|${subject}|1234`)
      .digest('hex');
    expect(key).toBe(expected);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain('pessoa');
    expect(key).not.toContain('203.0.113.7');
  });

  it('a chave muda com o segredo, a ação, o sujeito e a janela', () => {
    const base = rateLimitKey('a'.repeat(32), RATE_LIMITS.login, 'local', 1);
    expect(rateLimitKey('b'.repeat(32), RATE_LIMITS.login, 'local', 1)).not.toBe(base);
    expect(rateLimitKey('a'.repeat(32), RATE_LIMITS.cadastro, 'local', 1)).not.toBe(base);
    expect(rateLimitKey('a'.repeat(32), RATE_LIMITS.login, 'outro', 1)).not.toBe(base);
    expect(rateLimitKey('a'.repeat(32), RATE_LIMITS.login, 'local', 2)).not.toBe(base);
  });

  it('o sujeito codifica cada parte: e-mail com "|" não se confunde com outra combinação', () => {
    expect(rateLimitSubject('a|b', 'c')).not.toBe(rateLimitSubject('a', 'b|c'));
    expect(rateLimitSubject('a@b.co', '::1')).toBe('a%40b.co|%3A%3A1');
  });
});
