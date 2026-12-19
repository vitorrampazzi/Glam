/**
 * Gera db/migrations/0002_demo_catalog.sql a partir de src/data/categories.ts
 * e src/data/professionals.ts (catálogo de demonstração, D3).
 *
 * Uso: npx tsx scripts/generate-catalog-sql.ts
 *
 * Importar este arquivo não grava nada: só a execução direta grava o arquivo.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES } from '../src/data/categories.js';
import { PROFESSIONALS } from '../src/data/professionals.js';
import type { Category, Professional, ServiceLocation } from '../src/types.js';

export const CATALOG_MIGRATION_FILE = '0002_demo_catalog.sql';

const LOCATIONS: readonly ServiceLocation[] = ['domicilio', 'estabelecimento'];
const PROFESSIONAL_ID = /^[a-z0-9-]{1,64}$/;
const ASCII_TEXT = /^[\x20-\x7e]*$/;

/** Limites das colunas de db/migrations/0001_schema.sql. */
const LIMITS = {
  categoriaId: 20,
  categoriaNome: 40,
  profissionalNome: 80,
  endereco: 160,
  bio: 600,
  caminho: 160,
  servicoId: 64,
  servicoNome: 80,
  tinyint: 255,
  smallint: 65535,
  preco: 999999.99,
} as const;

