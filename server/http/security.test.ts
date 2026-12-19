import { describe, expect, it } from 'vitest';
import type { ApiErrorBody } from '../../src/types.js';
import { createApp } from '../app.js';
import type { DatabasePool } from '../db/pool.js';
import type { LogEntry } from '../log.js';
import {
  bookingBody,
  createTestApp,
  criarConta,
  OTHER_PASSWORD,
  readJson,
  signUpBody,
  STRONG_PASSWORD,
  TEST_ORIGIN,
  type TestClient,
} from '../test/helpers.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PUBLIC_CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';

/** Os cabeçalhos de D14 e o X-Request-Id gerado pelo servidor, sem nada de CORS. */
function expectSecurityHeaders(response: Response, cacheControl = 'no-store'): void {
  const h = response.headers;
  expect(h.get('cache-control')).toBe(cacheControl);
  expect(h.get('content-security-policy')).toBe("default-src 'none'; frame-ancestors 'none'");
  expect(h.get('x-content-type-options')).toBe('nosniff');
  expect(h.get('referrer-policy')).toBe('no-referrer');
  expect(h.get('cross-origin-resource-policy')).toBe('same-origin');
  expect(h.get('x-frame-options')).toBe('DENY');
  expect(h.get('x-request-id')).toMatch(UUID);
  for (const name of h.keys()) expect(name.startsWith('access-control-')).toBe(false);
}

async function errorOf(response: Response): Promise<ApiErrorBody['erro']> {
  return (await readJson<ApiErrorBody>(response)).erro;
}

/** Banco que sempre falha com o erro dado (para 500 e 503 sem depender do banco de verdade). */
function failingPool(error: Error): DatabasePool {
  return {
    query: () => Promise.reject(error),
    execute: () => Promise.reject(error),
    getConnection: () => Promise.reject(error),
  } as unknown as DatabasePool;
}

function dbError(message: string, code: string, extra: Record<string, unknown> = {}): Error {
  return Object.assign(new Error(message), { code, ...extra });
}

/** Corpo de login com espaços no fim do JSON até ter exatamente `size` bytes. */
function paddedLogin(email: string, senha: string, size: number): string {
  const base = JSON.stringify({ email, senha });
  return `${base.slice(0, -1)}${' '.repeat(size - Buffer.byteLength(base))}}`;
}

function streamOf(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 4096) controller.enqueue(bytes.slice(i, i + 4096));
      controller.close();
    },
  });
}

describe('origem (A10, D9)', () => {
  it('método que muda estado sem Origin, com Origin de outro site, null ou Sec-Fetch-Site de fora: 403', async () => {
    const t = createTestApp();
    const client = t.client();
    const attempts: { origin?: string | null; site?: string }[] = [
      { origin: null },
      { origin: 'https://evil.example' },
      { origin: 'null' },
      { origin: 'https://localhost' },
      { origin: 'http://localhost:5173' },
      { origin: 'http://localhost/' },
      { origin: 'HTTP://LOCALHOST' },
      { origin: TEST_ORIGIN, site: 'cross-site' },
      { origin: TEST_ORIGIN, site: 'same-site' },
      { origin: TEST_ORIGIN, site: 'none' },
    ];
    for (const { origin, site } of attempts) {
      const headers: Record<string, string> = site ? { 'Sec-Fetch-Site': site } : {};
      const response = await client.request('POST', '/api/sessao', { json: { email: 'a@b.co', senha: 'x' }, origin, headers });
      expect(response.status, `${origin} ${site}`).toBe(403);
      expect(await errorOf(response)).toEqual({ codigo: 'origem_invalida', mensagem: 'Requisição recusada.' });
      expectSecurityHeaders(response);
    }
  });

  it('DELETE /api/sessao sem Origin: 403 (e caminhos parecidos também não passam)', async () => {
    const client = createTestApp().client();
    for (const path of ['/api/sessao', '/api/sessao/', '//api/sessao', '/API/sessao', '/api/contas/eu']) {
      const response = await client.request('DELETE', path, { origin: null });
      expect(response.status, path).toBe(403);
    }
    // Com a origem certa, caminho diferente do contrato é 404.
    for (const path of ['/api/sessao/', '/API/sessao', '/api//sessao']) {
      expect((await client.request('DELETE', path)).status, path).toBe(404);
    }
  });

  it('Origin igual e Sec-Fetch-Site same-origin passam; GET sem Origin funciona normalmente', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const client = t.client();
    const response = await client.request('POST', '/api/sessao', {
      json: { email: input.email, senha: STRONG_PASSWORD },
      headers: { 'Sec-Fetch-Site': 'same-origin' },
    });
    expect(response.status).toBe(200);
    const get = await client.request('GET', '/api/sessao', { origin: null });
    expect(get.status).toBe(200);
    expect((await get.json()) as unknown).toMatchObject({ usuario: { email: input.email } });
  });
});

