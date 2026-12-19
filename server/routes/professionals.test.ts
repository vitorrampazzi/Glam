import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../../src/data/categories.js';
import { PROFESSIONALS } from '../../src/data/professionals.js';
import type { ApiErrorBody, Professional, ProfessionalListResponse, ProfessionalResponse } from '../../src/types.js';
import { createTestApp, readJson, testPool } from '../test/helpers.js';

/** Sem acento e em minúsculas, como a colação utf8mb4_0900_ai_ci compara. */
const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function matchesSearch(p: Professional, term: string): boolean {
  const t = fold(term);
  return fold(p.nome).includes(t) || p.servicos.some((s) => fold(s).includes(t));
}

/** Ordenação estável do JavaScript: empate fica na ordem do catálogo, como o `ORDER BY ..., ordem` do SQL. */
function sorted(list: readonly Professional[], by: 'avaliacao' | 'menor-preco' | 'maior-preco'): Professional[] {
  const copy = [...list];
  if (by === 'avaliacao') return copy.sort((a, b) => b.avaliacao - a.avaliacao);
  if (by === 'menor-preco') return copy.sort((a, b) => a.precoMedio - b.precoMedio);
  return copy.sort((a, b) => b.precoMedio - a.precoMedio);
}

async function list(query = ''): Promise<Professional[]> {
  const response = await createTestApp().client().request('GET', `/api/profissionais${query}`);
  expect(response.status).toBe(200);
  return (await readJson<ProfessionalListResponse>(response)).profissionais;
}

describe('GET /api/profissionais (A4, D19)', () => {
  it('sem filtro é igual a PROFESSIONALS, campo a campo e na mesma ordem', async () => {
    const response = await createTestApp().client().request('GET', '/api/profissionais');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    expect(response.headers.getSetCookie()).toEqual([]);
    const body = await readJson<ProfessionalListResponse>(response);
    expect(body).toEqual({ profissionais: PROFESSIONALS });
  });

  it('filtra por categoria e por local (e os dois juntos), na ordem do catálogo', async () => {
    for (const category of CATEGORIES) {
      expect(await list(`?categoria=${category.id}`)).toEqual(PROFESSIONALS.filter((p) => p.categoria === category.id));
    }
    for (const local of ['domicilio', 'estabelecimento'] as const) {
      expect(await list(`?local=${local}`)).toEqual(PROFESSIONALS.filter((p) => p.locais.includes(local)));
    }
    expect(await list('?categoria=manicure&local=estabelecimento')).toEqual(
      PROFESSIONALS.filter((p) => p.categoria === 'manicure' && p.locais.includes('estabelecimento')),
    );
  });

  it('busca no nome e nos serviços sem diferenciar acento nem maiúscula', async () => {
    for (const term of ['joao', 'JESSICA', 'hidratacao', 'ESMALTACAO', 'ana', 'Coloração', 'pés']) {
      const expected = PROFESSIONALS.filter((p) => matchesSearch(p, term));
      expect(expected.length).toBeGreaterThan(0);
      expect(await list(`?busca=${encodeURIComponent(term)}`)).toEqual(expected);
    }
  });

  it('busca com %, _ e ! não vira curinga', async () => {
    expect((await list(`?busca=${encodeURIComponent('Ana Silva')}`)).map((p) => p.id)).toEqual(['cabeleireiro-ana-silva']);
    for (const term of ['%', '_', '!', '!!', 'Ana%Silva', 'Ana_Silva', 'Ana!%Silva', '%%%', '_a']) {
      expect(await list(`?busca=${encodeURIComponent(term)}`)).toEqual([]);
    }
  });

  it('busca vazia (ou só com espaços) não filtra; a busca combina com categoria', async () => {
    expect(await list('?busca=')).toEqual(PROFESSIONALS);
    expect(await list('?busca=%20%20')).toEqual(PROFESSIONALS);
    expect(await list('?busca=lima&categoria=maquiador')).toEqual(
      PROFESSIONALS.filter((p) => p.categoria === 'maquiador' && matchesSearch(p, 'lima')),
    );
  });

  it('cada ordenação desempata pela ordem do catálogo', async () => {
    expect(await list('?ordenar=relevancia')).toEqual(PROFESSIONALS);
    for (const by of ['avaliacao', 'menor-preco', 'maior-preco'] as const) {
      expect(await list(`?ordenar=${by}`)).toEqual(sorted(PROFESSIONALS, by));
    }
  });

  it('limite corta a lista depois da ordenação', async () => {
    expect(await list('?limite=1')).toEqual(PROFESSIONALS.slice(0, 1));
    expect(await list('?limite=5')).toEqual(PROFESSIONALS.slice(0, 5));
    expect(await list('?limite=40')).toEqual(PROFESSIONALS);
    expect(await list('?ordenar=menor-preco&limite=7')).toEqual(sorted(PROFESSIONALS, 'menor-preco').slice(0, 7));
  });

  it('destaques da home: os 3 mais bem avaliados de cada categoria, calculados de PROFESSIONALS', async () => {
    for (const category of CATEGORIES) {
      const expected = sorted(
        PROFESSIONALS.filter((p) => p.categoria === category.id),
        'avaliacao',
      ).slice(0, 3);
      expect(await list(`?categoria=${category.id}&ordenar=avaliacao&limite=3`)).toEqual(expected);
    }
  });

  it('parâmetro com valor inválido ou repetido: 400 dados_invalidos sem campos, sem cache público', async () => {
    const client = createTestApp().client();
    const invalid = [
      'categoria=cabelo',
      'categoria=',
      'categoria=BARBEIRO',
      'local=casa',
      'local=',
      'ordenar=preco',
      'ordenar=',
      'limite=0',
      'limite=41',
      'limite=abc',
      'limite=01',
      'limite=1.5',
      'limite=-1',
      'limite=',
      'limite=%201',
      `busca=${'a'.repeat(61)}`,
      'busca=ana%0Asilva',
      'categoria=barbeiro&categoria=manicure',
      'limite=3&limite=3',
    ];
    for (const query of invalid) {
      const response = await client.request('GET', `/api/profissionais?${query}`);
      expect(response.status, query).toBe(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await readJson<ApiErrorBody>(response)).toEqual({
        erro: { codigo: 'dados_invalidos', mensagem: 'Confira os campos destacados.' },
      });
    }
  });

  it('parâmetro desconhecido é ignorado (inclusive __proto__ e constructor)', async () => {
    expect(await list('?foo=bar&__proto__=x&constructor=y&prototype=z&categoria=barbeiro')).toEqual(
      PROFESSIONALS.filter((p) => p.categoria === 'barbeiro'),
    );
  });

  it('busca com 60 caracteres ainda é aceita', async () => {
    expect(await list(`?busca=${'a'.repeat(60)}`)).toEqual([]);
  });
});