/** Id curto do serviço: sem acento, minúsculas, `-` no lugar do resto (ex.: "Corte feminino" vira "corte-feminino"). */
export function serviceId(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function fail(message: string): never {
  throw new Error(`Catálogo inválido: ${message}`);
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
}

/** Texto SQL entre aspas simples, conferido contra o tamanho da coluna. */
function text(value: string, max: number, what: string, ascii = false): string {
  if (value.length === 0) fail(`${what} vazio`);
  if (value.length > max) fail(`${what} passa de ${max} caracteres`);
  if (hasControlChars(value)) fail(`${what} tem caractere de controle`);
  if (ascii && !ASCII_TEXT.test(value)) fail(`${what} precisa ser ASCII`);
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

function decimal(value: number, places: number, min: number, max: number, what: string): string {
  if (!Number.isFinite(value) || value < min || value > max) fail(`${what} fora do intervalo`);
  const fixed = value.toFixed(places);
  if (Number(fixed) !== value) fail(`${what} com casas decimais demais`);
  return fixed;
}

function order(position: number, max: number, what: string): string {
  if (position > max) fail(`${what} passa de ${max} itens`);
  return String(position);
}

function insert(table: string, columns: string, rows: string[]): string {
  if (rows.length === 0) return '';
  return `INSERT INTO ${table} (${columns}) VALUES\n${rows.map((r) => `  (${r})`).join(',\n')};\n`;
}

export function buildCatalogSql(categories: readonly Category[], professionals: readonly Professional[]): string {
  const categoryIds = new Set<string>();
  const categoryRows = categories.map((c, i) => {
    if (categoryIds.has(c.id)) fail(`categoria repetida ${c.id}`);
    categoryIds.add(c.id);
    return [
      text(c.id, LIMITS.categoriaId, `id da categoria ${c.id}`, true),
      text(c.label, LIMITS.categoriaNome, `nome da categoria ${c.id}`),
      order(i + 1, LIMITS.tinyint, 'categorias'),
    ].join(', ');
  });

  const professionalIds = new Set<string>();
  const professionalRows: string[] = [];
  const locationRows: string[] = [];
  const serviceRows: string[] = [];
  const photoRows: string[] = [];

  professionals.forEach((p, i) => {
    if (!PROFESSIONAL_ID.test(p.id)) fail(`id de profissional fora do padrão: ${p.id}`);
    if (professionalIds.has(p.id)) fail(`profissional repetido ${p.id}`);
    professionalIds.add(p.id);
    if (!categoryIds.has(p.categoria)) fail(`categoria desconhecida em ${p.id}`);
    const id = text(p.id, 64, `id ${p.id}`, true);

    if (p.locais.length === 0) fail(`${p.id} sem local de atendimento`);
    if (new Set(p.locais).size !== p.locais.length) fail(`${p.id} com local repetido`);
    if (p.locais.some((l) => !LOCATIONS.includes(l))) fail(`${p.id} com local desconhecido`);
    if ((p.endereco === null) !== !p.locais.includes('estabelecimento')) {
      fail(`${p.id}: endereço só existe para quem atende no estabelecimento`);
    }

    professionalRows.push(
      [
        id,
        text(p.categoria, LIMITS.categoriaId, `categoria de ${p.id}`, true),
        text(p.nome, LIMITS.profissionalNome, `nome de ${p.id}`),
        decimal(p.avaliacao, 1, 0, 5, `avaliação de ${p.id}`),
        decimal(p.precoMedio, 2, 0, LIMITS.preco, `preço de ${p.id}`),
        p.endereco === null ? 'NULL' : text(p.endereco, LIMITS.endereco, `endereço de ${p.id}`),
        text(p.bio, LIMITS.bio, `bio de ${p.id}`),
        text(p.foto, LIMITS.caminho, `foto de ${p.id}`, true),
        order(i + 1, LIMITS.smallint, 'profissionais'),
      ].join(', '),
    );

    // Ordem do ENUM: domicílio antes de estabelecimento, como a API devolve.
    for (const local of LOCATIONS.filter((l) => p.locais.includes(l))) locationRows.push(`${id}, '${local}'`);

    const ids = new Set<string>();
    const names = new Set<string>();
    p.servicos.forEach((nome, j) => {
      const sid = serviceId(nome);
      if (!sid) fail(`serviço sem id em ${p.id}`);
      if (sid.length > LIMITS.servicoId) fail(`id de serviço longo demais em ${p.id}`);
      if (ids.has(sid)) fail(`id de serviço repetido em ${p.id}: ${sid}`);
      if (names.has(nome)) fail(`serviço repetido em ${p.id}`);
      ids.add(sid);
      names.add(nome);
      serviceRows.push(
        [
          id,
          text(sid, LIMITS.servicoId, `id de serviço de ${p.id}`, true),
          text(nome, LIMITS.servicoNome, `serviço de ${p.id}`),
          order(j + 1, LIMITS.tinyint, `serviços de ${p.id}`),
        ].join(', '),
      );
    });

    p.portfolio.forEach((caminho, j) => {
      photoRows.push(
        [id, order(j + 1, LIMITS.tinyint, `fotos de ${p.id}`), text(caminho, LIMITS.caminho, `foto do portfólio de ${p.id}`, true)].join(', '),
      );
    });
  });

  return [
    '-- Gerado por scripts/generate-catalog-sql.ts a partir de src/data. Não edite à mão.',
    '-- Depois de aplicada em produção esta migração nunca muda: mudança de catálogo vira migração nova.',
    '',
    'START TRANSACTION;',
    '',
    insert('categorias', 'id, nome, ordem', categoryRows),
    insert(
      'profissionais',
      'id, categoria_id, nome, avaliacao, preco_medio, endereco, bio, foto, ordem',
      professionalRows,
    ),
    insert('profissional_locais', 'profissional_id, local', locationRows),
    insert('profissional_servicos', 'profissional_id, id, nome, ordem', serviceRows),
    insert('profissional_fotos', 'profissional_id, ordem, caminho', photoRows),
    'COMMIT;',
    '',
  ].join('\n');
}

const executedDirectly = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (executedDirectly) {
  const target = new URL(`../db/migrations/${CATALOG_MIGRATION_FILE}`, import.meta.url);
  writeFileSync(target, buildCatalogSql(CATEGORIES, PROFESSIONALS), 'utf8');
  console.log(`db/migrations/${CATALOG_MIGRATION_FILE} gerado com ${PROFESSIONALS.length} profissionais.`);
}
