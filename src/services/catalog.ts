import { PROFESSIONALS } from '../data/professionals';
import type { CategoryId, Professional, ServiceLocation } from '../types';

/**
 * Catálogo de profissionais.
 * Hoje lê os dados de demonstração locais; quando houver backend, só este
 * arquivo muda (as telas já consomem funções assíncronas).
 */

export type SortOption = 'relevancia' | 'avaliacao' | 'menor-preco' | 'maior-preco';

export interface ProfessionalFilter {
  categoria?: CategoryId;
  local?: ServiceLocation;
  busca?: string;
  ordenar?: SortOption;
}

const normalize = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function filterProfessionals(list: readonly Professional[], filter: ProfessionalFilter = {}): Professional[] {
  const term = filter.busca ? normalize(filter.busca.trim()) : '';
  const result = list.filter(
    (p) =>
      (!filter.categoria || p.categoria === filter.categoria) &&
      (!filter.local || p.locais.includes(filter.local)) &&
      (!term || normalize(p.nome).includes(term) || p.servicos.some((s) => normalize(s).includes(term))),
  );
  switch (filter.ordenar) {
    case 'avaliacao':
      return result.sort((a, b) => b.avaliacao - a.avaliacao);
    case 'menor-preco':
      return result.sort((a, b) => a.precoMedio - b.precoMedio);
    case 'maior-preco':
      return result.sort((a, b) => b.precoMedio - a.precoMedio);
    default:
      return result;
  }
}

export async function listProfessionals(filter: ProfessionalFilter = {}): Promise<Professional[]> {
  return filterProfessionals(PROFESSIONALS, filter);
}

export async function getProfessional(id: string): Promise<Professional | null> {
  return PROFESSIONALS.find((p) => p.id === id) ?? null;
}

/** Destaques da home: os mais bem avaliados de cada categoria. */
export async function listFeatured(categoria: CategoryId, limit = 3): Promise<Professional[]> {
  return filterProfessionals(PROFESSIONALS, { categoria, ordenar: 'avaliacao' }).slice(0, limit);
}
