import type { Category, CategoryId, ServiceLocation } from '../types.js';

export const CATEGORIES: readonly Category[] = [
  {
    id: 'barbeiro',
    label: 'Barbeiro',
    plural: 'Barbeiros',
    description: 'Cortes masculinos, barba e acabamento na régua.',
  },
  {
    id: 'cabeleireiro',
    label: 'Cabeleireiro',
    plural: 'Cabeleireiros',
    description: 'Cortes, coloração, escova e tratamentos para os fios.',
  },
  {
    id: 'manicure',
    label: 'Manicure',
    plural: 'Manicures',
    description: 'Unhas das mãos e dos pés, alongamento e nail art.',
  },
  {
    id: 'maquiador',
    label: 'Maquiador',
    plural: 'Maquiadores',
    description: 'Maquiagem social, para festas, noivas e ensaios.',
  },
];

export function getCategory(id: string | undefined): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

export function isCategoryId(id: string | undefined): id is CategoryId {
  return CATEGORIES.some((c) => c.id === id);
}

export const LOCATION_LABEL: Record<ServiceLocation, string> = {
  domicilio: 'Na sua casa',
  estabelecimento: 'No estabelecimento',
};
