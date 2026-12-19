/** Cabeçalhos de toda resposta da API (D14). */
export const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
} as const;

export const NO_STORE = 'no-store';

/** Só nas respostas 200 do catálogo (não dependem de cookie). */
export const PUBLIC_CATALOG_CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';
