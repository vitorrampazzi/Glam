import { PROFESSIONALS } from '../data/professionals';
import type { CategoryId } from '../types';
import { ApiError } from '../lib/api';
import { fakeApi } from '../test/fakeApi';
import { getProfessional, listFeatured, listProfessionals } from './catalog';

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

describe('listProfessionals', () => {
  it('sem filtro, faz GET /api/profissionais sem query e lista os 40', async () => {
    const lista = await listProfessionals();
    expect(fakeApi.calls).toEqual([{ method: 'GET', path: '/api/profissionais', body: undefined }]);
    expect(lista).toHaveLength(40);
  });

  it('manda os filtros na query, com a busca aparada', async () => {
    await listProfessionals({
      categoria: 'barbeiro',
      local: 'estabelecimento',
      busca: '  corte ',
      ordenar: 'menor-preco',
      limite: 5,
    });
    expect(fakeApi.calls.at(-1)?.path).toBe(
      '/api/profissionais?categoria=barbeiro&local=estabelecimento&busca=corte&ordenar=menor-preco&limite=5',
    );
  });

  it('busca vazia ou só com espaços não vai na query', async () => {
    await listProfessionals({ categoria: 'manicure', busca: '   ' });
    expect(fakeApi.calls.at(-1)?.path).toBe('/api/profissionais?categoria=manicure');
  });

  it('filtra por categoria e devolve só os barbeiros', async () => {
    const barbeiros = await listProfessionals({ categoria: 'barbeiro' });
    expect(barbeiros).toHaveLength(10);
    expect(barbeiros.every((p) => p.categoria === 'barbeiro')).toBe(true);
  });

  it('filtra por local de atendimento dentro da categoria', async () => {
    const noEstabelecimento = await listProfessionals({ categoria: 'barbeiro', local: 'estabelecimento' });
    const emDomicilio = await listProfessionals({ categoria: 'barbeiro', local: 'domicilio' });
    expect(noEstabelecimento).toHaveLength(6);
    expect(emDomicilio).toHaveLength(8);
    expect(noEstabelecimento.every((p) => p.locais.includes('estabelecimento'))).toBe(true);
    expect(emDomicilio.every((p) => p.locais.includes('domicilio'))).toBe(true);
  });

  it('busca sem diferenciar acento nem maiúsculas no nome', async () => {
    const achados = await listProfessionals({ busca: 'JOAO' });
    expect(achados.some((p) => p.nome === 'João Fernandes')).toBe(true);
  });

  it('busca por serviço e devolve só itens com o termo no nome ou num serviço', async () => {
    const achados = await listProfessionals({ busca: 'corte' });
    expect(achados.length).toBeGreaterThanOrEqual(1);
    for (const p of achados) {
      const termo = 'corte';
      const achouNoNome = semAcento(p.nome).includes(termo);
      const achouNoServico = p.servicos.some((s) => semAcento(s).includes(termo));
      expect(achouNoNome || achouNoServico).toBe(true);
    }
  });

  it('busca sem resultado devolve lista vazia', async () => {
    expect(await listProfessionals({ busca: 'zzzz' })).toEqual([]);
  });

  it('ordena pelo menor preço, em ordem não decrescente', async () => {
    const lista = await listProfessionals({ ordenar: 'menor-preco' });
    expect(emOrdemNaoDecrescente(lista.map((p) => p.precoMedio))).toBe(true);
  });

  it('ordena pelo maior preço, em ordem não crescente', async () => {
    const lista = await listProfessionals({ ordenar: 'maior-preco' });
    expect(emOrdemNaoCrescente(lista.map((p) => p.precoMedio))).toBe(true);
  });

  it('ordena pela avaliação, da maior para a menor', async () => {
    const lista = await listProfessionals({ ordenar: 'avaliacao' });
    expect(emOrdemNaoCrescente(lista.map((p) => p.avaliacao))).toBe(true);
  });

  it('API fora do ar: lança ApiError', async () => {
    fakeApi.setOffline(true);
    await expect(listProfessionals({ categoria: 'manicure' })).rejects.toMatchObject({ codigo: 'sem_conexao' });
  });
});

describe('getProfessional', () => {
  it('faz GET /api/profissionais/:id e devolve o profissional', async () => {
    expect((await getProfessional('barbeiro-diego-santos'))?.nome).toBe('Diego Santos');
    expect(fakeApi.calls.at(-1)).toEqual({
      method: 'GET',
      path: '/api/profissionais/barbeiro-diego-santos',
      body: undefined,
    });
  });

  it('devolve null no 404 nao_encontrado', async () => {
    expect(await getProfessional('x')).toBeNull();
    expect(fakeApi.calls).toHaveLength(1);
  });

  it('devolve null sem chamar a API quando o id não tem o formato aceito', async () => {
    expect(await getProfessional('../sessao')).toBeNull();
    expect(await getProfessional('Ana Silva')).toBeNull();
    expect(await getProfessional('')).toBeNull();
    expect(fakeApi.calls).toEqual([]);
  });

  it('outros erros não viram null', async () => {
    fakeApi.setUnavailable(true);
    const erro: unknown = await getProfessional('barbeiro-diego-santos').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ApiError);
    expect(erro).toMatchObject({ status: 503, codigo: 'servico_indisponivel' });
  });

  it('404 sem o corpo de erro da API (plataforma) não vira "não encontrado"', async () => {
    fakeApi.respondOnce('GET', '/api/profissionais/barbeiro-diego-santos', 404);
    await expect(getProfessional('barbeiro-diego-santos')).rejects.toMatchObject({ status: 404, codigo: 'erro_interno' });
  });
});

describe('listFeatured', () => {
  it('pede os três mais bem avaliados da categoria', async () => {
    await listFeatured('barbeiro');
    expect(fakeApi.calls.at(-1)?.path).toBe('/api/profissionais?categoria=barbeiro&ordenar=avaliacao&limite=3');
  });

  it('devolve os três mais bem avaliados de cada categoria', async () => {
    expect((await listFeatured('barbeiro')).map((p) => p.nome)).toEqual(['Diego Santos', 'Matheus Souza', 'Gabriel Martins']);
    expect((await listFeatured('cabeleireiro')).map((p) => p.nome)).toEqual(['Ana Silva', 'Juliana Lima', 'Sofia Ribeiro']);
    expect((await listFeatured('manicure')).map((p) => p.nome)).toEqual(['Beatriz Costa', 'Marcela Pereira', 'Monica Ferreira']);
    expect((await listFeatured('maquiador')).map((p) => p.nome)).toEqual(['Clara Souza', 'Isabela Ribeiro', 'Gabriela Lima']);
  });

  it('respeita o limite informado', async () => {
    expect(await listFeatured('barbeiro', 2)).toHaveLength(2);
    expect(fakeApi.calls.at(-1)?.path).toBe('/api/profissionais?categoria=barbeiro&ordenar=avaliacao&limite=2');
  });
});
