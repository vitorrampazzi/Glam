import { createHash } from 'node:crypto';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createConnection, type RowDataPacket } from 'mysql2/promise';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseConnection } from '../config.js';
import type { LogEntry } from '../log.js';
import { testConnection } from '../test/helpers.js';
import { cli, main, MIGRATION_LOCK, MigrationError, MIGRATIONS_FOLDER, runMigrations, type OpenConnection } from './migrate.js';

/*
 * Migrador (A3, D4) contra um segundo banco descartável: o nome do banco de
 * teste sem `_teste`, mais `_migracao_teste` (ex.: glam_migracao_teste).
 */

const SENTINEL = 'VALOR-SENTINELA-123';
/** Banco remoto fictício (nunca contatado: o abridor dos testes recusa). */
const REMOTE_URL = `mysql://${SENTINEL}:${SENTINEL}@remoto.exemplo.com:4000/glam`;
const base = testConnection();
const conexao: DatabaseConnection = { ...base, database: `${base.database.slice(0, -'_teste'.length)}_migracao_teste` };
const VERSIONS = ['0001_schema', '0002_demo_catalog'];

function adminConnection() {
  return createConnection({ host: conexao.host, port: conexao.port, user: conexao.user, password: conexao.password });
}

async function recreateDatabase(): Promise<void> {
  const admin = await adminConnection();
  try {
    await admin.query(`DROP DATABASE IF EXISTS \`${conexao.database}\``);
    await admin.query(`CREATE DATABASE \`${conexao.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  } finally {
    await admin.end();
  }
}

async function query<T extends RowDataPacket>(sql: string, params: string[] = []): Promise<T[]> {
  const connection = await createConnection({ ...conexao, ssl: undefined });
  try {
    const [rows] = await connection.query<T[]>(sql, params);
    return rows;
  } finally {
    await connection.end();
  }
}

async function migrationRows(): Promise<{ versao: string; checksum: string }[]> {
  const rows = await query<RowDataPacket>('SELECT versao, checksum FROM migracoes ORDER BY versao');
  return rows.map((r) => ({ versao: String(r.versao), checksum: String(r.checksum) }));
}

async function tableExists(name: string): Promise<boolean> {
  const rows = await query<RowDataPacket>(
    'SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?',
    [name],
  );
  return Number(rows[0]?.n) > 0;
}

/** Cópia das migrações do repositório numa pasta temporária, para mexer à vontade. */
async function copyMigrations(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'glam-migracoes-'));
  for (const versao of VERSIONS) await copyFile(join(MIGRATIONS_FOLDER, `${versao}.sql`), join(folder, `${versao}.sql`));
  return folder;
}

/** Abridor de conexão que só registra a chamada e falha: prova que o CLI não conectou. */
function refusingOpener(): { open: OpenConnection; calls: number } {
  const state = {
    calls: 0,
    open: (() => {
      state.calls += 1;
      return Promise.reject(new Error('conexão proibida neste teste'));
    }) as OpenConnection,
  };
  return state;
}

const folders: string[] = [];

beforeEach(async () => {
  await recreateDatabase();
});

afterEach(async () => {
  for (const folder of folders.splice(0)) await rm(folder, { recursive: true, force: true });
});

afterAll(async () => {
  const admin = await adminConnection();
  try {
    await admin.query(`DROP DATABASE IF EXISTS \`${conexao.database}\``);
  } finally {
    await admin.end();
  }
});

