import { describe, expect, it } from 'vitest';
import { addDays, businessNow } from '../../src/lib/calendar.js';
import { ApiError } from '../http/errors.js';
import { BOOKING_MESSAGES, bookingDateProblem, canCancel, validateBooking, type BookableProfessional } from './booking-rules.js';
import type { NewBookingBody } from './schemas.js';

/** 18/12/2026, 10:00 em São Paulo. */
const NOW = new Date('2026-12-18T13:00:00.000Z');
const today = businessNow(NOW).date;
const day = (n: number): string => addDays(today, n);

const PROFESSIONAL: BookableProfessional = {
  id: 'cabeleireiro-ana-silva',
  nome: 'Ana Silva',
  locais: ['domicilio', 'estabelecimento'],
  servicos: [
    { id: 'corte-feminino', nome: 'Corte feminino' },
    { id: 'tintura', nome: 'Tintura' },
  ],
};

const ADDRESS = {
  cep: '01001-000',
  logradouro: ' Praça da Sé ',
  numero: '100',
  complemento: '',
  bairro: 'Sé',
  cidade: 'São Paulo',
  uf: 'sp',
};

function input(overrides: Partial<NewBookingBody> = {}): NewBookingBody {
  return {
    professionalId: PROFESSIONAL.id,
    servico: 'Corte feminino',
    data: day(3),
    horario: '10:00',
    local: 'estabelecimento',
    endereco: null,
    paraQuem: ' Ana Teste ',
    ...overrides,
  };
}

/** Campos do 400 (`dados_invalidos`), ou falha se não lançou. */
function fieldErrors(body: NewBookingBody): Record<string, string> | undefined {
  try {
    validateBooking(body, PROFESSIONAL, NOW);
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).codigo).toBe('dados_invalidos');
    return (error as ApiError).campos;
  }
  throw new Error('validateBooking deveria ter recusado o pedido');
}

