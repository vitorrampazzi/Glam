import type { RowDataPacket } from 'mysql2/promise';
import { inject } from 'vitest';
import { addDays, businessNow } from '../../src/lib/calendar.js';
import type { NewBookingInput, SignUpInput, User, UserResponse } from '../../src/types.js';
import { createApp } from '../app.js';
import type { AppConfig, ConfigResult, DatabaseConnection } from '../config.js';
import { createDatabasePool, type DatabasePool } from '../db/pool.js';
import { SESSION_COOKIE } from '../http/cookie.js';
import type { LogEntry } from '../log.js';
import type { ApiRouter } from '../routes/context.js';
import { testDatabaseConnection } from './database.js';

/*
 * Ajudantes dos testes da API. Relógio, IP e log entram por injeção; o resto
 * (rotas, regras, banco) roda de verdade contra o banco de teste.
 */

/** Segredo fixo, só dos testes (nunca o de um ambiente de verdade). */
export const TEST_APP_SECRET = 'segredo-fixo-so-de-teste-0123456789abcdef';
/** 18/12/2026, 10:00 em São Paulo (13:00 UTC): relógio padrão dos testes. */
export const FIXED_NOW = new Date('2026-12-18T13:00:00.000Z');
/** Origem das requisições do `app.request` (a URL é http://localhost/...). */
export const TEST_ORIGIN = 'http://localhost';
/** Senhas que passam em `passwordProblem` e não são comuns. */
export const STRONG_PASSWORD = 'Vento7Mar2026';
export const OTHER_PASSWORD = 'Kx9-praia-sol';
/** CPF válido de teste, sem e com máscara. */
export const TEST_CPF = '52998224725';
export const TEST_CPF_MASKED = '529.982.247-25';

/** Cabeçalho que só o `clientIp` dos testes lê: cada cliente de teste tem o seu IP. */
const TEST_IP_HEADER = 'x-teste-ip';
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const TABLES_CLEANED = ['agendamentos', 'sessoes', 'usuarios', 'limites_tentativas'] as const;

let pool: DatabasePool | null = null;

export function testConnection(): DatabaseConnection {
  return testDatabaseConnection(inject('testDatabaseUrl'));
}

/** Um pool por arquivo de teste (fechado no afterAll de setup.ts). */
export function testPool(): DatabasePool {
  pool ??= createDatabasePool(testConnection());
  return pool;
}

export async function closeTestPool(): Promise<void> {
  const current = pool;
  pool = null;
  if (current) await current.end();
}

/** Apaga os dados de pessoas antes de cada teste (o catálogo fica). */
export async function cleanDatabase(): Promise<void> {
  const db = testPool();
  for (const table of TABLES_CLEANED) await db.query(`DELETE FROM ${table}`);
}

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    database: testConnection(),
    appSecret: TEST_APP_SECRET,
    vercel: false,
    vercelEnv: null,
    nodeEnv: 'test',
    ...overrides,
  };
}

export interface ParsedCookie {
  name: string;
  value: string;
  /** Atributos em minúsculas; os sem valor (HttpOnly, Secure) ficam com `true`. */
  attributes: Map<string, string | true>;
  raw: string;
}

export function parseSetCookies(response: Response): ParsedCookie[] {
  return response.headers.getSetCookie().map((raw) => {
    const [pair = '', ...parts] = raw.split(';');
    const index = pair.indexOf('=');
    const attributes = new Map<string, string | true>();
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) attributes.set(trimmed.toLowerCase(), true);
      else attributes.set(trimmed.slice(0, eq).trim().toLowerCase(), trimmed.slice(eq + 1).trim());
    }
    return { name: pair.slice(0, index).trim(), value: pair.slice(index + 1).trim(), attributes, raw };
  });
}

export interface RequestOptions {
  /** Corpo em JSON, com Content-Type e Content-Length. */
  json?: unknown;
  /** Corpo cru (texto ou fluxo, sem Content-Length automático). */
  body?: string | ReadableStream<Uint8Array>;
  headers?: Record<string, string>;
  /** Origin dos métodos que mudam estado: padrão http://localhost; null não manda. */
  origin?: string | null;
  /** false: não manda o cookie guardado. */
  sendCookie?: boolean;
}

let ipSequence = 0;

/** Cliente com cookie próprio (como um navegador) e IP próprio. */
export class TestClient {
  /** Token de sessão guardado do último Set-Cookie, ou null. */
  token: string | null = null;
  ip: string;

  constructor(
    private readonly app: ApiRouter,
    readonly cookieName: string,
  ) {
    ipSequence += 1;
    this.ip = `198.51.100.${ipSequence % 250}`;
  }

