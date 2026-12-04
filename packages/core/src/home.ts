import { type DateRange, elapsedDays } from './cycle';
import { addDays, type LocalDate } from './dates';
import { HISTORY_WINDOW, periodHistory } from './history';
import { type CategoryRef, type LedgerTx, rollupToParents, spendingByCategory } from './ledger';
import type { MinorUnits } from './money';
import type { PeriodDef } from './period';
import { median } from './stats';

export interface UsualToDate {
  /** Parent category id → the usual spend up to the same day index. A category with a usual of 0 is absent. */
  byCategory: Map<string, MinorUnits>;
  /** The sum of `byCategory`: the gaps of the categories add up to the total gap. */
  total: MinorUnits;
  /** How many used periods the medians read. 0 means that there is no usual yet. */
  periods: number;
}

/**
 * «Il solito» at the same day (docs/redesign.md 3.1 and 3.3). For each parent category: the median, over the
 * last `count` used periods, of the counted spend from the start of the period to the same day index. On a
 * closed period the day index is the whole length, so each period counts in full.
 */
export function usualToDate(input: {
  txs: readonly LedgerTx[];
  def: PeriodDef;
  period: DateRange;
  today: LocalDate;
  categories: readonly CategoryRef[];
  count?: number;
}): UsualToDate {
  const { txs, def, period, today, categories, count = HISTORY_WINDOW } = input;
  const days = elapsedDays(period, today);
  const history = periodHistory(txs, def, period, count);
  if (history.length === 0 || days === 0) {
    return { byCategory: new Map(), total: 0, periods: history.length };
  }
  const perPeriod = history.map((entry) => {
    const sameDay = addDays(entry.period.start, days - 1);
    const until: DateRange = {
      start: entry.period.start,
      // A short period (February) ends before the day index of a long one.
      end: sameDay < entry.period.end ? sameDay : entry.period.end,
    };
    return rollupToParents(spendingByCategory(entry.txs, until, today), categories);
  });
  const ids = new Set(perPeriod.flatMap((amounts) => [...amounts.keys()]));
  const byCategory = new Map<string, MinorUnits>();
  let total = 0;
  for (const id of ids) {
    const usual = Math.round(median(perPeriod.map((amounts) => amounts.get(id) ?? 0)) ?? 0);
    if (usual === 0) continue;
    byCategory.set(id, usual);
    total += usual;
  }
  return { byCategory, total, periods: history.length };
}
