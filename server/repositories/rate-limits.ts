import type { RowDataPacket } from 'mysql2/promise';
import type { DatabasePool } from '../db/pool.js';
import { toSqlDateTime } from '../db/sql.js';

interface CountRow extends RowDataPacket {
  contagem: number;
}

/*
 * Limites de tentativa (D10). Toda conferência passa por `hitRateLimit`: soma
 * antes e lê depois. Ler antes e somar só depois deixa pedidos em paralelo
 * passarem todos pela mesma leitura; por isso não há função que só leia.
 */

/** Soma 1 na contagem da chave (cria a linha na primeira vez) e devolve a contagem lida logo depois. */
export async function hitRateLimit(db: DatabasePool, key: string, expiraEm: Date): Promise<number> {
  await db.execute(
    'INSERT INTO limites_tentativas (chave, contagem, expira_em) VALUES (?, 1, ?) ON DUPLICATE KEY UPDATE contagem = contagem + 1',
    [key, toSqlDateTime(expiraEm)],
  );
  const [rows] = await db.execute<CountRow[]>('SELECT contagem FROM limites_tentativas WHERE chave = ?', [key]);
  return Number(rows[0]?.contagem ?? 0);
}

/**
 * Devolve uma reserva feita por `hitRateLimit`, sem descer de 0. A coluna é
 * INT UNSIGNED: `contagem - 1` com contagem 0 dá erro de faixa (1690) no MySQL
 * e no TiDB, então a guarda fica no WHERE e não num GREATEST.
 */
export async function releaseRateLimit(db: DatabasePool, key: string): Promise<void> {
  await db.execute('UPDATE limites_tentativas SET contagem = contagem - 1 WHERE chave = ? AND contagem > 0', [key]);
}
