import { createPool, type Pool } from 'mysql2/promise';
import type { DatabaseConnection } from '../config.js';

export type DatabasePool = Pool;

/** Opções comuns do mysql2 (D5): datas como texto, DECIMAL como número e UTC. */
export const DRIVER_OPTIONS = {
  connectTimeout: 10000,
  dateStrings: true,
  decimalNumbers: true,
  timezone: 'Z',
} as const;

/**
 * Pool de conexões da API (D5). Sem `multipleStatements` (só o migrador usa).
 * Toda conexão nova passa a usar UTC antes de qualquer consulta.
 */
export function createDatabasePool(conexao: DatabaseConnection): DatabasePool {
  const pool = createPool({
    host: conexao.host,
    port: conexao.port,
    user: conexao.user,
    password: conexao.password,
    database: conexao.database,
    ...(conexao.ssl ? { ssl: { ...conexao.ssl } } : {}),
    ...DRIVER_OPTIONS,
    connectionLimit: 5,
    maxIdle: 5,
    idleTimeout: 5000,
    enableKeepAlive: true,
  });
  // O evento entrega a conexão de callback do pool interno (não a de promessa).
  // A consulta entra na fila da conexão antes da consulta de quem a pediu.
  pool.pool.on('connection', (connection) => {
    connection.query("SET time_zone = '+00:00'", () => {
      // Se falhar, a conexão já está com problema e a próxima consulta recebe o erro.
    });
  });
  return pool;
}
