import { type DateRange, elapsedDays, isWithin } from './cycle';
import { addDays, type LocalDate } from './dates';
import { HISTORY_WINDOW, periodHistory } from './history';
import {
  type CategoryRef,
  countsInTotals,
  isUpcoming,
  type LedgerTx,
  rollupToParents,
  spendingByCategory,
  UNCATEGORIZED,
} from './ledger';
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

export interface PeriodDay {
  date: LocalDate;
  /** After today: the day shows what is scheduled, not what was spent. */
  future: boolean;
  /** The counted expenses of the day. 0 on a future day. */
  spent: MinorUnits;
  /** The counted expenses of the day by parent category, largest first: the stack under the amount. */
  byCategory: { categoryId: string; amount: MinorUnits }[];
  /** The scheduled expenses of a future day, without the excluded ones. */
  upcoming: MinorUnits;
  /** The parent categories of the scheduled expenses, largest first, two at most: the icons of the cell. */
  upcomingCategoryIds: string[];
}

/** How many category icons a future day shows (mockup `calendar`, `up.slice(0, 2)`). */
const UPCOMING_ICONS = 2;

function largestFirst(
  amounts: ReadonlyMap<string, MinorUnits>,
): { categoryId: string; amount: MinorUnits }[] {
  return [...amounts]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount || a.categoryId.localeCompare(b.categoryId));
}

/**
 * The calendar of Home (docs/redesign.md 3.1): one entry for each day of the period. A day up to today has its
 * counted expenses; a day after today has its scheduled expenses. Income and transfers are not in a day's
 * figure: the list under the calendar shows them.
 */
export function periodDays(
  txs: readonly LedgerTx[],
  range: DateRange,
  today: LocalDate,
  categories: readonly CategoryRef[],
): PeriodDay[] {
  const parentOf = new Map(categories.map((category) => [category.id, category.parentId]));
  const spentBy = new Map<LocalDate, Map<string, MinorUnits>>();
  const upcomingBy = new Map<LocalDate, Map<string, MinorUnits>>();
  for (const tx of txs) {
    if (tx.kind !== 'expense' || tx.excludeFromTotals || !isWithin(range, tx.date)) continue;
    const target = isUpcoming(tx, today) ? upcomingBy : countsInTotals(tx, today) ? spentBy : null;
    if (target === null) continue;
    const leaf = tx.categoryId ?? UNCATEGORIZED;
    const key = parentOf.get(leaf) ?? leaf;
    const ofDay = target.get(tx.date) ?? new Map<string, MinorUnits>();
    ofDay.set(key, (ofDay.get(key) ?? 0) + tx.amount);
    target.set(tx.date, ofDay);
  }
  const days: PeriodDay[] = [];
  for (let date = range.start; date <= range.end; date = addDays(date, 1)) {
    const byCategory = largestFirst(spentBy.get(date) ?? new Map());
    const scheduled = largestFirst(upcomingBy.get(date) ?? new Map());
    days.push({
      date,
      future: date > today,
      spent: byCategory.reduce((sum, entry) => sum + entry.amount, 0),
      byCategory,
      upcoming: scheduled.reduce((sum, entry) => sum + entry.amount, 0),
      upcomingCategoryIds: scheduled.slice(0, UPCOMING_ICONS).map((entry) => entry.categoryId),
    });
  }
  return days;
}
