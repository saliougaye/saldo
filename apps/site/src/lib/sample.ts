import {
  type AccountType,
  addMonths,
  budgetProgress,
  cycleLength,
  daysInMonth,
  diffDays,
  elapsedDays,
  type FirstWeekday,
  type LedgerTx,
  type LocalDate,
  type MoneyFlow,
  makeLocalDate,
  median,
  moneyFlow,
  type PeriodDay,
  parseLocalDate,
  periodDays,
  projectEndOfCycle,
  RECAP_TOP_CATEGORIES,
} from '@saldo/core';
import { accountTypeIcons, heatLevels, periodWeeks } from '@saldo/ui';
import type { CategoryKey } from '../content/en';
import type { SiteContent } from '../content/index';

/**
 * Figures that more than one screen shows, calculated from the sample data so they cannot disagree
 * (spec 0.8a §12). The over-pace rule is `@saldo/core`'s own `budgetProgress`.
 */
type Sample = SiteContent['sample'];

type SampleCategory = Sample['categories'][CategoryKey];

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export function incomeTotal(sample: Sample): number {
  return sum(sample.income.map((entry) => entry.amount));
}

export function expensesTotal(sample: Sample): number {
  return sum(Object.values(sample.spent));
}

export function leftToSpend(sample: Sample): number {
  return incomeTotal(sample) - expensesTotal(sample);
}

/** Day of the period and its length: «day 13 of 30». */
export function periodDay(sample: Sample): {
  elapsed: number;
  length: number;
  pace: number;
  daysLeft: number;
} {
  const elapsed = elapsedDays(sample.period, sample.period.today);
  const length = cycleLength(sample.period);
  return { elapsed, length, pace: elapsed / length, daysLeft: length - elapsed };
}

interface BudgetState {
  category: CategoryKey;
  spent: number;
  limit: number;
  ratio: number;
  overPace: boolean;
  overLimit: boolean;
}

export function budgetStates(sample: Sample): BudgetState[] {
  const { pace } = periodDay(sample);
  const spending = new Map<string, number>(Object.entries(sample.spent));
  return sample.budgets.map((budget) => {
    const progress = budgetProgress(
      { categoryIds: [budget.category], amount: budget.limit, alertThreshold: null },
      spending,
      [{ id: budget.category, parentId: null }],
      pace,
    );
    return { category: budget.category, ...progress };
  });
}

export function spendableTotal(sample: Sample): number {
  return sum(sample.accounts.spending.map((account) => account.balance));
}

export function netWorth(sample: Sample): number {
  return spendableTotal(sample) + sum(sample.accounts.savings.map((account) => account.balance));
}

export function cardDue(sample: Sample): number {
  return sample.card.accrued + sample.card.statement;
}

/**
 * The net worth at each of the last eight month ends, for the line of Conti (redesign 3.4). The sample has no
 * other history: the card's `history` (what it owed) moves, every other account stays at today's balance. The
 * last point is `netWorth`, since the last month of `history` is what the card owes today.
 */
export function netWorthHistory(sample: Sample): number[] {
  const withoutCard = netWorth(sample) + cardDue(sample);
  return sample.card.history.map((owed) => withoutCard - owed);
}

/**
 * The type of a sample account, for the `accountTypes.*` label that a row of Conti shows. The sample stores no
 * type: the card is `sample.card`, and each other account has the icon of its type (`accountTypeIcons`).
 */
export function accountType(
  sample: Sample,
  account: Sample['accounts']['spending'][number],
): AccountType {
  if (account === sample.accounts.spending[sample.card.accountIndex]) return 'credit_card';
  if (sample.accounts.savings.includes(account)) {
    return account.icon === accountTypeIcons.investment ? 'investment' : 'savings';
  }
  if (account.icon === accountTypeIcons.cash) return 'cash';
  return account.icon === accountTypeIcons.debit_card ? 'debit_card' : 'checking';
}

interface GoalState {
  ratio: number;
  /** elapsed / length from the start to the deadline; null without a deadline. */
  pace: number | null;
  /** Saved minus where the pace says the goal should be, in cents. */
  gap: number;
}

