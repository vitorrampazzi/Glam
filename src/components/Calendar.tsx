import { useState } from 'react';
import { buildMonthGrid, MONTHS, WEEKDAYS_SHORT } from '../lib/calendar';
import { formatDateLong } from '../lib/format';
import { Icon } from './Icon';
import './Calendar.css';

interface CalendarProps {
  /** Dia escolhido (AAAA-MM-DD) ou '' quando nenhum. */
  value: string;
  onChange: (iso: string) => void;
  /** Data de referência para "hoje" (padrão: agora). */
  today?: Date;
}

interface MesExibido {
  year: number;
  month: number;
}

export function Calendar({ value, onChange, today }: CalendarProps) {
  const referencia = today ?? new Date();
  const [mes, setMes] = useState<MesExibido>(() => ({
    year: referencia.getFullYear(),
    month: referencia.getMonth(),
  }));
  const { year, month } = mes;
  const noMesAtual = year === referencia.getFullYear() && month === referencia.getMonth();
  const celulas = buildMonthGrid(year, month, referencia);

  function mudarMes(delta: number) {
    const proximo = new Date(year, month + delta, 1);
    setMes({ year: proximo.getFullYear(), month: proximo.getMonth() });
  }

  return (
    <div className="calendar" role="group" aria-label="Calendário">
      <div className="calendar__header">
        <button
          type="button"
          className="btn btn--ghost btn--sm calendar__nav"
          aria-label="Mês anterior"
          disabled={noMesAtual}
          onClick={() => mudarMes(-1)}
        >
          <Icon name="chevronLeft" size={20} />
        </button>
        <p className="calendar__title" aria-live="polite">
          {MONTHS[month] ?? ''} de {year}
        </p>
        <button
          type="button"
          className="btn btn--ghost btn--sm calendar__nav"
          aria-label="Próximo mês"
          onClick={() => mudarMes(1)}
        >
          <Icon name="chevronRight" size={20} />
        </button>
      </div>
      <div className="calendar__weekdays" aria-hidden="true">
        {WEEKDAYS_SHORT.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="calendar__grid">
        {celulas.map((cell) =>
          cell.inMonth ? (
            <button
              key={cell.iso}
              type="button"
              className={[
                'calendar__day',
                value === cell.iso ? 'is-selected' : '',
                cell.isToday ? 'is-today' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={cell.isPast || cell.isAfterWindow}
              aria-pressed={value === cell.iso}
              aria-current={cell.isToday ? 'date' : undefined}
              aria-label={`${formatDateLong(cell.iso)} de ${cell.iso.slice(0, 4)}`}
              onClick={() => onChange(cell.iso)}
            >
              {cell.day}
            </button>
          ) : (
            <span key={cell.iso} className="calendar__empty" aria-hidden="true" />
          ),
        )}
      </div>
    </div>
  );
}
