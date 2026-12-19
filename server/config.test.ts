import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { loadConfig, resolveDatabaseConnection, type ConnectionResult, type Env } from './config.js';
import type { LogEntry } from './log.js';

const SENTINEL = 'VALOR-SENTINELA-123';
const SECRET = 's'.repeat(32);
const TIDB: Env = {
  TIDB_HOST: 'gateway01.exemplo.tidbcloud.com',
  TIDB_PORT: '4000',
  TIDB_USER: 'usuario.root',
  TIDB_PASSWORD: `senha-${SENTINEL}`,
  TIDB_DATABASE: 'glam',
};
const REMOTE_TLS = { minVersion: 'TLSv1.2', rejectUnauthorized: true, verifyIdentity: true };
const CA = '-----BEGIN CERTIFICATE-----\nMIIBexemplo\n-----END CERTIFICATE-----\n';

function connection(result: ConnectionResult) {
  if (!result.ok) throw new Error(`esperava conexão, veio problema em ${result.problemas.join(', ')}`);
  return result.conexao;
}

describe('conexão do banco (D5)', () => {
  it('lê DATABASE_URL com usuário e senha codificados, porta e banco; parâmetros da URL não mudam nada', () => {
    const conexao = connection(
      resolveDatabaseConnection({ DATABASE_URL: 'mysql://u%40x:s%40nha%3A1@db.exemplo.com:4000/glam?sslaccept=strict' }),
    );
    expect(conexao).toEqual({
      host: 'db.exemplo.com',
      port: 4000,
      user: 'u@x',
      password: 's@nha:1',
      database: 'glam',
      ssl: REMOTE_TLS,
    });
  });

  it('?ssl=false num host remoto não desliga o TLS', () => {
    const conexao = connection(resolveDatabaseConnection({ DATABASE_URL: 'mysql://u:p@db.exemplo.com/glam?ssl=false' }));
    expect(conexao.ssl).toEqual(REMOTE_TLS);
    expect(conexao.port).toBe(3306);
  });

  it('127.0.0.1, localhost e [::1] ficam sem TLS; [::1] perde os colchetes', () => {
    for (const [url, host] of [
      ['mysql://root@127.0.0.1:3307/glam', '127.0.0.1'],
      ['mysql://root@localhost:3307/glam', 'localhost'],
      ['mysql://root@LOCALHOST:3307/glam', 'localhost'],
      ['mysql://root@[::1]:3307/glam', '::1'],
    ] as const) {
      const conexao = connection(resolveDatabaseConnection({ DATABASE_URL: url }));
      expect(conexao.host).toBe(host);
      expect(conexao.ssl).toBeNull();
    }
  });

  it('host que só parece loopback recebe TLS', () => {
    for (const url of ['mysql://u@127.0.0.1.exemplo.com/glam', 'mysql://u@localhost.exemplo.com/glam', 'mysql://u@127.0.0.2/glam']) {
      expect(connection(resolveDatabaseConnection({ DATABASE_URL: url })).ssl).toEqual(REMOTE_TLS);
    }
  });

  it('DATABASE_CA_CERT vai para ssl.ca; valor que não é certificado PEM é problema', () => {
    const conexao = connection(resolveDatabaseConnection({ DATABASE_URL: 'mysql://u:p@db.exemplo.com/glam', DATABASE_CA_CERT: CA }));
    expect(conexao.ssl).toEqual({ ...REMOTE_TLS, ca: CA });
    expect(resolveDatabaseConnection({ DATABASE_URL: 'mysql://u:p@db.exemplo.com/glam', DATABASE_CA_CERT: SENTINEL })).toEqual({
      ok: false,
      problemas: ['DATABASE_CA_CERT'],
    });
  });

  it('sem DATABASE_URL, monta a conexão das cinco TIDB_*, com TLS', () => {
    expect(connection(resolveDatabaseConnection(TIDB))).toEqual({
      host: 'gateway01.exemplo.tidbcloud.com',
      port: 4000,
      user: 'usuario.root',
      password: `senha-${SENTINEL}`,
      database: 'glam',
      ssl: REMOTE_TLS,
    });
  });

  it('TIDB_* incompletas: problema só com o nome que falta e nenhum valor das outras', () => {
    const withoutPassword = Object.fromEntries(Object.entries(TIDB).filter(([name]) => name !== 'TIDB_PASSWORD'));
    const result = resolveDatabaseConnection({ ...withoutPassword, TIDB_USER: SENTINEL });
    expect(result).toEqual({ ok: false, problemas: ['TIDB_PASSWORD'] });
    const json = JSON.stringify(result);
    for (const value of Object.values({ ...withoutPassword, TIDB_USER: SENTINEL })) expect(json).not.toContain(value);
  });

  it('TIDB_PORT fora de 1 a 65535 é problema', () => {
    for (const port of ['0', '65536', 'abc', '40 00']) {
      expect(resolveDatabaseConnection({ ...TIDB, TIDB_PORT: port })).toEqual({ ok: false, problemas: ['TIDB_PORT'] });
    }
  });

  it('DATABASE_URL inválida não cai para TIDB_*', () => {
    for (const url of ['http://u:p@db.exemplo.com/glam', 'mysql://u:p@db.exemplo.com', 'mysql://u:p@db.exemplo.com/', SENTINEL, 'mysql://u:p@db.exemplo.com/a/b']) {
      expect(resolveDatabaseConnection({ ...TIDB, DATABASE_URL: url })).toEqual({ ok: false, problemas: ['DATABASE_URL'] });
    }
  });

  it('DATABASE_URL e TIDB_* juntas: vale DATABASE_URL', () => {
    const conexao = connection(resolveDatabaseConnection({ ...TIDB, DATABASE_URL: 'mysql://root@127.0.0.1:3307/glam' }));
    expect(conexao).toMatchObject({ host: '127.0.0.1', port: 3307, user: 'root', database: 'glam', ssl: null });
  });

  it('preview sem PREVIEW_DATABASE_URL: problema, mesmo com DATABASE_URL e TIDB_*', () => {
    expect(
      resolveDatabaseConnection({ ...TIDB, DATABASE_URL: 'mysql://u:p@db.exemplo.com/glam', VERCEL_ENV: 'preview' }),
    ).toEqual({ ok: false, problemas: ['PREVIEW_DATABASE_URL'] });
  });

  it('preview com PREVIEW_DATABASE_URL: usa só ela, nunca DATABASE_URL', () => {
    const conexao = connection(
      resolveDatabaseConnection({
        ...TIDB,
        DATABASE_URL: 'mysql://producao:p@prod.exemplo.com/glam',
        PREVIEW_DATABASE_URL: 'mysql://previa:p@preview.exemplo.com:4000/glam_preview',
        VERCEL_ENV: 'preview',
      }),
    );
    expect(conexao).toMatchObject({ host: 'preview.exemplo.com', user: 'previa', database: 'glam_preview' });
  });

  it('variável com texto vazio conta como ausente', () => {
    expect(resolveDatabaseConnection({ DATABASE_URL: '', ...TIDB })).toMatchObject({ ok: true });
    expect(resolveDatabaseConnection({ ...TIDB, TIDB_PASSWORD: '' })).toEqual({ ok: false, problemas: ['TIDB_PASSWORD'] });
    expect(resolveDatabaseConnection({ DATABASE_URL: '' })).toEqual({ ok: false, problemas: ['DATABASE_URL'] });
    expect(loadConfig({ DATABASE_URL: 'mysql://root@127.0.0.1:3307/glam', APP_SECRET: '' })).toEqual({
      ok: false,
      problemas: ['APP_SECRET'],
    });
  });
});

