import { createHash } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { describe, expect, it } from 'vitest';
import type { ApiErrorBody, SessionResponse, UserResponse } from '../../src/types.js';
import { toSqlDateTime } from '../db/sql.js';
import { RATE_LIMITS, rateLimitKey, rateLimitSubject, rateLimitWindow, type RateLimitRule } from '../domain/rate-limit.js';
import {
  bookingBody,
  createTestApp,
  criarConta,
  FIXED_NOW,
  OTHER_PASSWORD,
  parseSetCookies,
  readJson,
  signUpBody,
  STRONG_PASSWORD,
  TEST_APP_SECRET,
  testPool,
  type ParsedCookie,
  type TestClient,
} from '../test/helpers.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

async function errorOf(response: Response): Promise<ApiErrorBody['erro']> {
  return (await readJson<ApiErrorBody>(response)).erro;
}

async function login(client: TestClient, email: string, senha: string): Promise<Response> {
  return client.request('POST', '/api/sessao', { json: { email, senha } });
}

function sessionId(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

async function sessionRow(token: string): Promise<RowDataPacket | undefined> {
  const [rows] = await testPool().execute<RowDataPacket[]>(
    'SELECT renovado_em, expira_em, expira_absoluta_em FROM sessoes WHERE id = ?',
    [sessionId(token)],
  );
  return rows[0];
}

/** Contagem gravada de um limite, pela mesma chave HMAC que a API usa. */
async function limitCount(rule: RateLimitRule, subject: string, now: Date): Promise<number> {
  const key = rateLimitKey(TEST_APP_SECRET, rule, subject, rateLimitWindow(rule, now).indice);
  const [rows] = await testPool().execute<RowDataPacket[]>('SELECT contagem FROM limites_tentativas WHERE chave = ?', [key]);
  return Number(rows[0]?.contagem ?? 0);
}

function expectTooMany(response: Response, max: number): void {
  expect(response.status).toBe(429);
  const retryAfter = Number(response.headers.get('retry-after'));
  expect(Number.isInteger(retryAfter)).toBe(true);
  expect(retryAfter).toBeGreaterThanOrEqual(1);
  expect(retryAfter).toBeLessThanOrEqual(max);
}

function expectCleared(cookie: ParsedCookie | undefined, name = 'glam_sessao'): void {
  expect(cookie?.name).toBe(name);
  expect(cookie?.value).toBe('');
  expect(cookie?.attributes.get('max-age')).toBe('0');
}

describe('POST /api/sessao e GET /api/sessao', () => {
  it('login certo: 200 com o usuário e cookie novo; e-mail com outra caixa também entra', async () => {
    const t = createTestApp();
    const { user, input } = await criarConta(t.client(), { email: 'login@exemplo.com' });
    const client = t.client();
    const response = await login(client, '  LOGIN@Exemplo.com ', STRONG_PASSWORD);
    expect(response.status).toBe(200);
    expect(await readJson<UserResponse>(response)).toEqual({ usuario: user });
    expect(client.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await readJson<SessionResponse>(await client.request('GET', '/api/sessao'))).toEqual({ usuario: user });
    expect(input.email).toBe('login@exemplo.com');
    const [rows] = await testPool().execute<RowDataPacket[]>('SELECT ultimo_login_em FROM usuarios WHERE id = ?', [user.id]);
    expect(rows[0]?.ultimo_login_em).toBe(toSqlDateTime(FIXED_NOW));
  });

  it('senha errada e e-mail inexistente dão a mesma resposta 401 credenciais_invalidas, sem cookie', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const wrong = await login(t.client(), input.email, OTHER_PASSWORD);
    const unknown = await login(t.client(), 'ninguem@exemplo.com', OTHER_PASSWORD);
    for (const response of [wrong, unknown]) {
      expect(response.status).toBe(401);
      expect(response.headers.getSetCookie()).toEqual([]);
    }
    const expected = { erro: { codigo: 'credenciais_invalidas', mensagem: 'E-mail ou senha incorretos.' } };
    expect(await readJson(wrong)).toEqual(expected);
    expect(await readJson(unknown)).toEqual(expected);
  });

  it('e-mail inválido ou senha vazia: 400 com campos; estrutura errada: 400 sem campos', async () => {
    const client = createTestApp().client();
    const invalid = await login(client, 'sem-arroba', '');
    expect(invalid.status).toBe(400);
    expect(await errorOf(invalid)).toEqual({
      codigo: 'dados_invalidos',
      mensagem: 'Confira os campos destacados.',
      campos: { email: 'Informe um e-mail válido.', senha: 'Informe a senha.' },
    });
    for (const json of [{ email: 'a@b.co' }, { email: 'a@b.co', senha: 'x', lembrar: true }, { email: 1, senha: 'x' }]) {
      const response = await client.request('POST', '/api/sessao', { json });
      expect(response.status).toBe(400);
      expect((await errorOf(response)).campos).toBeUndefined();
    }
  });

  it('login apaga a sessão do cookie recebido; cadastro também', async () => {
    const t = createTestApp();
    const client = t.client();
    const { input } = await criarConta(client);
    const first = client.token!;
    expect((await login(client, input.email, STRONG_PASSWORD)).status).toBe(200);
    expect(await sessionRow(first)).toBeUndefined();
    const second = client.token!;
    expect(await sessionRow(second)).toBeDefined();
    await criarConta(client);
    expect(await sessionRow(second)).toBeUndefined();
  });

  it('GET /api/sessao sem cookie: usuario null e nenhum Set-Cookie', async () => {
    const response = await createTestApp().client().request('GET', '/api/sessao');
    expect(response.status).toBe(200);
    expect(await readJson<SessionResponse>(response)).toEqual({ usuario: null });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('DELETE /api/sessao: 204, apaga a sessão no banco e o cookie; sem cookie continua 204', async () => {
    const t = createTestApp();
    const client = t.client();
    await criarConta(client);
    const token = client.token!;
    const response = await client.request('DELETE', '/api/sessao');
    expect(response.status).toBe(204);
    expectCleared(parseSetCookies(response).find((c) => c.name === 'glam_sessao'));
    expect(await sessionRow(token)).toBeUndefined();
    const again = await t.client().request('DELETE', '/api/sessao');
    expect(again.status).toBe(204);
    expectCleared(parseSetCookies(again)[0]);
    // O token antigo não vale mais.
    const old = await t.client().request('GET', '/api/sessao', { headers: { Cookie: `glam_sessao=${token}` } });
    expect(await readJson<SessionResponse>(old)).toEqual({ usuario: null });
  });
});

describe('limites de tentativa (A9, D10)', () => {
  it('5 logins errados do mesmo e-mail e IP: 401; o 6º: 429 com Retry-After, mesmo com a senha certa', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const attacker = t.client();
    for (let i = 0; i < 5; i += 1) expect((await login(attacker, input.email, OTHER_PASSWORD)).status).toBe(401);
    const sixth = await login(attacker, input.email, OTHER_PASSWORD);
    expectTooMany(sixth, 900);
    expect(await errorOf(sixth)).toEqual({
      codigo: 'muitas_tentativas',
      mensagem: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
    });
    expectTooMany(await login(attacker, input.email, STRONG_PASSWORD), 900);
    // Outro IP com o mesmo e-mail ainda entra (o limite por e-mail sozinho é 50 por hora).
    expect((await login(t.client(), input.email, STRONG_PASSWORD)).status).toBe(200);
    // Passada a janela de 15 minutos, o mesmo IP volta a poder tentar.
    t.clock.now = new Date(FIXED_NOW.getTime() + 15 * 60 * 1000);
    expect((await login(attacker, input.email, STRONG_PASSWORD)).status).toBe(200);
  });

  it('50 falhas do mesmo e-mail, de IPs diferentes: a 51ª é barrada', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    for (let i = 0; i < 10; i += 1) {
      const client = t.client();
      for (let j = 0; j < 5; j += 1) expect((await login(client, input.email, OTHER_PASSWORD)).status).toBe(401);
    }
    expectTooMany(await login(t.client(), input.email, STRONG_PASSWORD), 3600);
  });

  it('10 logins errados em paralelo, mesmo e-mail e IP: no máximo 5 respostas 401 e o resto 429', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const attacker = t.client();
    const statuses = await Promise.all(
      Array.from({ length: 10 }, async () => (await login(attacker, input.email, OTHER_PASSWORD)).status),
    );
    expect(statuses.filter((s) => s === 401).length).toBeLessThanOrEqual(5);
    expect(statuses.every((s) => s === 401 || s === 429)).toBe(true);
    // Depois da rajada, nem a senha certa entra por esse IP nesta janela.
    expectTooMany(await login(attacker, input.email, STRONG_PASSWORD), 900);
  });

  it('teto por e-mail em paralelo: 11 IPs com 5 logins errados cada, no máximo 50 respostas 401', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const attackers = Array.from({ length: 11 }, () => t.client());
    const statuses = await Promise.all(
      attackers.flatMap((attacker) =>
        Array.from({ length: 5 }, async () => (await login(attacker, input.email, OTHER_PASSWORD)).status),
      ),
    );
    expect(statuses.filter((s) => s === 401).length).toBeLessThanOrEqual(50);
    expect(statuses.every((s) => s === 401 || s === 429)).toBe(true);
    // O teto da hora chegou: a senha certa, de outro IP, também leva 429.
    expectTooMany(await login(t.client(), input.email, STRONG_PASSWORD), 3600);
  });

  it('login certo devolve a reserva: só falha conta no limite', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const client = t.client();
    for (let i = 0; i < 4; i += 1) expect((await login(client, input.email, OTHER_PASSWORD)).status).toBe(401);
    expect((await login(client, input.email, STRONG_PASSWORD)).status).toBe(200);
    expect((await login(client, input.email, OTHER_PASSWORD)).status).toBe(401);
    expectTooMany(await login(client, input.email, OTHER_PASSWORD), 900);
    expect(await limitCount(RATE_LIMITS.loginFalhoEmail, rateLimitSubject(input.email), t.clock.now)).toBe(5);
  });

  it('tentativa barrada pelo limite de e-mail e IP não soma no limite só por e-mail', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const attacker = t.client();
    for (let i = 0; i < 5; i += 1) expect((await login(attacker, input.email, OTHER_PASSWORD)).status).toBe(401);
    for (let i = 0; i < 10; i += 1) expectTooMany(await login(attacker, input.email, OTHER_PASSWORD), 900);
    expect(await limitCount(RATE_LIMITS.loginFalhoEmail, rateLimitSubject(input.email), t.clock.now)).toBe(5);
  });

  it('31ª tentativa de login do mesmo IP: 429', async () => {
    const t = createTestApp();
    const client = t.client();
    for (let i = 0; i < 30; i += 1) expect((await login(client, `pessoa${i}@exemplo.com`, OTHER_PASSWORD)).status).toBe(401);
    expectTooMany(await login(client, 'mais.uma@exemplo.com', OTHER_PASSWORD), 900);
    // Corpo inválido também conta (o limite vem antes do corpo).
    expectTooMany(await client.request('POST', '/api/sessao', { json: {} }), 900);
  });

  it('11º cadastro do mesmo IP: 429 e nada gravado', async () => {
    const t = createTestApp();
    const client = t.client();
    for (let i = 0; i < 10; i += 1) {
      expect((await client.request('POST', '/api/contas', { json: signUpBody({ cpf: '1' }) })).status).toBe(400);
    }
    expectTooMany(await client.request('POST', '/api/contas', { json: signUpBody() }), 3600);
    const [rows] = await testPool().query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM usuarios');
    expect(Number(rows[0]?.n)).toBe(0);
  });

  it('6ª exclusão de conta: 429, mesmo com a senha certa, e a conta fica', async () => {
    const client = createTestApp().client();
    const { user } = await criarConta(client);
    for (let i = 0; i < 5; i += 1) {
      expect((await client.request('DELETE', '/api/contas/eu', { json: { senha: OTHER_PASSWORD } })).status).toBe(403);
    }
    expectTooMany(await client.request('DELETE', '/api/contas/eu', { json: { senha: STRONG_PASSWORD } }), 900);
    const [rows] = await testPool().execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM usuarios WHERE id = ?', [user.id]);
    expect(Number(rows[0]?.n)).toBe(1);
  });

  it('31º pedido de agendamento: 429', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    for (let i = 0; i < 30; i += 1) {
      expect((await client.request('POST', '/api/agendamentos', { json: bookingBody({ horario: '09:30' }) })).status).toBe(400);
    }
    expectTooMany(await client.request('POST', '/api/agendamentos', { json: bookingBody() }), 3600);
  });

  it('61º cancelamento: 429', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    const id = '00000000-0000-4000-8000-000000000000';
    for (let i = 0; i < 60; i += 1) {
      expect((await client.request('POST', `/api/agendamentos/${id}/cancelamento`)).status).toBe(404);
    }
    expectTooMany(await client.request('POST', `/api/agendamentos/${id}/cancelamento`), 3600);
  });

  it('a tabela de limites guarda só HMAC: nem e-mail nem IP', async () => {
    const t = createTestApp();
    const client = t.client();
    client.ip = '203.0.113.99';
    await login(client, 'limite@exemplo.com', OTHER_PASSWORD);
    const [rows] = await testPool().query<RowDataPacket[]>('SELECT chave, contagem FROM limites_tentativas');
    expect(rows.length).toBe(3);
    const text = JSON.stringify(rows);
    expect(text).not.toContain('limite@exemplo.com');
    expect(text).not.toContain('203.0.113.99');
    for (const row of rows) expect(String(row.chave)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('cookie de sessão (A12)', () => {
  it('fora da Vercel: glam_sessao, HttpOnly, SameSite=Strict, Path=/, Max-Age=604800, sem Secure e sem Domain', async () => {
    const client = createTestApp().client();
    const response = await client.request('POST', '/api/contas', { json: signUpBody() });
    expect(response.status).toBe(201);
    const cookies = parseSetCookies(response);
    expect(cookies).toHaveLength(1);
    const cookie = cookies[0]!;
    expect(cookie.name).toBe('glam_sessao');
    expect(cookie.value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(cookie.attributes.get('httponly')).toBe(true);
    expect(cookie.attributes.get('samesite')).toBe('Strict');
    expect(cookie.attributes.get('path')).toBe('/');
    expect(cookie.attributes.get('max-age')).toBe('604800');
    expect(cookie.attributes.has('secure')).toBe(false);
    expect(cookie.attributes.has('domain')).toBe(false);
  });

  it('com VERCEL=1: __Host-glam_sessao com Secure; apagar usa o mesmo nome e atributos com Max-Age=0', async () => {
    const t = createTestApp({ vercel: true });
    const client = t.client();
    const { input } = await criarConta(client);
    const response = await login(client, input.email, STRONG_PASSWORD);
    const cookie = parseSetCookies(response)[0]!;
    expect(cookie.name).toBe('__Host-glam_sessao');
    expect(cookie.value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(cookie.attributes.get('secure')).toBe(true);
    expect(cookie.attributes.get('httponly')).toBe(true);
    expect(cookie.attributes.get('samesite')).toBe('Strict');
    expect(cookie.attributes.get('path')).toBe('/');
    expect(cookie.attributes.get('max-age')).toBe('604800');
    expect(cookie.attributes.has('domain')).toBe(false);
    // O cookie sem o prefixo não vale na Vercel.
    const plain = await t.client().request('GET', '/api/sessao', { headers: { Cookie: `glam_sessao=${client.token}` } });
    expect(await readJson<SessionResponse>(plain)).toEqual({ usuario: null });
    expect((await readJson<SessionResponse>(await client.request('GET', '/api/sessao'))).usuario).not.toBeNull();
    const out = await client.request('DELETE', '/api/sessao');
    const cleared = parseSetCookies(out)[0]!;
    expectCleared(cleared, '__Host-glam_sessao');
    expect(cleared.attributes.get('secure')).toBe(true);
    expect(cleared.attributes.get('httponly')).toBe(true);
    expect(cleared.attributes.get('samesite')).toBe('Strict');
    expect(cleared.attributes.get('path')).toBe('/');
  });
});

describe('validade e renovação da sessão (A13)', () => {
  it('expira_em no passado: usuario null, cookie apagado e 401 nas rotas com sessão', async () => {
    const t = createTestApp();
    const client = t.client();
    await criarConta(client);
    const token = client.token!;
    await testPool().execute('UPDATE sessoes SET expira_em = ? WHERE id = ?', [toSqlDateTime(new Date(FIXED_NOW.getTime() - 1000)), sessionId(token)]);
    const response = await client.request('GET', '/api/sessao');
    expect(await readJson<SessionResponse>(response)).toEqual({ usuario: null });
    expectCleared(parseSetCookies(response)[0]);
    const protectedRoute = await t.client().request('GET', '/api/agendamentos', { headers: { Cookie: `glam_sessao=${token}` } });
    expect(protectedRoute.status).toBe(401);
    expect((await errorOf(protectedRoute)).codigo).toBe('nao_autenticado');
    expectCleared(parseSetCookies(protectedRoute)[0]);
  });

  it('expira_absoluta_em no passado: usuario null, cookie apagado e 401 nas rotas com sessão', async () => {
    const t = createTestApp();
    const client = t.client();
    await criarConta(client);
    const token = client.token!;
    await testPool().execute('UPDATE sessoes SET expira_absoluta_em = ? WHERE id = ?', [toSqlDateTime(FIXED_NOW), sessionId(token)]);
    const response = await client.request('GET', '/api/sessao');
    expect(await readJson<SessionResponse>(response)).toEqual({ usuario: null });
    expectCleared(parseSetCookies(response)[0]);
    const protectedRoute = await t.client().request('POST', '/api/agendamentos', {
      json: bookingBody(),
      headers: { Cookie: `glam_sessao=${token}` },
    });
    expect(protectedRoute.status).toBe(401);
  });

  it('cookie com formato inválido ou de sessão inexistente: usuario null e cookie apagado', async () => {
    const t = createTestApp();
    for (const value of ['abc', 'x'.repeat(44), `${'a'.repeat(42)}=`, 'a'.repeat(43)]) {
      const response = await t.client().request('GET', '/api/sessao', { headers: { Cookie: `glam_sessao=${value}` } });
      expect(response.status).toBe(200);
      expect(await readJson<SessionResponse>(response)).toEqual({ usuario: null });
      expectCleared(parseSetCookies(response)[0]);
    }
  });

  it('renova depois de 24 h (reenviando o cookie) e nunca passa de expira_absoluta_em', async () => {
    const t = createTestApp();
    const client = t.client();
    await criarConta(client);
    const token = client.token!;
    const created = await sessionRow(token);
    expect(created).toMatchObject({
      renovado_em: toSqlDateTime(FIXED_NOW),
      expira_em: toSqlDateTime(new Date(FIXED_NOW.getTime() + 7 * DAY)),
      expira_absoluta_em: toSqlDateTime(new Date(FIXED_NOW.getTime() + 30 * DAY)),
    });

    // 23 h depois: vale, mas não renova.
    t.clock.now = new Date(FIXED_NOW.getTime() + 23 * HOUR);
    const early = await client.request('GET', '/api/sessao');
    expect((await readJson<SessionResponse>(early)).usuario).not.toBeNull();
    expect(early.headers.getSetCookie()).toEqual([]);
    expect(await sessionRow(token)).toMatchObject({ renovado_em: toSqlDateTime(FIXED_NOW) });

    // Um uso por dia: renova cada vez, até o limite absoluto de 30 dias.
    const absolute = toSqlDateTime(new Date(FIXED_NOW.getTime() + 30 * DAY));
    for (let day = 1; day <= 29; day += 1) {
      t.clock.now = new Date(FIXED_NOW.getTime() + day * DAY);
      const response = await client.request('GET', '/api/sessao');
      expect((await readJson<SessionResponse>(response)).usuario, `dia ${day}`).not.toBeNull();
      const cookie = parseSetCookies(response)[0];
      expect(cookie?.value).toBe(token);
      expect(cookie?.attributes.get('max-age')).toBe('604800');
      const row = await sessionRow(token);
      const expected = new Date(Math.min(t.clock.now.getTime() + 7 * DAY, FIXED_NOW.getTime() + 30 * DAY));
      expect(row).toMatchObject({ renovado_em: toSqlDateTime(t.clock.now), expira_em: toSqlDateTime(expected), expira_absoluta_em: absolute });
      expect(String(row?.expira_em) <= absolute).toBe(true);
    }

    // No 30º dia a sessão acaba, mesmo usada todo dia.
    t.clock.now = new Date(FIXED_NOW.getTime() + 30 * DAY);
    const expired = await client.request('GET', '/api/sessao');
    expect(await readJson<SessionResponse>(expired)).toEqual({ usuario: null });
    expectCleared(parseSetCookies(expired)[0]);
  });

  it('sem uso por 7 dias a sessão expira', async () => {
    const t = createTestApp();
    const client = t.client();
    await criarConta(client);
    t.clock.now = new Date(FIXED_NOW.getTime() + 7 * DAY);
    expect(await readJson<SessionResponse>(await client.request('GET', '/api/sessao'))).toEqual({ usuario: null });
  });
});
