import {
  BOOKING_WINDOW_DAYS,
  MONTHS,
  TIME_SLOTS,
  WEEKDAYS_SHORT,
  addDays,
  availableSlots,
  buildMonthGrid,
  businessNow,
  isPastDate,
  isUpcoming,
  isValidTimeSlot,
  isWithinBookingWindow,
  lastBookableDate,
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

describe('businessNow', () => {
  it('converte o instante para data e hora de São Paulo (UTC-3)', () => {
    expect(businessNow(new Date('2026-12-17T13:05:00Z'))).toEqual({ date: '2026-12-17', time: '10:05' });
  });

  it('ainda é o dia anterior em São Paulo logo depois da meia-noite UTC', () => {
    expect(businessNow(new Date('2026-12-18T02:30:00Z'))).toEqual({ date: '2026-12-17', time: '23:30' });
  });

  it('mostra meia-noite como 00:00, não 24:00', () => {
    expect(businessNow(new Date('2026-12-18T03:00:00Z')).time).toBe('00:00');
  });
});

describe('regras com instante em UTC', () => {
  const agoraUtc = new Date('2026-12-18T01:00:00Z'); // 22:00 de 17/12 em São Paulo

  it('não considera passado o dia 17 às 22:00 de São Paulo', () => {
    expect(isPastDate('2026-12-17', agoraUtc)).toBe(false);
  });

  it('não oferece mais horários no dia 17 depois das 19:00 de São Paulo', () => {
    expect(availableSlots('2026-12-17', agoraUtc)).toEqual([]);
  });

  it('considera futuro qualquer horário do dia 18 em São Paulo', () => {
    expect(isUpcoming('2026-12-18', '09:00', agoraUtc)).toBe(true);
  });
});

describe('janela de reservas', () => {
  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it(`vai até ${BOOKING_WINDOW_DAYS} dias depois de hoje`, () => {
    expect(lastBookableDate(agora)).toBe(addDays('2026-12-17', BOOKING_WINDOW_DAYS));
  });

  it('aceita hoje e o último dia, recusa ontem e o dia seguinte ao último', () => {
    const ultimo = lastBookableDate(agora);
    expect(isWithinBookingWindow('2026-12-17', agora)).toBe(true);
    expect(isWithinBookingWindow(ultimo, agora)).toBe(true);
    expect(isWithinBookingWindow('2026-12-16', agora)).toBe(false);
    expect(isWithinBookingWindow(addDays(ultimo, 1), agora)).toBe(false);
  });

  it('marca na grade os dias depois da janela', () => {
    const junho = buildMonthGrid(2027, 5, hoje);
    const ultimo = lastBookableDate(hoje);
    expect(junho.find((c) => c.iso === ultimo)?.isAfterWindow).toBe(false);
    expect(junho.find((c) => c.iso === addDays(ultimo, 1))?.isAfterWindow).toBe(true);
  });
});

describe('isValidTimeSlot', () => {
  it('aceita só horários da grade', () => {
    expect(isValidTimeSlot('09:00')).toBe(true);
    expect(isValidTimeSlot('19:00')).toBe(true);
    expect(isValidTimeSlot('08:00')).toBe(false);
    expect(isValidTimeSlot('09:30')).toBe(false);
    expect(isValidTimeSlot('9:00')).toBe(false);
  });
});
