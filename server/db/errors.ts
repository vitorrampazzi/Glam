/*
 * Classificação dos erros do mysql2 pelo código, nunca pela mensagem (ela
 * pode conter valores gravados).
 */

function codeOf(error: unknown): { code: unknown; errno: unknown } {
  if (typeof error !== 'object' || error === null) return { code: undefined, errno: undefined };
  const { code, errno } = error as { code?: unknown; errno?: unknown };
  return { code, errno };
}

/** Chave única repetida (1062), como a vaga já reservada. */
export function isDuplicateEntry(error: unknown): boolean {
  const { code, errno } = codeOf(error);
  return code === 'ER_DUP_ENTRY' || errno === 1062;
}

/** Erros de conexão, acesso e disponibilidade do banco: viram 503. */
const UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_SEQUENCE_TIMEOUT',
  'ER_ACCESS_DENIED_ERROR',
  'ER_DBACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_CON_COUNT_ERROR',
  'ER_TOO_MANY_USER_CONNECTIONS',
  'ER_SERVER_SHUTDOWN',
  'HANDSHAKE_NO_SSL_SUPPORT',
  'CERT_HAS_EXPIRED',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'ERR_TLS_CERT_ALTNAME_INVALID',
]);

/** Erros temporários do TiDB (servidor de região ou PD indisponível). */
const UNAVAILABLE_ERRNOS = new Set([9001, 9002, 9005]);

export function isDatabaseUnavailable(error: unknown): boolean {
  const { code, errno } = codeOf(error);
  return (typeof code === 'string' && UNAVAILABLE_CODES.has(code)) || (typeof errno === 'number' && UNAVAILABLE_ERRNOS.has(errno));
}
