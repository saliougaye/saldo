// apps/web/src/features/home/homeSections.ts
import {
  accountBalances,
  budgetSuggestions,
  budgetsAtRisk,
  discretionaryPerDay,
  EMPTY_FILTERS,
  gettingStarted,
  type HomeSummaryState,
  homeSummaryState,
  type LocalDate,
  periodDays,
  previousPeriodClose,
  type StartStep,
  summarizePeriod,
  UNCATEGORIZED,
  upcomingExpenses,
  usualToDate,
} from '@saldo/core';
import { heatLevels } from '@saldo/ui';
import type { FinanceScope } from '../../server/trpc/scope';
import { budgetsView } from '../budgets/budgetsView';
import { budgetColour } from '../budgets/budgetText';
import { type ListRowView, listView } from '../transactions/listView';

export interface HomePeriodInfo {
  start: LocalDate;
  end: LocalDate;
  isCurrent: boolean;
  elapsed: number;
  length: number;
}

export interface HomeRemaining {
  period: HomePeriodInfo;
  state: HomeSummaryState;
  remaining: number;
  income: number;
  spent: number;
  /** spent / income. The island caps the bar at 100%. */
  ratio: number;
  /** elapsed / length: the tick on the bar. Null on a closed period. */
  pace: number | null;
  /** The spend so far minus the usual at the same day. Null when there is no usual yet. */
  usualGap: number | null;
  /** The line on top of the page on the first day of a period. */
  previousClose: { start: LocalDate; end: LocalDate; remaining: number } | null;
}

export interface HomeCalendarDay {
  date: LocalDate;
  future: boolean;
  spent: number;
  /** 0 to 4, from `heatLevels` of `@saldo/ui` over the days of the period. */
  level: number;
  /** The stack under the amount, largest first. */
  segments: { colorIndex: number | null; amount: number }[];
  upcoming: number;
  upcomingIcons: { icon: string; colorIndex: number | null }[];
}

export interface HomeCalendar {
  days: HomeCalendarDay[];
  /** «12,40 € al giorno, fissi esclusi». */
  perDay: number;
}

export interface HomeBudgetItem {
  id: string;
  name: string;
  icon: string;
  colorIndex: number | null;
  /** limit − spent. Negative when the budget is over its limit. */
  left: number;
  overLimit: boolean;
  /** Over the pace, on an open range. */
  overPace: boolean;
  ratio: number;
  /** Null on a closed range: no tick. */
  pace: number | null;
}

export interface HomeBudgets {
  items: HomeBudgetItem[];
  /** Two at most, in the order of `budgetsAtRisk`. */
  atRiskIds: string[];
  /** For «Nessun budget»: where the user spends most. Empty while there is a budget. */
  suggestions: {
    categoryId: string;
    name: string;
    icon: string;
    colorIndex: number | null;
    amount: number;
  }[];
}

export interface HomeUpcoming {
  count: number;
  /** The scheduled expenses, without the excluded ones: the figure on the fold. */
  expense: number;
  rows: ListRowView[];
}

export interface HomeStart {
  steps: StartStep[];
  done: number;
  /** Before the device-local «Nascondi»: the island hides the card when the user hid it. */
  show: boolean;
  canHide: boolean;
  firstAccount: { name: string; balance: number } | null;
}

/** The icon of a row without a category: what `transactionRow` gives it. */
const NO_CATEGORY_ICON = 'tag';

/** «Rimasto da spendere» with its pace, its gap to the usual and the close of the period before. */
export function homeRemaining(scope: FinanceScope): HomeRemaining {
  const { data, today, def, period } = scope;
  const txs = data.transactions;
  const summary = summarizePeriod(txs, period.range, today);
  const usual = usualToDate({
    txs,
    def,
    period: period.range,
    today,
    categories: data.categories,
  });
  const close = period.isCurrent ? previousPeriodClose(txs, def, period.range, today) : null;
  return {
    period: {
      start: period.range.start,
      end: period.range.end,
      isCurrent: period.isCurrent,
      elapsed: period.elapsed,
      length: period.length,
    },
    state: homeSummaryState(summary),
    remaining: summary.remaining,
    income: summary.income,
    spent: summary.spent,
    ratio: summary.ratio,
    pace: period.isCurrent ? summary.pace : null,
    usualGap: usual.periods === 0 ? null : summary.spent - usual.total,
    previousClose:
      close === null
        ? null
        : { start: close.range.start, end: close.range.end, remaining: close.remaining },
  };
}

