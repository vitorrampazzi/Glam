import { createHmac } from 'node:crypto';

/** Limite de tentativas em janela fixa (D10). */
export interface RateLimitRule {
  acao: string;
  maximo: number;
  janelaSegundos: number;
}

export const RATE_LIMITS = {
  /** Toda tentativa de login, por IP. */
  login: { acao: 'login', maximo: 30, janelaSegundos: 15 * 60 },
  /** Login falho por e-mail e IP: bloqueia quando a contagem chega ao máximo. */
  loginFalhoEmailIp: { acao: 'login-falho-email-ip', maximo: 5, janelaSegundos: 15 * 60 },
  /** Login falho por e-mail, de qualquer IP. */
  loginFalhoEmail: { acao: 'login-falho-email', maximo: 50, janelaSegundos: 60 * 60 },
  /** Todo cadastro, por IP. */
  cadastro: { acao: 'cadastro', maximo: 10, janelaSegundos: 60 * 60 },
  /** Toda tentativa de excluir a conta, por usuário. */
  excluirConta: { acao: 'excluir-conta', maximo: 5, janelaSegundos: 15 * 60 },
  /** Todo pedido de agendamento, por usuário. */
  criarAgendamento: { acao: 'criar-agendamento', maximo: 30, janelaSegundos: 60 * 60 },
  /** Todo cancelamento, por usuário. */
  cancelarAgendamento: { acao: 'cancelar-agendamento', maximo: 60, janelaSegundos: 60 * 60 },
} as const satisfies Record<string, RateLimitRule>;

export interface RateLimitWindow {
  /** floor(epoch em segundos / duração). */
  indice: number;
  /** Fim da janela, quando a linha pode ser apagada. */
  expiraEm: Date;
  /** Segundos inteiros até o fim da janela (pelo menos 1). */
  retryAfter: number;
}

export function rateLimitWindow(rule: RateLimitRule, now: Date): RateLimitWindow {
  const durationMs = rule.janelaSegundos * 1000;
  const indice = Math.floor(now.getTime() / durationMs);
  const endMs = (indice + 1) * durationMs;
  return {
    indice,
    expiraEm: new Date(endMs),
    retryAfter: Math.max(1, Math.ceil((endMs - now.getTime()) / 1000)),
  };
}

/**
 * Sujeito do limite. Cada parte é codificada (`|` vira `%7C`), então e-mail e
 * IP juntos nunca se confundem com outra combinação.
 */
export function rateLimitSubject(...parts: string[]): string {
  return parts.map((p) => encodeURIComponent(p)).join('|');
}

/** Chave da linha: HMAC-SHA256(APP_SECRET, `acao|sujeito|janela`) em hexadecimal. */
export function rateLimitKey(secret: string, rule: RateLimitRule, subject: string, indice: number): string {
  return createHmac('sha256', secret).update(`${rule.acao}|${subject}|${indice}`, 'utf8').digest('hex');
}