describe('regras de agendamento (D12)', () => {
  it('os testes rodam num fuso longe de São Paulo (Pacific/Kiritimati, UTC+14)', () => {
    expect(NOW.getTimezoneOffset()).toBe(-14 * 60);
    expect(today).toBe('2026-12-18');
  });

  it('aceita um pedido válido e devolve os dados normalizados', () => {
    const valid = validateBooking(input(), PROFESSIONAL, NOW);
    expect(valid).toEqual({
      servico: { id: 'corte-feminino', nome: 'Corte feminino' },
      data: day(3),
      horario: '10:00',
      local: 'estabelecimento',
      endereco: null,
      paraQuem: 'Ana Teste',
    });
  });

  it('domicílio com endereço válido: CEP só com dígitos, textos sem espaços nas pontas e UF em maiúsculas', () => {
    const valid = validateBooking(input({ local: 'domicilio', endereco: ADDRESS }), PROFESSIONAL, NOW);
    expect(valid.endereco).toEqual({
      cep: '01001000',
      logradouro: 'Praça da Sé',
      numero: '100',
      complemento: '',
      bairro: 'Sé',
      cidade: 'São Paulo',
      uf: 'SP',
    });
  });

  it('o dia 180 é aceito e o dia 181 é recusado', () => {
    expect(bookingDateProblem(day(180), NOW)).toBeNull();
    expect(validateBooking(input({ data: day(180) }), PROFESSIONAL, NOW).data).toBe(day(180));
    expect(fieldErrors(input({ data: day(181) }))).toEqual({ data: 'Escolha um dia nos próximos 180 dias.' });
  });

  it('dia que já passou é recusado', () => {
    expect(fieldErrors(input({ data: day(-1) }))).toEqual({ data: 'Escolha um dia que ainda não passou.' });
  });

  it('hoje: horário que já passou (ou é agora) é recusado e o seguinte é aceito', () => {
    expect(fieldErrors(input({ data: today, horario: '09:00' }))).toEqual({ horario: BOOKING_MESSAGES.horarioPassado });
    expect(fieldErrors(input({ data: today, horario: '10:00' }))).toEqual({ horario: BOOKING_MESSAGES.horarioPassado });
    expect(validateBooking(input({ data: today, horario: '11:00' }), PROFESSIONAL, NOW).horario).toBe('11:00');
  });

  it('horário fora da grade (09:30, 08:00, 20:00, 9:00) é recusado', () => {
    for (const horario of ['09:30', '08:00', '20:00', '9:00', '']) {
      expect(fieldErrors(input({ horario }))).toEqual({ horario: 'Escolha um horário da lista.' });
    }
  });

  it('data inexistente ou fora do formato é recusada', () => {
    for (const data of ['2026-02-30', '2027-13-01', '18/12/2026', '', '2026-12-1']) {
      expect(fieldErrors(input({ data }))).toEqual({ data: 'Escolha o dia.' });
    }
  });

  it('serviço que o profissional não oferece é recusado (nome exato)', () => {
    expect(fieldErrors(input({ servico: 'Corte masculino' }))).toEqual({ servico: 'Escolha um serviço deste profissional.' });
    expect(fieldErrors(input({ servico: 'corte feminino' }))).toEqual({ servico: 'Escolha um serviço deste profissional.' });
  });

  it('local que o profissional não atende é recusado', () => {
    const onlyHome: BookableProfessional = { ...PROFESSIONAL, locais: ['domicilio'] };
    expect(() => validateBooking(input(), onlyHome, NOW)).toThrow(ApiError);
    try {
      validateBooking(input(), onlyHome, NOW);
    } catch (error) {
      expect((error as ApiError).campos).toEqual({ local: 'Este profissional não atende nesse local.' });
    }
    expect(fieldErrors(input({ local: 'salao' }))).toEqual({ local: 'Este profissional não atende nesse local.' });
  });

  it('domicílio sem endereço pede o endereço; endereço inválido lista cada campo', () => {
    expect(fieldErrors(input({ local: 'domicilio', endereco: null }))).toEqual({ endereco: 'Informe o endereço do atendimento.' });
    expect(fieldErrors(input({ local: 'domicilio', endereco: { ...ADDRESS, cep: '123', uf: 'XX', numero: '' } }))).toEqual({
      cep: 'Informe um CEP válido.',
      numero: 'Informe o número.',
      uf: 'Informe uma UF válida.',
    });
  });

  it('estabelecimento com endereço é erro de estrutura: 400 sem campos', () => {
    expect(fieldErrors(input({ local: 'estabelecimento', endereco: ADDRESS }))).toBeUndefined();
  });

  it('quem vai receber o atendimento é obrigatório e tem limite de tamanho', () => {
    expect(fieldErrors(input({ paraQuem: '   ' }))).toEqual({ paraQuem: 'Informe o nome de quem vai receber o atendimento.' });
    // "Para mim" manda nome, espaço e sobrenome: até 60 + 1 + 60 = 121.
    expect(validateBooking(input({ paraQuem: 'a'.repeat(121) }), PROFESSIONAL, NOW).paraQuem).toHaveLength(121);
    expect(fieldErrors(input({ paraQuem: 'a'.repeat(122) }))).toEqual({ paraQuem: 'Use no máximo 121 caracteres.' });
    expect(fieldErrors(input({ paraQuem: 'Ana\nTeste' }))).toEqual({ paraQuem: 'Use só letras, números e pontuação.' });
  });

  it('junta todos os erros de campo numa resposta só', () => {
    expect(fieldErrors(input({ servico: 'X', data: '2026-02-30', horario: '09:30', paraQuem: '' }))).toEqual({
      servico: BOOKING_MESSAGES.servico,
      data: BOOKING_MESSAGES.dataInvalida,
      horario: BOOKING_MESSAGES.horarioInvalido,
      paraQuem: BOOKING_MESSAGES.paraQuem,
    });
  });

  it('só dá para cancelar o que ainda está no futuro em São Paulo', () => {
    expect(canCancel(today, '11:00', NOW)).toBe(true);
    expect(canCancel(today, '10:00', NOW)).toBe(false);
    expect(canCancel(today, '09:00', NOW)).toBe(false);
    expect(canCancel(day(-1), '19:00', NOW)).toBe(false);
    expect(canCancel(day(1), '09:00', NOW)).toBe(true);
  });
});
