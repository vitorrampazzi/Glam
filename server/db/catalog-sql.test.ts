import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RowDataPacket } from 'mysql2/promise';
import { describe, expect, it } from 'vitest';
import { buildCatalogSql, CATALOG_MIGRATION_FILE, serviceId } from '../../scripts/generate-catalog-sql.js';
import { CATEGORIES } from '../../src/data/categories.js';
import { PROFESSIONALS } from '../../src/data/professionals.js';
import { testPool } from '../test/helpers.js';
import { MIGRATIONS_FOLDER } from './migrate.js';

describe('migração do catálogo de demonstração (D3)', () => {
  it('buildCatalogSql(CATEGORIES, PROFESSIONALS) é igual ao arquivo do repositório e não muda entre chamadas', () => {
    const file = readFileSync(join(MIGRATIONS_FOLDER, CATALOG_MIGRATION_FILE), 'utf8');
    const first = buildCatalogSql(CATEGORIES, PROFESSIONALS);
    expect(first).toBe(file);
    expect(buildCatalogSql(CATEGORIES, PROFESSIONALS)).toBe(first);
    expect(file.endsWith('\n')).toBe(true);
    expect(file).not.toContain('\r');
  });

  it('o id do serviço é o nome sem acento, em minúsculas e com hífens', () => {
    expect(serviceId('Corte feminino')).toBe('corte-feminino');
    expect(serviceId('Hidratação')).toBe('hidratacao');
    expect(serviceId('  Spa das mãos! ')).toBe('spa-das-maos');
  });

  it('escapa aspas simples e barra invertida e recusa dado fora das colunas', () => {
    const sample = { ...PROFESSIONALS[0]!, id: 'teste-escape', nome: "D'Ávila \\ Teste" };
    const sql = buildCatalogSql(CATEGORIES, [sample]);
    expect(sql).toContain("'D''Ávila \\\\ Teste'");
    expect(() => buildCatalogSql(CATEGORIES, [{ ...sample, avaliacao: 5.5 }])).toThrow();
    expect(() => buildCatalogSql(CATEGORIES, [{ ...sample, nome: 'x'.repeat(200) }])).toThrow();
    expect(() => buildCatalogSql(CATEGORIES, [{ ...sample, id: 'Com Espaço' }])).toThrow();
  });

  it('o banco migrado tem as 4 categorias e os 40 profissionais na ordem do arquivo', async () => {
    const [categorias] = await testPool().query<RowDataPacket[]>('SELECT id, nome FROM categorias ORDER BY ordem');
    expect(categorias.map((c) => c.id)).toEqual(CATEGORIES.map((c) => c.id));
    expect(categorias.map((c) => c.nome)).toEqual(CATEGORIES.map((c) => c.label));
    const [profissionais] = await testPool().query<RowDataPacket[]>('SELECT id FROM profissionais ORDER BY ordem');
    expect(profissionais.map((p) => p.id)).toEqual(PROFESSIONALS.map((p) => p.id));
  });
});
