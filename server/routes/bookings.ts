import type { BookingListResponse, BookingResponse } from '../../src/types.js';
import { validateBooking } from '../domain/booking-rules.js';
import { RATE_LIMITS, rateLimitSubject } from '../domain/rate-limit.js';
import { NewBookingSchema } from '../domain/schemas.js';
import { notFound } from '../http/errors.js';
import { cancelBooking, createBooking, findBooking, listBookings } from '../repositories/bookings.js';
import { findBookableProfessional } from '../repositories/catalog.js';
import { BOOKING_ID, countAttempt, PROFESSIONAL_ID, readJson, requireSession, type ApiRouter, type RouteDeps } from './context.js';

export function registerBookingRoutes(api: ApiRouter, deps: RouteDeps): void {
  api.get('/agendamentos', async (c) => {
    const session = await requireSession(c, deps, deps.now());
    const body: BookingListResponse = { agendamentos: await listBookings(deps.pool, session.user.id) };
    return c.json(body);
  });

  /** Ordem (D12): sessão, limite, corpo, profissional (404), regras de campo (400), transação (409). */
  api.post('/agendamentos', async (c) => {
    const now = deps.now();
    const session = await requireSession(c, deps, now);
    await countAttempt(deps, RATE_LIMITS.criarAgendamento, rateLimitSubject(session.user.id), now);
    const input = await readJson(c, NewBookingSchema);
    const professional = PROFESSIONAL_ID.test(input.professionalId)
      ? await findBookableProfessional(deps.pool, input.professionalId)
      : null;
    if (!professional) throw notFound('profissional');
    const booking = validateBooking(input, professional, now);
    const agendamento = await createBooking(deps.pool, { userId: session.user.id, professional, booking, now });
    const body: BookingResponse = { agendamento };
    return c.json(body, 201);
  });

  /** Agendamento de outra pessoa dá o mesmo 404 do inexistente. */
  api.get('/agendamentos/:id', async (c) => {
    const session = await requireSession(c, deps, deps.now());
    const id = c.req.param('id');
    const agendamento = BOOKING_ID.test(id) ? await findBooking(deps.pool, session.user.id, id) : null;
    if (!agendamento) throw notFound('agendamento');
    const body: BookingResponse = { agendamento };
    return c.json(body);
  });

  api.post('/agendamentos/:id/cancelamento', async (c) => {
    const now = deps.now();
    const session = await requireSession(c, deps, now);
    const id = c.req.param('id');
    if (!BOOKING_ID.test(id)) throw notFound('agendamento');
    await countAttempt(deps, RATE_LIMITS.cancelarAgendamento, rateLimitSubject(session.user.id), now);
    const body: BookingResponse = { agendamento: await cancelBooking(deps.pool, session.user.id, id, now) };
    return c.json(body);
  });
}
