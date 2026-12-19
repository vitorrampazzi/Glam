import { z } from 'zod';

/*
 * Configuração da API (D5, D6). Nenhuma função daqui devolve ou registra o
 * valor de uma variável com problema: só o NOME dela.
 */

export type Env = Readonly<Record<string, string | undefined>>;

/** TLS exigido para todo host que não seja loopback. */
export interface DatabaseTls {
  minVersion: 'TLSv1.2';
  rejectUnauthorized: true;
  /** Confere o nome do host no certificado (o mysql2 só faz isso com esta opção). */
  verifyIdentity: true;
  ca?: string;
}

export interface DatabaseConnection {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  /** null só em loopback. */
  ssl: DatabaseTls | null;
}

export type ConnectionResult = { ok: true; conexao: DatabaseConnection } | { ok: false; problemas: string[] };

export interface AppConfig {
  database: DatabaseConnection;
  appSecret: string;
  /** VERCEL=1: cookie __Host- com Secure e IP do cliente pelos cabeçalhos da Vercel. */
  vercel: boolean;
  vercelEnv: string | null;
  nodeEnv: string | null;
}

export type ConfigResult = { ok: true; config: AppConfig } | { ok: false; problemas: string[] };

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const DEFAULT_PORT = 3306;
const DATABASE_NAME = /^[A-Za-z0-9_$-]{1,64}$/;
const HOST_NAME = /^[A-Za-z0-9._:-]+$/;
const TIDB_VARIABLES = ['TIDB_HOST', 'TIDB_PORT', 'TIDB_USER', 'TIDB_PASSWORD', 'TIDB_DATABASE'] as const;

/** Variável ausente ou com texto vazio conta como ausente. */
export function readVariable(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
}

/** Host sem colchetes e em minúsculas (`[::1]` vira `::1`). */
function normalizeHost(host: string): string {
  const lower = host.toLowerCase();
  return lower.startsWith('[') && lower.endsWith(']') ? lower.slice(1, -1) : lower;
}

/** Igualdade exata com 127.0.0.1, localhost ou ::1 (nunca prefixo nem trecho). */
export function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOSTS.has(normalizeHost(host));
}

function parsePort(value: string): number | null {
  if (!/^\d{1,5}$/.test(value)) return null;
  const port = Number(value);
  return port >= 1 && port <= 65535 ? port : null;
}

type BaseConnection = Omit<DatabaseConnection, 'ssl'>;

/**
 * Lê `mysql://usuario:senha@host:porta/banco`. Parâmetros da URL (como o
 * `?sslaccept=strict` da integração do TiDB ou um `?ssl=false`) são ignorados.
 * Devolve null quando a URL não serve.
 */
export function parseDatabaseUrl(value: string): BaseConnection | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'mysql:') return null;
  const host = normalizeHost(url.hostname);
  if (!host || !HOST_NAME.test(host)) return null;
  const port = url.port === '' ? DEFAULT_PORT : parsePort(url.port);
  if (port === null) return null;
  const database = url.pathname.startsWith('/') ? url.pathname.slice(1) : '';
  if (!DATABASE_NAME.test(database)) return null;
  let user: string;
  let password: string;
  try {
    user = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
  } catch {
    return null;
  }
  if (!user) return null;
  return { host, port, user, password, database };
}

const PEM_CERTIFICATE = '-----BEGIN CERTIFICATE-----';

/** Liga o TLS fora do loopback. Devolve o nome da variável com problema, se houver. */
function withTls(base: BaseConnection, env: Env): DatabaseConnection | 'DATABASE_CA_CERT' {
  if (isLoopbackHost(base.host)) return { ...base, ssl: null };
  const ca = readVariable(env, 'DATABASE_CA_CERT');
  if (ca !== undefined && !ca.includes(PEM_CERTIFICATE)) return 'DATABASE_CA_CERT';
  const ssl: DatabaseTls = { minVersion: 'TLSv1.2', rejectUnauthorized: true, verifyIdentity: true };
  if (ca !== undefined) ssl.ca = ca;
  return { ...base, ssl };
}

