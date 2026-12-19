import { isCategoryId } from '../data/categories';
import { PROFESSIONALS } from '../data/professionals';
import type { ApiTransport } from '../lib/api';
import { businessNow, isPastDate, isUpcoming, isValidTimeSlot, isWithinBookingWindow } from '../lib/calendar';
import {
  addressProblems,
  birthDateProblem,
  emailProblem,
  isValidCellphone,
  isValidCPF,
  isValidISODate,
  MAX_LENGTH,
  normalizeEmail,
  onlyDigits,
  passwordProblem,
  textProblem,
} from '../lib/validation';
import type {
  Address,
  ApiErrorBody,
  ApiErrorCode,
  Booking,
  NewBookingInput,
  Professional,
  ServiceLocation,
  SortOption,
  User,
} from '../types';

/*
 * API falsa, em memória, para os testes do front: sem rede e sem banco.
 * Imita o contrato de /api do plano (rotas, status, códigos, mensagens e
 * regras de campo) com as mesmas funções de src/lib. É um "navegador" só:
 * cadastro e login guardam a sessão atual, como o cookie faria.
 * Diferença em relação ao servidor de verdade é defeito.
 */

const ERROS: Record<ApiErrorCode, { status: number; mensagem: string }> = {
  dados_invalidos: { status: 400, mensagem: 'Confira os campos destacados.' },
  nao_autenticado: { status: 401, mensagem: 'Sua sessão expirou. Entre de novo para continuar.' },
  credenciais_invalidas: { status: 401, mensagem: 'E-mail ou senha incorretos.' },
  senha_incorreta: { status: 403, mensagem: 'Senha incorreta.' },
  origem_invalida: { status: 403, mensagem: 'Requisição recusada.' },
  nao_encontrado: { status: 404, mensagem: 'Rota não encontrada.' },
  email_em_uso: { status: 409, mensagem: 'Já existe uma conta com este e-mail.' },
  horario_ocupado: { status: 409, mensagem: 'Esse horário acabou de ser reservado. Escolha outro.' },
  limite_agendamentos: {
    status: 409,
    mensagem: 'Você já tem 20 agendamentos marcados. Cancele um para marcar outro.',
  },
  agendamento_passado: { status: 409, mensagem: 'Não é possível cancelar um agendamento que já passou.' },
  ja_cancelado: { status: 409, mensagem: 'Este agendamento já foi cancelado.' },
  corpo_grande: { status: 413, mensagem: 'Os dados enviados são grandes demais.' },
  tipo_nao_suportado: { status: 415, mensagem: 'Envie os dados em JSON.' },
  muitas_tentativas: { status: 429, mensagem: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.' },
  servico_indisponivel: { status: 503, mensagem: 'O serviço está indisponível agora. Tente de novo em instantes.' },
  erro_interno: { status: 500, mensagem: 'Algo deu errado. Tente de novo em instantes.' },
};

/** Senhas comuns que a API falsa conhece (o servidor usa uma lista de 5.000). */
const SENHAS_COMUNS = new Set(['abc12345', 'senha123', 'password1']);
const SENHA_COMUM_MENSAGEM = 'Essa senha é muito comum. Escolha outra.';
const LIMITE_CORPO_BYTES = 16384;
const MAX_AGENDAMENTOS_FUTUROS = 20;
const ID_PROFISSIONAL = /^[a-z0-9-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Inteiro de 1 a 99 sem zero à esquerda; o teto de 40 vem depois (como no servidor). */
const LIMITE_TEXTO = /^[1-9][0-9]?$/;
const MAX_LIMITE = 40;
const LOCAIS: readonly ServiceLocation[] = ['domicilio', 'estabelecimento'];
const ORDENACOES: readonly SortOption[] = ['relevancia', 'avaliacao', 'menor-preco', 'maior-preco'];
const CHAVES_ENDERECO = ['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'] as const;
const CHAVES_CADASTRO = ['nome', 'sobrenome', 'email', 'celular', 'cpf', 'nascimento', 'senha', 'endereco'] as const;
const CHAVES_AGENDAMENTO = ['professionalId', 'servico', 'data', 'horario', 'local', 'endereco', 'paraQuem'] as const;
const DONO_OUTRA_PESSOA = 'outra-pessoa';

class ErroDaApi extends Error {
  readonly codigo: ApiErrorCode;
  readonly texto: string;
  readonly campos: Record<string, string> | undefined;

  constructor(codigo: ApiErrorCode, texto?: string, campos?: Record<string, string>) {
    super(codigo);
    this.codigo = codigo;
    this.texto = texto ?? ERROS[codigo].mensagem;
    this.campos = campos;
  }
}

const dadosInvalidos = (campos?: Record<string, string>) => new ErroDaApi('dados_invalidos', undefined, campos);

interface Conta {
  usuario: User;
  /** SHA-256 da senha; a senha nunca fica guardada em texto. */
  senhaHash: string;
}

interface AgendamentoGuardado {
  agendamento: Booking;
  donoId: string;
}

interface RespostaUnica {
  method: string;
  path: string;
  status: number;
  body: unknown;
}

export interface ChamadaFalsa {
  method: string;
  /** Caminho pedido, com /api e a query string. */
  path: string;
  /** Corpo enviado (JSON já lido), ou undefined sem corpo. */
  body: unknown;
}

type Corpo = { tipo: 'nenhum' } | { tipo: 'json'; valor: unknown } | { tipo: 'invalido' };

const contas = new Map<string, Conta>();
const agendamentos: AgendamentoGuardado[] = [];
const respostasUnicas: RespostaUnica[] = [];
const calls: ChamadaFalsa[] = [];
let sessao: string | null = null;
let offline = false;
let indisponivel = false;

async function hashSenha(senha: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(senha));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

const semAcento = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function json(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

function respostaDeErro(erro: ErroDaApi): Response {
  const corpo: ApiErrorBody = { erro: { codigo: erro.codigo, mensagem: erro.texto } };
  if (erro.campos) corpo.erro.campos = erro.campos;
  return json(ERROS[erro.codigo].status, corpo);
}

/* Estrutura do corpo: objeto com exatamente as chaves do contrato e os tipos certos (senão 400 sem campos). */

function objeto(valor: unknown, chaves: readonly string[]): Record<string, unknown> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) throw dadosInvalidos();
  const proprias = Object.keys(valor);
  if (proprias.length !== chaves.length || proprias.some((c) => !chaves.includes(c))) throw dadosInvalidos();
  return valor as Record<string, unknown>;
}

function texto(valor: unknown): string {
  if (typeof valor !== 'string') throw dadosInvalidos();
  return valor;
}

function lerEndereco(valor: unknown): Address | null {
  if (valor === null) return null;
  const e = objeto(valor, CHAVES_ENDERECO);
  return {
    cep: texto(e.cep),
    logradouro: texto(e.logradouro),
    numero: texto(e.numero),
    complemento: texto(e.complemento),
    bairro: texto(e.bairro),
    cidade: texto(e.cidade),
    uf: texto(e.uf),
  };
}

/** Endereço como o servidor grava: textos aparados, CEP só com dígitos e UF em maiúsculas. */
function normalizarEndereco(e: Address): Address {
  return {
    cep: onlyDigits(e.cep),
    logradouro: e.logradouro.trim(),
    numero: e.numero.trim(),
    complemento: e.complemento.trim(),
    bairro: e.bairro.trim(),
    cidade: e.cidade.trim(),
    uf: e.uf.trim().toUpperCase(),
  };
}

function exigirJson(corpo: Corpo): unknown {
  if (corpo.tipo !== 'json') throw dadosInvalidos();
  return corpo.valor;
}

function anotar(campos: Record<string, string>, campo: string, problema: string | null): void {
  if (problema) campos[campo] = problema;
}

function contaDaSessao(): Conta {
  const conta = sessao === null ? undefined : contas.get(sessao);
  if (!conta) throw new ErroDaApi('nao_autenticado');
  return conta;
}

function contaPorEmail(email: string): Conta | undefined {
  return [...contas.values()].find((c) => c.usuario.email === email);
}

function profissionalPorId(id: string): Professional {
  const profissional = ID_PROFISSIONAL.test(id) ? PROFESSIONALS.find((p) => p.id === id) : undefined;
  if (!profissional) throw new ErroDaApi('nao_encontrado', 'Profissional não encontrado.');
  return profissional;
}

function agendamentoDaConta(conta: Conta, id: string): AgendamentoGuardado {
  const item = UUID.test(id)
    ? agendamentos.find((a) => a.agendamento.id === id && a.donoId === conta.usuario.id)
    : undefined;
  if (!item) throw new ErroDaApi('nao_encontrado', 'Agendamento não encontrado.');
  return item;
}

/** Valor único de um parâmetro da query; repetido é 400 sem campos. */
function parametro(params: URLSearchParams, nome: string): string | null {
  const valores = params.getAll(nome);
  if (valores.length > 1) throw dadosInvalidos();
  return valores[0] ?? null;
}

/* Catálogo (D19): filtro, busca sem acento e sem maiúscula, ordenação com empate pela ordem do arquivo, limite. */

function listarProfissionais(params: URLSearchParams): Professional[] {
  const categoria = parametro(params, 'categoria');
  const local = parametro(params, 'local');
  const busca = parametro(params, 'busca');
  const ordenar = parametro(params, 'ordenar') ?? 'relevancia';
  const limite = parametro(params, 'limite');
  if (categoria !== null && !isCategoryId(categoria)) throw dadosInvalidos();
  if (local !== null && !LOCAIS.some((l) => l === local)) throw dadosInvalidos();
  if (busca !== null && textProblem(busca, MAX_LENGTH.busca) !== null) throw dadosInvalidos();
  if (!ORDENACOES.some((o) => o === ordenar)) throw dadosInvalidos();
  if (limite !== null && !(LIMITE_TEXTO.test(limite) && Number(limite) <= MAX_LIMITE)) throw dadosInvalidos();
  const termo = semAcento(busca?.trim() ?? '');
  const lista = PROFESSIONALS.filter(
    (p) =>
      (categoria === null || p.categoria === categoria) &&
      (local === null || p.locais.some((l) => l === local)) &&
      (termo === '' || semAcento(p.nome).includes(termo) || p.servicos.some((s) => semAcento(s).includes(termo))),
  );
  // Array.prototype.sort é estável: no empate fica a ordem do arquivo.
  if (ordenar === 'avaliacao') lista.sort((a, b) => b.avaliacao - a.avaliacao);
  if (ordenar === 'menor-preco') lista.sort((a, b) => a.precoMedio - b.precoMedio);
  if (ordenar === 'maior-preco') lista.sort((a, b) => b.precoMedio - a.precoMedio);
  return limite === null ? lista : lista.slice(0, Number(limite));
}

function horariosOcupados(idProfissional: string, params: URLSearchParams): Response {
  contaDaSessao();
  profissionalPorId(idProfissional);
  const datas = params.getAll('data');
  const data = datas.length === 1 ? (datas[0] ?? '') : '';
  if (!isValidISODate(data)) throw dadosInvalidos({ data: 'Escolha o dia.' });
  const horarios = agendamentos
    .filter(
      (a) =>
        a.agendamento.status === 'confirmado' &&
        a.agendamento.professionalId === idProfissional &&
        a.agendamento.data === data,
    )
    .map((a) => a.agendamento.horario)
    .sort();
  return json(200, { horarios });
}

/* Conta e sessão. */

async function cadastrar(corpo: Corpo): Promise<Response> {
  const e = objeto(exigirJson(corpo), CHAVES_CADASTRO);
  const nome = texto(e.nome);
  const sobrenome = texto(e.sobrenome);
  const email = texto(e.email);
  const celular = texto(e.celular);
  const cpf = texto(e.cpf);
  const nascimento = texto(e.nascimento);
  const senha = texto(e.senha);
  const endereco = lerEndereco(e.endereco);
  const agora = new Date();

  const campos: Record<string, string> = {};
  anotar(campos, 'nome', textProblem(nome, MAX_LENGTH.nome, 'Informe o nome.'));
  anotar(campos, 'sobrenome', textProblem(sobrenome, MAX_LENGTH.sobrenome, 'Informe o sobrenome.'));
  anotar(campos, 'email', emailProblem(email));
  anotar(campos, 'celular', isValidCellphone(celular) ? null : 'Informe um celular válido com DDD.');
  anotar(campos, 'cpf', isValidCPF(cpf) ? null : 'CPF inválido.');
  anotar(campos, 'nascimento', birthDateProblem(nascimento, businessNow(agora).date));
  anotar(campos, 'senha', passwordProblem(senha) ?? (SENHAS_COMUNS.has(senha.toLowerCase()) ? SENHA_COMUM_MENSAGEM : null));
  if (endereco) Object.assign(campos, addressProblems(endereco));
  if (Object.keys(campos).length > 0) throw dadosInvalidos(campos);

  if (contaPorEmail(normalizeEmail(email))) throw new ErroDaApi('email_em_uso');
  const usuario: User = {
    id: crypto.randomUUID(),
    nome: nome.trim(),
    sobrenome: sobrenome.trim(),
    email: normalizeEmail(email),
    celular: onlyDigits(celular),
    nascimento,
    endereco: endereco ? normalizarEndereco(endereco) : null,
    criadoEm: agora.toISOString(),
  };
  contas.set(usuario.id, { usuario, senhaHash: await hashSenha(senha) });
  sessao = usuario.id;
  return json(201, { usuario });
}

async function entrar(corpo: Corpo): Promise<Response> {
  const e = objeto(exigirJson(corpo), ['email', 'senha']);
  const email = texto(e.email);
  const senha = texto(e.senha);
  const campos: Record<string, string> = {};
  anotar(campos, 'email', emailProblem(email));
  anotar(campos, 'senha', senha === '' ? 'Informe a senha.' : null);
  if (Object.keys(campos).length > 0) throw dadosInvalidos(campos);

  const conta = contaPorEmail(normalizeEmail(email));
  if (!conta || conta.senhaHash !== (await hashSenha(senha))) throw new ErroDaApi('credenciais_invalidas');
  sessao = conta.usuario.id;
  return json(200, { usuario: conta.usuario });
}

async function excluirConta(corpo: Corpo): Promise<Response> {
  const conta = contaDaSessao();
  const senha = texto(objeto(exigirJson(corpo), ['senha']).senha);
  if (senha === '') throw dadosInvalidos({ senha: 'Informe a senha.' });
  if (conta.senhaHash !== (await hashSenha(senha))) throw new ErroDaApi('senha_incorreta');

  const id = conta.usuario.id;
  contas.delete(id);
  for (let i = agendamentos.length - 1; i >= 0; i--) {
    if (agendamentos[i]?.donoId === id) agendamentos.splice(i, 1);
  }
  sessao = null;
  return new Response(null, { status: 204 });
}

/* Agendamentos (D12). */

function criarAgendamento(corpo: Corpo): Response {
  const conta = contaDaSessao();
  const e = objeto(exigirJson(corpo), CHAVES_AGENDAMENTO);
  const professionalId = texto(e.professionalId);
  const servico = texto(e.servico);
  const data = texto(e.data);
  const horario = texto(e.horario);
  const local = texto(e.local);
  const endereco = lerEndereco(e.endereco);
  const paraQuem = texto(e.paraQuem);

  const profissional = profissionalPorId(professionalId);
  // No estabelecimento não há endereço de atendimento: erro de estrutura, antes dos campos.
  if (local === 'estabelecimento' && endereco !== null) throw dadosInvalidos();
  const agora = new Date();
  const campos: Record<string, string> = {};
  anotar(campos, 'servico', profissional.servicos.includes(servico) ? null : 'Escolha um serviço deste profissional.');
  const localValido = profissional.locais.find((l) => l === local);
  anotar(campos, 'local', localValido ? null : 'Este profissional não atende nesse local.');
  if (local === 'domicilio') {
    if (endereco === null) campos.endereco = 'Informe o endereço do atendimento.';
    else Object.assign(campos, addressProblems(endereco));
  }
  if (!isValidISODate(data)) campos.data = 'Escolha o dia.';
  else if (isPastDate(data, agora)) campos.data = 'Escolha um dia que ainda não passou.';
  else if (!isWithinBookingWindow(data, agora)) campos.data = 'Escolha um dia nos próximos 180 dias.';
  if (!isValidTimeSlot(horario)) campos.horario = 'Escolha um horário da lista.';
  else if (!campos.data && !isUpcoming(data, horario, agora)) campos.horario = 'Esse horário já passou. Escolha outro.';
  anotar(
    campos,
    'paraQuem',
    textProblem(paraQuem, MAX_LENGTH.paraQuem, 'Informe o nome de quem vai receber o atendimento.'),
  );
  if (!localValido || Object.keys(campos).length > 0) throw dadosInvalidos(campos);

  const futuros = agendamentos.filter(
    (a) =>
      a.donoId === conta.usuario.id &&
      a.agendamento.status === 'confirmado' &&
      isUpcoming(a.agendamento.data, a.agendamento.horario, agora),
  );
  if (futuros.length >= MAX_AGENDAMENTOS_FUTUROS) throw new ErroDaApi('limite_agendamentos');
  const ocupado = agendamentos.some(
    (a) =>
      a.agendamento.status === 'confirmado' &&
      a.agendamento.professionalId === professionalId &&
      a.agendamento.data === data &&
      a.agendamento.horario === horario,
  );
  if (ocupado) throw new ErroDaApi('horario_ocupado');

  const agendamento: Booking = {
    id: crypto.randomUUID(),
    professionalId,
    professionalNome: profissional.nome,
    servico,
    data,
    horario,
    local: localValido,
    endereco: endereco ? normalizarEndereco(endereco) : null,
    paraQuem: paraQuem.trim(),
    status: 'confirmado',
    criadoEm: agora.toISOString(),
  };
  agendamentos.push({ agendamento, donoId: conta.usuario.id });
  return json(201, { agendamento });
}

function listarAgendamentos(): Response {
  const conta = contaDaSessao();
  const chave = (b: Booking) => [b.data, b.horario, b.criadoEm, b.id].join(' ');
  const lista = agendamentos
    .filter((a) => a.donoId === conta.usuario.id)
    .map((a) => a.agendamento)
    .sort((a, b) => (chave(a) < chave(b) ? -1 : chave(a) > chave(b) ? 1 : 0))
    .slice(0, 500);
  return json(200, { agendamentos: lista });
}

function cancelarAgendamento(id: string): Response {
  const item = agendamentoDaConta(contaDaSessao(), id);
  if (item.agendamento.status === 'cancelado') throw new ErroDaApi('ja_cancelado');
  if (!isUpcoming(item.agendamento.data, item.agendamento.horario, new Date())) {
    throw new ErroDaApi('agendamento_passado');
  }
  item.agendamento = { ...item.agendamento, status: 'cancelado' };
  return json(200, { agendamento: item.agendamento });
}

/** Encaminha a chamada para a rota do contrato; rota ou método desconhecido dá 404. */
async function atender(metodo: string, partes: readonly string[], params: URLSearchParams, corpo: Corpo): Promise<Response> {
  const [recurso, id = '', sub] = partes;
  const n = partes.length;
  if (recurso === 'saude' && n === 1 && metodo === 'GET') return json(200, { status: 'ok' });
  if (recurso === 'profissionais') {
    if (n === 1 && metodo === 'GET') return json(200, { profissionais: listarProfissionais(params) });
    if (n === 2 && metodo === 'GET') return json(200, { profissional: profissionalPorId(id) });
    if (n === 3 && sub === 'horarios-ocupados' && metodo === 'GET') return horariosOcupados(id, params);
  }
  if (recurso === 'contas') {
    if (n === 1 && metodo === 'POST') return cadastrar(corpo);
    if (n === 2 && id === 'eu' && metodo === 'DELETE') return excluirConta(corpo);
  }
  if (recurso === 'sessao' && n === 1) {
    if (metodo === 'GET') {
      const conta = sessao === null ? undefined : contas.get(sessao);
      return json(200, { usuario: conta?.usuario ?? null });
    }
    if (metodo === 'POST') return entrar(corpo);
    if (metodo === 'DELETE') {
      sessao = null;
      return new Response(null, { status: 204 });
    }
  }
  if (recurso === 'agendamentos') {
    if (n === 1 && metodo === 'GET') return listarAgendamentos();
    if (n === 1 && metodo === 'POST') return criarAgendamento(corpo);
    if (n === 2 && metodo === 'GET') return json(200, { agendamento: agendamentoDaConta(contaDaSessao(), id).agendamento });
    if (n === 3 && sub === 'cancelamento' && metodo === 'POST') return cancelarAgendamento(id);
  }
  throw new ErroDaApi('nao_encontrado');
}

/** Lê o corpo como o servidor: só JSON (415), até 16 KiB (413). */
function lerCorpo(init: RequestInit): Corpo {
  if (init.body === undefined || init.body === null) return { tipo: 'nenhum' };
  if (typeof init.body !== 'string') throw new ErroDaApi('tipo_nao_suportado');
  const tipo = new Headers(init.headers).get('Content-Type') ?? '';
  if (!/^application\/json\s*(;|$)/i.test(tipo)) throw new ErroDaApi('tipo_nao_suportado');
  if (new TextEncoder().encode(init.body).length > LIMITE_CORPO_BYTES) throw new ErroDaApi('corpo_grande');
  try {
    return { tipo: 'json', valor: JSON.parse(init.body) as unknown };
  } catch {
    return { tipo: 'invalido' };
  }
}

function tentarJson(texto: string): unknown {
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return texto;
  }
}

