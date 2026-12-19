export type CategoryId = 'barbeiro' | 'cabeleireiro' | 'manicure' | 'maquiador';

/** Onde o atendimento acontece. */
export type ServiceLocation = 'domicilio' | 'estabelecimento';

export interface Category {
  id: CategoryId;
  /** Singular, ex.: "Barbeiro". */
  label: string;
  /** Plural, ex.: "Barbeiros". */
  plural: string;
  description: string;
}

export interface Professional {
  id: string;
  nome: string;
  categoria: CategoryId;
  locais: ServiceLocation[];
  /** Nota de 0 a 5. */
  avaliacao: number;
  /** Preço médio em reais. */
  precoMedio: number;
  /** Endereço do estabelecimento; null quando só atende em domicílio. */
  endereco: string | null;
  servicos: string[];
  bio: string;
  /** Foto de perfil (caminho em /public). */
  foto: string;
  /** Até 4 fotos de trabalhos (caminhos em /public). */
  portfolio: string[];
}

export interface Address {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface User {
  id: string;
  nome: string;
  sobrenome: string;
  email: string;
  celular: string;
  nascimento: string;
  endereco: Address | null;
  criadoEm: string;
}

export interface SignUpInput {
  nome: string;
  sobrenome: string;
  email: string;
  celular: string;
  cpf: string;
  nascimento: string;
  senha: string;
  endereco: Address | null;
}

export type BookingStatus = 'confirmado' | 'cancelado';

export interface Booking {
  id: string;
  professionalId: string;
  /** Nome do profissional no momento da leitura (evita uma consulta por agendamento). */
  professionalNome: string;
  servico: string;
  /** Data no formato AAAA-MM-DD. */
  data: string;
  /** Horário no formato HH:MM. */
  horario: string;
  local: ServiceLocation;
  /** Endereço do atendimento quando o local é domicílio. */
  endereco: Address | null;
  /** Nome de quem recebe o atendimento. */
  paraQuem: string;
  status: BookingStatus;
  criadoEm: string;
}

export type NewBookingInput = Omit<Booking, 'id' | 'professionalNome' | 'status' | 'criadoEm'>;

/* Contrato da API (/api). O servidor e o front usam estes tipos. */

export type SortOption = 'relevancia' | 'avaliacao' | 'menor-preco' | 'maior-preco';

export interface ProfessionalFilter {
  categoria?: CategoryId;
  local?: ServiceLocation;
  busca?: string;
  ordenar?: SortOption;
  /** De 1 a 40. Sem limite, a API devolve todos os que passam no filtro. */
  limite?: number;
}

export interface SignInInput {
  email: string;
  senha: string;
}

export interface DeleteAccountInput {
  senha: string;
}

export type ApiErrorCode =
  | 'dados_invalidos'
  | 'nao_autenticado'
  | 'credenciais_invalidas'
  | 'senha_incorreta'
  | 'origem_invalida'
  | 'nao_encontrado'
  | 'email_em_uso'
  | 'horario_ocupado'
  | 'limite_agendamentos'
  | 'agendamento_passado'
  | 'ja_cancelado'
  | 'corpo_grande'
  | 'tipo_nao_suportado'
  | 'muitas_tentativas'
  | 'servico_indisponivel'
  | 'erro_interno';

/** Corpo de toda resposta de erro da API. */
export interface ApiErrorBody {
  erro: {
    codigo: ApiErrorCode;
    /** Mensagem em português, pronta para mostrar na tela. */
    mensagem: string;
    /** Erros por campo (nome do campo -> mensagem). Campos de endereço usam o nome simples: cep, logradouro... */
    campos?: Record<string, string>;
  };
}

export interface HealthResponse {
  status: 'ok';
}

export interface SessionResponse {
  usuario: User | null;
}

export interface UserResponse {
  usuario: User;
}

export interface ProfessionalListResponse {
  profissionais: Professional[];
}

export interface ProfessionalResponse {
  profissional: Professional;
}

export interface TakenSlotsResponse {
  horarios: string[];
}

export interface BookingListResponse {
  agendamentos: Booking[];
}

export interface BookingResponse {
  agendamento: Booking;
}