describe('GET /api/profissionais/:id (A4, D19)', () => {
  it('cada um dos 40 é igual ao arquivo', async () => {
    const client = createTestApp().client();
    for (const professional of PROFESSIONALS) {
      const response = await client.request('GET', `/api/profissionais/${professional.id}`);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=300, stale-while-revalidate=600');
      expect(await readJson<ProfessionalResponse>(response)).toEqual({ profissional: professional });
    }
  });

  it('id fora do padrão ou inexistente: 404 "Profissional não encontrado." com no-store', async () => {
    const client = createTestApp().client();
    for (const id of ['nao-existe', 'Cabeleireiro-ana-silva', 'ana_silva', 'a'.repeat(65), 'ana%20silva', 'ana.silva', '%41na']) {
      const response = await client.request('GET', `/api/profissionais/${id}`);
      expect(response.status, id).toBe(404);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await readJson<ApiErrorBody>(response)).toEqual({
        erro: { codigo: 'nao_encontrado', mensagem: 'Profissional não encontrado.' },
      });
    }
    // %2e%2e é ".." para o URL: o caminho vira /api/ e cai no 404 de rota.
    const traversal = await client.request('GET', '/api/profissionais/%2e%2e');
    expect(traversal.status).toBe(404);
    expect((await readJson<ApiErrorBody>(traversal)).erro.codigo).toBe('nao_encontrado');
  });

  it('profissional inativo some da lista, da busca e dá 404', async () => {
    const id = 'barbeiro-diego-santos';
    await testPool().execute('UPDATE profissionais SET ativo = FALSE WHERE id = ?', [id]);
    try {
      const all = await list();
      expect(all.map((p) => p.id)).toEqual(PROFESSIONALS.filter((p) => p.id !== id).map((p) => p.id));
      expect(await list('?busca=diego')).toEqual([]);
      const response = await createTestApp().client().request('GET', `/api/profissionais/${id}`);
      expect(response.status).toBe(404);
    } finally {
      await testPool().execute('UPDATE profissionais SET ativo = TRUE WHERE id = ?', [id]);
    }
    expect(await list('?busca=diego')).toHaveLength(1);
  });

  it('serviço inativo não aparece no profissional nem entra na busca', async () => {
    const id = 'cabeleireiro-lucas-oliveira';
    await testPool().execute("UPDATE profissional_servicos SET ativo = FALSE WHERE profissional_id = ? AND id = 'hidratacao'", [id]);
    try {
      const response = await createTestApp().client().request('GET', `/api/profissionais/${id}`);
      const { profissional } = await readJson<ProfessionalResponse>(response);
      expect(profissional.servicos).toEqual(['Corte masculino', 'Penteado']);
      expect((await list('?busca=hidratacao')).map((p) => p.id)).toEqual(['cabeleireiro-paula-mendes']);
    } finally {
      await testPool().execute("UPDATE profissional_servicos SET ativo = TRUE WHERE profissional_id = ? AND id = 'hidratacao'", [id]);
    }
  });
});
