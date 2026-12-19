import { attachDatabasePool } from '@vercel/functions';
import { createApp } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import { createDatabasePool } from '../server/db/pool.js';

/*
 * Entrada da API na Vercel (D1): todas as rotas /api/* chegam aqui pelo
 * rewrite do vercel.json. As variáveis vêm do ambiente da Vercel; o .env não
 * é lido aqui. Configuração inválida: a API responde 503 em tudo e o log cita
 * só os nomes das variáveis.
 */
const config = loadConfig(process.env);
const pool = config.ok ? createDatabasePool(config.config.database) : null;
// Fecha as conexões ociosas antes de a função ser suspensa.
if (pool && config.ok && config.config.vercel) attachDatabasePool(pool.pool);

const app = createApp({ config, pool });

export default app;
