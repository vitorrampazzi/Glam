import { ApiError } from '../lib/api';
import { fakeApi } from '../test/fakeApi';
import type { Address, NewBookingInput } from '../types';
import { signUp } from './auth';
import { cancelBooking, createBooking, getBooking, listBookings, takenSlots } from './bookings';

const endereco: Address = {
  cep: '01001-000',
  logradouro: 'Praça da Sé',
  numero: '10',
  complemento: '',
  bairro: 'Sé',
  cidade: 'São Paulo',
  uf: 'SP',
};

const novo = (over: Partial<NewBookingInput> = {}): NewBookingInput => ({
  professionalId: 'barbeiro-matheus-souza',
  servico: 'Corte masculino',
  data: '2026-12-18',
  horario: '10:00',
  local: 'estabelecimento',
  endereco: null,
  paraQuem: 'Ana Souza',
  ...over,
});

/** Espera a chamada falhar e devolve o ApiError. */
async function erroDe(pedido: Promise<unknown>): Promise<ApiError> {
  const erro: unknown = await pedido.then(
    () => null,
    (e: unknown) => e,
  );
  if (!(erro instanceof ApiError)) throw new Error('A chamada devia ter falhado com ApiError.');
  return erro;
}

const ultimaChamada = () => fakeApi.calls.at(-1);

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

describe('createBooking', () => {
  it('faz POST /api/agendamentos só com os campos do pedido e devolve o agendamento confirmado', async () => {
    const reserva = await createBooking(novo());

    expect(ultimaChamada()).toEqual({ method: 'POST', path: '/api/agendamentos', body: novo() });
    expect(reserva).toMatchObject({
      professionalId: 'barbeiro-matheus-souza',
      professionalNome: 'Matheus Souza',
      status: 'confirmado',
    });
    expect(reserva.id).not.toBe('');
    expect(reserva.criadoEm).not.toBe('');
  });

  it('não manda userId, id, status nem criadoEm', async () => {
    await createBooking({ ...novo(), userId: 'u1', id: 'x', status: 'cancelado', criadoEm: 'ontem' } as NewBookingInput);

    const corpo = ultimaChamada()?.body as Record<string, unknown>;
    expect(Object.keys(corpo).sort()).toEqual(
      ['data', 'endereco', 'horario', 'local', 'paraQuem', 'professionalId', 'servico'],
    );
  });

  it('em domicílio, guarda o endereço como o servidor devolve (CEP só com dígitos)', async () => {
    const reserva = await createBooking(novo({ local: 'domicilio', endereco }));
    expect(reserva.endereco).toEqual({ ...endereco, cep: '01001000' });
  });

  it('horário já reservado por outra pessoa dá 409 horario_ocupado', async () => {
    fakeApi.addBookingForOtherUser(novo());
    const erro = await erroDe(createBooking(novo()));

    expect(erro.status).toBe(409);
    expect(erro.codigo).toBe('horario_ocupado');
    expect(erro.mensagem).toBe('Esse horário acabou de ser reservado. Escolha outro.');
  });

  it('não conflita com o mesmo horário de outro profissional, outro horário ou outro dia', async () => {
    await createBooking(novo());
    await expect(createBooking(novo({ professionalId: 'barbeiro-renato-lima' }))).resolves.toMatchObject({
      status: 'confirmado',
    });
    await expect(createBooking(novo({ horario: '11:00' }))).resolves.toMatchObject({ status: 'confirmado' });
    await expect(createBooking(novo({ data: '2026-12-19' }))).resolves.toMatchObject({ status: 'confirmado' });
  });

  it('domicílio sem endereço dá erro no campo endereco', async () => {
    const erro = await erroDe(createBooking(novo({ local: 'domicilio', endereco: null })));

    expect(erro.status).toBe(400);
    expect(erro.codigo).toBe('dados_invalidos');
    expect(erro.campos).toEqual({ endereco: 'Informe o endereço do atendimento.' });
  });

  it('dia depois da janela de 180 dias dá erro no campo data', async () => {
    const erro = await erroDe(createBooking(novo({ data: '2027-06-16' })));
    expect(erro.campos).toEqual({ data: 'Escolha um dia nos próximos 180 dias.' });
  });

  it('sem sessão dá 401 nao_autenticado', async () => {
    fakeApi.expireSession();
    const erro = await erroDe(createBooking(novo()));
    expect(erro.status).toBe(401);
    expect(erro.codigo).toBe('nao_autenticado');
  });
});

