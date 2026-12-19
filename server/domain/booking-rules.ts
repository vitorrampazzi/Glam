import { BOOKING_WINDOW_DAYS, isPastDate, isUpcoming, isValidTimeSlot, isWithinBookingWindow } from '../../src/lib/calendar.js';
import { isValidISODate, MAX_LENGTH, textProblem } from '../../src/lib/validation.js';
import type { Address, ServiceLocation } from '../../src/types.js';
import { invalidData, type FieldErrors } from '../http/errors.js';
import { addressFieldErrors, normalizeAddress, type NewBookingBody } from './schemas.js';

/*
 * Regras de agendamento (D12), funções puras. A vaga livre e o limite de
 * agendamentos futuros ficam na transação do repositório.
 */

/** No máximo 20 agendamentos futuros confirmados por pessoa. */
export const MAX_UPCOMING_BOOKINGS = 20;

export const BOOKING_MESSAGES = {
  servico: 'Escolha um serviço deste profissional.',
  local: 'Este profissional não atende nesse local.',
  endereco: 'Informe o endereço do atendimento.',
  dataInvalida: 'Escolha o dia.',
  dataPassada: 'Escolha um dia que ainda não passou.',
  dataForaDaJanela: `Escolha um dia nos próximos ${BOOKING_WINDOW_DAYS} dias.`,
  horarioInvalido: 'Escolha um horário da lista.',
  horarioPassado: 'Esse horário já passou. Escolha outro.',
  paraQuem: 'Informe o nome de quem vai receber o atendimento.',
} as const;

export interface BookableService {
  id: string;
  nome: string;
}

export interface BookableProfessional {
  id: string;
  nome: string;
  locais: readonly ServiceLocation[];
  /** Só os serviços ativos. */
  servicos: readonly BookableService[];
}

export interface ValidBooking {
  servico: BookableService;
  data: string;
  horario: string;
  local: ServiceLocation;
  endereco: Address | null;
  paraQuem: string;
}

/** Problema da data (AAAA-MM-DD): inválida, já passou ou depois da janela de reservas. */
export function bookingDateProblem(data: string, now: Date): string | null {
  if (!isValidISODate(data)) return BOOKING_MESSAGES.dataInvalida;
  if (isPastDate(data, now)) return BOOKING_MESSAGES.dataPassada;
  if (!isWithinBookingWindow(data, now)) return BOOKING_MESSAGES.dataForaDaJanela;
  return null;
}

/**
 * Confere o pedido contra o profissional (já encontrado e ativo). Junta todos
 * os erros de campo num 400 só. Estabelecimento com endereço é erro de
 * estrutura: 400 sem `campos`.
 */
export function validateBooking(input: NewBookingBody, professional: BookableProfessional, now: Date): ValidBooking {
  if (input.local === 'estabelecimento' && input.endereco !== null) throw invalidData();

  const errors: FieldErrors = {};
  const servico = professional.servicos.find((s) => s.nome === input.servico);
  if (!servico) errors.servico = BOOKING_MESSAGES.servico;

  const local = professional.locais.find((l) => l === input.local);
  if (!local) errors.local = BOOKING_MESSAGES.local;

  if (input.local === 'domicilio') {
    if (input.endereco === null) errors.endereco = BOOKING_MESSAGES.endereco;
    else Object.assign(errors, addressFieldErrors(input.endereco));
  }

  const dateProblem = bookingDateProblem(input.data, now);
  if (dateProblem) errors.data = dateProblem;

  if (!isValidTimeSlot(input.horario)) errors.horario = BOOKING_MESSAGES.horarioInvalido;
  else if (!dateProblem && !isUpcoming(input.data, input.horario, now)) errors.horario = BOOKING_MESSAGES.horarioPassado;

  const paraQuemProblem = textProblem(input.paraQuem, MAX_LENGTH.paraQuem, BOOKING_MESSAGES.paraQuem);
  if (paraQuemProblem) errors.paraQuem = paraQuemProblem;

  if (!servico || !local || Object.keys(errors).length > 0) throw invalidData(errors);
  return {
    servico,
    data: input.data,
    horario: input.horario,
    local,
    endereco: local === 'domicilio' && input.endereco ? normalizeAddress(input.endereco) : null,
    paraQuem: input.paraQuem.trim(),
  };
}

/** Agendamento ainda no futuro em São Paulo (pode ser cancelado). */
export function canCancel(data: string, horario: string, now: Date): boolean {
  return isUpcoming(data, horario, now);
}