  async request(method: string, path: string, options: RequestOptions = {}): Promise<Response> {
    const headers = new Headers(options.headers);
    headers.set(TEST_IP_HEADER, this.ip);
    const origin = options.origin === undefined ? TEST_ORIGIN : options.origin;
    if (UNSAFE_METHODS.has(method) && origin !== null && !headers.has('origin')) headers.set('Origin', origin);
    if (options.sendCookie !== false && this.token !== null && !headers.has('cookie')) {
      headers.set('Cookie', `${this.cookieName}=${this.token}`);
    }
    let body: string | ReadableStream<Uint8Array> | undefined = options.body;
    if (options.json !== undefined) {
      body = JSON.stringify(options.json);
      if (!headers.has('content-type')) headers.set('Content-Type', 'application/json');
      headers.set('Content-Length', String(Buffer.byteLength(body)));
    }
    const init: RequestInit & { duplex?: 'half' } = { method, headers };
    if (body !== undefined) init.body = body;
    if (body instanceof ReadableStream) init.duplex = 'half';
    const response = await this.app.request(path, init);
    const cookie = parseSetCookies(response).find((c) => c.name === this.cookieName);
    if (cookie) this.token = cookie.attributes.get('max-age') === '0' ? null : cookie.value;
    return response;
  }
}

export interface TestApp {
  app: ApiRouter;
  logs: LogEntry[];
  /** Relógio injetado (mude `clock.now` para andar no tempo). */
  clock: { now: Date };
  client(): TestClient;
}

export function createTestApp(
  options: { now?: Date; vercel?: boolean; pool?: DatabasePool; config?: ConfigResult } = {},
): TestApp {
  const logs: LogEntry[] = [];
  const clock = { now: options.now ?? FIXED_NOW };
  const vercel = options.vercel ?? false;
  const config: ConfigResult = options.config ?? { ok: true, config: testConfig({ vercel }) };
  const app = createApp({
    config,
    pool: options.pool ?? testPool(),
    now: () => clock.now,
    clientIp: (c) => c.req.header(TEST_IP_HEADER) ?? 'sem-ip',
    log: (entry) => logs.push(entry),
  });
  const cookieName = vercel ? `__Host-${SESSION_COOKIE}` : SESSION_COOKIE;
  return { app, logs, clock, client: () => new TestClient(app, cookieName) };
}

let emailSequence = 0;

/** Corpo de cadastro válido, com e-mail único. */
export function signUpBody(overrides: Partial<SignUpInput> = {}): SignUpInput {
  emailSequence += 1;
  return {
    nome: 'Ana',
    sobrenome: 'Teste',
    email: `pessoa${emailSequence}@exemplo.com.br`,
    celular: '(11) 98765-4321',
    cpf: TEST_CPF_MASKED,
    nascimento: '1990-05-20',
    senha: STRONG_PASSWORD,
    endereco: null,
    ...overrides,
  };
}

/** Cria a conta pelo POST /api/contas (o cliente fica com o cookie da sessão). */
export async function criarConta(
  client: TestClient,
  overrides: Partial<SignUpInput> = {},
): Promise<{ user: User; input: SignUpInput }> {
  const input = signUpBody(overrides);
  const response = await client.request('POST', '/api/contas', { json: input });
  if (response.status !== 201) throw new Error(`Cadastro de teste falhou com status ${response.status}.`);
  const { usuario } = (await response.json()) as UserResponse;
  return { user: usuario, input };
}

/** Data de São Paulo a `days` dias do relógio injetado (nunca do relógio da máquina). */
export function dayFrom(now: Date, days: number): string {
  return addDays(businessNow(now).date, days);
}

/** Pedido de agendamento válido (Ana Silva atende em casa e no estabelecimento). */
export function bookingBody(overrides: Partial<NewBookingInput> = {}, now: Date = FIXED_NOW): NewBookingInput {
  return {
    professionalId: 'cabeleireiro-ana-silva',
    servico: 'Corte feminino',
    data: dayFrom(now, 3),
    horario: '10:00',
    local: 'estabelecimento',
    endereco: null,
    paraQuem: 'Ana Teste',
    ...overrides,
  };
}

/** Todas as linhas de todas as tabelas do banco de teste, em texto (para procurar valores proibidos). */
export async function dumpAllTables(): Promise<string> {
  const db = testPool();
  const [tables] = await db.query<RowDataPacket[]>(
    "SELECT table_name AS nome FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' ORDER BY table_name",
  );
  const dump: Record<string, unknown[]> = {};
  for (const table of tables) {
    const name = String(table.nome);
    const [rows] = await db.query<RowDataPacket[]>(`SELECT * FROM \`${name}\``);
    dump[name] = rows;
  }
  return JSON.stringify(dump);
}

export async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}