describe('corpo (A10, D9)', () => {
  it('text/plain, form, jsonp e sem Content-Type com corpo: 415', async () => {
    const client = createTestApp().client();
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'application/jsonp', 'multipart/form-data; boundary=x', 'application/json-patch+json']) {
      const response = await client.request('POST', '/api/sessao', { body: '{"email":"a@b.co","senha":"x"}', headers: { 'Content-Type': type } });
      expect(response.status, type).toBe(415);
      expect(await errorOf(response)).toEqual({ codigo: 'tipo_nao_suportado', mensagem: 'Envie os dados em JSON.' });
    }
    // Fluxo de bytes não ganha Content-Type automático: corpo anunciado sem tipo nenhum.
    const noType = await client.request('POST', '/api/sessao', {
      body: streamOf('{"email":"a@b.co","senha":"x"}'),
      headers: { 'Content-Length': '30' },
    });
    expect(noType.status).toBe(415);
  });

  it('application/json com charset passa', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const response = await t.client().request('POST', '/api/sessao', {
      body: JSON.stringify({ email: input.email, senha: STRONG_PASSWORD }),
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
    expect(response.status).toBe(200);
  });

  it('corpo de 16384 bytes passa; 16385 bytes dá 413, com Content-Length e sem ele', async () => {
    const t = createTestApp();
    const { input } = await criarConta(t.client());
    const ok = paddedLogin(input.email, STRONG_PASSWORD, 16384);
    const big = paddedLogin(input.email, STRONG_PASSWORD, 16385);
    expect(Buffer.byteLength(ok)).toBe(16384);
    expect(Buffer.byteLength(big)).toBe(16385);
    const json = { 'Content-Type': 'application/json' };

    const withLength = await t.client().request('POST', '/api/sessao', { body: ok, headers: { ...json, 'Content-Length': '16384' } });
    expect(withLength.status).toBe(200);
    const streamed = await t.client().request('POST', '/api/sessao', { body: streamOf(ok), headers: json });
    expect(streamed.status).toBe(200);

    for (const response of [
      await t.client().request('POST', '/api/sessao', { body: big, headers: { ...json, 'Content-Length': '16385' } }),
      await t.client().request('POST', '/api/sessao', { body: streamOf(big), headers: json }),
      await t.client().request('POST', '/api/sessao', { body: big, headers: json }),
    ]) {
      expect(response.status).toBe(413);
      expect(await errorOf(response)).toEqual({ codigo: 'corpo_grande', mensagem: 'Os dados enviados são grandes demais.' });
      expectSecurityHeaders(response);
    }
  });

  it('JSON malformado, vazio, campo desconhecido, __proto__ ou aninhado demais: 400 sem campos', async () => {
    const client = createTestApp().client();
    const json = { 'Content-Type': 'application/json' };
    const deep = `{"email":${'['.repeat(5000)}${']'.repeat(5000)},"senha":"x"}`;
    for (const body of [
      '{"email":"a@b.co","senha":',
      '',
      'null',
      '"texto"',
      '{"email":"a@b.co","senha":"x","papel":"admin"}',
      '{"__proto__":{"admin":true},"email":"a@b.co","senha":"x"}',
      '{"constructor":{"prototype":{}},"email":"a@b.co","senha":"x"}',
      deep,
    ]) {
      const response = await client.request('POST', '/api/sessao', { body, headers: json });
      expect(response.status, body.slice(0, 40)).toBe(400);
      expect(await errorOf(response)).toEqual({ codigo: 'dados_invalidos', mensagem: 'Confira os campos destacados.' });
    }
    // Bytes que não são UTF-8 válido também.
    const invalidUtf8 = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([0x7b, 0x22, 0xff, 0xfe, 0x22, 0x7d]));
        controller.close();
      },
    });
    const response = await client.request('POST', '/api/sessao', { body: invalidUtf8, headers: json });
    expect(response.status).toBe(400);
  });
});

