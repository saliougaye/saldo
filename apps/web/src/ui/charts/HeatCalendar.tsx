'use client';

import { compareLocalDate, type LocalDate, parseLocalDate } from '@saldo/core';
import { heatLevels, periodWeeks } from '@saldo/ui';
import type { CSSProperties } from 'react';
import styles from './chartsV2.module.css';

const STEPS = [0, 1, 2, 3, 4] as const;

/**
 * «Giorno per giorno» in the mobile browser (docs/redesign.md 2.7, 3.3): the period as a calendar. Each day is
 * heated by its spending rank, underlined by its largest category. No tooltip (the phone has none): a tap selects
 * the day and the page lists its expenses.
 */
export function HeatCalendar({
  start,
  end,
  today,
  totals,
  topCategory,
  format,
  onSelectDay,
  selectedDay = null,
  selectable,
  strings,
}: {
  start: LocalDate;
  end: LocalDate;
  today: LocalDate;
  /** Minor units spent per day. */
  totals: Readonly<Record<LocalDate, number>>;
  /** The day's largest category colour (a CSS value): its underline. */
  topCategory: Readonly<Record<LocalDate, string>>;
  format: (minor: number) => string;
  onSelectDay?: (date: LocalDate) => void;
  selectedDay?: LocalDate | null;
  /** The days a tap opens (Statistics: a past day with expenses). Without it every day is a button. */
  selectable?: (date: LocalDate) => boolean;
  /** `hint` '' shows no hint. */
  strings: {
    title: string;
    less: string;
    more: string;
    /** Seven labels, Monday first. */
    weekdays: readonly string[];
    hint: string;
    dayLabel: (date: LocalDate) => string;
    /** «ott», «nov»: shown on the first day of a month and on the first cell. */
    monthShort: (date: LocalDate) => string;
  };
}) {
  const weeks = periodWeeks(start, end, 'monday');
  const dates = weeks.flat().filter((date): date is LocalDate => date !== null);
  const heat = heatLevels(
    dates.map((date) => (compareLocalDate(date, today) > 0 ? 0 : (totals[date] ?? 0))),
  );
  const levels = new Map(dates.map((date, index) => [date, heat[index] ?? 0]));

  return (
    <div className={styles.calendar}>
      <div className={styles.calendarScale} aria-hidden="true">
        {strings.less}
        {STEPS.map((step) => (
          <span
            key={step}
            className={styles.calendarStep}
            style={{ '--heat': `var(--color-heatmap-${step})` } as CSSProperties}
          />
        ))}
        {strings.more}
      </div>
      <span className={styles.tableView}>{strings.title}</span>
      <div className={styles.calendarGrid}>
        {strings.weekdays.map((weekday, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the seven weekday labels repeat («M», «M») and never reorder
          <span key={index} className={styles.calendarWeekday} aria-hidden="true">
            {weekday}
          </span>
        ))}
        {weeks.flatMap((week, weekIndex) =>
          week.map((date, column) => {
            const slot = `${weekIndex}-${column}`;
            if (date === null) return <span key={slot} />;
            const future = compareLocalDate(date, today) > 0;
            const total = totals[date] ?? 0;
            const { day } = parseLocalDate(date);
            const showMonth = day === 1 || date === start;
            const colour = topCategory[date];
            return (
              <button
                key={slot}
                type="button"
                className={styles.calendarDay}
                data-future={future}
                data-today={date === today}
                data-selected={date === selectedDay}
                data-hot={!future && (levels.get(date) ?? 0) >= 3}
                style={
                  {
                    '--heat': future
                      ? 'transparent'
                      : `var(--color-heatmap-${levels.get(date) ?? 0})`,
                    '--top-category': colour ?? 'transparent',
                  } as CSSProperties
                }
                aria-label={`${strings.dayLabel(date)} ${format(total)}`}
                aria-pressed={date === selectedDay}
                disabled={selectable === undefined ? undefined : !selectable(date)}
                onClick={() => onSelectDay?.(date)}
              >
                <span>{day}</span>
                {showMonth ? (
                  <span className={styles.calendarMonth}>{strings.monthShort(date)}</span>
                ) : null}
                {total > 0 && !future ? <span className={styles.calendarUnderline} /> : null}
              </button>
            );
          }),
        )}
      </div>
      {onSelectDay === undefined || strings.hint === '' ? null : (
        <p className={styles.hint}>{strings.hint}</p>
      )}
    </div>
  );
}
