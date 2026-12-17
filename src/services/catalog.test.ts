import { PROFESSIONALS } from '../data/professionals';
import type { CategoryId, Professional } from '../types';
import { filterProfessionals, getProfessional, listFeatured, listProfessionals } from './catalog';

const semAcento = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const emOrdemNaoCrescente = (valores: number[]): boolean =>
  valores.every((v, i) => i === 0 || (valores[i - 1] ?? Infinity) >= v);

const emOrdemNaoDecrescente = (valores: number[]): boolean =>
  valores.every((v, i) => i === 0 || (valores[i - 1] ?? -Infinity) <= v);

describe('dados de demonstração', () => {
  it('tem 40 profissionais, 10 por categoria', () => {
    expect(PROFESSIONALS).toHaveLength(40);
    const categorias: CategoryId[] = ['barbeiro', 'cabeleireiro', 'manicure', 'maquiador'];
    for (const categoria of categorias) {
      expect(PROFESSIONALS.filter((p) => p.categoria === categoria)).toHaveLength(10);
    }
  });

  it('não repete ids', () => {
    const ids = PROFESSIONALS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('todo profissional tem local, nota entre 0 e 5 e preço médio maior que zero', () => {
    for (const p of PROFESSIONALS) {
      expect(p.locais.length).toBeGreaterThanOrEqual(1);
      expect(p.avaliacao).toBeGreaterThanOrEqual(0);
      expect(p.avaliacao).toBeLessThanOrEqual(5);
      expect(p.precoMedio).toBeGreaterThan(0);
    }
  });

  it('endereço é null exatamente quando não atende no estabelecimento', () => {
    for (const p of PROFESSIONALS) {
      expect(p.endereco === null).toBe(!p.locais.includes('estabelecimento'));
    }
  });
});

describe('filterProfessionals', () => {
  it('filtra por categoria e devolve só os barbeiros', () => {
    const barbeiros = filterProfessionals(PROFESSIONALS, { categoria: 'barbeiro' });
    expect(barbeiros).toHaveLength(10);
    expect(barbeiros.every((p) => p.categoria === 'barbeiro')).toBe(true);
  });

  it('filtra por local de atendimento dentro da categoria', () => {
    const noEstabelecimento = filterProfessionals(PROFESSIONALS, { categoria: 'barbeiro', local: 'estabelecimento' });
    const emDomicilio = filterProfessionals(PROFESSIONALS, { categoria: 'barbeiro', local: 'domicilio' });
    expect(noEstabelecimento).toHaveLength(6);
    expect(emDomicilio).toHaveLength(8);
    expect(noEstabelecimento.every((p) => p.locais.includes('estabelecimento'))).toBe(true);
    expect(emDomicilio.every((p) => p.locais.includes('domicilio'))).toBe(true);
  });

  it('busca sem diferenciar acento nem maiúsculas no nome', () => {
    const achados = filterProfessionals(PROFESSIONALS, { busca: 'JOAO' });
    expect(achados.some((p) => p.nome === 'João Fernandes')).toBe(true);
  });

  it('busca por serviço e devolve só itens com o termo no nome ou num serviço', () => {
    const achados = filterProfessionals(PROFESSIONALS, { busca: 'corte' });
    expect(achados.length).toBeGreaterThanOrEqual(1);
    for (const p of achados) {
      const termo = 'corte';
      const achouNoNome = semAcento(p.nome).includes(termo);
      const achouNoServico = p.servicos.some((s) => semAcento(s).includes(termo));
      expect(achouNoNome || achouNoServico).toBe(true);
    }
  });

  it('busca sem resultado devolve lista vazia', () => {
    expect(filterProfessionals(PROFESSIONALS, { busca: 'zzzz' })).toEqual([]);
  });

  it('ordena pelo menor preço, em ordem não decrescente', () => {
    const lista = filterProfessionals(PROFESSIONALS, { ordenar: 'menor-preco' });
    expect(emOrdemNaoDecrescente(lista.map((p) => p.precoMedio))).toBe(true);
  });

  it('ordena pelo maior preço, em ordem não crescente', () => {
    const lista = filterProfessionals(PROFESSIONALS, { ordenar: 'maior-preco' });
    expect(emOrdemNaoCrescente(lista.map((p) => p.precoMedio))).toBe(true);
  });

  it('ordena pela avaliação, da maior para a menor', () => {
    const lista = filterProfessionals(PROFESSIONALS, { ordenar: 'avaliacao' });
    expect(emOrdemNaoCrescente(lista.map((p) => p.avaliacao))).toBe(true);
  });

  it('não altera a lista de entrada ao ordenar', () => {
    const entrada: Professional[] = [...PROFESSIONALS];
    filterProfessionals(entrada, { ordenar: 'menor-preco' });
    expect(entrada).toEqual([...PROFESSIONALS]);
    expect(PROFESSIONALS).toEqual([...PROFESSIONALS]);
  });
});

describe('listProfessionals', () => {
  it('lista as manicures com 10 itens', async () => {
    expect(await listProfessionals({ categoria: 'manicure' })).toHaveLength(10);
  });
});

describe('getProfessional', () => {
  it('encontra um profissional pelo id', async () => {
    expect((await getProfessional('barbeiro-diego-santos'))?.nome).toBe('Diego Santos');
  });

  it('devolve null para id desconhecido', async () => {
    expect(await getProfessional('x')).toBeNull();
  });
});

describe('listFeatured', () => {
  it('devolve os três mais bem avaliados de cada categoria', async () => {
    expect((await listFeatured('barbeiro')).map((p) => p.nome)).toEqual(['Diego Santos', 'Matheus Souza', 'Gabriel Martins']);
    expect((await listFeatured('cabeleireiro')).map((p) => p.nome)).toEqual(['Ana Silva', 'Juliana Lima', 'Sofia Ribeiro']);
    expect((await listFeatured('manicure')).map((p) => p.nome)).toEqual(['Beatriz Costa', 'Marcela Pereira', 'Monica Ferreira']);
    expect((await listFeatured('maquiador')).map((p) => p.nome)).toEqual(['Clara Souza', 'Isabela Ribeiro', 'Gabriela Lima']);
  });

  it('respeita o limite informado', async () => {
    expect(await listFeatured('barbeiro', 2)).toHaveLength(2);
  });
});