function tirarRespostaUnica(metodo: string, url: URL): Response | null {
  const indice = respostasUnicas.findIndex(
    (r) => r.method === metodo && r.path === (r.path.includes('?') ? url.pathname + url.search : url.pathname),
  );
  if (indice === -1) return null;
  const [resposta] = respostasUnicas.splice(indice, 1);
  if (!resposta) return null;
  return resposta.body === undefined ? new Response(null, { status: resposta.status }) : json(resposta.status, resposta.body);
}

const transport: ApiTransport = async (url, init) => {
  const endereco = new URL(url, 'http://localhost');
  const metodo = (init.method ?? 'GET').toUpperCase();
  const bruto = typeof init.body === 'string' ? init.body : undefined;
  calls.push({ method: metodo, path: endereco.pathname + endereco.search, body: bruto === undefined ? undefined : tentarJson(bruto) });

  // A resposta chega numa tarefa seguinte, como na rede de verdade.
  await new Promise((resolve) => setTimeout(resolve, 0));
  if (offline) throw new TypeError('Failed to fetch');
  const unica = tirarRespostaUnica(metodo, endereco);
  if (unica) return unica;

  try {
    if (indisponivel) throw new ErroDaApi('servico_indisponivel');
    const corpo = lerCorpo(init);
    if (!endereco.pathname.startsWith('/api/')) throw new ErroDaApi('nao_encontrado');
    const partes = endereco.pathname.slice('/api/'.length).split('/').map(decodeURIComponent);
    return await atender(metodo, partes, endereco.searchParams, corpo);
  } catch (err) {
    if (err instanceof ErroDaApi) return respostaDeErro(err);
    if (err instanceof URIError) return respostaDeErro(new ErroDaApi('nao_encontrado'));
    console.error('Defeito na API falsa dos testes:', err);
    return respostaDeErro(new ErroDaApi('erro_interno'));
  }
};

