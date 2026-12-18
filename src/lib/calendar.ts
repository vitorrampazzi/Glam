import { toISODate } from './format';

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
}

/** Grade de semanas completas (domingo a sábado) para o mês. */
export function buildMonthGrid(year: number, month: number, today: Date = new Date()): CalendarCell[] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const last = new Date(year, month + 1, 0);
  const end = new Date(year, month + 1, 0 + (6 - last.getDay()));
  const todayISO = toISODate(today);
  const cells: CalendarCell[] = [];
  for (let d = new Date(start); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const iso = toISODate(d);
    cells.push({ iso, day: d.getDate(), inMonth: d.getMonth() === month, isPast: iso < todayISO, isToday: iso === todayISO });
  }
  return cells;
}

/** Horários de atendimento de demonstração: 09:00 a 19:00, de hora em hora. */
export const TIME_SLOTS: readonly string[] = Array.from({ length: 11 }, (_, i) => `${String(9 + i).padStart(2, '0')}:00`);

/** Data (AAAA-MM-DD) anterior a hoje. */
export function isPastDate(dateISO: string, now: Date = new Date()): boolean {
  return dateISO < toISODate(now);
}

/** Data e horário (HH:MM) posteriores a agora. Igual a agora não é futuro. */
export function isUpcoming(dateISO: string, time: string, now: Date = new Date()): boolean {
  const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return `${dateISO} ${time}` > `${toISODate(now)} ${current}`;
}

/** Remove horários que já passaram quando a data é hoje. */
export function availableSlots(dateISO: string, now: Date = new Date()): string[] {
  if (dateISO !== toISODate(now)) return [...TIME_SLOTS];
  const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return TIME_SLOTS.filter((t) => t > current);
}
