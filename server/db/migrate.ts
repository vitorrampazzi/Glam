/**
 * Migrador do banco (D3, D4). Aplica db/migrations/NNNN_nome.sql em ordem,
 * só para frente, com trava e conferência de checksum.
 *
 * Uso:
 *   npx tsx server/db/migrate.ts status
 *   npx tsx server/db/migrate.ts up [--confirmar-remoto]
 *   npx tsx server/db/migrate.ts vercel-build
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createConnection, type Connection, type RowDataPacket } from 'mysql2/promise';
import {
  isLoopbackHost,
  readVariable,
  resolveDatabaseConnection,
  resolveUrlVariable,
  type ConnectionResult,
  type DatabaseConnection,
  type Env,
} from '../config.js';
import { loadLocalEnvFile } from '../env-file.js';
import { describeError, writeLog, type Logger } from '../log.js';
import { DRIVER_OPTIONS } from './pool.js';
import { toSqlDateTime } from './sql.js';

export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../db/migrations/', import.meta.url));
export const MIGRATION_LOCK = 'glam_migracoes';
const MIGRATION_FILE = /^\d{4}_[a-z0-9_]+\.sql$/;
const COMMANDS = ['status', 'up', 'vercel-build'] as const;
const CONFIRM_REMOTE = '--confirmar-remoto';

export interface MigrationFile {
  versao: string;
  checksum: string;
  sql: string;
}

export interface MigrationReport {
  aplicadas: string[];
  pendentes: string[];
  aplicadasAgora: string[];
}

/** Erro previsto do migrador. A mensagem nunca traz URL, usuário, senha, host nem texto do banco. */
export class MigrationError extends Error {
  override readonly name = 'MigrationError';
  constructor(
    readonly motivo: string,
    message: string,
    readonly versao: string | null = null,
    readonly codigo: string | null = null,
  ) {
    super(message);
  }
}

export type OpenConnection = (conexao: DatabaseConnection) => Promise<Connection>;

/** Única conexão com `multipleStatements` (só o migrador usa). */
export const openMigrationConnection: OpenConnection = (conexao) =>
  createConnection({
    host: conexao.host,
    port: conexao.port,
    user: conexao.user,
    password: conexao.password,
    database: conexao.database,
    ...(conexao.ssl ? { ssl: { ...conexao.ssl } } : {}),
    ...DRIVER_OPTIONS,
    multipleStatements: true,
  });

/** Arquivos de migração em ordem, com checksum SHA-256 dos bytes. */
export function readMigrationFiles(pasta: string): MigrationFile[] {
  const names = readdirSync(pasta)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  const numbers = new Set<string>();
  return names.map((name) => {
    if (!MIGRATION_FILE.test(name)) {
      throw new MigrationError('nome_invalido', `Arquivo de migração fora do padrão NNNN_nome.sql: ${name}`);
    }
    const number = name.slice(0, 4);
    if (numbers.has(number)) throw new MigrationError('numero_repetido', `Duas migrações com o número ${number}.`);
    numbers.add(number);
    const bytes = readFileSync(join(pasta, name));
    return {
      versao: name.slice(0, -'.sql'.length),
      checksum: createHash('sha256').update(bytes).digest('hex'),
      sql: bytes.toString('utf8'),
    };
  });
}

/**
 * Confere as migrações já aplicadas contra a pasta antes de aplicar qualquer
 * coisa: aplicada que sumiu, checksum diferente ou pendente antes de uma
 * aplicada param tudo.
 */
export function planMigrations(files: readonly MigrationFile[], applied: readonly { versao: string; checksum: string }[]) {
  const byVersion = new Map(files.map((f) => [f.versao, f]));
  for (const row of applied) {
    const file = byVersion.get(row.versao);
    if (!file) {
      throw new MigrationError('migracao_sumiu', `A migração ${row.versao} foi aplicada e não existe mais na pasta. Nada foi aplicado.`, row.versao);
    }
    if (file.checksum !== row.checksum) {
      throw new MigrationError('checksum_diferente', `A migração ${row.versao} mudou depois de aplicada. Nada foi aplicado.`, row.versao);
    }
  }
  const appliedVersions = new Set(applied.map((r) => r.versao));
  const pending = files.filter((f) => !appliedVersions.has(f.versao));
  const lastApplied = [...appliedVersions].sort().at(-1);
  const outOfOrder = lastApplied === undefined ? undefined : pending.find((f) => f.versao < lastApplied);
  if (outOfOrder) {
    throw new MigrationError('fora_de_ordem', `A migração ${outOfOrder.versao} é anterior a uma já aplicada. Nada foi aplicado.`, outOfOrder.versao);
  }
  return { aplicadas: files.filter((f) => appliedVersions.has(f.versao)), pendentes: pending };
}

