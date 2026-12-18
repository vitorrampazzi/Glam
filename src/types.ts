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
  userId: string;
  professionalId: string;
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

export type NewBookingInput = Omit<Booking, 'id' | 'userId' | 'status' | 'criadoEm'>;
