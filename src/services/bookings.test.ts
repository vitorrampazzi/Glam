import type { Address, NewBookingInput } from '../types';
import {
  BookingError,
  cancelBooking,
  createBooking,
  getBooking,
  listBookings,
  takenSlots,
} from './bookings';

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
  professionalId: 'barbeiro-diego-santos',
  servico: 'Corte',
  data: '2026-12-18',
  horario: '10:00',
  local: 'estabelecimento',
  endereco: null,
  paraQuem: 'Ana Souza',
  ...over,
});

describe('createBooking', () => {
  it('confirma a reserva com id, usuário e data de criação', async () => {
    const reserva = await createBooking('u1', novo());
    expect(reserva).toMatchObject({ status: 'confirmado', userId: 'u1' });
    expect(reserva.id).not.toBe('');
    expect(reserva.criadoEm).not.toBe('');
  });

  it('rejeita horário já reservado para o mesmo profissional, mesmo com outro usuário', async () => {
    await createBooking('u1', novo());
    await expect(createBooking('u2', novo())).rejects.toThrow(
      new BookingError('Esse horário acabou de ser reservado. Escolha outro.'),
    );
    await expect(createBooking('u2', novo())).rejects.toBeInstanceOf(BookingError);
  });

  it('não conflita com mesmo horário de outro profissional, outro horário ou outro dia', async () => {
    await createBooking('u1', novo());
    await expect(createBooking('u2', novo({ professionalId: 'barbeiro-matheus-souza' }))).resolves.toMatchObject({
      status: 'confirmado',
    });
    await expect(createBooking('u2', novo({ horario: '11:00' }))).resolves.toMatchObject({ status: 'confirmado' });
    await expect(createBooking('u2', novo({ data: '2026-12-19' }))).resolves.toMatchObject({ status: 'confirmado' });
  });

  it('rejeita atendimento em domicílio sem endereço', async () => {
    await expect(createBooking('u1', novo({ local: 'domicilio', endereco: null }))).rejects.toThrow(
      new BookingError('Informe o endereço do atendimento.'),
    );
  });

  it('aceita atendimento em domicílio com endereço e guarda o endereço', async () => {
    const reserva = await createBooking('u1', novo({ local: 'domicilio', endereco }));
    expect(reserva.endereco).toEqual(endereco);
  });
});

describe('takenSlots', () => {
  it('devolve o horário reservado na data certa e lista vazia em outra data', async () => {
    await createBooking('u1', novo());
    expect(await takenSlots('barbeiro-diego-santos', '2026-12-18')).toEqual(['10:00']);
    expect(await takenSlots('barbeiro-diego-santos', '2026-12-19')).toEqual([]);
  });
});

describe('cancelBooking', () => {
  const agora = new Date(2026, 11, 17, 10, 0);

  it('libera o horário cancelado e mantém o cancelamento no histórico', async () => {
    const reserva = await createBooking('u1', novo());
    await cancelBooking('u1', reserva.id, agora);
    expect(await takenSlots('barbeiro-diego-santos', '2026-12-18')).toEqual([]);
    await expect(createBooking('u2', novo())).resolves.toMatchObject({ status: 'confirmado' });
    expect((await listBookings('u1'))[0]).toMatchObject({ id: reserva.id, status: 'cancelado' });
  });

  it('não cancela reserva de outro usuário', async () => {
    const reserva = await createBooking('u1', novo());
    await expect(cancelBooking('outro-usuario', reserva.id, agora)).rejects.toThrow(
      new BookingError('Agendamento não encontrado.'),
    );
  });

  it('rejeita id de reserva inexistente', async () => {
    await expect(cancelBooking('u1', 'id-falso', agora)).rejects.toBeInstanceOf(BookingError);
  });

  it('rejeita cancelar de novo um agendamento já cancelado', async () => {
    const reserva = await createBooking('u1', novo());
    await cancelBooking('u1', reserva.id, agora);
    await expect(cancelBooking('u1', reserva.id, agora)).rejects.toThrow(
      new BookingError('Este agendamento já foi cancelado.'),
    );
  });

  it('rejeita cancelar agendamento que já passou', async () => {
    const reserva = await createBooking('u1', novo({ data: '2026-12-16', horario: '10:00' }));
    await expect(cancelBooking('u1', reserva.id, agora)).rejects.toThrow(
      new BookingError('Não é possível cancelar um agendamento que já passou.'),
    );
  });
});

describe('getBooking', () => {
  it('devolve a reserva para o dono e null para outro usuário', async () => {
    const reserva = await createBooking('u1', novo());
    expect(await getBooking('u1', reserva.id)).toMatchObject({ id: reserva.id });
    expect(await getBooking('outro-usuario', reserva.id)).toBeNull();
  });
});

describe('listBookings', () => {
  it('lista só as reservas do usuário, em ordem de data e horário', async () => {
    await createBooking('u1', novo({ horario: '15:00' }));
    await createBooking('u1', novo({ horario: '09:00', data: '2026-12-19' }));
    await createBooking('u2', novo({ horario: '12:00', professionalId: 'barbeiro-matheus-souza' }));
    await createBooking('u1', novo({ horario: '11:00' }));

    const lista = await listBookings('u1');
    expect(lista.every((b) => b.userId === 'u1')).toBe(true);
    expect(lista.map((b) => `${b.data} ${b.horario}`)).toEqual(['2026-12-18 11:00', '2026-12-18 15:00', '2026-12-19 09:00']);
  });
});