const CREATE_MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS migracoes (
  versao VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  checksum CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  aplicada_em DATETIME(3) NOT NULL,
  PRIMARY KEY (versao)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`;

interface LockRow extends RowDataPacket {
  trava: number | null;
}
interface CountRow extends RowDataPacket {
  n: number;
}
interface MigrationRow extends RowDataPacket {
  versao: string;
  checksum: string;
}

export interface RunMigrationsOptions {
  conexao: DatabaseConnection;
  pasta?: string;
  /** Espera máxima pela trava, em segundos (padrão 30). */
  esperaTravaSegundos?: number;
  log?: Logger;
  /** `status` só lista; `up` aplica as pendentes. */
  modo?: 'up' | 'status';
  abrirConexao?: OpenConnection;
}

export async function runMigrations(options: RunMigrationsOptions): Promise<MigrationReport> {
  const { conexao, pasta = MIGRATIONS_FOLDER, esperaTravaSegundos = 30, log = writeLog, modo = 'up' } = options;
  const open = options.abrirConexao ?? openMigrationConnection;
  if (!Number.isInteger(esperaTravaSegundos) || esperaTravaSegundos < 0) throw new RangeError('esperaTravaSegundos inválido');
  const files = readMigrationFiles(pasta);
  const connection = await open(conexao);
  let locked = false;
  try {
    await connection.query("SET time_zone = '+00:00'");
    const [lock] = await connection.query<LockRow[]>('SELECT GET_LOCK(?, ?) AS trava', [MIGRATION_LOCK, esperaTravaSegundos]);
    if (Number(lock[0]?.trava) !== 1) {
      throw new MigrationError('trava_ocupada', 'Outra migração está rodando (trava ocupada). Nada foi aplicado.');
    }
    locked = true;

    if (modo === 'up') await connection.query(CREATE_MIGRATIONS_TABLE);
    const [exists] = await connection.query<CountRow[]>(
      "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'migracoes'",
    );
    const applied =
      Number(exists[0]?.n) > 0
        ? (await connection.query<MigrationRow[]>('SELECT versao, checksum FROM migracoes ORDER BY versao'))[0]
        : [];
    const plan = planMigrations(files, applied);
    const report: MigrationReport = {
      aplicadas: plan.aplicadas.map((f) => f.versao),
      pendentes: plan.pendentes.map((f) => f.versao),
      aplicadasAgora: [],
    };

    if (modo === 'status') {
      log({ tipo: 'migracao', evento: 'status', aplicadas: report.aplicadas, pendentes: report.pendentes });
      return report;
    }
    if (plan.pendentes.length === 0) {
      log({ tipo: 'migracao', evento: 'nada_a_aplicar', aplicadas: report.aplicadas });
      return report;
    }
    for (const file of plan.pendentes) {
      try {
        await connection.query(file.sql);
      } catch (error) {
        throw new MigrationError(
          'falha_ao_aplicar',
          `A migração ${file.versao} falhou e não foi registrada. Comandos de estrutura que já rodaram não são desfeitos: confira o banco antes de tentar de novo.`,
          file.versao,
          describeError(error).codigo,
        );
      }
      await connection.execute('INSERT INTO migracoes (versao, checksum, aplicada_em) VALUES (?, ?, ?)', [
        file.versao,
        file.checksum,
        toSqlDateTime(new Date()),
      ]);
      report.aplicadasAgora.push(file.versao);
      log({ tipo: 'migracao', evento: 'aplicada', versao: file.versao });
    }
    report.aplicadas.push(...report.aplicadasAgora);
    report.pendentes = [];
    return report;
  } finally {
    if (locked) await connection.query('SELECT RELEASE_LOCK(?)', [MIGRATION_LOCK]).catch(() => undefined);
    await connection.end().catch(() => undefined);
  }
}

/** Conexão do migrador: DATABASE_ADMIN_URL quando existir, senão a mesma da API. */
export function resolveMigrationConnection(env: Env): ConnectionResult {
  if (readVariable(env, 'DATABASE_ADMIN_URL') !== undefined) return resolveUrlVariable(env, 'DATABASE_ADMIN_URL');
  return resolveDatabaseConnection(env);
}

/** O que o migrador sabe da Vercel. Vem só do ambiente real, nunca do `.env`. */
export interface VercelFacts {
  /** VERCEL=1: rodando dentro da Vercel. */
  vercel: boolean;
  /** VERCEL_ENV=production: build de produção. */
  producao: boolean;
}

export function vercelFacts(env: Env): VercelFacts {
  return { vercel: env.VERCEL === '1', producao: env.VERCEL_ENV === 'production' };
}

export interface CliDependencies {
  log?: Logger;
  pasta?: string;
  abrirConexao?: OpenConnection;
  esperaTravaSegundos?: number;
  /** VERCEL e VERCEL_ENV lidos antes do `.env` (padrão: os de `env`). */
  vercel?: VercelFacts;
}

/**
 * Linha de comando. Devolve o código de saída; nunca imprime valor de variável.
 * Banco fora de loopback exige `--confirmar-remoto` no `up` e no `vercel-build`;
 * só o `vercel-build` dentro da Vercel (VERCEL=1 e VERCEL_ENV=production) dispensa.
 */
export async function main(argv: readonly string[], env: Env, deps: CliDependencies = {}): Promise<number> {
  const log = deps.log ?? writeLog;
  const vercel = deps.vercel ?? vercelFacts(env);
  const [command, ...flags] = argv;
  const unknownFlags = flags.filter((f) => f !== CONFIRM_REMOTE);
  if (!COMMANDS.includes(command as (typeof COMMANDS)[number]) || unknownFlags.length > 0) {
    log({
      tipo: 'erro',
      origem: 'migracao',
      motivo: 'uso',
      mensagem: `Uso: migrate.ts status | up [${CONFIRM_REMOTE}] | vercel-build`,
    });
    return 1;
  }

  if (command === 'vercel-build' && !vercel.producao) {
    log({ tipo: 'migracao', evento: 'pulou', mensagem: 'Fora do build de produção da Vercel: nenhuma migração roda.' });
    return 0;
  }

  const connection = resolveMigrationConnection(env);
  if (!connection.ok) {
    log({
      tipo: 'erro',
      origem: 'migracao',
      motivo: 'configuracao',
      variaveis: connection.problemas,
      mensagem: 'Conexão do banco ausente ou inválida. Confira as variáveis citadas.',
    });
    return 1;
  }

  const remote = !isLoopbackHost(connection.conexao.host);
  const vercelBuildInsideVercel = command === 'vercel-build' && vercel.vercel;
  if (command !== 'status' && remote && !vercelBuildInsideVercel && !flags.includes(CONFIRM_REMOTE)) {
    log({
      tipo: 'erro',
      origem: 'migracao',
      motivo: 'host_remoto',
      mensagem: `O banco não está em loopback. Para migrar um banco remoto, rode de novo com ${CONFIRM_REMOTE}.`,
    });
    return 1;
  }

  try {
    await runMigrations({
      conexao: connection.conexao,
      pasta: deps.pasta,
      esperaTravaSegundos: deps.esperaTravaSegundos,
      log,
      modo: command === 'status' ? 'status' : 'up',
      abrirConexao: deps.abrirConexao,
    });
    return 0;
  } catch (error) {
    if (error instanceof MigrationError) {
      log({
        tipo: 'erro',
        origem: 'migracao',
        motivo: error.motivo,
        versao: error.versao,
        codigo: error.codigo,
        mensagem: error.message,
      });
    } else {
      const { nome, codigo } = describeError(error);
      log({ tipo: 'erro', origem: 'migracao', motivo: 'falha', nome, codigo, mensagem: 'O migrador falhou.' });
    }
    return 1;
  }
}

export interface CliEntryDependencies extends CliDependencies {
  /** Carrega o `.env` em `env` (padrão: `loadLocalEnvFile`, que escreve em process.env). */
  carregarEnv?: () => void;
}

/**
 * Entrada da linha de comando. VERCEL e VERCEL_ENV são lidos do ambiente real
 * antes do `.env`, então um `.env` com VERCEL=1 não muda nenhuma decisão. O
 * `vercel-build` nem carrega o `.env`: as variáveis vêm só da Vercel.
 */
export async function cli(argv: readonly string[], env: Env, deps: CliEntryDependencies = {}): Promise<number> {
  const { carregarEnv = loadLocalEnvFile, ...rest } = deps;
  const vercel = vercelFacts(env);
  if (argv[0] !== 'vercel-build') carregarEnv();
  return main(argv, env, { ...rest, vercel });
}

const executedDirectly = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (executedDirectly) {
  process.exitCode = await cli(process.argv.slice(2), process.env);
}
