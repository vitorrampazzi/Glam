import type { RowDataPacket } from 'mysql2/promise';
import { describe, expect, it } from 'vitest';
import type {
  ApiErrorBody,
  Booking,
  BookingListResponse,
  BookingResponse,
  NewBookingInput,
  TakenSlotsResponse,
} from '../../src/types.js';
import {
  bookingBody,
  createTestApp,
  criarConta,
  dayFrom,
  FIXED_NOW,
  readJson,
  testPool,
  type TestClient,
} from '../test/helpers.js';

const ADDRESS = {
  cep: '01001-000',
  logradouro: 'Praça da Sé',
  numero: '100',
  complemento: 'Sala 2',
  bairro: 'Sé',
  cidade: 'São Paulo',
  uf: 'sp',
};

async function book(client: TestClient, overrides: Partial<NewBookingInput> = {}): Promise<Response> {
  return client.request('POST', '/api/agendamentos', { json: bookingBody(overrides) });
}

async function bookOk(client: TestClient, overrides: Partial<NewBookingInput> = {}): Promise<Booking> {
  const response = await book(client, overrides);
  expect(response.status).toBe(201);
  return (await readJson<BookingResponse>(response)).agendamento;
}

async function errorOf(response: Response): Promise<ApiErrorBody['erro']> {
  return (await readJson<ApiErrorBody>(response)).erro;
}

async function cancel(client: TestClient, id: string): Promise<Response> {
  return client.request('POST', `/api/agendamentos/${id}/cancelamento`);
}

describe('agendamentos: criar, ler e listar', () => {
  it('cria com os dados do pedido, o nome do profissional e status confirmado', async () => {
    const t = createTestApp();
    const client = t.client();
    await criarConta(client);
    const response = await book(client, { paraQuem: '  Maria Teste  ' });
    expect(response.status).toBe(201);
    const { agendamento } = await readJson<BookingResponse>(response);
    expect(agendamento).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/),
      professionalId: 'cabeleireiro-ana-silva',
      professionalNome: 'Ana Silva',
      servico: 'Corte feminino',
      data: dayFrom(FIXED_NOW, 3),
      horario: '10:00',
      local: 'estabelecimento',
      endereco: null,
      paraQuem: 'Maria Teste',
      status: 'confirmado',
      criadoEm: FIXED_NOW.toISOString(),
    });
    const read = await client.request('GET', `/api/agendamentos/${agendamento.id}`);
    expect(read.status).toBe(200);
    expect(await readJson<BookingResponse>(read)).toEqual({ agendamento });
  });

  it('"para mim" com nome e sobrenome de 60 caracteres: paraQuem de 121 caracteres dá 201 e é gravado inteiro', async () => {
    const client = createTestApp().client();
    const nome = `Á${'a'.repeat(59)}`;
    const sobrenome = `É${'e'.repeat(59)}`;
    const { user } = await criarConta(client, { nome, sobrenome });
    const paraQuem = `${user.nome} ${user.sobrenome}`;
    expect(paraQuem).toHaveLength(121);
    const agendamento = await bookOk(client, { paraQuem });
    expect(agendamento.paraQuem).toBe(paraQuem);
    const [rows] = await testPool().execute<RowDataPacket[]>('SELECT para_quem FROM agendamentos WHERE id = ?', [agendamento.id]);
    expect(rows[0]?.para_quem).toBe(paraQuem);
  });

  it('domicílio grava o endereço normalizado', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    const agendamento = await bookOk(client, { local: 'domicilio', endereco: ADDRESS });
    expect(agendamento.endereco).toEqual({ ...ADDRESS, cep: '01001000', uf: 'SP' });
    const [rows] = await testPool().execute<RowDataPacket[]>('SELECT endereco_cep, endereco_uf FROM agendamentos WHERE id = ?', [
      agendamento.id,
    ]);
    expect(rows[0]).toMatchObject({ endereco_cep: '01001000', endereco_uf: 'SP' });
  });

  it('a lista vem por data e horário, só com os da própria pessoa', async () => {
    const t = createTestApp();
    const a = t.client();
    const b = t.client();
    await criarConta(a);
    await criarConta(b);
    const order: [number, string][] = [
      [5, '15:00'],
      [2, '19:00'],
      [5, '09:00'],
      [2, '11:00'],
      [9, '10:00'],
    ];
    for (const [days, horario] of order) await bookOk(a, { data: dayFrom(FIXED_NOW, days), horario });
    await bookOk(b, { data: dayFrom(FIXED_NOW, 1), horario: '12:00' });
    const response = await a.request('GET', '/api/agendamentos');
    expect(response.status).toBe(200);
    const { agendamentos } = await readJson<BookingListResponse>(response);
    expect(agendamentos.map((x) => [x.data, x.horario])).toEqual([
      [dayFrom(FIXED_NOW, 2), '11:00'],
      [dayFrom(FIXED_NOW, 2), '19:00'],
      [dayFrom(FIXED_NOW, 5), '09:00'],
      [dayFrom(FIXED_NOW, 5), '15:00'],
      [dayFrom(FIXED_NOW, 9), '10:00'],
    ]);
  });

  it('sem sessão: 401 nao_autenticado em todas as rotas de agendamento', async () => {
    const client = createTestApp().client();
    const id = '00000000-0000-4000-8000-000000000000';
    for (const [method, path, json] of [
      ['GET', '/api/agendamentos', undefined],
      ['POST', '/api/agendamentos', bookingBody()],
      ['GET', `/api/agendamentos/${id}`, undefined],
      ['POST', `/api/agendamentos/${id}/cancelamento`, undefined],
      ['GET', `/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados?data=${dayFrom(FIXED_NOW, 1)}`, undefined],
    ] as const) {
      const response = await client.request(method, path, json === undefined ? {} : { json });
      expect(response.status, path).toBe(401);
      expect(await errorOf(response)).toEqual({
        codigo: 'nao_autenticado',
        mensagem: 'Sua sessão expirou. Entre de novo para continuar.',
      });
    }
  });

  it('id fora do formato UUID: 404 "Agendamento não encontrado."', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    for (const id of ['123', 'ABCDEF00-0000-4000-8000-000000000000', '00000000-0000-4000-8000-00000000000g']) {
      for (const response of [await client.request('GET', `/api/agendamentos/${id}`), await cancel(client, id)]) {
        expect(response.status).toBe(404);
        expect(await errorOf(response)).toEqual({ codigo: 'nao_encontrado', mensagem: 'Agendamento não encontrado.' });
      }
    }
  });

  it('profissional inexistente, fora do padrão ou inativo: 404 "Profissional não encontrado."', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    for (const professionalId of ['nao-existe', 'Ana Silva', '']) {
      const response = await book(client, { professionalId });
      expect(response.status).toBe(404);
      expect(await errorOf(response)).toEqual({ codigo: 'nao_encontrado', mensagem: 'Profissional não encontrado.' });
    }
    await testPool().execute("UPDATE profissionais SET ativo = FALSE WHERE id = 'cabeleireiro-ana-silva'");
    try {
      expect((await book(client)).status).toBe(404);
    } finally {
      await testPool().execute("UPDATE profissionais SET ativo = TRUE WHERE id = 'cabeleireiro-ana-silva'");
    }
  });

  it('corpo com estrutura errada: 400 sem campos', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    const valid = bookingBody();
    for (const json of [{ ...valid, extra: 1 }, { ...valid, horario: 10 }, { ...valid, endereco: 'rua' }, [valid], null]) {
      const response = await client.request('POST', '/api/agendamentos', { json });
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toEqual({ codigo: 'dados_invalidos', mensagem: 'Confira os campos destacados.' });
    }
  });
});

