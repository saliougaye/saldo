// apps/web/src/ui/composer/DatePicker.tsx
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
import { Icon } from '../Icon';
import styles from './composer.module.css';
import type { ComposerStrings } from './types';

/**
 * Oggi / Ieri, then the month with ‹ › (docs/redesign.md 2.3). Days outside `min`…`max` are off. The line
 * under the grid says which period the chosen date goes into.
 */
export function DatePicker({
  value,
  onChange,
  today,
  def,
  min,
  max,
  strings,
}: {
  value: LocalDate;
  onChange: (date: LocalDate) => void;
  today: LocalDate;
  def: PeriodDef;
  min: LocalDate;
  max: LocalDate;
  strings: ComposerStrings;
}) {
  const start = parseLocalDate(value);
  const [month, setMonth] = useState<YearMonth>({ year: start.year, month: start.month });
  const grid = monthGrid(month, 'monday');
  const first = parseLocalDate(min);
  const last = parseLocalDate(max);
  const canBack = month.year * 12 + month.month > first.year * 12 + first.month;
  const canForward = month.year * 12 + month.month < last.year * 12 + last.month;
  const periodStart = (date: LocalDate) => periodContaining(def, date).start === date;

  return (
    <div>
      <div className={styles.quick}>
        {dateChoices(today).map((quick) => (
          <button
            key={quick.date}
            type="button"
            className={styles.chip}
            aria-pressed={quick.date === value}
            onClick={() => onChange(quick.date)}
          >
            {strings[quick.key]}
          </button>
        ))}
      </div>
      <div className={styles.monthHead}>
        <button
          type="button"
          className={styles.sign}
          onClick={() => setMonth(addMonths(month, -1))}
          disabled={!canBack}
          aria-label={strings.previousMonth}
        >
          <Icon name="chevL" size={14} />
        </button>
        <span>{strings.monthTitle(month.year, month.month)}</span>
        <button
          type="button"
          className={styles.sign}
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
          const off = compareLocalDate(cell.date, min) < 0 || compareLocalDate(cell.date, max) > 0;
          const classes = [
            styles.day,
            cell.date === today ? styles.dayToday : '',
            compareLocalDate(cell.date, today) > 0 ? styles.dayFuture : '',
            periodStart(cell.date) ? styles.dayPeriodStart : '',
          ].join(' ');
          return (
            <button
              key={cell.date}
              type="button"
              className={classes}
              disabled={off}
              aria-pressed={cell.date === value}
              onClick={() => onChange(cell.date)}
            >
              {parseLocalDate(cell.date).day}
            </button>
          );
        })}
      </div>
      <p className={styles.periodLine}>{strings.periodLine(value)}</p>
    </div>
  );
}
