import type { HealthResponse } from '../../src/types.js';
import { ApiError } from '../http/errors.js';
import { logError } from '../log.js';
import type { ApiRouter, RouteDeps } from './context.js';

/** GET /api/saude: 200 quando o banco responde a um `SELECT 1`; senão 503. */
export function registerHealthRoutes(api: ApiRouter, deps: RouteDeps): void {
  api.get('/saude', async (c) => {
    try {
      await deps.pool.query('SELECT 1');
    } catch (error) {
      logError(deps.log, c.get('requestId'), error);
      throw new ApiError('servico_indisponivel');
    }
    const body: HealthResponse = { status: 'ok' };
    return c.json(body);
  });
}