describe('takenSlots', () => {
  it('faz GET /api/profissionais/:id/horarios-ocupados?data= e devolve os horários da data', async () => {
    await createBooking(novo());
    fakeApi.addBookingForOtherUser(novo({ horario: '15:00' }));

    expect(await takenSlots('barbeiro-matheus-souza', '2026-12-18')).toEqual(['10:00', '15:00']);
    expect(ultimaChamada()).toEqual({
      method: 'GET',
      path: '/api/profissionais/barbeiro-matheus-souza/horarios-ocupados?data=2026-12-18',
      body: undefined,
    });
    expect(await takenSlots('barbeiro-matheus-souza', '2026-12-19')).toEqual([]);
  });
});

describe('listBookings', () => {
  it('faz GET /api/agendamentos e lista só os da conta, em ordem de data e horário', async () => {
    await createBooking(novo({ horario: '15:00' }));
    await createBooking(novo({ horario: '09:00', data: '2026-12-19' }));
    fakeApi.addBookingForOtherUser(novo({ horario: '12:00' }));
    await createBooking(novo({ horario: '11:00' }));

    const lista = await listBookings();

    expect(ultimaChamada()).toEqual({ method: 'GET', path: '/api/agendamentos', body: undefined });
    expect(lista.map((b) => `${b.data} ${b.horario}`)).toEqual([
      '2026-12-18 11:00',
      '2026-12-18 15:00',
      '2026-12-19 09:00',
    ]);
  });
});

describe('getBooking', () => {
  it('faz GET /api/agendamentos/:id e devolve o agendamento da conta', async () => {
    const reserva = await createBooking(novo());

    expect(await getBooking(reserva.id)).toEqual(reserva);
    expect(ultimaChamada()).toEqual({ method: 'GET', path: `/api/agendamentos/${reserva.id}`, body: undefined });
  });

  it('devolve null no 404: agendamento de outra pessoa ou que não existe', async () => {
    const deOutraPessoa = fakeApi.addBookingForOtherUser(novo());

    expect(await getBooking(deOutraPessoa.id)).toBeNull();
    expect(await getBooking('3f1c2b9e-0d4a-4c1e-9b7a-2e5d8f6a1c3b')).toBeNull();
    expect(await getBooking('id-falso')).toBeNull();
  });

  it('outros erros não viram null', async () => {
    const reserva = await createBooking(novo());
    fakeApi.setUnavailable(true);

    const erro = await erroDe(getBooking(reserva.id));
    expect(erro.codigo).toBe('servico_indisponivel');
  });
});

describe('cancelBooking', () => {
  it('faz POST /api/agendamentos/:id/cancelamento, libera o horário e mantém o cancelamento no histórico', async () => {
    const reserva = await createBooking(novo());

    const cancelada = await cancelBooking(reserva.id);

    expect(fakeApi.calls.at(-1)).toEqual({
      method: 'POST',
      path: `/api/agendamentos/${reserva.id}/cancelamento`,
      body: undefined,
    });
    expect(cancelada).toMatchObject({ id: reserva.id, status: 'cancelado' });
    expect(await takenSlots('barbeiro-matheus-souza', '2026-12-18')).toEqual([]);
    expect((await listBookings())[0]).toMatchObject({ id: reserva.id, status: 'cancelado' });
    await expect(createBooking(novo())).resolves.toMatchObject({ status: 'confirmado' });
  });

  it('agendamento de outra pessoa dá 404', async () => {
    const deOutraPessoa = fakeApi.addBookingForOtherUser(novo());
    const erro = await erroDe(cancelBooking(deOutraPessoa.id));

    expect(erro.status).toBe(404);
    expect(erro.codigo).toBe('nao_encontrado');
    expect(erro.mensagem).toBe('Agendamento não encontrado.');
  });

  it('cancelar de novo dá 409 ja_cancelado', async () => {
    const reserva = await createBooking(novo());
    await cancelBooking(reserva.id);
    const erro = await erroDe(cancelBooking(reserva.id));

    expect(erro.status).toBe(409);
    expect(erro.codigo).toBe('ja_cancelado');
    expect(erro.mensagem).toBe('Este agendamento já foi cancelado.');
  });

  it('agendamento que já passou dá 409 agendamento_passado', async () => {
    vi.setSystemTime(new Date(2026, 11, 15, 10, 0, 0));
    const reserva = await createBooking(novo({ data: '2026-12-16', horario: '10:00' }));
    vi.setSystemTime(new Date(2026, 11, 17, 10, 0, 0));

    const erro = await erroDe(cancelBooking(reserva.id));
    expect(erro.status).toBe(409);
    expect(erro.codigo).toBe('agendamento_passado');
    expect(erro.mensagem).toBe('Não é possível cancelar um agendamento que já passou.');
  });
});
