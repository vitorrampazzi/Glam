import { isCategoryId } from '../../src/data/categories.js';
import { isValidISODate, MAX_LENGTH, textProblem } from '../../src/lib/validation.js';
import type {
  ProfessionalListResponse,
  ProfessionalResponse,
  ServiceLocation,
  SortOption,
  TakenSlotsResponse,
} from '../../src/types.js';
import { BOOKING_MESSAGES } from '../domain/booking-rules.js';
import { invalidData, notFound } from '../http/errors.js';
import {
  activeProfessionalExists,
  getProfessional,
  listProfessionals,
  MAX_CATALOG_LIMIT,
  type CatalogFilter,
} from '../repositories/catalog.js';
import { takenSlots } from '../repositories/bookings.js';
import { PROFESSIONAL_ID, requireSession, type ApiRouter, type RouteDeps } from './context.js';

const SORT_OPTIONS: readonly string[] = ['relevancia', 'avaliacao', 'menor-preco', 'maior-preco'] satisfies SortOption[];
const LOCATIONS: readonly string[] = ['domicilio', 'estabelecimento'] satisfies ServiceLocation[];
/** Inteiro de 1 a 99 escrito do jeito normal (sem zero à esquerda, sinal ou espaço); o teto de 40 vem depois. */
const LIMIT_TEXT = /^[1-9][0-9]?$/;

/** Valor único de um parâmetro: repetido é 400 (nunca escolhe um dos valores). */
function singleParam(params: URLSearchParams, name: string): string | undefined {
  const values = params.getAll(name);
  if (values.length > 1) throw invalidData();
  return values[0];
}

/**
 * Filtros do catálogo (contrato da API). Valor inválido: 400 sem `campos`.
 * Parâmetro desconhecido: ignorado (só os nomes conhecidos são lidos).
 */
export function parseCatalogFilter(params: URLSearchParams): CatalogFilter {
  const filter: CatalogFilter = { ordenar: 'relevancia' };

  const categoria = singleParam(params, 'categoria');
  if (categoria !== undefined) {
    if (!isCategoryId(categoria)) throw invalidData();
    filter.categoria = categoria;
  }

  const local = singleParam(params, 'local');
  if (local !== undefined) {
    if (!LOCATIONS.includes(local)) throw invalidData();
    filter.local = local as ServiceLocation;
  }

  const busca = singleParam(params, 'busca');
  if (busca !== undefined) {
    if (textProblem(busca, MAX_LENGTH.busca)) throw invalidData();
    const term = busca.trim();
    if (term) filter.busca = term;
  }

  const ordenar = singleParam(params, 'ordenar');
  if (ordenar !== undefined) {
    if (!SORT_OPTIONS.includes(ordenar)) throw invalidData();
    filter.ordenar = ordenar as SortOption;
  }

  const limite = singleParam(params, 'limite');
  if (limite !== undefined) {
    if (!LIMIT_TEXT.test(limite) || Number(limite) > MAX_CATALOG_LIMIT) throw invalidData();
    filter.limite = Number(limite);
  }

  return filter;
}

export function registerProfessionalRoutes(api: ApiRouter, deps: RouteDeps): void {
  api.get('/profissionais', async (c) => {
    const filter = parseCatalogFilter(new URL(c.req.url).searchParams);
    const body: ProfessionalListResponse = { profissionais: await listProfessionals(deps.pool, filter) };
    c.set('cachePublico', true);
    return c.json(body);
  });

  api.get('/profissionais/:id', async (c) => {
    const id = c.req.param('id');
    const profissional = PROFESSIONAL_ID.test(id) ? await getProfessional(deps.pool, id) : null;
    if (!profissional) throw notFound('profissional');
    const body: ProfessionalResponse = { profissional };
    c.set('cachePublico', true);
    return c.json(body);
  });

  api.get('/profissionais/:id/horarios-ocupados', async (c) => {
    await requireSession(c, deps, deps.now());
    const id = c.req.param('id');
    if (!PROFESSIONAL_ID.test(id) || !(await activeProfessionalExists(deps.pool, id))) throw notFound('profissional');
    const params = new URL(c.req.url).searchParams;
    const datas = params.getAll('data');
    const data = datas.length === 1 ? datas[0] : undefined;
    if (data === undefined || !isValidISODate(data)) throw invalidData({ data: BOOKING_MESSAGES.dataInvalida });
    const body: TakenSlotsResponse = { horarios: await takenSlots(deps.pool, id, data) };
    return c.json(body);
  });
}
