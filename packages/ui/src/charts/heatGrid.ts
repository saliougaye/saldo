import {
  addDays,
  columnOf,
  compareLocalDate,
  type FirstWeekday,
  type LocalDate,
} from '@saldo/core';

/**
 * «Giorno per giorno» on the phone: the period as a calendar, in weeks. A slot outside the period is null.
 * A pay cycle (27 → 26) crosses two months, so this follows the period, not a month.
 */
export function periodWeeks(
  start: LocalDate,
  end: LocalDate,
  firstWeekday: FirstWeekday,
): (LocalDate | null)[][] {
  const weeks: (LocalDate | null)[][] = [];
  let week: (LocalDate | null)[] = Array.from(
    { length: columnOf(start, firstWeekday) },
    () => null,
  );
  for (let date = start; compareLocalDate(date, end) <= 0; date = addDays(date, 1)) {
    week.push(date);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0)
    weeks.push([...week, ...Array.from({ length: 7 - week.length }, () => null)]);
  return weeks;
}

/**
 * The heat of each day (the `heatmap` palette has five steps, 0 to 4): 0 for no expenses, then 1 to 4 by the
 * rank of the day among the days with expenses. Ranks, not values: one rent day must not leave every other day
 * pale. Equal values share a level.
 */
export function heatLevels(values: readonly number[], levels = 4): number[] {
  const spent = [...new Set(values.filter((value) => value > 0))].sort((a, b) => a - b);
  if (spent.length === 0) return values.map(() => 0);
  return values.map((value) => {
    if (value <= 0) return 0;
    // One distinct amount is the period's whole spending pattern: it is the hottest level.
    if (spent.length === 1) return levels;
    const rank = spent.indexOf(value);
    return 1 + Math.round((rank * (levels - 1)) / (spent.length - 1));
  });
}
