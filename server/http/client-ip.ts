/** Sujeito dos limites por IP quando a Vercel não informa o IP (todos dividem a mesma conta). */
export const UNKNOWN_CLIENT_IP = 'desconhecido';

/**
 * IP do cliente para os limites de tentativa (D10). Só entra no HMAC da
 * chave, nunca no banco nem no log. Fora da Vercel é sempre o texto fixo
 * `local`: cabeçalho mandado pelo cliente não muda nada. Na Vercel vale só o
 * `x-real-ip`, que a borda da Vercel grava (o mesmo que o `ipAddress()` de
 * @vercel/functions lê). O `x-forwarded-for` não entra: o primeiro item dele
 * pode vir do próprio cliente. Sem `x-real-ip`, o sujeito é `desconhecido`.
 */
export function clientIpFromHeaders(headers: Headers, vercel: boolean): string {
  if (!vercel) return 'local';
  return headers.get('x-real-ip')?.trim() || UNKNOWN_CLIENT_IP;
}
