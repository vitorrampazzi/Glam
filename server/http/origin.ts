/** Métodos que não mudam estado. Todo o resto passa pela conferência de origem (D9). */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * D9: em método que muda estado, `Origin` precisa ser igual (comparação
 * exata) à origem da própria requisição e `Sec-Fetch-Site`, quando vier,
 * precisa ser `same-origin`.
 */
export function isAllowedOrigin(method: string, requestUrl: string, headers: Headers): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;
  const origin = headers.get('origin');
  if (origin === null || origin !== new URL(requestUrl).origin) return false;
  const site = headers.get('sec-fetch-site');
  return site === null || site === 'same-origin';
}
