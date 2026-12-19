/**
 * Carrega o `.env` local quando ele existe. Não sobrescreve variável que já
 * está no ambiente. Só o servidor local (server/dev.ts), o migrador e o setup
 * dos testes importam este arquivo; a função da Vercel (api/index.ts) nunca
 * chega nele, então lá as variáveis vêm só do ambiente da Vercel.
 */
export function loadLocalEnvFile(path = '.env'): void {
  try {
    process.loadEnvFile(path);
  } catch (error) {
    if ((error as { code?: unknown }).code !== 'ENOENT') throw error;
  }
}