function finish(base: BaseConnection, env: Env): ConnectionResult {
  const conexao = withTls(base, env);
  return typeof conexao === 'string' ? { ok: false, problemas: [conexao] } : { ok: true, conexao };
}

/** Conexão de uma variável com URL (DATABASE_URL, PREVIEW_DATABASE_URL, DATABASE_ADMIN_URL). */
export function resolveUrlVariable(env: Env, name: string): ConnectionResult {
  const value = readVariable(env, name);
  const base = value === undefined ? null : parseDatabaseUrl(value);
  return base ? finish(base, env) : { ok: false, problemas: [name] };
}

/**
 * Conexão do banco (D5), nesta ordem:
 * 1. preview da Vercel: só PREVIEW_DATABASE_URL (nunca o banco de produção);
 * 2. DATABASE_URL, quando existir (inválida é problema, sem cair para TIDB_*);
 * 3. as cinco TIDB_* da integração TiDB Cloud, todas obrigatórias;
 * 4. nada configurado: problema DATABASE_URL.
 */
export function resolveDatabaseConnection(env: Env): ConnectionResult {
  if (env.VERCEL_ENV === 'preview') return resolveUrlVariable(env, 'PREVIEW_DATABASE_URL');
  if (readVariable(env, 'DATABASE_URL') !== undefined) return resolveUrlVariable(env, 'DATABASE_URL');

  if (!TIDB_VARIABLES.some((name) => readVariable(env, name) !== undefined)) {
    return { ok: false, problemas: ['DATABASE_URL'] };
  }
  const problemas: string[] = TIDB_VARIABLES.filter((name) => readVariable(env, name) === undefined);
  const host = readVariable(env, 'TIDB_HOST');
  const portText = readVariable(env, 'TIDB_PORT');
  const database = readVariable(env, 'TIDB_DATABASE');
  const normalizedHost = host === undefined ? '' : normalizeHost(host);
  if (host !== undefined && (!normalizedHost || !HOST_NAME.test(normalizedHost))) problemas.push('TIDB_HOST');
  const port = portText === undefined ? null : parsePort(portText);
  if (portText !== undefined && port === null) problemas.push('TIDB_PORT');
  if (database !== undefined && !DATABASE_NAME.test(database)) problemas.push('TIDB_DATABASE');
  const user = readVariable(env, 'TIDB_USER');
  const password = readVariable(env, 'TIDB_PASSWORD');
  if (problemas.length > 0 || port === null || user === undefined || password === undefined || database === undefined) {
    return { ok: false, problemas: TIDB_VARIABLES.filter((name) => problemas.includes(name)) };
  }
  return finish({ host: normalizedHost, port, user, password, database }, env);
}

const AppEnvSchema = z.object({
  APP_SECRET: z.string().min(32),
  VERCEL: z.string().optional(),
  VERCEL_ENV: z.string().optional(),
  NODE_ENV: z.string().optional(),
});

/**
 * Configuração completa da API (D6). Com problema, a API responde 503
 * `servico_indisponivel` e o log cita só os nomes das variáveis.
 */
export function loadConfig(env: Env): ConfigResult {
  const database = resolveDatabaseConnection(env);
  const parsed = AppEnvSchema.safeParse({
    APP_SECRET: readVariable(env, 'APP_SECRET'),
    VERCEL: readVariable(env, 'VERCEL'),
    VERCEL_ENV: readVariable(env, 'VERCEL_ENV'),
    NODE_ENV: readVariable(env, 'NODE_ENV'),
  });
  const problemas = database.ok ? [] : [...database.problemas];
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const name = String(issue.path[0] ?? '');
      if (name && !problemas.includes(name)) problemas.push(name);
    }
  }
  if (!database.ok || !parsed.success || problemas.length > 0) return { ok: false, problemas };
  return {
    ok: true,
    config: {
      database: database.conexao,
      appSecret: parsed.data.APP_SECRET,
      vercel: parsed.data.VERCEL === '1',
      vercelEnv: parsed.data.VERCEL_ENV ?? null,
      nodeEnv: parsed.data.NODE_ENV ?? null,
    },
  };
}
