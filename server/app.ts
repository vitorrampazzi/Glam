import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import type { ConfigResult } from './config.js';
import { isDatabaseUnavailable } from './db/errors.js';
import type { DatabasePool } from './db/pool.js';
import { checkBodyHeaders } from './http/body.js';
import { clientIpFromHeaders } from './http/client-ip.js';
import { ApiError, errorResponse, notFound } from './http/errors.js';
import { NO_STORE, PUBLIC_CATALOG_CACHE, SECURITY_HEADERS } from './http/headers.js';
import { isAllowedOrigin } from './http/origin.js';
import { logError, writeLog, type Logger } from './log.js';
import { registerAccountRoutes } from './routes/accounts.js';
import { registerBookingRoutes } from './routes/bookings.js';
import type { ApiRouter, AppContext, AppEnv, RouteDeps } from './routes/context.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerProfessionalRoutes } from './routes/professionals.js';
import { registerSessionRoutes } from './routes/session.js';

export interface CreateAppOptions {
  /** Resultado de `loadConfig`: com problemas, a API responde 503 em tudo (D6). */
  config: ConfigResult;
  /** Obrigatório quando a config é válida. */
  pool?: DatabasePool | null;
  /** Relógio (os testes injetam um fixo). */
  now?: () => Date;
  /** IP do cliente para os limites (os testes injetam). */
  clientIp?: (c: AppContext) => string;
  /** Saída do log (os testes capturam). */
  log?: Logger;
}

/** Tamanho máximo do caminho registrado no log. */
const MAX_LOGGED_PATH = 200;

/**
 * Monta a API em `/api` (D1). Ordem: id da requisição, cabeçalhos D14 e log
 * D13 (por fora de tudo), configuração (503), origem (D9), cabeçalhos do corpo
 * (D9), rotas, 404 e tratamento de erro.
 */
export function createApp(options: CreateAppOptions): ApiRouter {
  const log = options.log ?? writeLog;
  const root = new Hono<AppEnv>();

  root.use('*', async (c, next) => {
    // Sempre um UUID do servidor: o X-Request-Id que o cliente mandar é ignorado.
    const id = randomUUID();
    const started = performance.now();
    c.set('requestId', id);
    c.set('cachePublico', false);
    await next();
    const publicCache = c.get('cachePublico') && c.res.status === 200 && !c.res.headers.has('set-cookie');
    c.header('Cache-Control', publicCache ? PUBLIC_CATALOG_CACHE : NO_STORE);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) c.header(name, value);
    c.header('X-Request-Id', id);
    log({
      tipo: 'requisicao',
      metodo: c.req.method,
      rota: c.req.path.slice(0, MAX_LOGGED_PATH),
      status: c.res.status,
      duracaoMs: Math.round(performance.now() - started),
      id,
    });
  });

  if (!options.config.ok) {
    // Só os nomes das variáveis, uma vez na subida (D6).
    log({ tipo: 'erro', origem: 'configuracao', variaveis: options.config.problemas });
    root.use('*', () => {
      throw new ApiError('servico_indisponivel');
    });
  } else {
    root.use('*', async (c, next) => {
      if (!isAllowedOrigin(c.req.method, c.req.url, c.req.raw.headers)) throw new ApiError('origem_invalida');
      checkBodyHeaders(c.req.raw.headers);
      await next();
    });
  }

  root.notFound((c) => errorResponse(c, notFound('rota')));
  root.onError((error, c) => {
    if (error instanceof ApiError) return errorResponse(c, error);
    logError(log, c.get('requestId') ?? null, error);
    return errorResponse(c, new ApiError(isDatabaseUnavailable(error) ? 'servico_indisponivel' : 'erro_interno'));
  });

  // O clone de basePath copia o 404 e o tratamento de erro: os dois vêm antes dele.
  const api = root.basePath('/api');
  if (options.config.ok) {
    const { config } = options.config;
    if (!options.pool) throw new Error('createApp: config válida sem pool de banco.');
    const deps: RouteDeps = {
      pool: options.pool,
      config,
      now: options.now ?? (() => new Date()),
      clientIp: options.clientIp ?? ((c) => clientIpFromHeaders(c.req.raw.headers, config.vercel)),
      log,
    };
    registerHealthRoutes(api, deps);
    registerProfessionalRoutes(api, deps);
    registerAccountRoutes(api, deps);
    registerSessionRoutes(api, deps);
    registerBookingRoutes(api, deps);
  }
  return api;
}
