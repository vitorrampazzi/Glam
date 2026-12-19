import { ApiError, apiRequest } from '../lib/api';
import type {
  CategoryId,
  Professional,
  ProfessionalFilter,
  ProfessionalListResponse,
  ProfessionalResponse,
} from '../types';

/* Catálogo de profissionais, lido da API (filtro, busca e ordenação ficam no servidor). */

/** Formato de id de profissional aceito pela API. */
const ID_PROFISSIONAL = /^[a-z0-9-]{1,64}$/;

function consulta(filtro: ProfessionalFilter): string {
  const params = new URLSearchParams();
  if (filtro.categoria) params.set('categoria', filtro.categoria);
  if (filtro.local) params.set('local', filtro.local);
  const busca = filtro.busca?.trim();
  if (busca) params.set('busca', busca);
  if (filtro.ordenar) params.set('ordenar', filtro.ordenar);
  if (filtro.limite !== undefined) params.set('limite', String(filtro.limite));
  const texto = params.toString();
  return texto ? `?${texto}` : '';
}

export async function listProfessionals(filtro: ProfessionalFilter = {}): Promise<Professional[]> {
  const { profissionais } = await apiRequest<ProfessionalListResponse>('GET', `/profissionais${consulta(filtro)}`);
  return profissionais;
}

/** Profissional pelo id, ou null quando não existe. */
export async function getProfessional(id: string): Promise<Professional | null> {
  if (!ID_PROFISSIONAL.test(id)) return null;
  try {
    const { profissional } = await apiRequest<ProfessionalResponse>('GET', `/profissionais/${encodeURIComponent(id)}`);
    return profissional;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404 && err.codigo === 'nao_encontrado') return null;
    throw err;
  }
}

/** Destaques da home: os mais bem avaliados de cada categoria. */
export async function listFeatured(categoria: CategoryId, limit = 3): Promise<Professional[]> {
  return listProfessionals({ categoria, ordenar: 'avaliacao', limite: limit });
}
