import type { UserResponse } from '../../src/types.js';
import { hashPassword, verifyPassword } from '../domain/passwords.js';
import { RATE_LIMITS, rateLimitSubject } from '../domain/rate-limit.js';
import { DeleteAccountSchema, SignUpSchema, validateDeleteAccount, validateSignUp } from '../domain/schemas.js';
import { newSessionToken, sessionIdFromToken } from '../domain/session-token.js';
import { clearSessionCookie, writeSessionCookie } from '../http/cookie.js';
import { ApiError } from '../http/errors.js';
import { createAccount } from '../repositories/accounts.js';
import { deleteUser, emailInUse } from '../repositories/users.js';
import { afterSignIn, countAttempt, readJson, requireSession, type ApiRouter, type RouteDeps } from './context.js';

export function registerAccountRoutes(api: ApiRouter, deps: RouteDeps): void {
  /**
   * Cadastro (D7, D10, D11): limite por IP, corpo, campos (400), e-mail já usado
   * (409), hash, usuário e sessão numa transação, 201 com o cookie.
   */
  api.post('/contas', async (c) => {
    const now = deps.now();
    await countAttempt(deps, RATE_LIMITS.cadastro, rateLimitSubject(deps.clientIp(c)), now);
    const { senha, ...dados } = validateSignUp(await readJson(c, SignUpSchema), now);
    if (await emailInUse(deps.pool, dados.email)) throw new ApiError('email_em_uso');
    const senhaHash = await hashPassword(senha);
    const token = newSessionToken();
    const usuario = await createAccount(deps.pool, { dados, senhaHash, sessionId: sessionIdFromToken(token), now });
    await afterSignIn(c, deps, now);
    writeSessionCookie(c, token, deps.config.vercel);
    const body: UserResponse = { usuario };
    return c.json(body, 201);
  });

  /**
   * Exclusão da conta: sessão (401), limite, corpo (400), senha certa (senão
   * 403 sem apagar nada). A cascata do banco apaga sessões e agendamentos.
   */
  api.delete('/contas/eu', async (c) => {
    const now = deps.now();
    const session = await requireSession(c, deps, now);
    await countAttempt(deps, RATE_LIMITS.excluirConta, rateLimitSubject(session.user.id), now);
    const { senha } = validateDeleteAccount(await readJson(c, DeleteAccountSchema));
    if (!(await verifyPassword(session.senhaHash, senha))) throw new ApiError('senha_incorreta');
    await deleteUser(deps.pool, session.user.id);
    clearSessionCookie(c, deps.config.vercel);
    return c.body(null, 204);
  });
}