export const fakeApi = {
  transport,

  /** Sem usuários, sem sessão, sem agendamentos, sem respostas forçadas e online. */
  reset(): void {
    contas.clear();
    agendamentos.length = 0;
    respostasUnicas.length = 0;
    calls.length = 0;
    sessao = null;
    offline = false;
    indisponivel = false;
  },

  /** O transporte rejeita como o fetch sem rede. */
  setOffline(ligado: boolean): void {
    offline = ligado;
  },

  /** Toda rota responde 503 servico_indisponivel. */
  setUnavailable(ligado: boolean): void {
    indisponivel = ligado;
  },

  /** A sessão atual deixa de valer (como um cookie vencido). */
  expireSession(): void {
    sessao = null;
  },

  /** A próxima chamada com esse método e caminho (com /api; com ? compara também a query) recebe esta resposta. */
  respondOnce(method: string, path: string, status: number, body?: unknown): void {
    respostasUnicas.push({ method: method.toUpperCase(), path, status, body });
  },

  /** Agendamento confirmado de outra pessoa (ocupa o horário e não aparece para a conta logada). */
  addBookingForOtherUser(input: NewBookingInput): Booking {
    const profissional = PROFESSIONALS.find((p) => p.id === input.professionalId);
    if (!profissional) throw new Error(`Profissional ${input.professionalId} não existe nos dados de demonstração.`);
    const agendamento: Booking = {
      id: crypto.randomUUID(),
      professionalId: input.professionalId,
      professionalNome: profissional.nome,
      servico: input.servico,
      data: input.data,
      horario: input.horario,
      local: input.local,
      endereco: input.endereco ? normalizarEndereco(input.endereco) : null,
      paraQuem: input.paraQuem.trim(),
      status: 'confirmado',
      criadoEm: new Date().toISOString(),
    };
    agendamentos.push({ agendamento, donoId: DONO_OUTRA_PESSOA });
    return { ...agendamento };
  },

  /** Toda chamada recebida, em ordem. */
  calls,
};
