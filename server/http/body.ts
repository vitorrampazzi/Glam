import type { z } from 'zod';
import { ApiError, invalidData } from './errors.js';

/** Maior corpo aceito (D9): 16 KiB. */
export const MAX_BODY_BYTES = 16 * 1024;

/** `application/json`, com ou sem parâmetros (`; charset=utf-8`). `application/jsonp` não passa. */
export function isJsonContentType(value: string | null): boolean {
  if (value === null) return false;
  const type = value.split(';', 1)[0] ?? '';
  return type.trim().toLowerCase() === 'application/json';
}

function concat(chunks: readonly Uint8Array[], size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * Confere só os cabeçalhos (D9), em toda requisição: corpo anunciado
 * (`Content-Length` maior que 0 ou `Transfer-Encoding`) precisa ser JSON (415)
 * e o tamanho declarado no máximo 16 KiB (413).
 */
export function checkBodyHeaders(headers: Headers): void {
  const declaredText = headers.get('content-length');
  const declared = declaredText === null ? null : Number(declaredText);
  const announcesBody = headers.has('transfer-encoding') || (declared !== null && declared > 0);
  if (announcesBody && !isJsonContentType(headers.get('content-type'))) throw new ApiError('tipo_nao_suportado');
  if (declared !== null && declared > MAX_BODY_BYTES) throw new ApiError('corpo_grande');
}

/**
 * Lê o corpo da requisição (D9), contando os bytes de verdade mesmo sem
 * `Content-Length`. Devolve null quando não há corpo. Com corpo, o tipo precisa
 * ser JSON (415) e o tamanho no máximo 16 KiB (413).
 */
export async function readRequestBody(request: Request): Promise<string | null> {
  checkBodyHeaders(request.headers);
  const contentType = request.headers.get('content-type');
  if (request.body === null) return null;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    // Para de ler sem cancelar o fluxo: a resposta 413 ainda precisa sair pela conexão.
    if (size > MAX_BODY_BYTES) throw new ApiError('corpo_grande');
    chunks.push(value);
  }
  if (size === 0) return null;
  if (!isJsonContentType(contentType)) throw new ApiError('tipo_nao_suportado');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(concat(chunks, size));
  } catch {
    throw invalidData();
  }
}

/**
 * JSON do corpo conferido por um esquema estrito. Corpo vazio, JSON malformado
 * ou estrutura errada (campo a mais, tipo errado): 400 sem `campos`.
 */
export function parseJsonBody<T>(raw: string | null, schema: z.ZodType<T>): T {
  if (raw === null) throw invalidData();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw invalidData();
  }
  const result = schema.safeParse(value);
  if (!result.success) throw invalidData();
  return result.data;
}
