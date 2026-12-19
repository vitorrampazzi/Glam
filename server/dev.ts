import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDatabasePool } from './db/pool.js';
import { loadLocalEnvFile } from './env-file.js';

/*
 * API local (D23): `npm run dev:api`, só em 127.0.0.1. O Vite repassa /api
 * para cá. A porta vem de API_PORT (padrão 3001).
 */
loadLocalEnvFile();

const DEFAULT_PORT = 3001;
const portText = process.env.API_PORT?.trim() || String(DEFAULT_PORT);
const port = /^[1-9][0-9]{0,4}$/.test(portText) ? Number(portText) : NaN;

if (!(port >= 1 && port <= 65535)) {
  console.error(JSON.stringify({ tipo: 'erro', origem: 'configuracao', variaveis: ['API_PORT'] }));
  process.exit(1);
}

const config = loadConfig(process.env);
const pool = config.ok ? createDatabasePool(config.config.database) : null;
const app = createApp({ config, pool });

serve({ fetch: app.fetch, hostname: '127.0.0.1', port }, (info) => {
  console.log(`API local em http://127.0.0.1:${info.port}`);
});