export function goalState(goal: Sample['goals'][number], today: string): GoalState {
  const ratio = goal.saved / goal.target;
  if (goal.deadline === null) return { ratio, pace: null, gap: 0 };
  const pace = diffDays(goal.start, today) / diffDays(goal.start, goal.deadline);
  return { ratio, pace, gap: Math.round(goal.saved - goal.target * pace) };
}

/** What a sample entry costs in an average month: weekly entries count 52/12 times. */
export function monthlyOf(entry: Sample['recurring'][number]): number {
  return entry.cadence === 'weekly' ? Math.round((entry.amount * 52) / 12) : entry.amount;
}

/** Recurring cost per month. */
export function recurringPerMonth(sample: Sample): {
  expenses: number;
  income: number;
  share: number;
} {
  let expenses = 0;
  let income = 0;
  for (const entry of sample.recurring) {
    const monthly = monthlyOf(entry);
    if (monthly < 0) expenses += monthly;
    else income += monthly;
  }
  return { expenses, income, share: income > 0 ? Math.round((-expenses / income) * 100) : 0 };
}

/** The cards of Ricorrenti (redesign 3.6): monthly first, as the app orders them (A7). */
export function recurringGroups(sample: Sample) {
  return (['monthly', 'weekly'] as const)
    .map((cadence) => {
      const entries = sample.recurring.filter((entry) => entry.cadence === cadence);
      const expensePerMonth = sum(entries.map(monthlyOf).filter((amount) => amount < 0));
      return { cadence, entries, expensePerMonth };
    })
    .filter((group) => group.entries.length > 0);
}

/**
 * The account a recurring entry runs on, for the subtitle of its row: the card, when the card's rows already
 * show the entry; else the account that pays the card.
 */
export function recurringAccount(sample: Sample, entry: Sample['recurring'][number]): string {
  const onCard = sample.card.recent.some((row) => row.title === entry.title);
  return onCard
    ? (sample.accounts.spending[sample.card.accountIndex]?.name ?? '')
    : sample.card.payFrom;
}

/**
 * The recap of the closed period, as `periodRecap` of `@saldo/core` shapes it: the largest categories and the sum
 * of the rest, and the one listed category that grew most against its usual amount (`mover`).
 */
export function recapFigures(sample: Sample) {
  const recap = sample.recap;
  const rows = (Object.entries(recap.spent) as [CategoryKey, number][]).sort((a, b) => b[1] - a[1]);
  const expenses = sum(rows.map(([, amount]) => amount));
  const shown = rows.slice(0, RECAP_TOP_CATEGORIES);
  const rest = rows.slice(RECAP_TOP_CATEGORIES);
  const above: Partial<Record<CategoryKey, number>> = recap.aboveUsual;
  let mover: { category: CategoryKey; percent: number } | null = null;
  for (const [category] of shown) {
    const percent = above[category] ?? 0;
    if (percent > 0 && (mover === null || percent > mover.percent)) mover = { category, percent };
  }
  return {
    expenses,
    net: recap.income - expenses,
    shown,
    mover,
    rest: { count: rest.length, amount: sum(rest.map(([, amount]) => amount)) },
  };
}

/**
 * The monthly recurring expenses that already ran this period: their next date is after the period end. Home's
 * «… a day» leaves them out, as `discretionaryPerDay` does in the app. Statistics shows them as «Fixed costs».
 */
export function committedThisPeriod(sample: Sample): number {
  return sum(ranThisPeriod(sample).map((entry) => -entry.amount));
}

function ranThisPeriod(sample: Sample): Sample['recurring'] {
  return sample.recurring.filter(
    (entry) => entry.cadence === 'monthly' && entry.amount < 0 && entry.next > sample.period.end,
  );
}

/** The day a monthly entry ran: one month before its next date. */
function monthBefore(date: LocalDate): LocalDate {
  const { year, month, day } = parseLocalDate(date);
  const before = addMonths({ year, month }, -1);
  return makeLocalDate(
    before.year,
    before.month,
    Math.min(day, daysInMonth(before.year, before.month)),
  );
}

const categoryRefs = (sample: Sample) =>
  Object.keys(sample.categories).map((id) => ({ id, parentId: null }));

