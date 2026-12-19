/*
 * Log em JSON, uma linha por evento (D13). Quem chama monta a entrada só com
 * dados permitidos: nunca senha, hash, token, cookie, CPF, e-mail, IP, corpo,
 * query string, URL de conexão nem mensagem do banco.
 */

export type LogValue = string | number | boolean | null | readonly string[];
export type LogEntry = Readonly<Record<string, LogValue>>;
export type Logger = (entry: LogEntry) => void;

/** Saída padrão: stdout, ou stderr para `tipo: "erro"` (a Vercel marca como erro). */
export const writeLog: Logger = (entry) => {
  const line = JSON.stringify(entry);
  if (entry.tipo === 'erro') console.error(line);
  else console.log(line);
};

/** Nome e código de um erro qualquer, sem a mensagem (ela pode conter valores). */
export function describeError(error: unknown): { nome: string; codigo: string | null } {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    return { nome: error.name, codigo: typeof code === 'string' || typeof code === 'number' ? String(code) : null };
  }
  return { nome: typeof error, codigo: null };
}

/** Linha de erro inesperado (D13): só nome, código e o id da requisição. */
export function logError(log: Logger, id: string | null, error: unknown): void {
  const { nome, codigo } = describeError(error);
  log({ tipo: 'erro', nome, codigo, id });
}
