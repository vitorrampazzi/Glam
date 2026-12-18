import { isUpcoming } from '../lib/calendar';
import { newId, readJSON, writeJSON } from '../lib/storage';
import type { Booking, NewBookingInput } from '../types';

/** Agendamentos de DEMONSTRAÇÃO guardados no navegador (localStorage). */

const KEY = 'glam:bookings';

export class BookingError extends Error {}

const readAll = (): Booking[] => readJSON<Booking[]>(KEY, []);

export async function createBooking(userId: string, input: NewBookingInput): Promise<Booking> {
  const all = readAll();
  const clash = all.some(
    (b) =>
      b.status === 'confirmado' &&
      b.professionalId === input.professionalId &&
      b.data === input.data &&
      b.horario === input.horario,
  );
  if (clash) throw new BookingError('Esse horário acabou de ser reservado. Escolha outro.');
  if (input.local === 'domicilio' && !input.endereco) throw new BookingError('Informe o endereço do atendimento.');
  const booking: Booking = { ...input, id: newId(), userId, status: 'confirmado', criadoEm: new Date().toISOString() };
  writeJSON(KEY, [...all, booking]);
  return booking;
}

export async function listBookings(userId: string): Promise<Booking[]> {
  return readAll()
    .filter((b) => b.userId === userId)
    .sort((a, b) => `${a.data} ${a.horario}`.localeCompare(`${b.data} ${b.horario}`));
}

export async function getBooking(userId: string, id: string): Promise<Booking | null> {
  return readAll().find((b) => b.id === id && b.userId === userId) ?? null;
}

/** Horários já ocupados de um profissional numa data. */
export async function takenSlots(professionalId: string, data: string): Promise<string[]> {
  return readAll()
    .filter((b) => b.status === 'confirmado' && b.professionalId === professionalId && b.data === data)
    .map((b) => b.horario);
}

export async function cancelBooking(userId: string, id: string, now: Date = new Date()): Promise<void> {
  const all = readAll();
  const target = all.find((b) => b.id === id && b.userId === userId);
  if (!target) throw new BookingError('Agendamento não encontrado.');
  if (target.status === 'cancelado') throw new BookingError('Este agendamento já foi cancelado.');
  if (!isUpcoming(target.data, target.horario, now)) {
    throw new BookingError('Não é possível cancelar um agendamento que já passou.');
  }
  writeJSON(KEY, all.map((b) => (b.id === id ? { ...b, status: 'cancelado' as const } : b)));
}
