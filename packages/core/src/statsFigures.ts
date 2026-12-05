import { cycleLength, type DateRange, elapsedDays, isWithin } from './cycle';
import type { LocalDate } from './dates';
import { type ForecastPeriod, type ForecastRecurrence, forecastPeriods } from './forecast';
import { categorySpendHistory, periodHistory, periodSpendHistory } from './history';
import { usualToDate } from './home';
import {
  type CategoryRef,
  countsInTotals,
  type LedgerTx,
  rollupToParents,
  spendingByCategory,
  summarizePeriod,
  UNCATEGORIZED,
} from './ledger';
import type { MinorDigits, MinorUnits } from './money';
import type { PeriodDef } from './period';
import { committedSpend, median, projectEndOfCycle, upcomingExpenses } from './stats';

/** A gap smaller than 5 units of the currency reads «come al solito» (docs/redesign.md 3.3). */
export function gapNoise(minorDigits: MinorDigits): MinorUnits {
  return 5 * 10 ** minorDigits;
}

/** The end-of-period estimate needs this many days left: with fewer, the spend so far is the answer. */
export const PERIOD_END_MIN_DAYS = 3;

/** A day reads as a spike above this many times the average day of the period. */
export const SPIKE_RATIO = 1.4;

export interface CategoryGap {
  /** A parent category, or `UNCATEGORIZED`. */
  categoryId: string;
  spent: MinorUnits;
  /** The usual to the same day. Null when no period of the history spent on the category: «nuova». */
  usual: MinorUnits | null;
  /** `spent − usual`, with a usual of 0 for a new category. */
  gap: MinorUnits;
  /** The gap is under the noise: the row reads «come al solito». */
  asUsual: boolean;
}

export interface UsualGap {
  /** False before the first used period: «Il solito arriva dopo il primo periodo chiuso». */
  hasHistory: boolean;
  spent: MinorUnits;
  usual: MinorUnits | null;
  gap: MinorUnits | null;
  /** Every category of this period or of the history, the largest gap first. The gaps add up to `gap`. */
  rows: CategoryGap[];
  /** The rows with a gap of `noise` or more: «Rispetto al solito». */
  notable: CategoryGap[];
  /** Up to two notable rows on the side of the total gap: «Soprattutto …». Empty when the total is noise. */
  explains: CategoryGap[];
}

/**
 * The spend of a period against the usual to the same day (docs/redesign.md 3.3), in total and for each parent
 * category. On a closed period the same day is the last day, so it compares whole periods.
 */
export function usualGap(input: {
  txs: readonly LedgerTx[];
  def: PeriodDef;
  period: DateRange;
  today: LocalDate;
  categories: readonly CategoryRef[];
  noise: MinorUnits;
}): UsualGap {
  const { txs, def, period, today, categories, noise } = input;
  const spentBy = rollupToParents(spendingByCategory(txs, period, today), categories);
  const spent = [...spentBy.values()].reduce((sum, amount) => sum + amount, 0);
  const usual = usualToDate({ txs, def, period, today, categories });
  if (usual.periods === 0) {
    return {
      hasHistory: false,
      spent,
      usual: null,
      gap: null,
      rows: [],
      notable: [],
      explains: [],
    };
  }
  const seen = new Set(
    categorySpendHistory(periodHistory(txs, def, period), categories, today).flatMap((amounts) => [
      ...amounts.keys(),
    ]),
  );
  const ids = new Set([...spentBy.keys(), ...usual.byCategory.keys(), ...seen]);
  const rows = [...ids]
    .map((categoryId): CategoryGap => {
      const categorySpent = spentBy.get(categoryId) ?? 0;
      const categoryUsual = usual.byCategory.get(categoryId) ?? (seen.has(categoryId) ? 0 : null);
      const gap = categorySpent - (categoryUsual ?? 0);
      return {
        categoryId,
        spent: categorySpent,
        usual: categoryUsual,
        gap,
        asUsual: Math.abs(gap) < noise,
      };
    })
    .filter((row) => row.spent !== 0 || row.usual !== 0)
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap) || a.categoryId.localeCompare(b.categoryId));
  const gap = spent - usual.total;
  const notable = rows.filter((row) => !row.asUsual);
  const explains =
    Math.abs(gap) < noise
      ? []
      : notable.filter((row) => Math.sign(row.gap) === Math.sign(gap)).slice(0, 2);
  return { hasHistory: true, spent, usual: usual.total, gap, rows, notable, explains };
}