describe('cabeçalhos, id da requisição e cache (A11, D13, D14)', () => {
  it('200, 201, 204, 400, 401, 403, 404, 409, 413, 415, 429, 500 e 503 têm os cabeçalhos de D14 e X-Request-Id', async () => {
    const t = createTestApp();
    const client: TestClient = t.client();
    const seen = new Map<number, Response>();
    const keep = (response: Response) => seen.set(response.status, response);

    keep(await client.request('GET', '/api/saude'));
    const signUp = signUpBody();
    keep(await client.request('POST', '/api/contas', { json: signUp }));
    keep(await client.request('POST', '/api/contas', { json: signUp }));
    keep(await client.request('DELETE', '/api/sessao'));
    keep(await client.request('POST', '/api/sessao', { json: {} }));
    keep(await client.request('GET', '/api/agendamentos'));
    keep(await client.request('POST', '/api/sessao', { json: {}, origin: null }));
    keep(await client.request('GET', '/api/nao-existe'));
    keep(await client.request('POST', '/api/sessao', { body: 'x', headers: { 'Content-Type': 'text/plain' } }));
    keep(await client.request('POST', '/api/sessao', { body: 'x'.repeat(16385), headers: { 'Content-Type': 'application/json' } }));
    for (let i = 0; i < 6; i += 1) keep(await client.request('POST', '/api/sessao', { json: { email: signUp.email, senha: OTHER_PASSWORD } }));
    keep(await createTestApp({ pool: failingPool(dbError('falha qualquer', 'ER_PARSE_ERROR')) }).client().request('GET', '/api/profissionais'));
    keep(await createTestApp({ pool: failingPool(dbError('connect ECONNREFUSED', 'ECONNREFUSED')) }).client().request('GET', '/api/saude'));

    expect([...seen.keys()].sort((a, b) => a - b)).toEqual([200, 201, 204, 400, 401, 403, 404, 409, 413, 415, 429, 500, 503]);
    for (const [status, response] of seen) {
      expectSecurityHeaders(response);
      if (status === 429) expect(response.headers.get('retry-after')).toMatch(/^\d+$/);
    }
  });

  it('OPTIONS cai no 404 sem nenhum cabeçalho de CORS', async () => {
    const client = createTestApp().client();
    const response = await client.request('OPTIONS', '/api/sessao', {
      headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    });
    expect(response.status).toBe(404);
    expectSecurityHeaders(response);
  });

  it('o X-Request-Id do cliente é ignorado: cada resposta tem um UUID novo do servidor', async () => {
    const t = createTestApp();
    const client = t.client();
    const first = await client.request('GET', '/api/saude', { headers: { 'X-Request-Id': 'id-do-cliente' } });
    const second = await client.request('GET', '/api/saude', { headers: { 'X-Request-Id': 'id-do-cliente' } });
    expect(first.headers.get('x-request-id')).toMatch(UUID);
    expect(first.headers.get('x-request-id')).not.toBe(second.headers.get('x-request-id'));
    expect(JSON.stringify(t.logs)).not.toContain('id-do-cliente');
    expect(t.logs.map((l) => l.id)).toEqual([first.headers.get('x-request-id'), second.headers.get('x-request-id')]);
  });

  it('catálogo: 200 com cache público e sem Set-Cookie (mesmo com cookie inválido); 404 e 400 com no-store', async () => {
    const t = createTestApp();
    const client = t.client();
    await criarConta(client);
    for (const path of ['/api/profissionais', '/api/profissionais?categoria=barbeiro', '/api/profissionais/cabeleireiro-ana-silva']) {
      for (const cookie of [undefined, 'glam_sessao=invalido']) {
        const response = await client.request('GET', path, cookie ? { headers: { Cookie: cookie } } : {});
        expect(response.status).toBe(200);
        expectSecurityHeaders(response, PUBLIC_CACHE);
        expect(response.headers.getSetCookie()).toEqual([]);
      }
    }
    expectSecurityHeaders(await client.request('GET', '/api/profissionais/nao-existe'));
    expectSecurityHeaders(await client.request('GET', '/api/profissionais?limite=0'));
    // Rotas com sessão nunca têm cache público.
    expectSecurityHeaders(await client.request('GET', '/api/agendamentos'));
    expectSecurityHeaders(await client.request('GET', '/api/sessao'));
  });

  it('HEAD responde como GET, sem corpo e com os mesmos cabeçalhos', async () => {
    const response = await createTestApp().client().request('HEAD', '/api/saude');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
    expectSecurityHeaders(response);
  });
});

