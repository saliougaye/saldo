// apps/web/app/(app)/home/HomeCalendar.tsx
'use client';

import { addDays, isLocalDate, type LocalDate, NEUTRAL_COLOR_INDEX } from '@saldo/core';
import {
  firstWeekdayFor,
  formatDayMonth,
  formatMajor,
  formatWeekday,
  weekdayLabels,
} from '@saldo/i18n/format';
import { type IconName, periodWeeks } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type { HomeCalendarDay } from '../../../src/features/home/homeSections';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import styles from './home.module.css';
import { useHome } from './homeContext';

/** The swatches of the legend, between «meno» and «più»: one for each heat step above zero. */
const HEAT_STEPS = [1, 2, 3, 4] as const;

/** The arrow keys of the grid: one day, or one week. */
const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/** A category's colour, or the «other» segment for a row without one. */
function segmentColour(colorIndex: number | null): string {
  return colorIndex === null
    ? 'var(--color-segment-other)'
    : `var(--category-${paletteIndex(colorIndex)})`;
}

/**
 * The calendar of the period (mockup `calendar`, line 933): one cell for each day, in the heat of its spend,
 * with the stack of its categories. A click chooses the day and filters the list; a second click clears it.
 * Below 760 px it is a card that shows one week until «Mese» opens it.
 */
export function HomeCalendar() {
  const { t, input, currency, locale, money, today, period, selectedDay, selectDay } = useHome();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.home.calendar.queryOptions(input));
  const [monthOpen, setMonthOpen] = useState(false);
  /** The cell that has the focus, or had it last: the one cell that Tab reaches (a roving tabindex). */
  const [focused, setFocused] = useState<LocalDate | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const hintId = useId();

  const firstWeekday = firstWeekdayFor(locale);
  const weeks = periodWeeks(period.start, period.end, firstWeekday);
  const days = new Map(data.days.map((day) => [day.date, day]));
  const todayInPeriod = period.isCurrent && today >= period.start && today <= period.end;
  const focus = selectedDay ?? (todayInPeriod ? today : period.start);
  const focusWeek = weeks.findIndex((week) => week.includes(focus));
  const rover = focused ?? focus;

  const label = (day: HomeCalendarDay): string => {
    const date = `${formatWeekday(day.date, locale)} ${formatDayMonth(day.date, locale)}`;
    if (day.future) {
      return day.upcoming > 0 ? t('home.dayUpcoming', { date, amount: money(day.upcoming) }) : date;
    }
    return day.spent > 0
      ? t('home.daySpent', { date, amount: money(day.spent) })
      : t('home.dayNoExpense', { date });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = KEY_STEPS[event.key];
    if (step === undefined || !(event.target instanceof HTMLElement)) return;
    const from = event.target.dataset.date;
    if (from === undefined || !isLocalDate(from)) return;
    const next = addDays(from, step);
    if (next < period.start || next > period.end) return;
    const cell = gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`);
    // Below 760 px the closed calendar shows one week: the keys stay inside it, and an arrow with no
    // day to go to keeps its default (the page scrolls).
    if (cell === null || cell === undefined || cell.getClientRects().length === 0) return;
    event.preventDefault();
    cell.focus();
  };

  return (
    <div className={styles.cal}>
      <div className={styles.calHead}>
        <h2>{t('home.calendar')}</h2>
        <span className={styles.calMeta}>{t('home.perDay', { amount: money(data.perDay) })}</span>
        <button
          type="button"
          className={styles.calToggle}
          aria-expanded={monthOpen}
          onClick={() => {
            // The week that stays is the one of the chosen day: a focus in another week would hide Tab's cell.
            if (monthOpen) setFocused(null);
            setMonthOpen(!monthOpen);
          }}
        >
          {monthOpen ? t('home.calendarWeek') : t('home.calendarMonth')}
          <Icon name="chevD" size={14} className={styles.chevron} />
        </button>
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {weekdayLabels(locale, firstWeekday).map((name, index) => (
          // The labels repeat («M» twice in Italian): the column is the key.
          // biome-ignore lint/suspicious/noArrayIndexKey: seven fixed columns
          <span key={index}>{name}</span>
        ))}
      </div>
      <div ref={gridRef} className={styles.grid}>
        {weeks.flatMap((week, row) =>
          week.map((date, column) => {
            const off = !monthOpen && row !== focusWeek ? styles.offWeek : '';
            const day = date === null ? undefined : days.get(date);
            if (date === null || day === undefined) {
              return (
                <span key={date ?? `void-${row}-${column}`} className={off} aria-hidden="true" />
              );
            }
            const classes = [
              styles.cell,
              off,
              day.future ? styles.future : '',
              todayInPeriod && date === today ? styles.today : '',
              date === selectedDay ? styles.selected : '',
            ].join(' ');
            const text = label(day);
            return (
              <button
                key={date}
                type="button"
                className={classes}
                data-date={date}
                data-level={day.future ? undefined : day.level}
                data-tip={day.future && day.upcoming === 0 ? undefined : text}
                data-first-week={row === 0 ? '' : undefined}
                data-column={column}
                aria-label={text}
                aria-pressed={date === selectedDay}
                aria-describedby={hintId}
                tabIndex={date === rover ? 0 : -1}
                onFocus={() => setFocused(date)}
                onClick={() => selectDay(date === selectedDay ? null : date)}
                onKeyDown={onKeyDown}
              >
                <span className={styles.dayNumber}>{Number(date.slice(8))}</span>
                {day.future ? (
                  // The amount comes first and the line is drawn reversed: an icon without room wraps to a
                  // hidden second line, so a long amount keeps its digits (mockup «🛡 90»).
                  <span className={`${styles.dayAmount} ${styles.upAmount}`}>
                    {day.upcoming > 0 ? (
                      <span className={styles.desktopOnly}>
                        {formatMajor(day.upcoming, currency, locale, 'never')}
                      </span>
                    ) : null}
                    {day.upcomingIcons.slice(0, 2).map((item, index) => (
                      <span
                        // biome-ignore lint/suspicious/noArrayIndexKey: two icons at most, in a fixed order
                        key={index}
                        className={styles.upIcon}
                        style={{ color: segmentColour(item.colorIndex ?? NEUTRAL_COLOR_INDEX) }}
                      >
                        <Icon name={item.icon as IconName} size={12} />
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className={styles.dayAmount}>
                    {day.spent > 0 ? formatMajor(day.spent, currency, locale, 'never') : null}
                  </span>
                )}
                {day.future || day.segments.length === 0 ? null : (
                  <span className={styles.stack} aria-hidden="true">
                    {day.segments.map((segment, index) => (
                      <i
                        // biome-ignore lint/suspicious/noArrayIndexKey: the stack keeps the server's order
                        key={index}
                        style={{
                          flex: segment.amount,
                          background: segmentColour(segment.colorIndex),
                        }}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
      <div className={styles.legend} aria-hidden="true">
        {t('home.heatLess')}
        {HEAT_STEPS.map((level) => (
          <i key={level} data-level={level} />
        ))}
        {t('home.heatMore')}
      </div>
      <VisuallyHidden>
        <span id={hintId}>{t('home.calendarHint')}</span>
      </VisuallyHidden>
    </div>
  );
}