/** The calendar of the period: the spend of each day, its heat, and what is scheduled after today. */
export function homeCalendar(scope: FinanceScope): HomeCalendar {
  const { data, today, period } = scope;
  const categories = new Map(data.categories.map((category) => [category.id, category]));
  const look = (id: string) => (id === UNCATEGORIZED ? undefined : categories.get(id));
  const days = periodDays(data.transactions, period.range, today, data.categories);
  const levels = heatLevels(days.map((day) => day.spent));
  return {
    days: days.map((day, index) => ({
      date: day.date,
      future: day.future,
      spent: day.spent,
      level: levels[index] ?? 0,
      segments: day.byCategory.map((entry) => ({
        colorIndex: look(entry.categoryId)?.colorIndex ?? null,
        amount: entry.amount,
      })),
      upcoming: day.upcoming,
      upcomingIcons: day.upcomingCategoryIds.map((id) => ({
        icon: look(id)?.icon ?? NO_CATEGORY_ICON,
        colorIndex: look(id)?.colorIndex ?? null,
      })),
    })),
    perDay: discretionaryPerDay(data.transactions, period.range, today),
  };
}

/** Every budget of the period, the ones at risk, and the suggestions of «Nessun budget». */
export function homeBudgets(scope: FinanceScope): HomeBudgets {
  const { data, today, def, period } = scope;
  const views = budgetsView({ data, today, def, period }).items;
  const items = views.map(
    (view): HomeBudgetItem => ({
      id: view.budget.id,
      name: view.budget.name,
      icon: view.budget.icon,
      colorIndex: budgetColour(view, data.categories),
      left: view.limit - view.spent,
      overLimit: view.overLimit,
      overPace: view.open && view.overPace,
      ratio: view.ratio,
      pace: view.open ? view.pace : null,
    }),
  );
  const atRiskIds = budgetsAtRisk(views).map((view) => view.budget.id);
  if (items.length > 0) return { items, atRiskIds, suggestions: [] };
  const categories = new Map(data.categories.map((category) => [category.id, category]));
  const suggestions = budgetSuggestions({
    txs: data.transactions,
    categories: data.categories,
    budgets: data.budgets,
    def,
    period: period.range,
    today,
    count: 2,
  }).flatMap((suggestion) => {
    const category = categories.get(suggestion.categoryId);
    if (category === undefined) return [];
    return [
      {
        categoryId: category.id,
        name: category.name,
        icon: category.icon,
        colorIndex: category.colorIndex,
        amount: suggestion.amount,
      },
    ];
  });
  return { items, atRiskIds, suggestions };
}

/** «In arrivo»: the rows after today up to the end of the current period, nearest first. */
export function homeUpcoming(scope: FinanceScope): HomeUpcoming {
  const { data, today, period, t } = scope;
  if (!period.isCurrent) return { count: 0, expense: 0, rows: [] };
  const view = listView({
    data,
    filters: EMPTY_FILTERS,
    today,
    period,
    kindLabel: (kind) => t(`kinds.${kind}`),
  });
  return {
    count: view.upcoming.count,
    expense: upcomingExpenses(data.transactions, period.range, today),
    // `upcomingDays` is newest first, as every list by day; «In arrivo» reads nearest first.
    rows: [...view.upcomingDays].reverse().flatMap((day) => day.rows),
  };
}

/** «Per iniziare»: the four first steps, before the browser's own «Nascondi». */
export function homeStart(scope: FinanceScope): HomeStart {
  const { data, today } = scope;
  const start = gettingStarted({
    accounts: data.accounts,
    hasTransactions: data.transactions.length > 0,
    hasBudgets: data.budgets.length > 0,
    hidden: false,
  });
  const first = start.firstAccount;
  return {
    steps: start.steps,
    done: start.done,
    show: start.show,
    canHide: start.canHide,
    firstAccount:
      first === null
        ? null
        : {
            name: first.name,
            balance: accountBalances(data.accounts, data.transactions, today).get(first.id) ?? 0,
          },
  };
}