export interface PeriodEnd {
  /** The spend at the end of the period at this pace (`projectEndOfCycle`). */
  projected: MinorUnits;
  /** Income so far minus `projected`: «A fine periodo ≈ …». */
  balance: MinorUnits;
  /** The days after today. */
  daysLeft: number;
  /** The usual spend of a whole period: the median of the used periods of the history. */
  usual: MinorUnits;
  overUsual: boolean;
  /**
   * What to spend a day until the end. `usual`: to stay within the usual. `even`: to stay out of the red.
   * Null when the income does not cover the expenses already planned.
   */
  perDay: { kind: 'usual' | 'even'; amount: MinorUnits } | null;
}

/**
 * «A fine periodo» (docs/redesign.md 3.3). Null when `today` is not in the period, when fewer than
 * `PERIOD_END_MIN_DAYS` days are left, or before the first used period.
 */
export function periodEnd(input: {
  txs: readonly LedgerTx[];
  def: PeriodDef;
  period: DateRange;
  today: LocalDate;
}): PeriodEnd | null {
  const { txs, def, period, today } = input;
  if (!isWithin(period, today)) return null;
  const elapsed = elapsedDays(period, today);
  const daysLeft = cycleLength(period) - elapsed;
  if (daysLeft < PERIOD_END_MIN_DAYS) return null;
  const history = periodHistory(txs, def, period);
  const usualSpend = median(periodSpendHistory(history, today));
  if (usualSpend === null) return null;
  const usual = Math.round(usualSpend);
  const { income, spent } = summarizePeriod(txs, period, today);
  const upcoming = upcomingExpenses(txs, period, today);
  const projected = projectEndOfCycle({
    spent,
    committed: committedSpend(txs, period, today),
    elapsed,
    length: cycleLength(period),
    upcoming,
  });
  const withinUsual = Math.floor((usual - spent - upcoming) / daysLeft);
  const even = Math.floor((income - spent - upcoming) / daysLeft);
  const perDay =
    withinUsual > 0
      ? { kind: 'usual' as const, amount: withinUsual }
      : even > 0
        ? { kind: 'even' as const, amount: even }
        : null;
  return {
    projected,
    balance: income - projected,
    daysLeft,
    usual,
    overUsual: projected > usual,
    perDay,
  };
}

export interface PeriodColumn {
  range: DateRange;
  kind: 'closed' | 'current' | 'forecast';
  /** Counted expenses (of the category, with `categoryId`). A forecast column holds its estimate. */
  spent: MinorUnits;
  income: MinorUnits;
  /** The end-of-period estimate of the current column. Null on the other columns and with a category. */
  projected: MinorUnits | null;
  /** «Restano»: income − spent, or income − projected on the current column. Null with a category. */
  remaining: MinorUnits | null;
  /** The lightest and the heaviest spend of a forecast column. Null on the other columns and with a category. */
  spread: { min: MinorUnits; max: MinorUnits } | null;
}

/**
 * The columns of «Periodi» (docs/redesign.md 3.3): the used closed periods of the history (up to 6, oldest
 * first), the current period, and up to 3 forecast periods. With `categoryId`, the spend of that parent
 * category; a forecast column then holds the median of the periods that spent on it.
 */
export function periodColumns(input: {
  txs: readonly LedgerTx[];
  recurrences: readonly ForecastRecurrence[];
  def: PeriodDef;
  /** The period that holds `today`. */
  current: DateRange;
  today: LocalDate;
  /** Net worth today: where the balance chain of the forecast starts. */
  balance: MinorUnits;
  categories: readonly CategoryRef[];
  categoryId?: string | null;
  /**
   * `forecastPeriods` of the same input, when the caller has it already: the forecast then runs once. Null is
   * «no forecast yet». Leave it out and `periodColumns` runs it.
   */
  forecast?: readonly ForecastPeriod[] | null;
}): { columns: PeriodColumn[]; usual: MinorUnits | null } {
  const { txs, recurrences, def, current, today, balance, categories } = input;
  const categoryId = input.categoryId ?? null;
  const history = periodHistory(txs, def, current).reverse();
  const spentOf = (rows: readonly LedgerTx[], range: DateRange): MinorUnits =>
    categoryId === null
      ? summarizePeriod(rows, range, today).spent
      : (rollupToParents(spendingByCategory(rows, range, today), categories).get(categoryId) ?? 0);

  const closed = history.map((entry): PeriodColumn => {
    const { income } = summarizePeriod(entry.txs, entry.period, today);
    const spent = spentOf(entry.txs, entry.period);
    return {
      range: entry.period,
      kind: 'closed',
      spent,
      income,
      projected: null,
      remaining: categoryId === null ? income - spent : null,
      spread: null,
    };
  });

  const { income } = summarizePeriod(txs, current, today);
  const end = categoryId === null ? periodEnd({ txs, def, period: current, today }) : null;
  const currentSpent = spentOf(txs, current);
  const running: PeriodColumn = {
    range: current,
    kind: 'current',
    spent: currentSpent,
    income,
    projected: end?.projected ?? null,
    remaining: categoryId === null ? income - (end?.projected ?? currentSpent) : null,
    spread: null,
  };

  const pastValues = closed.map((column) => column.spent);
  const categoryUsual = median(pastValues.filter((value) => value > 0));
  const usualValue = categoryId === null ? median(pastValues) : categoryUsual;
  const usual = usualValue === null ? null : Math.round(usualValue);

  const forecast =
    (input.forecast === undefined
      ? forecastPeriods({ txs, recurrences, def, period: current, today, balance })
      : input.forecast) ?? [];
  const ahead = forecast.map(
    (period): PeriodColumn =>
      categoryId === null
        ? {
            range: period.range,
            kind: 'forecast',
            spent: period.expenses,
            income: period.income,
            projected: null,
            remaining: period.income - period.expenses,
            spread: { min: period.expensesMin, max: period.expensesMax },
          }
        : {
            range: period.range,
            kind: 'forecast',
            spent: categoryUsual === null ? 0 : Math.round(categoryUsual),
            income: period.income,
            projected: null,
            remaining: null,
            spread: null,
          },
  );
  return { columns: [...closed, running, ...ahead], usual };
}

