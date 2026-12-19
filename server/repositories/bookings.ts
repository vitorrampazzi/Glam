import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { businessNow } from '../../src/lib/calendar.js';
import type { Address, Booking, BookingStatus, ServiceLocation } from '../../src/types.js';
import { isDuplicateEntry } from '../db/errors.js';
import type { DatabasePool } from '../db/pool.js';
import { fromSqlDateTime, fromSqlTime, toSqlDateTime } from '../db/sql.js';
import { canCancel, MAX_UPCOMING_BOOKINGS, type BookableProfessional, type ValidBooking } from '../domain/booking-rules.js';
import { ApiError, notFound } from '../http/errors.js';

/** Lista de agendamentos de uma pessoa: no máximo 500, por data e horário. */
export const MAX_BOOKINGS_LISTED = 500;

interface BookingRow extends RowDataPacket {
  id: string;
  profissional_id: string;
  profissional_nome: string;
  servico_nome: string;
  data: string;
  horario: string;
  local: ServiceLocation;
  endereco_cep: string | null;
  endereco_logradouro: string | null;
  endereco_numero: string | null;
  endereco_complemento: string | null;
  endereco_bairro: string | null;
  endereco_cidade: string | null;
  endereco_uf: string | null;
  para_quem: string;
  status: BookingStatus;
  criado_em: string;
}

const BOOKING_SELECT = `SELECT a.id, a.profissional_id, p.nome AS profissional_nome, a.servico_nome, a.data, a.horario, a.local,
  a.endereco_cep, a.endereco_logradouro, a.endereco_numero, a.endereco_complemento, a.endereco_bairro, a.endereco_cidade,
  a.endereco_uf, a.para_quem, a.status, a.criado_em
  FROM agendamentos a JOIN profissionais p ON p.id = a.profissional_id`;

function toBooking(row: BookingRow): Booking {
  const endereco: Address | null =
    row.endereco_cep === null
      ? null
      : {
          cep: row.endereco_cep,
          logradouro: row.endereco_logradouro ?? '',
          numero: row.endereco_numero ?? '',
          complemento: row.endereco_complemento ?? '',
          bairro: row.endereco_bairro ?? '',
          cidade: row.endereco_cidade ?? '',
          uf: row.endereco_uf ?? '',
        };
  return {
    id: row.id,
    professionalId: row.profissional_id,
    professionalNome: row.profissional_nome,
    servico: row.servico_nome,
    data: row.data,
    horario: fromSqlTime(row.horario),
    local: row.local,
    endereco,
    paraQuem: row.para_quem,
    status: row.status,
    criadoEm: fromSqlDateTime(row.criado_em),
  };
}

interface CountRow extends RowDataPacket {
  n: number;
}

/**
 * Cria o agendamento numa transação (D12): trava a linha da pessoa, conta os
 * confirmados futuros em São Paulo e grava. A vaga livre é garantida pelo
 * índice único `uq_agendamentos_vaga` (1062 vira 409 `horario_ocupado`).
 */
