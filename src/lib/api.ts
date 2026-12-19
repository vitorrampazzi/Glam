import type { ApiErrorCode } from '../types';

/*
 * Cliente da API da Glam (/api). Toda chamada ao servidor passa por aqui:
 * JSON, cookie de sessão do próprio site, tempo limite e erros padronizados.
 */

/** Código de erro da API, mais o 'sem_conexao' do próprio front (rede fora ou tempo esgotado). */
export type ApiErrorCodigo = ApiErrorCode | 'sem_conexao';

export const SEM_CONEXAO_MENSAGEM = 'Não foi possível conectar. Confira sua internet e tente de novo.';
const INDISPONIVEL_MENSAGEM = 'O serviço está indisponível agora. Tente de novo em instantes.';
const ERRO_INTERNO_MENSAGEM = 'Algo deu errado. Tente de novo em instantes.';

/** Tempo máximo de espera por uma resposta da API. */
export const API_TIMEOUT_MS = 15000;

const CODIGOS: Record<ApiErrorCode, true> = {
  dados_invalidos: true,
  nao_autenticado: true,
  credenciais_invalidas: true,
  senha_incorreta: true,
  origem_invalida: true,
  nao_encontrado: true,
  email_em_uso: true,
  horario_ocupado: true,
  limite_agendamentos: true,
  agendamento_passado: true,
  ja_cancelado: true,
  corpo_grande: true,
  tipo_nao_suportado: true,
  muitas_tentativas: true,
  servico_indisponivel: true,
  erro_interno: true,
};

const ehCodigo = (valor: unknown): valor is ApiErrorCode => typeof valor === 'string' && Object.hasOwn(CODIGOS, valor);

interface ApiErrorDados {
  status: number;
  codigo: ApiErrorCodigo;
  mensagem: string;
  campos?: Record<string, string>;
  retryAfter?: number | null;
}

/** Erro de uma chamada à API, com a mensagem pronta para mostrar na tela. */
export class ApiError extends Error {
  /** Status HTTP; 0 quando não houve resposta. */
  readonly status: number;
  readonly codigo: ApiErrorCodigo;
  readonly mensagem: string;
  /** Erros por campo (nome do campo para mensagem); vazio quando a API não mandou. */
  readonly campos: Record<string, string>;
  /** Segundos de espera pedidos pelo cabeçalho Retry-After, ou null. */
  readonly retryAfter: number | null;

  constructor({ status, codigo, mensagem, campos = {}, retryAfter = null }: ApiErrorDados) {
    super(mensagem);
    this.name = 'ApiError';
    this.status = status;
    this.codigo = codigo;
    this.mensagem = mensagem;
    this.campos = campos;
    this.retryAfter = retryAfter;
  }
}

/** Quem faz a requisição de fato. Os testes trocam por uma API falsa. */
export type ApiTransport = (url: string, init: RequestInit) => Promise<Response>;

// Lê o fetch global na hora de cada chamada (os testes da ViaCEP trocam o fetch global).
const transportePadrao: ApiTransport = (url, init) => fetch(url, init);

let transporte: ApiTransport = transportePadrao;

/** Troca o transporte das chamadas; null volta ao fetch do navegador. */
export function setApiTransport(novo: ApiTransport | null): void {
  transporte = novo ?? transportePadrao;
}

const ouvintesSessaoExpirada = new Set<() => void>();

/** Avisa quando a API responde que a sessão não vale mais. Devolve a função que desliga o aviso. */
export function onSessionExpired(ouvinte: () => void): () => void {
  const registro = () => ouvinte();
  ouvintesSessaoExpirada.add(registro);
  return () => {
    ouvintesSessaoExpirada.delete(registro);
  };
}

const SEM_JSON = Symbol('sem-json');

function lerJson(texto: string): unknown {
  if (texto === '') return SEM_JSON;
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return SEM_JSON;
  }
}

function lerRetryAfter(valor: string | null): number | null {
  const texto = valor?.trim() ?? '';
  return /^\d+$/.test(texto) ? Number(texto) : null;
}

function lerCampos(campos: unknown): Record<string, string> {
  if (typeof campos !== 'object' || campos === null || Array.isArray(campos)) return {};
  return Object.fromEntries(Object.entries(campos).filter((par): par is [string, string] => typeof par[1] === 'string'));
}

/** Monta o erro a partir da resposta: corpo ApiErrorBody quando houver, senão pelo status. */
function erroDaResposta(resposta: Response, dados: unknown): ApiError {
  const retryAfter = lerRetryAfter(resposta.headers.get('Retry-After'));
  const erro = typeof dados === 'object' && dados !== null ? (dados as { erro?: unknown }).erro : undefined;
  if (typeof erro === 'object' && erro !== null) {
    const { codigo, mensagem, campos } = erro as { codigo?: unknown; mensagem?: unknown; campos?: unknown };
    if (ehCodigo(codigo) && typeof mensagem === 'string') {
      return new ApiError({ status: resposta.status, codigo, mensagem, campos: lerCampos(campos), retryAfter });
    }
  }
  // Resposta sem o corpo de erro da API (proxy ou plataforma fora do ar).
  return resposta.status >= 500
    ? new ApiError({ status: resposta.status, codigo: 'servico_indisponivel', mensagem: INDISPONIVEL_MENSAGEM, retryAfter })
    : new ApiError({ status: resposta.status, codigo: 'erro_interno', mensagem: ERRO_INTERNO_MENSAGEM, retryAfter });
}

/**
 * Chama a API em /api + path. Devolve o JSON da resposta (undefined no 204).
 * Lança ApiError em qualquer falha: sem conexão, tempo esgotado ou resposta de erro.
 */
export async function apiRequest<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const init: RequestInit = { method, credentials: 'same-origin', headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), API_TIMEOUT_MS);
  init.signal = controle.signal;

  let resposta: Response;
  let texto: string;
  try {
    resposta = await transporte(`/api${path}`, init);
    texto = await resposta.text();
  } catch {
    throw new ApiError({ status: 0, codigo: 'sem_conexao', mensagem: SEM_CONEXAO_MENSAGEM });
  } finally {
    clearTimeout(limite);
  }

  const dados = lerJson(texto);
  if (resposta.ok && resposta.status === 204) return undefined as T;
  if (resposta.ok && dados !== SEM_JSON) return dados as T;

  const erro = erroDaResposta(resposta, dados);
  if (erro.status === 401 && erro.codigo === 'nao_autenticado') {
    for (const ouvinte of [...ouvintesSessaoExpirada]) ouvinte();
  }
  throw erro;
}
