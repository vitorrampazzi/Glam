import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { Address, User } from '../../src/types.js';
import type { DatabasePool } from '../db/pool.js';
import { fromSqlDateTime, toSqlDateTime } from '../db/sql.js';
import type { NewUserData } from '../domain/schemas.js';

export interface UserRecord {
  user: User;
  senhaHash: string;
}

export interface UserRow extends RowDataPacket {
  usuario_id: string;
  usuario_nome: string;
  usuario_sobrenome: string;
  usuario_email: string;
  usuario_celular: string;
  usuario_nascimento: string;
  usuario_senha_hash: string;
  usuario_endereco_cep: string | null;
  usuario_endereco_logradouro: string | null;
  usuario_endereco_numero: string | null;
  usuario_endereco_complemento: string | null;
  usuario_endereco_bairro: string | null;
  usuario_endereco_cidade: string | null;
  usuario_endereco_uf: string | null;
  usuario_criado_em: string;
}

/** Colunas do usuário com prefixo, para usar também num JOIN com a sessão. */
export const USER_COLUMNS = [
  'u.id AS usuario_id',
  'u.nome AS usuario_nome',
  'u.sobrenome AS usuario_sobrenome',
  'u.email AS usuario_email',
  'u.celular AS usuario_celular',
  'u.nascimento AS usuario_nascimento',
  'u.senha_hash AS usuario_senha_hash',
  'u.endereco_cep AS usuario_endereco_cep',
  'u.endereco_logradouro AS usuario_endereco_logradouro',
  'u.endereco_numero AS usuario_endereco_numero',
  'u.endereco_complemento AS usuario_endereco_complemento',
  'u.endereco_bairro AS usuario_endereco_bairro',
  'u.endereco_cidade AS usuario_endereco_cidade',
  'u.endereco_uf AS usuario_endereco_uf',
  'u.criado_em AS usuario_criado_em',
].join(', ');

export function toUserRecord(row: UserRow): UserRecord {
  const endereco: Address | null =
    row.usuario_endereco_cep === null
      ? null
      : {
          cep: row.usuario_endereco_cep,
          logradouro: row.usuario_endereco_logradouro ?? '',
          numero: row.usuario_endereco_numero ?? '',
          complemento: row.usuario_endereco_complemento ?? '',
          bairro: row.usuario_endereco_bairro ?? '',
          cidade: row.usuario_endereco_cidade ?? '',
          uf: row.usuario_endereco_uf ?? '',
        };
  return {
    user: {
      id: row.usuario_id,
      nome: row.usuario_nome,
      sobrenome: row.usuario_sobrenome,
      email: row.usuario_email,
      celular: row.usuario_celular,
      nascimento: row.usuario_nascimento,
      endereco,
      criadoEm: fromSqlDateTime(row.usuario_criado_em),
    },
    senhaHash: row.usuario_senha_hash,
  };
}

/** Busca pelo e-mail já normalizado (comparação exata). */
export async function findUserByEmail(db: DatabasePool, email: string): Promise<UserRecord | null> {
  const [rows] = await db.execute<UserRow[]>(`SELECT ${USER_COLUMNS} FROM usuarios u WHERE u.email = ?`, [email]);
  return rows[0] ? toUserRecord(rows[0]) : null;
}

export async function emailInUse(db: DatabasePool, email: string): Promise<boolean> {
  const [rows] = await db.execute<RowDataPacket[]>('SELECT id FROM usuarios WHERE email = ?', [email]);
  return rows.length > 0;
}

/** Grava o usuário. Sem endereço, as sete colunas ficam NULL; complemento vazio vira ''. */
export async function insertUser(
  db: DatabasePool | PoolConnection,
  data: { id: string; senhaHash: string } & Omit<NewUserData, 'senha'>,
  now: Date,
): Promise<User> {
  const at = toSqlDateTime(now);
  const a = data.endereco;
  await db.execute(
    `INSERT INTO usuarios (id, nome, sobrenome, email, celular, nascimento, senha_hash,
       endereco_cep, endereco_logradouro, endereco_numero, endereco_complemento, endereco_bairro, endereco_cidade, endereco_uf,
       criado_em, atualizado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.id,
      data.nome,
      data.sobrenome,
      data.email,
      data.celular,
      data.nascimento,
      data.senhaHash,
      a?.cep ?? null,
      a?.logradouro ?? null,
      a?.numero ?? null,
      a ? a.complemento : null,
      a?.bairro ?? null,
      a?.cidade ?? null,
      a?.uf ?? null,
      at,
      at,
    ],
  );
  return {
    id: data.id,
    nome: data.nome,
    sobrenome: data.sobrenome,
    email: data.email,
    celular: data.celular,
    nascimento: data.nascimento,
    endereco: a,
    criadoEm: fromSqlDateTime(at),
  };
}

export async function touchLastLogin(db: DatabasePool, userId: string, now: Date): Promise<void> {
  await db.execute('UPDATE usuarios SET ultimo_login_em = ? WHERE id = ?', [toSqlDateTime(now), userId]);
}

/** Apaga o usuário; a cascata do banco apaga sessões e agendamentos. */
export async function deleteUser(db: DatabasePool, userId: string): Promise<boolean> {
  const [result] = await db.execute<ResultSetHeader>('DELETE FROM usuarios WHERE id = ?', [userId]);
  return result.affectedRows > 0;
}