describe('migrador (A3)', () => {
  it('banco vazio: up aplica 0001 e 0002 e grava 2 linhas com o checksum SHA-256 de cada arquivo', async () => {
    const logs: LogEntry[] = [];
    const report = await runMigrations({ conexao, log: (e) => logs.push(e) });
    expect(report.aplicadasAgora).toEqual(VERSIONS);
    expect(report.pendentes).toEqual([]);
    const rows = await migrationRows();
    expect(rows.map((r) => r.versao)).toEqual(VERSIONS);
    for (const row of rows) {
      expect(row.checksum).toMatch(/^[0-9a-f]{64}$/);
      const bytes = await readFile(join(MIGRATIONS_FOLDER, `${row.versao}.sql`));
      expect(row.checksum).toBe(createHash('sha256').update(bytes).digest('hex'));
    }
    expect(logs).toEqual([
      { tipo: 'migracao', evento: 'aplicada', versao: '0001_schema' },
      { tipo: 'migracao', evento: 'aplicada', versao: '0002_demo_catalog' },
    ]);
    const [{ n }] = (await query<RowDataPacket>('SELECT COUNT(*) AS n FROM profissionais')) as [{ n: number }];
    expect(Number(n)).toBe(40);
  });

  it('up de novo não aplica nada', async () => {
    await runMigrations({ conexao, log: () => undefined });
    const logs: LogEntry[] = [];
    const report = await runMigrations({ conexao, log: (e) => logs.push(e) });
    expect(report.aplicadasAgora).toEqual([]);
    expect(report.aplicadas).toEqual(VERSIONS);
    expect(logs).toEqual([{ tipo: 'migracao', evento: 'nada_a_aplicar', aplicadas: VERSIONS }]);
    expect(await migrationRows()).toHaveLength(2);
  });

  it('migração aplicada que mudou um byte: erro com a versão, e a 0003 nova não é aplicada', async () => {
    const pasta = await copyMigrations();
    folders.push(pasta);
    await runMigrations({ conexao, pasta, log: () => undefined });
    const file = join(pasta, '0001_schema.sql');
    const bytes = await readFile(file);
    bytes[bytes.length - 2] = bytes[bytes.length - 2] === 0x20 ? 0x21 : 0x20;
    await writeFile(file, bytes);
    await writeFile(join(pasta, '0003_teste_nova.sql'), 'CREATE TABLE teste_nova (id INT PRIMARY KEY);\n');

    const error = await runMigrations({ conexao, pasta, log: () => undefined }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(MigrationError);
    expect(error).toMatchObject({ motivo: 'checksum_diferente', versao: '0001_schema' });
    expect((await migrationRows()).map((r) => r.versao)).toEqual(VERSIONS);
    expect(await tableExists('teste_nova')).toBe(false);
  });

  it('migração aplicada que sumiu da pasta: erro com a versão, nada aplicado', async () => {
    const pasta = await copyMigrations();
    folders.push(pasta);
    await runMigrations({ conexao, pasta, log: () => undefined });
    await rm(join(pasta, '0002_demo_catalog.sql'));
    await writeFile(join(pasta, '0003_teste_nova.sql'), 'CREATE TABLE teste_nova (id INT PRIMARY KEY);\n');
    await expect(runMigrations({ conexao, pasta, log: () => undefined })).rejects.toMatchObject({
      motivo: 'migracao_sumiu',
      versao: '0002_demo_catalog',
    });
    expect(await tableExists('teste_nova')).toBe(false);
  });

  it('migração nova com número anterior a uma aplicada: erro, nada aplicado', async () => {
    const pasta = await copyMigrations();
    folders.push(pasta);
    await runMigrations({ conexao, pasta, log: () => undefined });
    await writeFile(join(pasta, '0000_antes.sql'), 'CREATE TABLE teste_antes (id INT PRIMARY KEY);\n');
    await expect(runMigrations({ conexao, pasta, log: () => undefined })).rejects.toMatchObject({
      motivo: 'fora_de_ordem',
      versao: '0000_antes',
    });
    expect(await tableExists('teste_antes')).toBe(false);
  });

  it('arquivo fora do padrão de nome ou número repetido: erro antes de conectar', async () => {
    const pasta = await copyMigrations();
    folders.push(pasta);
    await writeFile(join(pasta, '0003-errado.sql'), 'SELECT 1;\n');
    const opener = refusingOpener();
    await expect(runMigrations({ conexao, pasta, log: () => undefined, abrirConexao: opener.open })).rejects.toMatchObject({
      motivo: 'nome_invalido',
    });
    await rm(join(pasta, '0003-errado.sql'));
    await writeFile(join(pasta, '0002_outra.sql'), 'SELECT 1;\n');
    await expect(runMigrations({ conexao, pasta, log: () => undefined, abrirConexao: opener.open })).rejects.toMatchObject({
      motivo: 'numero_repetido',
    });
    expect(opener.calls).toBe(0);
  });

  it('trava ocupada por outra conexão: erro em cerca de 1 s e nada aplicado', async () => {
    const holder = await createConnection({ ...conexao, ssl: undefined });
    try {
      const [rows] = await holder.query<RowDataPacket[]>('SELECT GET_LOCK(?, 0) AS trava', [MIGRATION_LOCK]);
      expect(Number(rows[0]?.trava)).toBe(1);
      const started = Date.now();
      const error = await runMigrations({ conexao, esperaTravaSegundos: 1, log: () => undefined }).catch((e: unknown) => e);
      const elapsed = Date.now() - started;
      expect(error).toBeInstanceOf(MigrationError);
      expect(error).toMatchObject({ motivo: 'trava_ocupada' });
      expect(elapsed).toBeGreaterThanOrEqual(800);
      expect(elapsed).toBeLessThan(10_000);
      expect(await tableExists('migracoes')).toBe(false);
      expect(await tableExists('profissionais')).toBe(false);
    } finally {
      await holder.query('SELECT RELEASE_LOCK(?)', [MIGRATION_LOCK]);
      await holder.end();
    }
  });
});

describe('linha de comando do migrador (D4)', () => {
  it('status lista aplicadas e pendentes sem aplicar nada', async () => {
    const pasta = await copyMigrations();
    folders.push(pasta);
    const before: LogEntry[] = [];
    expect(await main(['status'], { DATABASE_URL: urlOf(conexao) }, { pasta, log: (e) => before.push(e) })).toBe(0);
    expect(before).toEqual([{ tipo: 'migracao', evento: 'status', aplicadas: [], pendentes: VERSIONS }]);
    expect(await tableExists('migracoes')).toBe(false);

    await runMigrations({ conexao, pasta, log: () => undefined });
    await writeFile(join(pasta, '0003_teste_nova.sql'), 'CREATE TABLE teste_nova (id INT PRIMARY KEY);\n');
    const logs: LogEntry[] = [];
    expect(await main(['status'], { DATABASE_URL: urlOf(conexao) }, { pasta, log: (e) => logs.push(e) })).toBe(0);
    expect(logs).toEqual([{ tipo: 'migracao', evento: 'status', aplicadas: VERSIONS, pendentes: ['0003_teste_nova'] }]);
    expect(await tableExists('teste_nova')).toBe(false);
  });

  it('up pelo CLI aplica as pendentes no banco do DATABASE_URL (loopback, sem --confirmar-remoto)', async () => {
    const logs: LogEntry[] = [];
    expect(await main(['up'], { DATABASE_URL: urlOf(conexao) }, { log: (e) => logs.push(e) })).toBe(0);
    expect((await migrationRows()).map((r) => r.versao)).toEqual(VERSIONS);
  });

  it('DATABASE_ADMIN_URL tem prioridade sobre DATABASE_URL', async () => {
    const env = { DATABASE_ADMIN_URL: urlOf(conexao), DATABASE_URL: `mysql://u:${SENTINEL}@db.exemplo.com/glam` };
    expect(await main(['up'], env, { log: () => undefined })).toBe(0);
    expect(await migrationRows()).toHaveLength(2);
  });

  it('vercel-build fora de produção pula com 0 e sem abrir conexão', async () => {
    for (const env of [{ VERCEL_ENV: 'preview' }, { VERCEL_ENV: 'development' }, {}]) {
      const opener = refusingOpener();
      const logs: LogEntry[] = [];
      expect(await main(['vercel-build'], { ...env, DATABASE_URL: urlOf(conexao) }, { log: (e) => logs.push(e), abrirConexao: opener.open })).toBe(0);
      expect(opener.calls).toBe(0);
      expect(logs).toHaveLength(1);
      expect(logs[0]).toMatchObject({ tipo: 'migracao', evento: 'pulou' });
    }
  });

  it('vercel-build em produção sem conexão configurada sai com erro citando só os nomes', async () => {
    const opener = refusingOpener();
    const logs: LogEntry[] = [];
    const env = { VERCEL: '1', VERCEL_ENV: 'production', TIDB_HOST: SENTINEL, TIDB_USER: SENTINEL };
    expect(await main(['vercel-build'], env, { log: (e) => logs.push(e), abrirConexao: opener.open })).not.toBe(0);
    expect(opener.calls).toBe(0);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      tipo: 'erro',
      origem: 'migracao',
      motivo: 'configuracao',
      variaveis: ['TIDB_PORT', 'TIDB_PASSWORD', 'TIDB_DATABASE'],
    });
    expect(JSON.stringify(logs)).not.toContain(SENTINEL);
  });

  it('up contra host remoto sem --confirmar-remoto recusa antes de conectar, sem citar o host', async () => {
    const opener = refusingOpener();
    const logs: LogEntry[] = [];
    const env = { DATABASE_URL: `mysql://${SENTINEL}:${SENTINEL}@remoto-${SENTINEL.toLowerCase()}.exemplo.com:4000/glam` };
    expect(await main(['up'], env, { log: (e) => logs.push(e), abrirConexao: opener.open })).toBe(1);
    expect(await main(['vercel-build'], { ...env, VERCEL_ENV: 'production' }, { log: (e) => logs.push(e), abrirConexao: opener.open })).toBe(1);
    expect(opener.calls).toBe(0);
    expect(logs.map((l) => l.motivo)).toEqual(['host_remoto', 'host_remoto']);
    expect(JSON.stringify(logs).toLowerCase()).not.toContain(SENTINEL.toLowerCase());
  });

  it('com --confirmar-remoto (ou na Vercel) o migrador tenta conectar; a falha sai só com nome e código', async () => {
    const opener = refusingOpener();
    const logs: LogEntry[] = [];
    const env = { DATABASE_URL: `mysql://${SENTINEL}:${SENTINEL}@remoto.exemplo.com:4000/glam` };
    expect(await main(['up', '--confirmar-remoto'], env, { log: (e) => logs.push(e), abrirConexao: opener.open })).toBe(1);
    expect(await main(['vercel-build'], { ...env, VERCEL: '1', VERCEL_ENV: 'production' }, { log: (e) => logs.push(e), abrirConexao: opener.open })).toBe(1);
    expect(opener.calls).toBe(2);
    expect(logs.every((l) => l.tipo === 'erro' && l.motivo === 'falha')).toBe(true);
    expect(JSON.stringify(logs)).not.toContain(SENTINEL);
  });

  it('um .env com VERCEL=1 não libera o up remoto: VERCEL e VERCEL_ENV são lidos antes do .env', async () => {
    const opener = refusingOpener();
    const logs: LogEntry[] = [];
    const env: Record<string, string | undefined> = {};
    const carregarEnv = () => Object.assign(env, { VERCEL: '1', VERCEL_ENV: 'production', DATABASE_URL: REMOTE_URL });
    expect(await cli(['up'], env, { carregarEnv, log: (e) => logs.push(e), abrirConexao: opener.open })).toBe(1);
    // O .env foi carregado (a conexão veio dele), mas não mudou a decisão.
    expect(env.DATABASE_URL).toBe(REMOTE_URL);
    expect(opener.calls).toBe(0);
    expect(logs.map((l) => l.motivo)).toEqual(['host_remoto']);
    expect(JSON.stringify(logs)).not.toContain(SENTINEL);
  });

  it('up contra host remoto pede --confirmar-remoto mesmo com VERCEL=1 e VERCEL_ENV=production de verdade', async () => {
    const opener = refusingOpener();
    const logs: LogEntry[] = [];
    const env = { VERCEL: '1', VERCEL_ENV: 'production', DATABASE_URL: REMOTE_URL };
    const deps = { carregarEnv: () => undefined, log: (e: LogEntry) => logs.push(e), abrirConexao: opener.open };
    expect(await cli(['up'], env, deps)).toBe(1);
    expect(opener.calls).toBe(0);
    expect(await cli(['up', '--confirmar-remoto'], env, deps)).toBe(1);
    expect(opener.calls).toBe(1);
    expect(logs.map((l) => l.motivo)).toEqual(['host_remoto', 'falha']);
  });

  it('vercel-build não carrega o .env: um .env de produção não faz o build de preview migrar', async () => {
    const opener = refusingOpener();
    const logs: LogEntry[] = [];
    let loads = 0;
    const env: Record<string, string | undefined> = { VERCEL: '1', VERCEL_ENV: 'preview' };
    const carregarEnv = () => {
      loads += 1;
      Object.assign(env, { VERCEL_ENV: 'production', DATABASE_URL: REMOTE_URL });
    };
    expect(await cli(['vercel-build'], env, { carregarEnv, log: (e) => logs.push(e), abrirConexao: opener.open })).toBe(0);
    expect(loads).toBe(0);
    expect(env.DATABASE_URL).toBeUndefined();
    expect(opener.calls).toBe(0);
    expect(logs).toEqual([expect.objectContaining({ tipo: 'migracao', evento: 'pulou' })]);
  });

  it('só o vercel-build com VERCEL=1 e VERCEL_ENV=production do ambiente real dispensa --confirmar-remoto', async () => {
    const opener = refusingOpener();
    const logs: LogEntry[] = [];
    const deps = { carregarEnv: () => undefined, log: (e: LogEntry) => logs.push(e), abrirConexao: opener.open };
    // Dentro da Vercel: tenta conectar (aqui o abridor falso falha).
    expect(await cli(['vercel-build'], { VERCEL: '1', VERCEL_ENV: 'production', DATABASE_URL: REMOTE_URL }, deps)).toBe(1);
    expect(opener.calls).toBe(1);
    // VERCEL_ENV=production fora da Vercel: recusa antes de conectar.
    expect(await cli(['vercel-build'], { VERCEL_ENV: 'production', DATABASE_URL: REMOTE_URL }, deps)).toBe(1);
    expect(opener.calls).toBe(1);
    expect(logs.map((l) => l.motivo)).toEqual(['falha', 'host_remoto']);
    expect(JSON.stringify(logs)).not.toContain(SENTINEL);
  });

  it('comando desconhecido ou opção a mais: uso, código 1 e sem conexão', async () => {
    const opener = refusingOpener();
    for (const argv of [[], ['apaga'], ['up', '--forca']]) {
      expect(await main(argv, { DATABASE_URL: urlOf(conexao) }, { log: () => undefined, abrirConexao: opener.open })).toBe(1);
    }
    expect(opener.calls).toBe(0);
  });
});

function urlOf(c: DatabaseConnection): string {
  const auth = c.password ? `${encodeURIComponent(c.user)}:${encodeURIComponent(c.password)}` : encodeURIComponent(c.user);
  const host = c.host.includes(':') ? `[${c.host}]` : c.host;
  return `mysql://${auth}@${host}:${c.port}/${c.database}`;
}