export async function createBooking(
  pool: DatabasePool,
  input: { userId: string; professional: BookableProfessional; booking: ValidBooking; now: Date },
): Promise<Booking> {
  const { userId, professional, booking, now } = input;
  const id = randomUUID();
  const criadoEm = toSqlDateTime(now);
  const { date, time } = businessNow(now);
  const a = booking.endereco;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [owner] = await connection.execute<RowDataPacket[]>('SELECT id FROM usuarios WHERE id = ? FOR UPDATE', [userId]);
    if (owner.length === 0) throw new ApiError('nao_autenticado');
    const [count] = await connection.execute<CountRow[]>(
      `SELECT COUNT(*) AS n FROM agendamentos
       WHERE usuario_id = ? AND status = 'confirmado' AND (data > ? OR (data = ? AND horario > ?))`,
      [userId, date, date, `${time}:00`],
    );
    if (Number(count[0]?.n ?? 0) >= MAX_UPCOMING_BOOKINGS) throw new ApiError('limite_agendamentos');
    await connection.execute(
      `INSERT INTO agendamentos (id, usuario_id, profissional_id, servico_id, servico_nome, data, horario, local,
         endereco_cep, endereco_logradouro, endereco_numero, endereco_complemento, endereco_bairro, endereco_cidade, endereco_uf,
         para_quem, status, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmado', ?)`,
      [
        id,
        userId,
        professional.id,
        booking.servico.id,
        booking.servico.nome,
        booking.data,
        `${booking.horario}:00`,
        booking.local,
        a?.cep ?? null,
        a?.logradouro ?? null,
        a?.numero ?? null,
        a ? a.complemento : null,
        a?.bairro ?? null,
        a?.cidade ?? null,
        a?.uf ?? null,
        booking.paraQuem,
        criadoEm,
      ],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    if (isDuplicateEntry(error)) throw new ApiError('horario_ocupado');
    throw error;
  } finally {
    connection.release();
  }
  return {
    id,
    professionalId: professional.id,
    professionalNome: professional.nome,
    servico: booking.servico.nome,
    data: booking.data,
    horario: booking.horario,
    local: booking.local,
    endereco: a,
    paraQuem: booking.paraQuem,
    status: 'confirmado',
    criadoEm: fromSqlDateTime(criadoEm),
  };
}

export async function listBookings(db: DatabasePool, userId: string): Promise<Booking[]> {
  const [rows] = await db.execute<BookingRow[]>(
    `${BOOKING_SELECT} WHERE a.usuario_id = ? ORDER BY a.data, a.horario, a.criado_em, a.id LIMIT ${MAX_BOOKINGS_LISTED}`,
    [userId],
  );
  return rows.map(toBooking);
}

/** Agendamento da própria pessoa, ou null (o de outra pessoa também dá null). */
export async function findBooking(db: DatabasePool, userId: string, bookingId: string): Promise<Booking | null> {
  const [rows] = await db.execute<BookingRow[]>(`${BOOKING_SELECT} WHERE a.id = ? AND a.usuario_id = ?`, [bookingId, userId]);
  return rows[0] ? toBooking(rows[0]) : null;
}

interface CancelRow extends RowDataPacket {
  status: BookingStatus;
  data: string;
  horario: string;
}

/**
 * Cancela numa transação: só a dona do agendamento (as outras pessoas recebem
 * 404), ainda não cancelado (409) e ainda no futuro em São Paulo (409).
 */
export async function cancelBooking(pool: DatabasePool, userId: string, bookingId: string, now: Date): Promise<Booking> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute<CancelRow[]>(
      'SELECT status, data, horario FROM agendamentos WHERE id = ? AND usuario_id = ? FOR UPDATE',
      [bookingId, userId],
    );
    const row = rows[0];
    if (!row) throw notFound('agendamento');
    if (row.status === 'cancelado') throw new ApiError('ja_cancelado');
    if (!canCancel(row.data, fromSqlTime(row.horario), now)) throw new ApiError('agendamento_passado');
    await connection.execute("UPDATE agendamentos SET status = 'cancelado', cancelado_em = ? WHERE id = ?", [
      toSqlDateTime(now),
      bookingId,
    ]);
    await connection.commit();
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
  const booking = await findBooking(pool, userId, bookingId);
  if (!booking) throw notFound('agendamento');
  return booking;
}

interface SlotRow extends RowDataPacket {
  horario: string;
}

/** Horários confirmados do profissional na data, em ordem (só os horários). */
export async function takenSlots(db: DatabasePool, professionalId: string, data: string): Promise<string[]> {
  const [rows] = await db.execute<SlotRow[]>(
    "SELECT horario FROM agendamentos WHERE profissional_id = ? AND data = ? AND status = 'confirmado' ORDER BY horario",
    [professionalId, data],
  );
  return rows.map((r) => fromSqlTime(r.horario));
}
