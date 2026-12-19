import { randomUUID } from 'node:crypto';
import type { User } from '../../src/types.js';
import { isDuplicateEntry } from '../db/errors.js';
import type { DatabasePool } from '../db/pool.js';
import type { NewUserData } from '../domain/schemas.js';
import { ApiError } from '../http/errors.js';
import { insertSession } from './sessions.js';
import { insertUser } from './users.js';

/**
 * Cadastro numa transação: o usuário e a primeira sessão entram juntos. Dois
 * cadastros simultâneos com o mesmo e-mail: o índice único devolve 1062, que
 * vira 409 `email_em_uso`.
 */
export async function createAccount(
  pool: DatabasePool,
  input: { dados: Omit<NewUserData, 'senha'>; senhaHash: string; sessionId: string; now: Date },
): Promise<User> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const user = await insertUser(connection, { ...input.dados, id: randomUUID(), senhaHash: input.senhaHash }, input.now);
    await insertSession(connection, input.sessionId, user.id, input.now);
    await connection.commit();
    return user;
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    if (isDuplicateEntry(error)) throw new ApiError('email_em_uso');
    throw error;
  } finally {
    connection.release();
  }
}
