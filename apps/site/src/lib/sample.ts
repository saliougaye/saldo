import {
  budgetProgress,
  cycleLength,
  diffDays,
  elapsedDays,
  type FirstWeekday,
  type LocalDate,
} from '@saldo/core';
import { heatLevels, periodWeeks } from '@saldo/ui';
import type { CategoryKey } from '../content/en';
import type { SiteContent } from '../content/index';

/**
 * Figures that more than one screen shows, calculated from the sample data so they cannot disagree
 * (spec 0.8a §12). The over-pace rule is `@saldo/core`'s own `budgetProgress`.
 */
type Sample = SiteContent['sample'];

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

export function recapFigures(sample: Sample) {
  const recap = sample.recap;
  const rows = Object.entries(recap.spent) as [CategoryKey, number][];
  const expenses = sum(rows.map(([, amount]) => amount));
  const shown = rows.slice(0, 3);
  const rest = rows.slice(3);
  return {
    expenses,
    net: recap.income - expenses,
    shown,
    rest: { count: rest.length, amount: sum(rest.map(([, amount]) => amount)) },
  };
}

/**
 * The monthly recurring expenses that already ran this period: their next date is after the period end. Home's
 * «… a day» leaves them out, as `discretionaryPerDay` does in the app.
 */
function committedThisPeriod(sample: Sample): number {
  return sum(
    sample.recurring
      .filter(
        (entry) =>
          entry.cadence === 'monthly' && entry.amount < 0 && entry.next > sample.period.end,
      )
      .map((entry) => -entry.amount),
  );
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
  /** 0 to 4, `heatLevels` over the week. 0 on a future day. */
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
  const heat = heatLevels(cells.map((cell) => (cell === null || cell.future ? 0 : cell.amount)));
  return cells.map((cell, index) => (cell === null ? null : { ...cell, heat: heat[index] ?? 0 }));
}
