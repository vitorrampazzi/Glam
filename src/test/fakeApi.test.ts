import { ApiError, apiRequest } from '../lib/api';
import { signUp } from '../services/auth';
import { fakeApi } from './fakeApi';

/*
 * A API falsa precisa responder como o servidor (server/routes e server/domain).
 * Estes testes cobrem os casos de borda que as páginas não exercitam.
 */

async function erroDe(pedido: Promise<unknown>): Promise<ApiError> {
  const erro: unknown = await pedido.then(
    () => null,
    (e: unknown) => e,
  );
  if (!(erro instanceof ApiError)) throw new Error('A chamada devia ter falhado com ApiError.');
  return erro;
}

const pedidoValido = {
  professionalId: 'barbeiro-matheus-souza',
  servico: 'Corte masculino',
  data: '2026-12-18',
  horario: '10:00',
  local: 'estabelecimento',
  endereco: null,
  paraQuem: 'Ana Souza',
};

const endereco = {
  cep: '01001-000',
  logradouro: 'Praça da Sé',
  numero: '10',
  complemento: '',
  bairro: 'Sé',
  cidade: 'São Paulo',
  uf: 'SP',
};

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));
  await signUp({
    nome: 'Ana',
    sobrenome: 'Souza',
    email: 'ana@exemplo.com',
    celular: '(11) 91234-5678',
    cpf: '529.982.247-25',
    nascimento: '2000-06-15',
    senha: 'Vento7Mar2026',
    endereco: null,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('API falsa: catálogo', () => {
  it.each(['limite=05', 'limite=0', 'limite=41', 'limite=1.5', 'categoria=barbeiro&categoria=manicure', 'ordenar=preco'])(
    '%s dá 400 sem campos',
    async (query) => {
      const erro = await erroDe(apiRequest('GET', `/profissionais?${query}`));
      expect(erro.status).toBe(400);
      expect(erro.codigo).toBe('dados_invalidos');
      expect(erro.campos).toEqual({});
    },
  );

  it('parâmetro desconhecido é ignorado', async () => {
    const resposta = await apiRequest<{ profissionais: unknown[] }>('GET', '/profissionais?categoria=manicure&pagina=2');
    expect(resposta.profissionais).toHaveLength(10);
  });
});

describe('API falsa: horários ocupados', () => {
  it('profissional inexistente dá 404 antes de conferir a data', async () => {
    const erro = await erroDe(apiRequest('GET', '/profissionais/nao-existe/horarios-ocupados?data=xx'));
    expect(erro.status).toBe(404);
    expect(erro.mensagem).toBe('Profissional não encontrado.');
  });

  it.each(['', '?data=2026-02-30', '?data=2026-12-18&data=2026-12-19'])('data inválida (%s) dá erro no campo data', async (query) => {
    const erro = await erroDe(apiRequest('GET', `/profissionais/barbeiro-matheus-souza/horarios-ocupados${query}`));
    expect(erro.status).toBe(400);
    expect(erro.campos).toEqual({ data: 'Escolha o dia.' });
  });
});

describe('API falsa: novo agendamento', () => {
  it('local desconhecido dá erro no campo local', async () => {
    const erro = await erroDe(apiRequest('POST', '/agendamentos', { ...pedidoValido, local: 'praia' }));
    expect(erro.status).toBe(400);
    expect(erro.campos).toEqual({ local: 'Este profissional não atende nesse local.' });
  });

  it('estabelecimento com endereço dá 400 sem campos', async () => {
    const erro = await erroDe(apiRequest('POST', '/agendamentos', { ...pedidoValido, endereco }));
    expect(erro.status).toBe(400);
    expect(erro.campos).toEqual({});
  });

  it.each([
    ['campo a mais', { ...pedidoValido, userId: 'u1' }],
    ['campo faltando', { ...pedidoValido, paraQuem: undefined }],
    ['tipo errado', { ...pedidoValido, horario: 10 }],
    ['null no lugar de texto', { ...pedidoValido, servico: null }],
  ])('%s dá 400 sem campos', async (_caso, corpo) => {
    const erro = await erroDe(apiRequest('POST', '/agendamentos', corpo));
    expect(erro.status).toBe(400);
    expect(erro.campos).toEqual({});
  });

  it('chave __proto__ no corpo dá 400 sem campos', async () => {
    const corpo = `{"__proto__":{"x":1},${JSON.stringify(pedidoValido).slice(1)}`;
    const resposta = await fakeApi.transport('/api/agendamentos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpo,
    });
    expect(resposta.status).toBe(400);
    expect(await resposta.json()).toEqual({ erro: { codigo: 'dados_invalidos', mensagem: 'Confira os campos destacados.' } });
  });

  it('junta todos os erros de campo numa resposta só', async () => {
    const erro = await erroDe(
      apiRequest('POST', '/agendamentos', {
        ...pedidoValido,
        servico: 'Massagem',
        data: '2026-12-16',
        horario: '08:00',
        paraQuem: ' ',
      }),
    );
    expect(erro.campos).toEqual({
      servico: 'Escolha um serviço deste profissional.',
      data: 'Escolha um dia que ainda não passou.',
      horario: 'Escolha um horário da lista.',
      paraQuem: 'Informe o nome de quem vai receber o atendimento.',
    });
  });
});

describe('API falsa: nova conta', () => {
  it('e-mail que passa de 254 caracteres em minúsculas dá erro no campo e-mail (regra de validation.ts)', async () => {
    // 'İ' tem 1 caractere e vira 2 em minúsculas: 212 caracteres digitados seriam 412 guardados.
    const erro = await erroDe(
      apiRequest('POST', '/contas', {
        nome: 'Bia',
        sobrenome: 'Lima',
        email: `${'İ'.repeat(200)}@exemplo.com`,
        celular: '(11) 91234-5678',
        cpf: '529.982.247-25',
        nascimento: '2000-06-15',
        senha: 'Vento7Mar2026',
        endereco: null,
      }),
    );
    expect(erro.status).toBe(400);
    expect(erro.campos).toEqual({ email: 'Informe um e-mail válido.' });
  });
});

describe('API falsa: corpo da requisição', () => {
  it('corpo que não é JSON dá 415', async () => {
    const resposta = await fakeApi.transport('/api/sessao', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'email=ana',
    });
    expect(resposta.status).toBe(415);
  });

  it('corpo maior que 16 KiB dá 413', async () => {
    const erro = await erroDe(apiRequest('POST', '/sessao', { email: 'ana@exemplo.com', senha: 'x'.repeat(17000) }));
    expect(erro.status).toBe(413);
    expect(erro.codigo).toBe('corpo_grande');
  });

  it('rota desconhecida dá 404 "Rota não encontrada."', async () => {
    const erro = await erroDe(apiRequest('GET', '/nada'));
    expect(erro.status).toBe(404);
    expect(erro.mensagem).toBe('Rota não encontrada.');
  });
});