function flowOf(sample: Sample, ledger: readonly LedgerTx[]): MoneyFlow {
  const { period } = sample;
  return moneyFlow({
    txs: ledger,
    range: period,
    today: period.today,
    categories: categoryRefs(sample),
  });
}

/**
 * The rows of the period, as the `@saldo/core` rules of Statistics read them: the income, then the expenses of
 * `days`, `card.recent` and `earlier`. An expense with the title of a recurring entry that ran is that entry, so
 * it is fixed (`recurrenceId`). An entry that ran and that no list shows is a row on its day. The expenses must
 * add up to `spent` for each category, and the fixed ones to `committedThisPeriod`. If they do not, the build
 * fails, so no two screens disagree.
 */
export function periodLedger(sample: Sample): LedgerTx[] {
  const ran = ranThisPeriod(sample);
  const fixedTitles = new Set(ran.map((entry) => entry.title));
  const listed = [...sample.days.flatMap((day) => day.entries), ...sample.card.recent].filter(
    (entry) => entry.amount < 0,
  );
  const listedTitles = new Set(listed.map((entry) => entry.title));
  const rows: {
    title: string;
    category: CategoryKey;
    amount: number;
    date: LocalDate;
    excluded?: boolean;
  }[] = [
    ...sample.income,
    ...listed,
    ...sample.earlier.map((entry) => ({ ...entry, title: '' })),
    ...ran
      .filter((entry) => !listedTitles.has(entry.title))
      .map((entry) => ({ ...entry, date: monthBefore(entry.next) })),
  ];
  const ledger = rows.map(
    (row, index): LedgerTx => ({
      id: `sample-${index}`,
      kind: row.amount < 0 ? 'expense' : 'income',
      amount: Math.abs(row.amount),
      date: row.date,
      accountId: 'sample',
      toAccountId: null,
      categoryId: row.category,
      tagIds: [],
      excludeFromTotals: row.excluded === true,
      recurrenceId: row.amount < 0 && fixedTitles.has(row.title) ? row.title : null,
      description: row.title,
    }),
  );
  const spent: Partial<Record<string, number>> = sample.spent;
  const { categories, fixed } = flowOf(sample, ledger);
  const differs =
    fixed !== committedThisPeriod(sample) ||
    categories.length !== Object.keys(spent).length ||
    categories.some((entry) => spent[entry.categoryId] !== entry.amount);
  if (differs) throw new Error('The rows of the sample period do not add up to "spent".');
  return ledger;
}

/** Statistics' «Where the money goes» and «Where it went»: `moneyFlow` of `@saldo/core` over the period's rows. */
export function periodFlow(sample: Sample): MoneyFlow {
  return flowOf(sample, periodLedger(sample));
}

/** Statistics' «Day by day»: `periodDays` of `@saldo/core`, one entry for each day of the period. */
export function periodSpendDays(sample: Sample): PeriodDay[] {
  const { period } = sample;
  return periodDays(periodLedger(sample), period, period.today, categoryRefs(sample));
}

/** The sample category of an id that `@saldo/core` returns. Undefined for an id that is not a category. */
export function categoryOf(sample: Sample, id: string): SampleCategory | undefined {
  const categories: Partial<Record<string, SampleCategory>> = sample.categories;
  return categories[id];
}

/** Home's calendar head: the spend of each elapsed day, without the fixed expenses. */
export function perDayWithoutFixed(sample: Sample): number {
  const { elapsed } = periodDay(sample);
  return Math.round((expensesTotal(sample) - committedThisPeriod(sample)) / elapsed);
}

interface WeekCell {
  date: LocalDate;
  day: number;
  future: boolean;
  /** Counted expenses of the day; scheduled ones on a future day. */
  amount: number;
  /** Largest first: the stack under a past day, the icons of a future one. */
  categories: { category: CategoryKey; amount: number }[];
  /** 0 to 4, `heatLevels` over the days of the period, as the app ranks them. 0 on a future day. */
  heat: number;
}