export interface MoneyFlow {
  income: MinorUnits;
  spent: MinorUnits;
  /** Expenses of recurring rows. */
  fixed: MinorUnits;
  variable: MinorUnits;
  /** «Restano»: what the income leaves. 0 when the expenses are larger. */
  left: MinorUnits;
  /** «Dai risparmi»: what the income does not cover. 0 when the income is larger. */
  fromSavings: MinorUnits;
  /** Income by parent category, the largest first. */
  sources: { categoryId: string; amount: MinorUnits }[];
  /** Expenses by parent category, the largest first, each split into fixed and variable. */
  categories: { categoryId: string; amount: MinorUnits; fixed: MinorUnits; variable: MinorUnits }[];
}

/** «Dove vanno i soldi» (docs/redesign.md 3.3): the counted rows of the period up to `today`. */
export function moneyFlow(input: {
  txs: readonly LedgerTx[];
  range: DateRange;
  today: LocalDate;
  categories: readonly CategoryRef[];
}): MoneyFlow {
  const { txs, range, today, categories } = input;
  const parentOf = new Map(categories.map((category) => [category.id, category.parentId]));
  const parent = (id: string | null): string => {
    if (id === null) return UNCATEGORIZED;
    return parentOf.get(id) ?? id;
  };
  let income = 0;
  let spent = 0;
  let fixed = 0;
  const sources = new Map<string, MinorUnits>();
  const byCategory = new Map<
    string,
    { amount: MinorUnits; fixed: MinorUnits; variable: MinorUnits }
  >();
  for (const tx of txs) {
    if (!isWithin(range, tx.date) || !countsInTotals(tx, today)) continue;
    const id = parent(tx.categoryId);
    if (tx.kind === 'income') {
      income += tx.amount;
      sources.set(id, (sources.get(id) ?? 0) + tx.amount);
      continue;
    }
    spent += tx.amount;
    const entry = byCategory.get(id) ?? { amount: 0, fixed: 0, variable: 0 };
    entry.amount += tx.amount;
    if (tx.recurrenceId === null) entry.variable += tx.amount;
    else {
      entry.fixed += tx.amount;
      fixed += tx.amount;
    }
    byCategory.set(id, entry);
  }
  const largestFirst = <T extends { amount: MinorUnits; categoryId: string }>(a: T, b: T) =>
    b.amount - a.amount || a.categoryId.localeCompare(b.categoryId);
  return {
    income,
    spent,
    fixed,
    variable: spent - fixed,
    left: Math.max(0, income - spent),
    fromSavings: Math.max(0, spent - income),
    sources: [...sources]
      .map(([categoryId, amount]) => ({ categoryId, amount }))
      .sort(largestFirst),
    categories: [...byCategory]
      .map(([categoryId, entry]) => ({ categoryId, ...entry }))
      .sort(largestFirst),
  };
}

/**
 * The expense list under a chart (docs/redesign.md 3.3): the counted expenses of `range` up to `today`, of a
 * parent category and its children when `categoryId` is set, the largest first. `UNCATEGORIZED` lists the
 * expenses without a category.
 */
