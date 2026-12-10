'use client';

import {
  addMonths,
  compareLocalDate,
  dateChoices,
  type LocalDate,
  monthGrid,
  type PeriodDef,
  parseLocalDate,
  periodContaining,
  type YearMonth,
} from '@saldo/core';
import { useState } from 'react';
import styles from './DatePicker.module.css';
import { Icon } from './Icon';

export interface DatePickerStrings {
  today: string;
  yesterday: string;
  previousMonth: string;
  nextMonth: string;
  /** The month title: «dicembre 2026». */
  monthTitle: (year: number, month: number) => string;
  /** Weekday initials, Monday first: «L M M G V S D». */
  weekdays: readonly string[];
}

function monthIndex({ year, month }: YearMonth): number {
  return year * 12 + month;
}

function monthOf(date: LocalDate): YearMonth {
  const { year, month } = parseLocalDate(date);
  return { year, month };
}

function outside(date: LocalDate, min: LocalDate | undefined, max: LocalDate | undefined): boolean {
  return (
    (min !== undefined && compareLocalDate(date, min) < 0) ||
    (max !== undefined && compareLocalDate(date, max) > 0)
  );
}

/**
 * The web's one day picker (docs/redesign.md 2.3): Oggi / Ieri, then the month with ‹ ›. Days outside
 * `min`…`max` are off, and so are the shortcuts that fall there. With `def`, a thin mark shows where each
 * period starts; `note` is the line under the grid («Periodo in corso, 27 nov – 26 dic.»).
 */
export function DatePicker({
  value,
  onChange,
  today,
  min,
  max,
  def,
  note,
  muteFuture = true,
  roomy = false,
  strings,
}: {
  /** Null: nothing chosen yet; the grid opens on today's month (or on `min`'s, when today is before it). */
  value: LocalDate | null;
  onChange: (date: LocalDate) => void;
  today: LocalDate;
  min?: LocalDate;
  max?: LocalDate;
  def?: PeriodDef;
  note?: string;
  /** Future days in a lighter ink: right for a transaction, noise for a deadline that is always ahead. */
  muteFuture?: boolean;
  /** Taller days, for the picker that opens inside the phone's sheet. */
  roomy?: boolean;
  strings: DatePickerStrings;
}) {
  const anchor = value ?? (min !== undefined && compareLocalDate(today, min) < 0 ? min : today);
  const [month, setMonth] = useState<YearMonth>(() => monthOf(anchor));
  const grid = monthGrid(month, 'monday');
  const canBack = min === undefined || monthIndex(month) > monthIndex(monthOf(min));
  const canForward = max === undefined || monthIndex(month) < monthIndex(monthOf(max));
  const quick = dateChoices(today).filter((choice) => !outside(choice.date, min, max));
  const periodStart = (date: LocalDate) =>
    def !== undefined && periodContaining(def, date).start === date;

  return (
    <div className={roomy ? styles.roomy : undefined}>
      {quick.length === 0 ? null : (
        <div className={styles.quick}>
          {quick.map((choice) => (
            <button
              key={choice.date}
              type="button"
              className={styles.chip}
              aria-pressed={choice.date === value}
              onClick={() => onChange(choice.date)}
            >
              {strings[choice.key]}
            </button>
          ))}
        </div>
      )}
      <div className={styles.monthHead}>
        <button
          type="button"
          className={styles.nav}
          onClick={() => setMonth(addMonths(month, -1))}
          disabled={!canBack}
          aria-label={strings.previousMonth}
        >
          <Icon name="chevL" size={14} />
        </button>
        <span>{strings.monthTitle(month.year, month.month)}</span>
        <button
          type="button"
          className={styles.nav}
          onClick={() => setMonth(addMonths(month, 1))}
          disabled={!canForward}
          aria-label={strings.nextMonth}
        >
          <Icon name="chevR" size={14} />
        </button>
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {strings.weekdays.map((day, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two weekdays share an initial (M, M)
          <span key={index}>{day}</span>
        ))}
      </div>
      <div className={styles.days}>
        {grid.flat().map((cell) => {
          if (!cell.inMonth) return <span key={cell.date} />;
          const classes = [
            styles.day,
            cell.date === today ? styles.dayToday : '',
            muteFuture && compareLocalDate(cell.date, today) > 0 ? styles.dayFuture : '',
            periodStart(cell.date) ? styles.dayPeriodStart : '',
          ].join(' ');
          return (
            <button
              key={cell.date}
              type="button"
              className={classes}
              disabled={outside(cell.date, min, max)}
              aria-pressed={cell.date === value}
              onClick={() => onChange(cell.date)}
            >
              {parseLocalDate(cell.date).day}
            </button>
          );
        })}
      </div>
      {note === undefined ? null : <p className={styles.note}>{note}</p>}
    </div>
  );
}