/** The week of Home's closed calendar: the week that holds today, in the locale's first weekday. */
export function homeWeek(sample: Sample, firstWeekday: FirstWeekday): (WeekCell | null)[] {
  const { start, end, today } = sample.period;
  const week = periodWeeks(start, end, firstWeekday).find((days) => days.includes(today)) ?? [];
  const byDay = (date: LocalDate) => {
    const future = date > today;
    const entries = future
      ? sample.upcoming.first.filter((entry) => entry.date === date)
      : (sample.days.find((day) => day.date === date)?.entries ?? []);
    const totals = new Map<CategoryKey, number>();
    for (const entry of entries) {
      if (entry.amount >= 0 || entry.excluded === true) continue;
      totals.set(entry.category, (totals.get(entry.category) ?? 0) - entry.amount);
    }
    const categories = [...totals]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    return { future, amount: sum(categories.map((part) => part.amount)), categories };
  };
  const cells = week.map((date) =>
    date === null ? null : { date, day: Number(date.slice(8)), ...byDay(date) },
  );
  // The app ranks a day among every day of the period (`HomeCalendar`), so one small day is not the hottest.
  const levels = heatLevels(sample.days.map((day) => byDay(day.date).amount));
  const heatOf = new Map(sample.days.map((day, index) => [day.date, levels[index] ?? 0]));
  return cells.map((cell) =>
    cell === null ? null : { ...cell, heat: cell.future ? 0 : (heatOf.get(cell.date) ?? 0) },
  );
}

/** The usual spend of a whole period: the median of the closed periods of `cashflow`. Null without one. */
export function usualSpend(sample: Sample): number | null {
  const closed = sample.cashflow.filter(
    (bar) => bar.current !== true && bar.forecast === undefined,
  );
  const usual = median(closed.map((bar) => bar.expenses));
  return usual === null ? null : Math.round(usual);
}

interface UsualGap {
  /** Spent so far minus the usual to the same day. */
  gap: number;
  /** «Mostly …»: up to two categories on the side of the gap, the largest first. */
  explains: { category: CategoryKey; gap: number }[];
  /** Every category of `spent`, the largest gap first. `asUsual`: the gap is under the noise. */
  rows: { category: CategoryKey; gap: number; asUsual: boolean }[];
}

/**
 * The spend so far against the usual to the same day (`usualGap` of `@saldo/core`), from `spentChange`: a category
 * that is p% over its usual spent `usual × (1 + p / 100)`. A category without a change is as usual. `noise` is
 * `gapNoise`: a smaller gap explains nothing.
 */
export function usualGapToDate(sample: Sample, noise: number): UsualGap {
  const changes: Partial<Record<CategoryKey, number>> = sample.spentChange;
  const rows = (Object.entries(sample.spent) as [CategoryKey, number][])
    .map(([category, spent]) => {
      const gap = spent - Math.round(spent / (1 + (changes[category] ?? 0) / 100));
      return { category, gap, asUsual: Math.abs(gap) < noise };
    })
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  const gap = sum(rows.map((row) => row.gap));
  const explains =
    Math.abs(gap) < noise
      ? []
      : rows.filter((row) => !row.asUsual && Math.sign(row.gap) === Math.sign(gap)).slice(0, 2);
  return { gap, explains, rows };
}

interface PeriodEnd {
  projected: number;
  /** Income so far minus `projected`. */
  balance: number;
  daysLeft: number;
  overUsual: boolean;
  perDay: { kind: 'usual' | 'even'; amount: number } | null;
}

/**
 * Statistics' «At the end of the period» (`periodEnd` of `@saldo/core`): the spend at this pace plus what is
 * scheduled, and what to spend a day until the end. `upcoming.total` holds expenses only. Null without a usual.
 */
export function periodEndEstimate(sample: Sample): PeriodEnd | null {
  const usual = usualSpend(sample);
  if (usual === null) return null;
  const { elapsed, length, daysLeft } = periodDay(sample);
  const spent = expensesTotal(sample);
  const income = incomeTotal(sample);
  const upcoming = -sample.upcoming.total;
  const projected = projectEndOfCycle({
    spent,
    committed: committedThisPeriod(sample),
    elapsed,
    length,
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
  return { projected, balance: income - projected, daysLeft, overUsual: projected > usual, perDay };
}