describe('configuração da API (D6)', () => {
  it('APP_SECRET ausente ou com 31 caracteres é problema; com 32 vale', () => {
    const env = { DATABASE_URL: 'mysql://root@127.0.0.1:3307/glam' };
    expect(loadConfig(env)).toEqual({ ok: false, problemas: ['APP_SECRET'] });
    expect(loadConfig({ ...env, APP_SECRET: 'x'.repeat(31) })).toEqual({ ok: false, problemas: ['APP_SECRET'] });
    const ok = loadConfig({ ...env, APP_SECRET: SECRET });
    expect(ok).toMatchObject({ ok: true, config: { appSecret: SECRET, vercel: false } });
  });

  it('nada configurado: problemas DATABASE_URL e APP_SECRET', () => {
    expect(loadConfig({})).toEqual({ ok: false, problemas: ['DATABASE_URL', 'APP_SECRET'] });
  });

  it('VERCEL=1 liga o modo Vercel; VERCEL_ENV e NODE_ENV são opcionais', () => {
    const result = loadConfig({ DATABASE_URL: 'mysql://u:p@db.exemplo.com/glam', APP_SECRET: SECRET, VERCEL: '1', VERCEL_ENV: 'production' });
    expect(result).toMatchObject({ ok: true, config: { vercel: true, vercelEnv: 'production', nodeEnv: null } });
    expect(loadConfig({ DATABASE_URL: 'mysql://u:p@db.exemplo.com/glam', APP_SECRET: SECRET, VERCEL: 'true' })).toMatchObject({
      ok: true,
      config: { vercel: false },
    });
  });

  it('valores sentinela nunca aparecem nos problemas nem no log da API', async () => {
    const env: Env = {
      DATABASE_URL: `mysql://${SENTINEL}:${SENTINEL}@db.exemplo.com/${SENTINEL}/x`,
      TIDB_PASSWORD: SENTINEL,
      APP_SECRET: SENTINEL,
      DATABASE_CA_CERT: SENTINEL,
    };
    const config = loadConfig(env);
    expect(config).toEqual({ ok: false, problemas: ['DATABASE_URL', 'APP_SECRET'] });
    const logs: LogEntry[] = [];
    const app = createApp({ config, log: (entry) => logs.push(entry) });
    const response = await app.request('/api/saude');
    expect(response.status).toBe(503);
    const text = JSON.stringify(logs) + JSON.stringify(config) + (await response.text());
    expect(text).not.toContain(SENTINEL);
    expect(logs[0]).toEqual({ tipo: 'erro', origem: 'configuracao', variaveis: ['DATABASE_URL', 'APP_SECRET'] });
  });
});
