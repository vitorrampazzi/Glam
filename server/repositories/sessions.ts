import type { PoolConnection } from 'mysql2/promise';
import type { DatabasePool } from '../db/pool.js';
import { fromSqlDateTime, toSqlDateTime } from '../db/sql.js';
import { toUserRecord, USER_COLUMNS, type UserRecord, type UserRow } from './users.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Expira depois de 7 dias sem uso (D8). */
export const SESSION_IDLE_MS = 7 * DAY_MS;
/** Nunca passa de 30 dias de vida. */
export const SESSION_ABSOLUTE_MS = 30 * DAY_MS;
/** Renovação no máximo uma vez por dia. */
export const SESSION_RENEW_AFTER_MS = DAY_MS;
/** Linhas vencidas apagadas por vez, no login e no cadastro. */
export const CLEANUP_BATCH = 100;

export interface SessionRecord {
  id: string;
  usuarioId: string;
  renovadoEm: Date;
  expiraEm: Date;
  expiraAbsolutaEm: Date;
}

interface SessionRow extends UserRow {
  sessao_id: string;
  sessao_renovado_em: string;
  sessao_expira_em: string;
  sessao_expira_absoluta_em: string;
}

const toDate = (value: string): Date => new Date(fromSqlDateTime(value));

/** Sessão nova: criada e renovada agora, 7 dias de inatividade e 30 de vida. */
export async function insertSession(db: DatabasePool | PoolConnection, sessionId: string, userId: string, now: Date): Promise<void> {
  const at = toSqlDateTime(now);
  await db.execute(
    'INSERT INTO sessoes (id, usuario_id, criado_em, renovado_em, expira_em, expira_absoluta_em) VALUES (?, ?, ?, ?, ?, ?)',
    [
      sessionId,
      userId,
      at,
      at,
      toSqlDateTime(new Date(now.getTime() + SESSION_IDLE_MS)),
      toSqlDateTime(new Date(now.getTime() + SESSION_ABSOLUTE_MS)),
    ],
  );
}

/** Sessão e usuário pelo id (SHA-256 do token), vencida ou não: quem chama confere a validade. */
export async function findSession(
  db: DatabasePool,
  sessionId: string,
): Promise<{ session: SessionRecord; record: UserRecord } | null> {
  const [rows] = await db.execute<SessionRow[]>(
    `SELECT s.id AS sessao_id, s.renovado_em AS sessao_renovado_em, s.expira_em AS sessao_expira_em,
       s.expira_absoluta_em AS sessao_expira_absoluta_em, ${USER_COLUMNS}
     FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
     WHERE s.id = ?`,
    [sessionId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    session: {
      id: row.sessao_id,
      usuarioId: row.usuario_id,
      renovadoEm: toDate(row.sessao_renovado_em),
      expiraEm: toDate(row.sessao_expira_em),
      expiraAbsolutaEm: toDate(row.sessao_expira_absoluta_em),
    },
    record: toUserRecord(row),
  };
}

export function isSessionValid(session: SessionRecord, now: Date): boolean {
  return session.expiraEm.getTime() > now.getTime() && session.expiraAbsolutaEm.getTime() > now.getTime();
}

export function needsRenewal(session: SessionRecord, now: Date): boolean {
  return now.getTime() - session.renovadoEm.getTime() >= SESSION_RENEW_AFTER_MS;
}

/** Renova: mais 7 dias a partir de agora, sem passar do limite absoluto. */
export async function renewSession(db: DatabasePool, session: SessionRecord, now: Date): Promise<void> {
  const expiraEm = Math.min(now.getTime() + SESSION_IDLE_MS, session.expiraAbsolutaEm.getTime());
  await db.execute('UPDATE sessoes SET renovado_em = ?, expira_em = ? WHERE id = ?', [
    toSqlDateTime(now),
    toSqlDateTime(new Date(expiraEm)),
    session.id,
  ]);
}

export async function deleteSession(db: DatabasePool, sessionId: string): Promise<void> {
  await db.execute('DELETE FROM sessoes WHERE id = ?', [sessionId]);
}

/** Limpeza aos poucos de sessões e limites vencidos (D8). */
export async function deleteExpiredRows(db: DatabasePool, now: Date): Promise<void> {
  const at = toSqlDateTime(now);
  await db.execute(`DELETE FROM sessoes WHERE expira_em < ? LIMIT ${CLEANUP_BATCH}`, [at]);
  await db.execute(`DELETE FROM limites_tentativas WHERE expira_em < ? LIMIT ${CLEANUP_BATCH}`, [at]);
}

