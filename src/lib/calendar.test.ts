import {
  MONTHS,
  TIME_SLOTS,
  WEEKDAYS_SHORT,
  availableSlots,
  buildMonthGrid,
  isPastDate,
  isUpcoming,
} from './calendar';

const hoje = new Date(2026, 11, 17);
const agora = new Date(2026, 11, 17, 10, 0);

describe('isPastDate', () => {
  it('considera passada a data anterior a hoje', () => {
    expect(isPastDate('2026-12-16', agora)).toBe(true);
  });

  it('não considera passada a data de hoje nem a de amanhã', () => {
    expect(isPastDate('2026-12-17', agora)).toBe(false);
    expect(isPastDate('2026-12-18', agora)).toBe(false);
  });
});

describe('isUpcoming', () => {
  it('é falso para horário de hoje já passado ou igual a agora', () => {
    expect(isUpcoming('2026-12-17', '09:00', agora)).toBe(false);
    expect(isUpcoming('2026-12-17', '10:00', agora)).toBe(false);
  });

  it('é verdadeiro para horário de hoje ainda não chegado', () => {
    expect(isUpcoming('2026-12-17', '11:00', agora)).toBe(true);
  });

  it('é verdadeiro para qualquer horário de amanhã', () => {
    expect(isUpcoming('2026-12-18', '09:00', agora)).toBe(true);
  });

  it('é falso para qualquer horário de ontem', () => {
    expect(isUpcoming('2026-12-16', '23:00', agora)).toBe(false);
  });
});

describe('buildMonthGrid', () => {
  const grade = buildMonthGrid(2026, 11, hoje);

  it('monta semanas completas com 35 células para dezembro de 2026', () => {
    expect(grade).toHaveLength(35);
  });

  it('começa no domingo anterior ao dia 1, fora do mês e no passado', () => {
    expect(grade[0]).toMatchObject({ iso: '2026-11-29', inMonth: false, isPast: true });
  });

  it('termina no sábado seguinte ao último dia do mês', () => {
    expect(grade[grade.length - 1]?.iso).toBe('2027-01-02');
  });

  it('marca o dia de hoje como hoje, não passado e dentro do mês', () => {
    const cell = grade.find((c) => c.iso === '2026-12-17');
    expect(cell).toMatchObject({ isToday: true, isPast: false, inMonth: true, day: 17 });
  });

  it('marca o dia anterior a hoje como passado', () => {
    expect(grade.find((c) => c.iso === '2026-12-16')?.isPast).toBe(true);
  });

  it('monta fevereiro de 2026 com 28 células, por começar num domingo e ter 28 dias', () => {
    expect(buildMonthGrid(2026, 1, hoje)).toHaveLength(28);
  });
});

describe('TIME_SLOTS', () => {
  it('vai de 09:00 a 19:00 de hora em hora, com 11 horários', () => {
    expect(TIME_SLOTS).toHaveLength(11);
    expect(TIME_SLOTS[0]).toBe('09:00');
    expect(TIME_SLOTS[TIME_SLOTS.length - 1]).toBe('19:00');
  });
});

describe('availableSlots', () => {
  it('devolve todos os horários para uma data futura', () => {
    expect(availableSlots('2026-12-18', new Date(2026, 11, 17, 10, 0))).toHaveLength(11);
  });

  it('remove os horários que já passaram quando a data é hoje', () => {
    expect(availableSlots('2026-12-17', new Date(2026, 11, 17, 10, 0))).toEqual([
      '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00',
    ]);
  });

  it('devolve lista vazia quando já é depois do último horário de hoje', () => {
    expect(availableSlots('2026-12-17', new Date(2026, 11, 17, 19, 30))).toEqual([]);
  });

  it('devolve todos os horários de hoje quando ainda é cedo', () => {
    expect(availableSlots('2026-12-17', new Date(2026, 11, 17, 8, 0))).toHaveLength(11);
  });
});

describe('MONTHS e WEEKDAYS_SHORT', () => {
  it('tem os 12 meses, de Janeiro a Dezembro', () => {
    expect(MONTHS).toHaveLength(12);
    expect(MONTHS[0]).toBe('Janeiro');
    expect(MONTHS[MONTHS.length - 1]).toBe('Dezembro');
  });

  it('tem os 7 dias da semana, de Dom a Sáb', () => {
    expect(WEEKDAYS_SHORT).toHaveLength(7);
    expect(WEEKDAYS_SHORT[0]).toBe('Dom');
    expect(WEEKDAYS_SHORT[WEEKDAYS_SHORT.length - 1]).toBe('Sáb');
  });
});