describe('regras de agendamento pela API (D12)', () => {
  async function fields(client: TestClient, overrides: Partial<NewBookingInput>): Promise<Record<string, string> | undefined> {
    const response = await book(client, overrides);
    expect(response.status).toBe(400);
    const erro = await errorOf(response);
    expect(erro.codigo).toBe('dados_invalidos');
    return erro.campos;
  }

  it('recusa cada regra com a mensagem certa', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    const today = dayFrom(FIXED_NOW, 0);
    expect(await fields(client, { servico: 'Barba' })).toEqual({ servico: 'Escolha um serviço deste profissional.' });
    expect(
      await fields(client, { professionalId: 'cabeleireiro-camila-pereira', local: 'domicilio', endereco: ADDRESS }),
    ).toEqual({ local: 'Este profissional não atende nesse local.' });
    expect(await fields(client, { local: 'domicilio', endereco: null })).toEqual({ endereco: 'Informe o endereço do atendimento.' });
    expect(await fields(client, { local: 'estabelecimento', endereco: ADDRESS })).toBeUndefined();
    expect(await fields(client, { data: dayFrom(FIXED_NOW, -1) })).toEqual({ data: 'Escolha um dia que ainda não passou.' });
    expect(await fields(client, { data: today, horario: '09:00' })).toEqual({ horario: 'Esse horário já passou. Escolha outro.' });
    expect(await fields(client, { data: dayFrom(FIXED_NOW, 181) })).toEqual({ data: 'Escolha um dia nos próximos 180 dias.' });
    expect(await fields(client, { horario: '09:30' })).toEqual({ horario: 'Escolha um horário da lista.' });
    expect(await fields(client, { data: '2026-02-30' })).toEqual({ data: 'Escolha o dia.' });
    expect(await fields(client, { paraQuem: ' ' })).toEqual({ paraQuem: 'Informe o nome de quem vai receber o atendimento.' });
    expect(await fields(client, { local: 'domicilio', endereco: { ...ADDRESS, cep: '1', bairro: '' } })).toEqual({
      cep: 'Informe um CEP válido.',
      bairro: 'Informe o bairro.',
    });
    // Nada foi gravado.
    const [rows] = await testPool().query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM agendamentos');
    expect(Number(rows[0]?.n)).toBe(0);
  });

  it('aceita o dia 180 e o próximo horário de hoje', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    expect((await bookOk(client, { data: dayFrom(FIXED_NOW, 180) })).data).toBe(dayFrom(FIXED_NOW, 180));
    expect((await bookOk(client, { data: dayFrom(FIXED_NOW, 0), horario: '11:00' })).horario).toBe('11:00');
  });

  it('o 21º agendamento futuro confirmado dá 409 limite_agendamentos; cancelado e passado não contam', async () => {
    const t = createTestApp();
    const client = t.client();
    await criarConta(client);
    const created: Booking[] = [];
    for (let i = 0; i < 20; i += 1) {
      created.push(await bookOk(client, { data: dayFrom(FIXED_NOW, 1 + Math.floor(i / 10)), horario: `${String(9 + (i % 10)).padStart(2, '0')}:00` }));
    }
    const extra = { data: dayFrom(FIXED_NOW, 5), horario: '10:00' };
    const refused = await book(client, extra);
    expect(refused.status).toBe(409);
    expect(await errorOf(refused)).toEqual({
      codigo: 'limite_agendamentos',
      mensagem: 'Você já tem 20 agendamentos marcados. Cancele um para marcar outro.',
    });

    // Um cancelado libera uma vaga.
    expect((await cancel(client, created[0]!.id)).status).toBe(200);
    await bookOk(client, extra);
    expect((await book(client, { data: dayFrom(FIXED_NOW, 6) })).status).toBe(409);

    // Um que já passou também não conta.
    await testPool().execute('UPDATE agendamentos SET data = ? WHERE id = ?', [dayFrom(FIXED_NOW, -1), created[1]!.id]);
    await bookOk(client, { data: dayFrom(FIXED_NOW, 6) });
  });

  it('horários ocupados: só confirmados do profissional na data, em ordem', async () => {
    const t = createTestApp();
    const a = t.client();
    const b = t.client();
    await criarConta(a);
    await criarConta(b);
    const day = dayFrom(FIXED_NOW, 4);
    await bookOk(a, { data: day, horario: '15:00' });
    const nine = await bookOk(b, { data: day, horario: '09:00' });
    await bookOk(a, { data: day, horario: '12:00' });
    const cancelled = await bookOk(a, { data: day, horario: '18:00' });
    await bookOk(a, { data: dayFrom(FIXED_NOW, 5), horario: '10:00' });
    await bookOk(a, { data: day, horario: '13:00', professionalId: 'cabeleireiro-paula-mendes' });
    expect((await cancel(a, cancelled.id)).status).toBe(200);

    const path = `/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados?data=${day}`;
    const response = await a.request('GET', path);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await readJson<TakenSlotsResponse>(response)).toEqual({ horarios: ['09:00', '12:00', '15:00'] });
    expect(nine.horario).toBe('09:00');
  });

  it('horários ocupados: data inválida 400 com campos.data; profissional inexistente 404', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    for (const query of ['', '?data=', '?data=2026-02-30', '?data=18/12/2026', `?data=${dayFrom(FIXED_NOW, 1)}&data=${dayFrom(FIXED_NOW, 2)}`]) {
      const response = await client.request('GET', `/api/profissionais/cabeleireiro-ana-silva/horarios-ocupados${query}`);
      expect(response.status, query).toBe(400);
      expect(await errorOf(response)).toEqual({
        codigo: 'dados_invalidos',
        mensagem: 'Confira os campos destacados.',
        campos: { data: 'Escolha o dia.' },
      });
    }
    for (const id of ['nao-existe', 'Ana']) {
      const response = await client.request('GET', `/api/profissionais/${id}/horarios-ocupados?data=${dayFrom(FIXED_NOW, 1)}`);
      expect(response.status).toBe(404);
      expect(await errorOf(response)).toEqual({ codigo: 'nao_encontrado', mensagem: 'Profissional não encontrado.' });
    }
  });
});

