import type { BudgetProgress } from './budgets';
import { rankBudget } from './budgetTargets';
import { type DateRange, elapsedDays, isWithin } from './cycle';
import { addDays, type LocalDate } from './dates';
import { HISTORY_WINDOW, periodHistory } from './history';
import {
  type CategoryRef,
  countsInTotals,
  isUpcoming,
  type LedgerTx,
  type PeriodSummary,
  rollupToParents,
  spendingByCategory,
  summarizePeriod,
  UNCATEGORIZED,
} from './ledger';
import type { MinorUnits } from './money';
import { type PeriodDef, shiftPeriod } from './period';
import { committedSpend, median } from './stats';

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
 * closed period each earlier period counts in full, whatever its length.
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
  // A closed period compares whole periods: a cut at its own length would drop the end of a longer one (the
  // rent on the 30th, against a February).
  const closed = today > period.end;
  const perPeriod = history.map((entry) => {
    const sameDay = addDays(entry.period.start, days - 1);
    const until: DateRange = {
      start: entry.period.start,
      // A short period (February) ends before the day index of a long one.
      end: closed || sameDay >= entry.period.end ? entry.period.end : sameDay,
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

type RiskInput = Pick<BudgetProgress, 'spent' | 'limit' | 'ratio' | 'overPace' | 'overLimit'> & {
  /** elapsed / length of the budget's own range. */
  pace: number;
  /** True while the range still contains today. */
  open: boolean;
};

/**
 * The budgets that the left card of Home names (docs/redesign.md 3.1): over the limit first, then over the
 * pace, `max` at most. The order inside a group is the order of `rankBudget`, so Home and the budget pages
 * agree. A closed range has no pace: only its overrun counts.
 */
export function budgetsAtRisk<T extends RiskInput>(views: readonly T[], max = 2): T[] {
  return views
    .filter((view) => view.overLimit || (view.open && view.overPace))
    .map((view, index) => ({
      view,
      index,
      rank: rankBudget({ id: String(index), progress: view, pace: view.pace }),
    }))
    .sort((a, b) => b.rank.tier - a.rank.tier || b.rank.score - a.rank.score || a.index - b.index)
    .slice(0, max)
    .map((entry) => entry.view);
}

export interface PeriodClose {
  range: DateRange;
  /** Income minus spend of the closed period. Negative when the period went over. */
  remaining: MinorUnits;
}

/**
 * The line on top of Home on the first day of a period: how the previous period closed. Null on every other
 * day, and null when the previous period has no transaction.
 */
export function previousPeriodClose(
  txs: readonly LedgerTx[],
  def: PeriodDef,
  period: DateRange,
  today: LocalDate,
): PeriodClose | null {
  if (today !== period.start) return null;
  const range = shiftPeriod(def, period, -1);
  if (!txs.some((tx) => isWithin(range, tx.date))) return null;
  return { range, remaining: summarizePeriod(txs, range, today).remaining };
}

/** «12,40 € al giorno, fissi esclusi»: the counted spend without the recurring expenses, for each elapsed day. */
export function discretionaryPerDay(
  txs: readonly LedgerTx[],
  range: DateRange,
  today: LocalDate,
): MinorUnits {
  const days = elapsedDays(range, today);
  if (days === 0) return 0;
  const spent = summarizePeriod(txs, range, today).spent;
  return Math.round((spent - committedSpend(txs, range, today)) / days);
}

/**
 * Which face the «Rimasto» figure shows: `empty` (no income and no expense: a faint zero), `noIncome`
 * (expenses only: «Speso nel periodo»), `full`.
 */
export type HomeSummaryState = 'empty' | 'noIncome' | 'full';

export function homeSummaryState(
  summary: Pick<PeriodSummary, 'income' | 'spent'>,
): HomeSummaryState {
  if (summary.income === 0 && summary.spent === 0) return 'empty';
  return summary.income === 0 ? 'noIncome' : 'full';
}
