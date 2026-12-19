import type { Context } from 'hono';
import type { HonoBase } from 'hono/hono-base';
import type { BlankSchema } from 'hono/types';
import type { z } from 'zod';
import type { User } from '../../src/types.js';
import type { AppConfig } from '../config.js';
import type { DatabasePool } from '../db/pool.js';
import { rateLimitKey, rateLimitWindow, type RateLimitRule } from '../domain/rate-limit.js';
import { isSessionToken, sessionIdFromToken } from '../domain/session-token.js';
import { parseJsonBody, readRequestBody } from '../http/body.js';
import { clearSessionCookie, readSessionCookie, writeSessionCookie } from '../http/cookie.js';
import { ApiError } from '../http/errors.js';
import { logError, type Logger } from '../log.js';
import { hitRateLimit, releaseRateLimit } from '../repositories/rate-limits.js';
import {
  deleteExpiredRows,
  deleteSession,
  findSession,
  isSessionValid,
  needsRenewal,
  renewSession,
} from '../repositories/sessions.js';

export interface AppVariables {
  /** UUID gerado pelo servidor para esta requisição (X-Request-Id). */
  requestId: string;
  /** Só o catálogo liga: cache público na resposta 200. */
  cachePublico: boolean;
}

export interface AppEnv {
  Variables: AppVariables;
}

export type AppContext = Context<AppEnv>;

/** O app com `basePath('/api')`: as rotas são registradas nele. */
export type ApiRouter = HonoBase<AppEnv, BlankSchema, '/api', '/api'>;

/** O que as rotas recebem (D6, D10): tudo injetável nos testes. */
export interface RouteDeps {
  pool: DatabasePool;
  config: AppConfig;
  now: () => Date;
  clientIp: (c: AppContext) => string;
  log: Logger;
}

/** Ids aceitos nos caminhos (contrato): fora do padrão, 404 sem ir ao banco. */
export const PROFESSIONAL_ID = /^[a-z0-9-]{1,64}$/;
export const BOOKING_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface SessionUser {
  user: User;
  senhaHash: string;
  sessionId: string;
}

/**
 * Sessão do cookie (D8). Cookie com formato inválido, sessão inexistente ou
 * vencida: devolve null e apaga o cookie. Sessão válida usada depois de 24 h
 * desde a última renovação: renova e reenvia o cookie.
 */
export async function loadSession(c: AppContext, deps: RouteDeps, now: Date): Promise<SessionUser | null> {
  const vercel = deps.config.vercel;
  const token = readSessionCookie(c, vercel);
  if (token === undefined) return null;
  if (!isSessionToken(token)) {
    clearSessionCookie(c, vercel);
    return null;
  }
  const sessionId = sessionIdFromToken(token);
  const found = await findSession(deps.pool, sessionId);
  if (!found || !isSessionValid(found.session, now)) {
    clearSessionCookie(c, vercel);
    return null;
  }
  if (needsRenewal(found.session, now)) {
    await renewSession(deps.pool, found.session, now);
    writeSessionCookie(c, token, vercel);
  }
  return { user: found.record.user, senhaHash: found.record.senhaHash, sessionId };
}

/** Rota com sessão obrigatória: sem sessão válida, 401 `nao_autenticado`. */
export async function requireSession(c: AppContext, deps: RouteDeps, now: Date): Promise<SessionUser> {
  const session = await loadSession(c, deps, now);
  if (!session) throw new ApiError('nao_autenticado');
  return session;
}

function keyFor(deps: RouteDeps, rule: RateLimitRule, subject: string, now: Date) {
  const window = rateLimitWindow(rule, now);
  return { window, key: rateLimitKey(deps.config.appSecret, rule, subject, window.indice) };
}

export interface LimitCheck {
  rule: RateLimitRule;
  subject: string;
}

/**
 * Reserva a tentativa em cada limite, na ordem dada: soma 1 e lê, de forma
 * atômica, e, passando do máximo, responde 429 antes de qualquer outro trabalho.
 * Em paralelo, no máximo `maximo` pedidos leem uma contagem dentro do limite.
 * Barrada num limite, a tentativa nem toca os seguintes. Devolve as chaves
 * reservadas, para a rota devolver a reserva quando a tentativa não conta.
 */
export async function reserveAttempts(deps: RouteDeps, checks: readonly LimitCheck[], now: Date): Promise<string[]> {
  const keys: string[] = [];
  for (const { rule, subject } of checks) {
    const { window, key } = keyFor(deps, rule, subject, now);
    const count = await hitRateLimit(deps.pool, key, window.expiraEm);
    keys.push(key);
    if (count > rule.maximo) throw new ApiError('muitas_tentativas', { retryAfter: window.retryAfter });
  }
  return keys;
}

/** Conta a tentativa e, passando do máximo, responde 429 antes de qualquer outro trabalho. */
export async function countAttempt(deps: RouteDeps, rule: RateLimitRule, subject: string, now: Date): Promise<void> {
  await reserveAttempts(deps, [{ rule, subject }], now);
}

/**
 * Devolve as reservas de `reserveAttempts` (login certo não é falha). É de
 * melhor esforço: um erro aqui vai para o log e não muda a resposta.
 */
export async function releaseAttempts(c: AppContext, deps: RouteDeps, keys: readonly string[]): Promise<void> {
  for (const key of keys) {
    try {
      await releaseRateLimit(deps.pool, key);
    } catch (error) {
      logError(deps.log, c.get('requestId'), error);
    }
  }
}

/**
 * Corpo JSON da rota, lido só depois da sessão e do limite (D9, D10): no
 * máximo 16 KiB e conferido pelo esquema estrito (400 sem `campos`).
 */
export async function readJson<T>(c: AppContext, schema: z.ZodType<T>): Promise<T> {
  return parseJsonBody(await readRequestBody(c.req.raw), schema);
}

/**
 * Depois de criar a sessão nova (cadastro e login): apaga a sessão do cookie
 * recebido, se houver, e faz a limpeza aos poucos de sessões e limites
 * vencidos (D8). São passos de arrumação: uma falha aqui vai para o log e não
 * desfaz o cadastro nem o login.
 */
export async function afterSignIn(c: AppContext, deps: RouteDeps, now: Date): Promise<void> {
  try {
    const previous = readSessionCookie(c, deps.config.vercel);
    if (isSessionToken(previous)) await deleteSession(deps.pool, sessionIdFromToken(previous));
    await deleteExpiredRows(deps.pool, now);
  } catch (error) {
    logError(deps.log, c.get('requestId'), error);
  }
}
