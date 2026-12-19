import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { FIXED_NOW, TEST_ORIGIN, testConfig, testPool } from '../test/helpers.js';
import { clientIpFromHeaders, UNKNOWN_CLIENT_IP } from './client-ip.js';

describe('IP do cliente nos limites de tentativa (D10)', () => {
  it('fora da Vercel é sempre local, com qualquer cabeçalho', () => {
    const headers = new Headers({ 'x-real-ip': '203.0.113.5', 'x-forwarded-for': '198.51.100.7' });
    expect(clientIpFromHeaders(headers, false)).toBe('local');
    expect(clientIpFromHeaders(new Headers(), false)).toBe('local');
  });

  it('na Vercel vale só o x-real-ip; o x-forwarded-for nunca entra', () => {
    expect(clientIpFromHeaders(new Headers({ 'x-real-ip': ' 203.0.113.5 ' }), true)).toBe('203.0.113.5');
    const both = new Headers({ 'x-real-ip': '203.0.113.5', 'x-forwarded-for': '198.51.100.7' });
    expect(clientIpFromHeaders(both, true)).toBe('203.0.113.5');
    expect(clientIpFromHeaders(new Headers({ 'x-forwarded-for': '198.51.100.7, 10.0.0.1' }), true)).toBe(UNKNOWN_CLIENT_IP);
    expect(clientIpFromHeaders(new Headers({ 'x-real-ip': '   ' }), true)).toBe(UNKNOWN_CLIENT_IP);
    expect(clientIpFromHeaders(new Headers(), true)).toBe(UNKNOWN_CLIENT_IP);
  });

  it('pela API na Vercel: trocar o x-forwarded-for não foge do limite (sem x-real-ip, todos são desconhecido)', async () => {
    // Sem `clientIp` injetado: vale a leitura de cabeçalhos da própria API.
    const app = createApp({
      config: { ok: true, config: testConfig({ vercel: true }) },
      pool: testPool(),
      now: () => FIXED_NOW,
      log: () => undefined,
    });
    const signUp = (headers: Record<string, string>) =>
      app.request('/api/contas', {
        method: 'POST',
        headers: { Origin: TEST_ORIGIN, 'Content-Type': 'application/json', 'Content-Length': '2', ...headers },
        body: '{}',
      });
    // Cadastro: 10 por hora por IP, contados antes do corpo (corpo vazio dá 400).
    for (let i = 0; i < 10; i += 1) expect((await signUp({ 'x-forwarded-for': `198.51.100.${i}` })).status).toBe(400);
    expect((await signUp({ 'x-forwarded-for': '198.51.100.200' })).status).toBe(429);
    // O x-real-ip, que a borda da Vercel grava, separa o limite de cada cliente.
    expect((await signUp({ 'x-real-ip': '203.0.113.5' })).status).toBe(400);
  });
});
