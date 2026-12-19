import type { RowDataPacket } from 'mysql2/promise';
import type { CategoryId, Professional, ServiceLocation, SortOption } from '../../src/types.js';
import type { BookableProfessional } from '../domain/booking-rules.js';
import type { DatabasePool } from '../db/pool.js';
import { placeholders } from '../db/sql.js';

/*
 * Catálogo (D19): filtro, busca, ordem e limite no SQL, e a resposta montada
 * com uma consulta por tabela (sem consulta por profissional).
 */

export interface CatalogFilter {
  categoria?: CategoryId;
  local?: ServiceLocation;
  /** Termo já sem espaços nas pontas; vazio não filtra. */
  busca?: string;
  ordenar: SortOption;
  /** Inteiro de 1 a 40, já validado. */
  limite?: number;
}

export const MAX_CATALOG_LIMIT = 40;

/** Ordem de uma lista fechada; empate sempre pela ordem do catálogo. */
const ORDER_BY: Readonly<Record<SortOption, string>> = {
  relevancia: 'p.ordem',
  avaliacao: 'p.avaliacao DESC, p.ordem',
  'menor-preco': 'p.preco_medio ASC, p.ordem',
  'maior-preco': 'p.preco_medio DESC, p.ordem',
};

/** Escapa `!`, `%` e `_` para LIKE com `ESCAPE '!'`: o termo nunca vira curinga. */
export function escapeLike(term: string): string {
  return term.replace(/[!%_]/g, (char) => `!${char}`);
}

interface ProfessionalRow extends RowDataPacket {
  id: string;
  categoria_id: CategoryId;
  nome: string;
  avaliacao: number;
  preco_medio: number;
  endereco: string | null;
  bio: string;
  foto: string;
}
interface LocationRow extends RowDataPacket {
  profissional_id: string;
  local: ServiceLocation;
}
interface ServiceRow extends RowDataPacket {
  profissional_id: string;
  id: string;
  nome: string;
}
interface PhotoRow extends RowDataPacket {
  profissional_id: string;
  caminho: string;
}

const PROFESSIONAL_COLUMNS = 'p.id, p.categoria_id, p.nome, p.avaliacao, p.preco_medio, p.endereco, p.bio, p.foto';

function groupBy<T extends { profissional_id: string }, V>(rows: readonly T[], pick: (row: T) => V): Map<string, V[]> {
  const groups = new Map<string, V[]>();
  for (const row of rows) {
    const list = groups.get(row.profissional_id);
    if (list) list.push(pick(row));
    else groups.set(row.profissional_id, [pick(row)]);
  }
  return groups;
}

/** Três consultas com `IN (...)`, uma por tabela, para todos os profissionais de uma vez. */
async function hydrate(db: DatabasePool, rows: readonly ProfessionalRow[]): Promise<Professional[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const marks = placeholders(ids.length);
  const [[locations], [services], [photos]] = await Promise.all([
    db.execute<LocationRow[]>(
      `SELECT profissional_id, local FROM profissional_locais WHERE profissional_id IN (${marks}) ORDER BY local`,
      ids,
    ),
    db.execute<ServiceRow[]>(
      `SELECT profissional_id, id, nome FROM profissional_servicos WHERE ativo = TRUE AND profissional_id IN (${marks}) ORDER BY ordem`,
      ids,
    ),
    db.execute<PhotoRow[]>(
      `SELECT profissional_id, caminho FROM profissional_fotos WHERE profissional_id IN (${marks}) ORDER BY ordem`,
      ids,
    ),
  ]);
  const locais = groupBy(locations, (r) => r.local);
  const servicos = groupBy(services, (r) => r.nome);
  const fotos = groupBy(photos, (r) => r.caminho);
  return rows.map((r) => ({
    id: r.id,
    nome: r.nome,
    categoria: r.categoria_id,
    locais: locais.get(r.id) ?? [],
    avaliacao: Number(r.avaliacao),
    precoMedio: Number(r.preco_medio),
    endereco: r.endereco,
    servicos: servicos.get(r.id) ?? [],
    bio: r.bio,
    foto: r.foto,
    portfolio: fotos.get(r.id) ?? [],
  }));
}

