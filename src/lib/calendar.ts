import { toISODate } from './format.js';

export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
] as const;

export interface CalendarCell {
  /** AAAA-MM-DD */
  iso: string;
  day: number;
  inMonth: boolean;
  isPast: boolean;
  isToday: boolean;
  /** Depois do último dia que aceita reserva (BOOKING_WINDOW_DAYS). */
  isAfterWindow: boolean;
}

/**
 * Fuso dos atendimentos. "Hoje" e "agora" são sempre os de São Paulo, no
 * navegador e no servidor, para os dois concordarem sobre o que já passou.
 */
export const BUSINESS_TIME_ZONE = 'America/Sao_Paulo';

/** Até quantos dias à frente dá para reservar (contando a partir de hoje). */
export const BOOKING_WINDOW_DAYS = 180;

const businessClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Data (AAAA-MM-DD) e hora (HH:MM) do instante em São Paulo. */
export function businessNow(now: Date = new Date()): { date: string; time: string } {
  const parts: Record<string, string> = {};
  for (const p of businessClock.formatToParts(now)) parts[p.type] = p.value;
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Soma dias a uma data AAAA-MM-DD, sem depender do fuso do computador. */
export function addDays(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Último dia (AAAA-MM-DD) que ainda aceita reserva. */
export function lastBookableDate(now: Date = new Date()): string {
  return addDays(businessNow(now).date, BOOKING_WINDOW_DAYS);
}

/** Data de hoje até o último dia da janela de reservas, inclusive. */
export function isWithinBookingWindow(dateISO: string, now: Date = new Date()): boolean {
  return !isPastDate(dateISO, now) && dateISO <= lastBookableDate(now);
}

/** Horário que existe na grade de atendimento. */
export const isValidTimeSlot = (time: string): boolean => TIME_SLOTS.includes(time);

/** Grade de semanas completas (domingo a sábado) para o mês. */
export function buildMonthGrid(year: number, month: number, today: Date = new Date()): CalendarCell[] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const last = new Date(year, month + 1, 0);
  const end = new Date(year, month + 1, 0 + (6 - last.getDay()));
  const todayISO = businessNow(today).date;
  const lastISO = lastBookableDate(today);
  const cells: CalendarCell[] = [];
  for (let d = new Date(start); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const iso = toISODate(d);
    cells.push({
      iso,
      day: d.getDate(),
      inMonth: d.getMonth() === month,
      isPast: iso < todayISO,
      isToday: iso === todayISO,
      isAfterWindow: iso > lastISO,
    });
  }
  return cells;
}

/** Horários de atendimento de demonstração: 09:00 a 19:00, de hora em hora. */
export const TIME_SLOTS: readonly string[] = Array.from({ length: 11 }, (_, i) => `${String(9 + i).padStart(2, '0')}:00`);

/** Data (AAAA-MM-DD) anterior a hoje em São Paulo. */
export function isPastDate(dateISO: string, now: Date = new Date()): boolean {
  return dateISO < businessNow(now).date;
}

/** Data e horário (HH:MM) posteriores a agora em São Paulo. Igual a agora não é futuro. */
export function isUpcoming(dateISO: string, time: string, now: Date = new Date()): boolean {
  const { date, time: current } = businessNow(now);
  return `${dateISO} ${time}` > `${date} ${current}`;
}

/** Remove horários que já passaram quando a data é hoje em São Paulo. */
export function availableSlots(dateISO: string, now: Date = new Date()): string[] {
  const { date, time: current } = businessNow(now);
  if (dateISO !== date) return [...TIME_SLOTS];
  return TIME_SLOTS.filter((t) => t > current);
}