export function expenseList<T extends LedgerTx>(input: {
  txs: readonly T[];
  range: DateRange;
  today: LocalDate;
  categoryId: string | null;
  categories: readonly CategoryRef[];
}): T[] {
  const { txs, range, today, categoryId, categories } = input;
  const parentOf = new Map(categories.map((category) => [category.id, category.parentId]));
  return txs
    .filter(
      (tx) =>
        tx.kind === 'expense' &&
        isWithin(range, tx.date) &&
        countsInTotals(tx, today) &&
        (categoryId === null ||
          tx.categoryId === categoryId ||
          (categoryId === UNCATEGORIZED && tx.categoryId === null) ||
          (tx.categoryId !== null && parentOf.get(tx.categoryId) === categoryId)),
    )
    .sort(
      (a, b) => b.amount - a.amount || b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
    );
}

/**
 * «2,3 volte la media del periodo»: a day against the average day of the period so far. Null for an ordinary
 * day. `ratio` has one decimal.
 */
export function daySpike(input: {
  dayTotal: MinorUnits;
  spent: MinorUnits;
  elapsed: number;
}): { ratio: number; average: MinorUnits } | null {
  const { dayTotal, spent, elapsed } = input;
  if (elapsed <= 0 || spent <= 0) return null;
  const average = spent / elapsed;
  const ratio = dayTotal / average;
  if (ratio <= SPIKE_RATIO) return null;
  return { ratio: Math.round(ratio * 10) / 10, average: Math.round(average) };
}

/**
 * A period without statistics yet (mockup `emptyCard`, «… non ha ancora transazioni»): no row of the period on or
 * before `today`. The statistics start from the first row, so a period with only scheduled rows is empty. Each app
 * shows the empty card on a period that is not a forecast.
 */
export function periodIsEmpty(input: {
  txs: readonly Pick<LedgerTx, 'date'>[];
  range: DateRange;
  today: LocalDate;
}): boolean {
  const { txs, range, today } = input;
  return !txs.some((tx) => tx.date <= today && isWithin(range, tx.date));
}

export type FlowCategory = MoneyFlow['categories'][number];

export interface FoldedFlowCategories {
  /** The `max` largest categories, the most fixed first, then the largest. */
  kept: FlowCategory[];
  /** The other categories in one node, «Altre (n)». Null when nothing was folded. */
  others: {
    count: number;
    amount: MinorUnits;
    fixed: MinorUnits;
    variable: MinorUnits;
    /** The largest first. */
    categoryIds: string[];
  } | null;
}

/**
 * The categories of «Dove vanno i soldi» (docs/redesign.md 3.3, mockup `sankey`): the `max` largest, ordered so
 * that the ribbons from «Fisse» come first, and the rest folded into «Altre (n)». A category without spend is
 * left out.
 */
export function foldFlowCategories(
  categories: readonly FlowCategory[],
  max: number,
): FoldedFlowCategories {
  // `sort` is stable: equal amounts keep the order of `moneyFlow`.
  const ranked = categories.filter((entry) => entry.amount > 0).sort((a, b) => b.amount - a.amount);
  const kept = ranked.slice(0, max).sort((a, b) => b.fixed - a.fixed || b.amount - a.amount);
  const rest = ranked.slice(max);
  if (rest.length === 0) return { kept, others: null };
  const total = (pick: (entry: FlowCategory) => MinorUnits) =>
    rest.reduce((sum, entry) => sum + pick(entry), 0);
  return {
    kept,
    others: {
      count: rest.length,
      amount: total((entry) => entry.amount),
      fixed: total((entry) => entry.fixed),
      variable: total((entry) => entry.variable),
      categoryIds: rest.map((entry) => entry.categoryId),
    },
  };
}

/** How many categories «Giorno per giorno» colours: the rest is «Altre». */
export const DAILY_SERIES_MAX = 5;

/**
 * The colours of «Giorno per giorno» (docs/redesign.md 3.3): the parent categories with the largest counted spend
 * of the period up to `today`, `max` at most. `hasOthers`: more categories spent, and their part of a day is
 * «Altre».
 */
export function dailySeries(input: {
  txs: readonly LedgerTx[];
  range: DateRange;
  today: LocalDate;
  categories: readonly CategoryRef[];
  max?: number;
}): { categoryIds: string[]; hasOthers: boolean } {
  const { txs, range, today, categories, max = DAILY_SERIES_MAX } = input;
  const ranked = [...rollupToParents(spendingByCategory(txs, range, today), categories)]
    .filter(([, amount]) => amount > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  return {
    categoryIds: ranked.slice(0, max).map(([id]) => id),
    hasOthers: ranked.length > max,
  };
}
