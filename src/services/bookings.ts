import { ApiError, apiRequest } from '../lib/api';
import type { Booking, BookingListResponse, BookingResponse, NewBookingInput, TakenSlotsResponse } from '../types';

/*
 * Agendamentos da conta logada, guardados no servidor da Glam. O servidor
 * sabe quem é o usuário pela sessão e confere todas as regras de horário.
 */

export async function createBooking(input: NewBookingInput): Promise<Booking> {
  const { agendamento } = await apiRequest<BookingResponse>('POST', '/agendamentos', {
    professionalId: input.professionalId,
    servico: input.servico,
    data: input.data,
    horario: input.horario,
    local: input.local,
    endereco: input.endereco,
    paraQuem: input.paraQuem,
  });
  return agendamento;
}

/** Agendamentos da conta, em ordem de data e horário. */
export async function listBookings(): Promise<Booking[]> {
  const { agendamentos } = await apiRequest<BookingListResponse>('GET', '/agendamentos');
  return agendamentos;
}

/** Agendamento da conta pelo id, ou null quando não existe (ou é de outra pessoa). */
export async function getBooking(id: string): Promise<Booking | null> {
  try {
    const { agendamento } = await apiRequest<BookingResponse>('GET', `/agendamentos/${encodeURIComponent(id)}`);
    return agendamento;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404 && err.codigo === 'nao_encontrado') return null;
    throw err;
  }
}

/** Horários já ocupados de um profissional numa data (AAAA-MM-DD). */
export async function takenSlots(professionalId: string, data: string): Promise<string[]> {
  const params = new URLSearchParams({ data });
  const { horarios } = await apiRequest<TakenSlotsResponse>(
    'GET',
    `/profissionais/${encodeURIComponent(professionalId)}/horarios-ocupados?${params.toString()}`,
  );
  return horarios;
}

export async function cancelBooking(id: string): Promise<Booking> {
  const { agendamento } = await apiRequest<BookingResponse>(
    'POST',
    `/agendamentos/${encodeURIComponent(id)}/cancelamento`,
  );
  return agendamento;
}
