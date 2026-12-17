import { formatCurrency, formatDateBR, formatDateLong, formatRating, initials, parseISODate, toISODate } from './format';

describe('formatCurrency', () => {
  it('formata valor inteiro em reais, sem centavos', () => {
    expect(formatCurrency(150).replace(/\u00a0/g, ' ')).toBe('R$ 150');
  });
});

describe('formatRating', () => {
  it('usa vírgula e uma casa decimal', () => {
    expect(formatRating(4.9)).toBe('4,9');
  });

  it('mostra zero decimal como 0,0', () => {
    expect(formatRating(5)).toBe('5,0');
  });
});

describe('formatDateBR', () => {
  it('converte AAAA-MM-DD para DD/MM/AAAA', () => {
    expect(formatDateBR('2026-12-05')).toBe('05/12/2026');
  });

  it('devolve o texto original quando não é uma data no formato esperado', () => {
    expect(formatDateBR('abc')).toBe('abc');
  });
});

describe('formatDateLong', () => {
  it('escreve o dia da semana, o dia e o mês por extenso', () => {
    expect(formatDateLong('2026-12-05')).toBe('sábado, 5 de dezembro');
  });

  it('devolve o texto original para data inválida', () => {
    expect(formatDateLong('lixo')).toBe('lixo');
  });
});

describe('initials', () => {
  it('usa a primeira letra do primeiro e do último nome', () => {
    expect(initials('Ana Silva')).toBe('AS');
  });

  it('ignora espaços nas pontas e usa uma letra quando há só um nome', () => {
    expect(initials('  maria  ')).toBe('M');
  });

  it('devolve texto vazio para nome vazio', () => {
    expect(initials('')).toBe('');
  });

  it('usa só o primeiro e o último nome quando há vários no meio', () => {
    expect(initials('joão pedro da silva')).toBe('JS');
  });
});

describe('parseISODate', () => {
  it('rejeita data que não existe, como 30 de fevereiro', () => {
    expect(parseISODate('2026-02-30')).toBeNull();
  });

  it('rejeita data sem zero à esquerda no mês', () => {
    expect(parseISODate('2026-1-5')).toBeNull();
  });

  it('lê uma data válida como data local', () => {
    expect(parseISODate('2026-12-05')?.getDate()).toBe(5);
  });
});

describe('toISODate', () => {
  it('converte uma data local para AAAA-MM-DD com zeros à esquerda', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('é o inverso de parseISODate para uma data válida', () => {
    expect(toISODate(parseISODate('2026-12-05') as Date)).toBe('2026-12-05');
  });
});
