import {
  canPickPeriod,
  type DateRange,
  type LocalDate,
  makeLocalDate,
  type PeriodDef,
  parseLocalDate,
  periodContaining,
  pickerMonths,
  pickerWeeks,
  pickerYears,
  summarizePeriod,
  yearRange,
} from '@saldo/core';
import type { FinanceScope } from '../../server/trpc/scope';

const MONTHS: PeriodDef = { kind: 'month', startDay: 1 };

/** The page the picker asks for. `month` is read only for weeks, which come one month at a time. */
export interface PeriodPickerInput {
  year: number;
  month: number;
}

export interface PeriodPickerPage {
  /** The date of the first transaction, or null before there is one. */
  earliest: LocalDate | null;
  /** The periods of the page in reading order, with their spending. Null where the picker offers no link. */
  periods: {
    start: LocalDate;
    end: LocalDate;
    spent: number | null;
    /** For a year: the spending of each calendar month, January first, for the bars under the total. */
    months?: number[];
  }[];
}

/**
 * One page of the period picker: the twelve months or cycles of `year`, the weeks of `month`, or every year
 * with data, as the user's period kind asks. The page shape comes from `@saldo/core`, so the client draws the
 * same cells before the amounts arrive.
 */
export function periodPicker(scope: FinanceScope, input: PeriodPickerInput): PeriodPickerPage {
  const { data, def, today } = scope;
  const txs = data.transactions;
  let earliest: LocalDate | null = null;
  for (const tx of txs) if (earliest === null || tx.date < earliest) earliest = tx.date;
  const current = periodContaining(def, today);
  let ranges: DateRange[];
  if (def.kind === 'week') ranges = pickerWeeks(input);
  else if (def.kind === 'year')
    ranges = pickerYears(today, earliest).map((year) => yearRange(makeLocalDate(year, 1, 1)));
  else ranges = pickerMonths(def, input.year);
  return {
    earliest,
    periods: ranges.map((range) => {
      const open = canPickPeriod(range, current, earliest);
      const spent = open ? summarizePeriod(txs, range, today).spent : null;
      if (def.kind !== 'year' || !open) return { start: range.start, end: range.end, spent };
      const months = pickerMonths(MONTHS, parseLocalDate(range.start).year).map(
        (month) => summarizePeriod(txs, month, today).spent,
      );
      return { start: range.start, end: range.end, spent, months };
    }),
  };
}
