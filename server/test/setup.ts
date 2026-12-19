import { afterAll, beforeEach } from 'vitest';
import { cleanDatabase, closeTestPool } from './helpers.js';

// Cada teste começa sem pessoas, sessões, agendamentos nem contadores de limite.
beforeEach(async () => {
  await cleanDatabase();
});

afterAll(async () => {
  await closeTestPool();
});
