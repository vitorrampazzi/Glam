import type { SessionResponse, UserResponse } from '../../src/types.js';
import { verifyPassword } from '../domain/passwords.js';
import { RATE_LIMITS, rateLimitSubject } from '../domain/rate-limit.js';
import { SignInSchema, validateSignIn } from '../domain/schemas.js';
import { isSessionToken, newSessionToken, sessionIdFromToken } from '../domain/session-token.js';
import { clearSessionCookie, readSessionCookie, writeSessionCookie } from '../http/cookie.js';
import { ApiError } from '../http/errors.js';
import { logError } from '../log.js';
import { deleteSession, insertSession } from '../repositories/sessions.js';
import { findUserByEmail, touchLastLogin } from '../repositories/users.js';
import {
  afterSignIn,
  countAttempt,
  loadSession,
  readJson,
  releaseAttempts,
  reserveAttempts,
  type ApiRouter,
  type RouteDeps,
} from './context.js';

export function registerSessionRoutes(api: ApiRouter, deps: RouteDeps): void {
  /** Sessão atual: sem sessão válida, `usuario: null` (o cookie inválido é apagado). */
  api.get('/sessao', async (c) => {
    const session = await loadSession(c, deps, deps.now());
    const body: SessionResponse = { usuario: session?.user ?? null };
    return c.json(body);
  });

  /**
   * Login (D7, D10): limite por IP antes do corpo; limites de falha reservados
   * antes do Argon2; e-mail inexistente e senha errada dão a mesma resposta.
   */
  api.post('/sessao', async (c) => {
    const now = deps.now();
    const ip = deps.clientIp(c);
    await countAttempt(deps, RATE_LIMITS.login, rateLimitSubject(ip), now);
    const { email, senha } = validateSignIn(await readJson(c, SignInSchema));
    // Reserva a falha antes do Argon2 (soma e lê): em paralelo, no máximo o limite chega ao Argon2.
    // O limite por e-mail e IP vem antes: barrada nele, a tentativa não soma no limite só por e-mail.
    const reserved = await reserveAttempts(
      deps,
      [
        { rule: RATE_LIMITS.loginFalhoEmailIp, subject: rateLimitSubject(email, ip) },
        { rule: RATE_LIMITS.loginFalhoEmail, subject: rateLimitSubject(email) },
      ],
      now,
    );
    const record = await findUserByEmail(deps.pool, email);
    // Sem usuário, o Argon2 roda contra um hash fictício: o tempo de resposta não entrega se o e-mail existe.
    const passwordOk = await verifyPassword(record?.senhaHash ?? null, senha);
    // Falha: a reserva fica e é a falha contada.
    if (!record || !passwordOk) throw new ApiError('credenciais_invalidas');
    // Login certo não conta como falha: devolve as reservas.
    await releaseAttempts(c, deps, reserved);
    const token = newSessionToken();
    await insertSession(deps.pool, sessionIdFromToken(token), record.user.id, now);
    await afterSignIn(c, deps, now);
    try {
      await touchLastLogin(deps.pool, record.user.id, now);
    } catch (error) {
      logError(deps.log, c.get('requestId'), error);
    }
    writeSessionCookie(c, token, deps.config.vercel);
    const body: UserResponse = { usuario: record.user };
    return c.json(body);
  });

  /** Sair: apaga a sessão do cookie (se houver) e o cookie. Sempre 204. */
  api.delete('/sessao', async (c) => {
    const token = readSessionCookie(c, deps.config.vercel);
    if (isSessionToken(token)) await deleteSession(deps.pool, sessionIdFromToken(token));
    clearSessionCookie(c, deps.config.vercel);
    return c.body(null, 204);
  });
}
