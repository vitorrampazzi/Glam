import { onlyDigits } from '../lib/validation';

export interface CepResult {
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export class CepError extends Error {
  constructor(
    message: string,
    readonly kind: 'invalido' | 'nao-encontrado' | 'rede',
  ) {
    super(message);
  }
}

/** Busca o endereço de um CEP na API pública ViaCEP. */
export async function lookupCep(cep: string, fetcher: typeof fetch = fetch): Promise<CepResult> {
  const digits = onlyDigits(cep);
  if (digits.length !== 8) throw new CepError('CEP precisa ter 8 dígitos.', 'invalido');
  let response: Response;
  try {
    response = await fetcher(`https://viacep.com.br/ws/${digits}/json/`);
  } catch {
    throw new CepError('Não foi possível consultar o CEP agora. Preencha o endereço manualmente.', 'rede');
  }
  if (!response.ok) throw new CepError('Não foi possível consultar o CEP agora. Preencha o endereço manualmente.', 'rede');
  const data = (await response.json()) as Record<string, unknown>;
  if ('erro' in data) throw new CepError('CEP não encontrado.', 'nao-encontrado');
  const str = (v: unknown): string => (typeof v === 'string' ? v : '');
  return { logradouro: str(data.logradouro), bairro: str(data.bairro), cidade: str(data.localidade), uf: str(data.uf) };
}
