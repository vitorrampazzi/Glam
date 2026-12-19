import { createConnection, type Connection } from 'mysql2/promise';
import type { TestProject } from 'vitest/node';
import type { DatabaseConnection } from '../config.js';
import { MIGRATIONS_FOLDER, runMigrations } from '../db/migrate.js';
import { loadLocalEnvFile } from '../env-file.js';
import { testDatabaseConnection } from './database.js';

declare module 'vitest' {
  interface ProvidedContext {
    /** TEST_DATABASE_URL já conferida (loopback e nome terminado em _teste). */
    testDatabaseUrl: string;
  }
}

/** O TiDB demora a subir e não tem healthcheck: tenta por até 60 s. */
const CONNECT_TIMEOUT_MS = 60_000;
const RETRY_INTERVAL_MS = 1_000;

async function connectWithRetry(conexao: DatabaseConnection): Promise<Connection> {
  const deadline = Date.now() + CONNECT_TIMEOUT_MS;
  for (;;) {
    try {
      // Sem banco escolhido: o banco de teste ainda vai ser criado.
      return await createConnection({ host: conexao.host, port: conexao.port, user: conexao.user, password: conexao.password });
    } catch (error) {
      if (Date.now() >= deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_INTERVAL_MS));
    }
  }
}

/**
 * Antes de toda a suíte: confere TEST_DATABASE_URL antes de tocar em qualquer
 * banco, apaga e recria o banco de teste e aplica as migrações de db/migrations.
 */
export default async function setup(project: TestProject): Promise<void> {
  loadLocalEnvFile();
  const url = process.env.TEST_DATABASE_URL;
  const conexao = testDatabaseConnection(url);
  const admin = await connectWithRetry(conexao);
  try {
    // O nome já passou pelo padrão [A-Za-z0-9_$-] de parseDatabaseUrl.
    await admin.query(`DROP DATABASE IF EXISTS \`${conexao.database}\``);
    await admin.query(`CREATE DATABASE \`${conexao.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  } finally {
    await admin.end();
  }
  await runMigrations({ conexao, pasta: MIGRATIONS_FOLDER, log: () => undefined });
  project.provide('testDatabaseUrl', (url ?? '').trim());
}
