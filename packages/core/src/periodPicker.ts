import { type Cycle, cycleContaining, type DateRange } from './cycle';
import {
  addDays,
  addMonths,
  type LocalDate,
  makeLocalDate,
  parseLocalDate,
  type YearMonth,
} from './dates';
import { isoWeekRange, monthRangeOf, type PeriodDef } from './period';

/**
 * A page of the period picker, the popover that the name of the period opens on the web. A month or a
 * cycle is chosen from the twelve of a year, a week from the rows of a month calendar, a year from the
 * list of years that have data.
 */
export type PickerPage =
  | { kind: 'months'; year: number }
  | { kind: 'weeks'; year: number; month: number }
  | { kind: 'years' };

/**
 * The page that shows `range`. A cycle belongs to the month it ends in, because it covers most of that
 * month (the columns of Statistics name it the same way). A week belongs to the month of its Thursday,
 * the ISO rule, so a week across two months opens on one of them only.
 */
export function pickerPageOf(def: PeriodDef, range: DateRange): PickerPage {
  switch (def.kind) {
    case 'month':
      return { kind: 'months', year: parseLocalDate(range.start).year };
    case 'cycle':
      return { kind: 'months', year: parseLocalDate(range.end).year };
    case 'week': {
      const { year, month } = parseLocalDate(addDays(range.start, 3));
      return { kind: 'weeks', year, month };
    }
    case 'year':
      return { kind: 'years' };
  }
}

/** The page `delta` steps away: a year of months, a month of weeks. The list of years has one page. */
export function shiftPickerPage(page: PickerPage, delta: number): PickerPage {
  switch (page.kind) {
    case 'months':
      return { kind: 'months', year: page.year + delta };
    case 'weeks':
      return { kind: 'weeks', ...addMonths({ year: page.year, month: page.month }, delta) };
    case 'years':
      return page;
  }
}

/**
 * The twelve periods of a year page, January first: the calendar months, or the cycles that end in each
 * month. The cycle that contains the 1st of a month always ends in that month, whatever its start day,
 * so no month-length arithmetic is needed (a start day of 29–31 from an older build included).
 */
export function pickerMonths(def: PeriodDef, year: number): Cycle[] {
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    return def.kind === 'cycle'
      ? cycleContaining(makeLocalDate(year, month, 1), def.startDay)
      : monthRangeOf({ year, month });
  });
}

/** The ISO weeks (Monday–Sunday) that touch a month, in order: four to six rows of a calendar. */
export function pickerWeeks(ym: YearMonth): DateRange[] {
  const last = monthRangeOf(ym).end;
  const weeks: DateRange[] = [];
  for (let week = isoWeekRange(makeLocalDate(ym.year, ym.month, 1)); week.start <= last; ) {
    weeks.push(week);
    week = isoWeekRange(addDays(week.start, 7));
  }
  return weeks;
}

/** The years the year page lists: from the year of the first transaction to the year of `today`. */
export function pickerYears(today: LocalDate, earliest: LocalDate | null): number[] {
  const last = parseLocalDate(today).year;
  const first = earliest === null ? last : Math.min(parseLocalDate(earliest).year, last);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

/**
 * Whether the picker offers a period. Not after the current one, as the › stops there (§6.15), and not
 * one that ends before the first transaction: that page is empty. Without any transaction, only the
 * current period is offered.
 */
export function canPickPeriod(
  range: DateRange,
  current: DateRange,
  earliest: LocalDate | null,
): boolean {
  if (range.start > current.start) return false;
  return range.end >= (earliest ?? current.start);
}
