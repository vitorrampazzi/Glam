import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiErrorBody, ApiErrorCode } from '../../src/types.js';

/** Mensagens da tabela "Mensagens" do plano, prontas para a tela. */
export const ERROR_MESSAGES = {
  dados_invalidos: 'Confira os campos destacados.',
  nao_autenticado: 'Sua sessão expirou. Entre de novo para continuar.',
  credenciais_invalidas: 'E-mail ou senha incorretos.',
  senha_incorreta: 'Senha incorreta.',
  origem_invalida: 'Requisição recusada.',
  nao_encontrado: 'Rota não encontrada.',
  email_em_uso: 'Já existe uma conta com este e-mail.',
  horario_ocupado: 'Esse horário acabou de ser reservado. Escolha outro.',
  limite_agendamentos: 'Você já tem 20 agendamentos marcados. Cancele um para marcar outro.',
  agendamento_passado: 'Não é possível cancelar um agendamento que já passou.',
  ja_cancelado: 'Este agendamento já foi cancelado.',
  corpo_grande: 'Os dados enviados são grandes demais.',
  tipo_nao_suportado: 'Envie os dados em JSON.',
  muitas_tentativas: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  servico_indisponivel: 'O serviço está indisponível agora. Tente de novo em instantes.',
  erro_interno: 'Algo deu errado. Tente de novo em instantes.',
} as const satisfies Record<ApiErrorCode, string>;

export const ERROR_STATUS = {
  dados_invalidos: 400,
  nao_autenticado: 401,
  credenciais_invalidas: 401,
  senha_incorreta: 403,
  origem_invalida: 403,
  nao_encontrado: 404,
  email_em_uso: 409,
  horario_ocupado: 409,
  limite_agendamentos: 409,
  agendamento_passado: 409,
  ja_cancelado: 409,
  corpo_grande: 413,
  tipo_nao_suportado: 415,
  muitas_tentativas: 429,
  servico_indisponivel: 503,
  erro_interno: 500,
} as const satisfies Record<ApiErrorCode, ContentfulStatusCode>;

/** As três mensagens de `nao_encontrado`. */
export const NOT_FOUND_MESSAGES = {
  rota: 'Rota não encontrada.',
  profissional: 'Profissional não encontrado.',
  agendamento: 'Agendamento não encontrado.',
} as const;

export type FieldErrors = Record<string, string>;

/** Erro previsto da API: vira a resposta `{ erro: { codigo, mensagem, campos? } }`. */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly mensagem: string;
  constructor(
    readonly codigo: ApiErrorCode,
    options: { mensagem?: string; campos?: FieldErrors; retryAfter?: number } = {},
  ) {
    super(codigo);
    this.mensagem = options.mensagem ?? ERROR_MESSAGES[codigo];
    this.campos = options.campos;
    this.retryAfter = options.retryAfter;
  }
  readonly campos: FieldErrors | undefined;
  /** Segundos para o cabeçalho Retry-After (só no 429). */
  readonly retryAfter: number | undefined;
}

export const invalidData = (campos?: FieldErrors): ApiError =>
  new ApiError('dados_invalidos', campos && Object.keys(campos).length > 0 ? { campos } : {});

export const notFound = (what: keyof typeof NOT_FOUND_MESSAGES): ApiError =>
  new ApiError('nao_encontrado', { mensagem: NOT_FOUND_MESSAGES[what] });

export function errorBody(error: ApiError): ApiErrorBody {
  return {
    erro: {
      codigo: error.codigo,
      mensagem: error.mensagem,
      ...(error.campos ? { campos: error.campos } : {}),
    },
  };
}

export function errorResponse(c: Context, error: ApiError): Response {
  if (error.retryAfter !== undefined) c.header('Retry-After', String(error.retryAfter));
  return c.json(errorBody(error), ERROR_STATUS[error.codigo]);
}