describe('erros do banco (D13)', () => {
  it('erro genérico: 500 erro_interno sem stack, SQL nem mensagem do banco; o log tem só nome, código e id', async () => {
    const error = dbError("You have an error in your SQL syntax near 'senha_hash'", 'ER_PARSE_ERROR', {
      sql: 'SELECT senha_hash FROM usuarios',
      sqlMessage: 'mensagem crua do banco',
    });
    const t = createTestApp({ pool: failingPool(error) });
    const response = await t.client().request('GET', '/api/profissionais');
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ erro: { codigo: 'erro_interno', mensagem: 'Algo deu errado. Tente de novo em instantes.' } });
    for (const leak of ['SQL', 'senha_hash', 'stack', 'mensagem crua', 'ER_PARSE_ERROR']) expect(text).not.toContain(leak);
    const id = response.headers.get('x-request-id');
    expect(t.logs).toContainEqual({ tipo: 'erro', nome: 'Error', codigo: 'ER_PARSE_ERROR', id });
    expect(JSON.stringify(t.logs)).not.toContain('senha_hash');
    expect(JSON.stringify(t.logs)).not.toContain('mensagem crua');
  });

  it('erro de conexão do banco: 503 servico_indisponivel (também no /api/saude)', async () => {
    for (const code of ['ECONNREFUSED', 'PROTOCOL_CONNECTION_LOST', 'ETIMEDOUT', 'ER_ACCESS_DENIED_ERROR', 'ENOTFOUND']) {
      const t = createTestApp({ pool: failingPool(dbError(`connect ${code} 10.0.0.1:4000 usuario@host`, code)) });
      for (const path of ['/api/saude', '/api/profissionais']) {
        const response = await t.client().request('GET', path);
        expect(response.status, `${code} ${path}`).toBe(503);
        expect(await errorOf(response)).toEqual({
          codigo: 'servico_indisponivel',
          mensagem: 'O serviço está indisponível agora. Tente de novo em instantes.',
        });
        expectSecurityHeaders(response);
      }
      expect(JSON.stringify(t.logs)).not.toContain('10.0.0.1');
      expect(JSON.stringify(t.logs)).not.toContain('usuario@host');
    }
  });

  it('erro no meio de uma rota com sessão também vira 500 sem detalhe', async () => {
    const t = createTestApp({ pool: failingPool(dbError('Deadlock found', 'ER_LOCK_DEADLOCK')) });
    const response = await t.client().request('POST', '/api/agendamentos', {
      json: bookingBody(),
      headers: { Cookie: `glam_sessao=${'a'.repeat(43)}` },
    });
    expect(response.status).toBe(500);
    expect((await errorOf(response)).codigo).toBe('erro_interno');
  });
});

describe('configuração inválida (D6)', () => {
  it('toda rota responde 503 com os cabeçalhos de D14; o log da subida cita só os nomes', async () => {
    const logs: LogEntry[] = [];
    const app = createApp({ config: { ok: false, problemas: ['DATABASE_URL', 'APP_SECRET'] }, log: (e) => logs.push(e) });
    expect(logs).toEqual([{ tipo: 'erro', origem: 'configuracao', variaveis: ['DATABASE_URL', 'APP_SECRET'] }]);
    for (const [method, path] of [
      ['GET', '/api/saude'],
      ['GET', '/api/profissionais'],
      ['POST', '/api/sessao'],
      ['GET', '/api/nao-existe'],
    ] as const) {
      const response = await app.request(path, { method });
      expect(response.status, path).toBe(503);
      expect(await errorOf(response)).toEqual({
        codigo: 'servico_indisponivel',
        mensagem: 'O serviço está indisponível agora. Tente de novo em instantes.',
      });
      expectSecurityHeaders(response);
    }
  });
});
