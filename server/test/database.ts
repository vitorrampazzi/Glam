import { isLoopbackHost, parseDatabaseUrl, type DatabaseConnection } from '../config.js';

/** Sufixo obrigatório do nome do banco de teste: os testes apagam e recriam esse banco. */
export const TEST_DATABASE_SUFFIX = '_teste';

/**
 * Conexão do banco de teste a partir de TEST_DATABASE_URL. Recusa (com
 * mensagem clara e sem o valor da variável) quando ela falta, quando o host
 * não é loopback ou quando o nome do banco não termina em `_teste`.
 */
export function testDatabaseConnection(url: string | undefined): DatabaseConnection {
  if (url === undefined || url.trim() === '') {
    throw new Error('TEST_DATABASE_URL ausente. Exemplo: mysql://root@127.0.0.1:3307/glam_teste');
  }
  const parsed = parseDatabaseUrl(url.trim());
  if (!parsed) throw new Error('TEST_DATABASE_URL inválida. Formato: mysql://usuario@127.0.0.1:porta/nome_teste');
  if (!isLoopbackHost(parsed.host)) {
    throw new Error('TEST_DATABASE_URL precisa apontar para 127.0.0.1, localhost ou ::1. Os testes apagam o banco.');
  }
  if (!parsed.database.endsWith(TEST_DATABASE_SUFFIX)) {
    throw new Error(`O nome do banco de TEST_DATABASE_URL precisa terminar em ${TEST_DATABASE_SUFFIX}. Os testes apagam o banco.`);
  }
  return { ...parsed, ssl: null };
}
