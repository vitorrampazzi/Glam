/*
 * Conversões entre o banco e a API. DATETIME é sempre UTC; DATE e TIME são
 * a data e o horário de São Paulo que o cliente escolheu.
 */

/** Date para o texto de DATETIME(3) em UTC: `2026-12-18 13:00:00.000`. */
export function toSqlDateTime(date: Date): string {
  return date.toISOString().slice(0, 23).replace('T', ' ');
}

/** Texto de DATETIME (com ou sem milissegundos) para ISO 8601 UTC: `2026-12-18T13:00:00.000Z`. */
export function fromSqlDateTime(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(?:\.(\d{1,6}))?$/.exec(value);
  if (!match) throw new TypeError('DATETIME em formato inesperado');
  const millis = (match[3] ?? '').padEnd(3, '0').slice(0, 3);
  return `${match[1]}T${match[2]}.${millis}Z`;
}

/** Texto de TIME (`10:00:00`) para `HH:MM`. */
export function fromSqlTime(value: string): string {
  const match = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value);
  if (!match) throw new TypeError('TIME em formato inesperado');
  return `${match[1]}:${match[2]}`;
}

/** Lista de marcadores `?, ?, ?` para uma lista de tamanho conhecido (nunca valores). */
export function placeholders(count: number): string {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('lista vazia');
  return Array.from({ length: count }, () => '?').join(', ');
}