export async function listProfessionals(db: DatabasePool, filter: CatalogFilter): Promise<Professional[]> {
  const where = ['p.ativo = TRUE'];
  const params: string[] = [];
  if (filter.categoria !== undefined) {
    where.push('p.categoria_id = ?');
    params.push(filter.categoria);
  }
  if (filter.local !== undefined) {
    where.push('EXISTS (SELECT 1 FROM profissional_locais l WHERE l.profissional_id = p.id AND l.local = ?)');
    params.push(filter.local);
  }
  if (filter.busca) {
    // Sem diferenciar acento nem maiúscula: colação utf8mb4_0900_ai_ci das colunas.
    const pattern = `%${escapeLike(filter.busca)}%`;
    where.push(
      "(p.nome LIKE ? ESCAPE '!' OR EXISTS (SELECT 1 FROM profissional_servicos s WHERE s.profissional_id = p.id AND s.ativo = TRUE AND s.nome LIKE ? ESCAPE '!'))",
    );
    params.push(pattern, pattern);
  }
  const orderBy = ORDER_BY[filter.ordenar];
  if (orderBy === undefined) throw new RangeError('ordenação desconhecida');
  let limit = '';
  if (filter.limite !== undefined) {
    if (!Number.isInteger(filter.limite) || filter.limite < 1 || filter.limite > MAX_CATALOG_LIMIT) {
      throw new RangeError('limite fora do intervalo');
    }
    limit = ` LIMIT ${filter.limite}`;
  }
  const [rows] = await db.execute<ProfessionalRow[]>(
    `SELECT ${PROFESSIONAL_COLUMNS} FROM profissionais p WHERE ${where.join(' AND ')} ORDER BY ${orderBy}${limit}`,
    params,
  );
  return hydrate(db, rows);
}

/** Profissional ativo pelo id, ou null. */
export async function getProfessional(db: DatabasePool, id: string): Promise<Professional | null> {
  const [rows] = await db.execute<ProfessionalRow[]>(
    `SELECT ${PROFESSIONAL_COLUMNS} FROM profissionais p WHERE p.ativo = TRUE AND p.id = ?`,
    [id],
  );
  const [professional] = await hydrate(db, rows);
  return professional ?? null;
}

interface ExistsRow extends RowDataPacket {
  id: string;
}

export async function activeProfessionalExists(db: DatabasePool, id: string): Promise<boolean> {
  const [rows] = await db.execute<ExistsRow[]>('SELECT id FROM profissionais WHERE ativo = TRUE AND id = ?', [id]);
  return rows.length > 0;
}

interface BookableRow extends RowDataPacket {
  id: string;
  nome: string;
}

/** O que a reserva precisa do profissional ativo: locais e serviços ativos com o id curto. */
export async function findBookableProfessional(db: DatabasePool, id: string): Promise<BookableProfessional | null> {
  const [rows] = await db.execute<BookableRow[]>('SELECT id, nome FROM profissionais WHERE ativo = TRUE AND id = ?', [id]);
  const row = rows[0];
  if (!row) return null;
  const [[locations], [services]] = await Promise.all([
    db.execute<LocationRow[]>('SELECT profissional_id, local FROM profissional_locais WHERE profissional_id = ? ORDER BY local', [id]),
    db.execute<ServiceRow[]>(
      'SELECT profissional_id, id, nome FROM profissional_servicos WHERE ativo = TRUE AND profissional_id = ? ORDER BY ordem',
      [id],
    ),
  ]);
  return {
    id: row.id,
    nome: row.nome,
    locais: locations.map((l) => l.local),
    servicos: services.map((s) => ({ id: s.id, nome: s.nome })),
  };
}