describe('concorrência, cancelamento e isolamento (A5, A6, A7)', () => {
  it('dois usuários pedem o mesmo horário ao mesmo tempo: um 201 e um 409 horario_ocupado (A5)', async () => {
    const t = createTestApp();
    for (const horario of ['09:00', '10:00', '11:00', '12:00', '13:00']) {
      const a = t.client();
      const b = t.client();
      await criarConta(a);
      await criarConta(b);
      const body = { data: dayFrom(FIXED_NOW, 7), horario };
      const responses = await Promise.all([book(a, body), book(b, body)]);
      const statuses = responses.map((r) => r.status).sort();
      expect(statuses, horario).toEqual([201, 409]);
      const refused = responses.find((r) => r.status === 409)!;
      expect(await errorOf(refused)).toEqual({
        codigo: 'horario_ocupado',
        mensagem: 'Esse horário acabou de ser reservado. Escolha outro.',
      });
    }
    const [rows] = await testPool().query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM agendamentos WHERE status = 'confirmado'");
    expect(Number(rows[0]?.n)).toBe(5);
  });

  it('o mesmo horário ocupado também é recusado em sequência (409)', async () => {
    const t = createTestApp();
    const a = t.client();
    const b = t.client();
    await criarConta(a);
    await criarConta(b);
    await bookOk(a);
    const response = await book(b);
    expect(response.status).toBe(409);
    expect((await errorOf(response)).codigo).toBe('horario_ocupado');
  });

  it('depois de cancelar, o mesmo horário pode ser reservado de novo (A6)', async () => {
    const t = createTestApp();
    const a = t.client();
    const b = t.client();
    await criarConta(a);
    await criarConta(b);
    const first = await bookOk(a);
    const response = await cancel(a, first.id);
    expect(response.status).toBe(200);
    expect((await readJson<BookingResponse>(response)).agendamento).toEqual({ ...first, status: 'cancelado' });
    const again = await bookOk(b);
    expect(again.id).not.toBe(first.id);
    // E quem cancelou consegue reservar de novo depois que o horário volta a vagar.
    expect((await cancel(b, again.id)).status).toBe(200);
    await bookOk(a);
  });

  it('cancelar duas vezes: 409 ja_cancelado; cancelar o que já passou: 409 agendamento_passado', async () => {
    const client = createTestApp().client();
    await criarConta(client);
    const booking = await bookOk(client);
    expect((await cancel(client, booking.id)).status).toBe(200);
    const twice = await cancel(client, booking.id);
    expect(twice.status).toBe(409);
    expect(await errorOf(twice)).toEqual({ codigo: 'ja_cancelado', mensagem: 'Este agendamento já foi cancelado.' });

    const past = await bookOk(client, { horario: '14:00' });
    await testPool().execute('UPDATE agendamentos SET data = ? WHERE id = ?', [dayFrom(FIXED_NOW, -1), past.id]);
    const late = await cancel(client, past.id);
    expect(late.status).toBe(409);
    expect(await errorOf(late)).toEqual({
      codigo: 'agendamento_passado',
      mensagem: 'Não é possível cancelar um agendamento que já passou.',
    });
    const [rows] = await testPool().execute<RowDataPacket[]>('SELECT status, cancelado_em FROM agendamentos WHERE id = ?', [past.id]);
    expect(rows[0]).toMatchObject({ status: 'confirmado', cancelado_em: null });
  });

  it('usuário B recebe 404 ao ler e ao cancelar o agendamento de A, e o de A não muda (A7)', async () => {
    const t = createTestApp();
    const a = t.client();
    const b = t.client();
    await criarConta(a);
    await criarConta(b);
    const booking = await bookOk(a);
    const read = await b.request('GET', `/api/agendamentos/${booking.id}`);
    expect(read.status).toBe(404);
    expect(await errorOf(read)).toEqual({ codigo: 'nao_encontrado', mensagem: 'Agendamento não encontrado.' });
    const cancelled = await cancel(b, booking.id);
    expect(cancelled.status).toBe(404);
    expect(await errorOf(cancelled)).toEqual({ codigo: 'nao_encontrado', mensagem: 'Agendamento não encontrado.' });
    expect((await readJson<BookingListResponse>(await b.request('GET', '/api/agendamentos'))).agendamentos).toEqual([]);

    const mine = await a.request('GET', `/api/agendamentos/${booking.id}`);
    expect((await readJson<BookingResponse>(mine)).agendamento).toEqual(booking);
    // Inexistente dá a mesma resposta do de outra pessoa.
    const missing = await b.request('GET', '/api/agendamentos/00000000-0000-4000-8000-000000000000');
    expect(missing.status).toBe(404);
    expect(await errorOf(missing)).toEqual({ codigo: 'nao_encontrado', mensagem: 'Agendamento não encontrado.' });
  });
});
