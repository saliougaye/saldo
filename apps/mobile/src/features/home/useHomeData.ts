import {
  type Account,
  type BudgetSuggestion,
  type BudgetView,
  budgetSuggestions,
  budgetViews,
  type Category,
  type CurrencyCode,
  type DayGroup,
  discretionaryPerDay,
  type GettingStarted,
  gettingStarted,
  groupByDay,
  type HomeSummaryState,
  homeSummaryState,
  isWithin,
  type MinorUnits,
  type PeriodClose,
  type PeriodDay,
  type PeriodSummary,
  periodDays,
  previousPeriodClose,
  previousPeriods,
  recentPayees,
  splitUpcoming,
  summarizePeriod,
  type Transaction,
  usualToDate,
} from '@saldo/core';
import { useCallback, useMemo, useState } from 'react';
import { useDatabase } from '../../db/DatabaseProvider';
import {
  useAccountsQuery,
  useBudgetsQuery,
  useCategories,
  useHasTransactions,
  useSettings,
  useTransactionsInRangeQuery,
} from '../../db/hooks';
import { useGoalViews } from '../goals/useGoalViews';
import { usePeriod } from '../period/PeriodProvider';

/** Device-local (never synced): the user hid «Per iniziare». Kept beside the other Home choices in the kv store. */
export const START_HIDDEN_KEY = 'home.startHidden';

/** How many periods `usualToDate` and the budget suggestions read before the one on screen. */
const HISTORY_PERIODS = 6;
/** The add bar shows two recent payees; the sheet takes the same list. */
const RECENT_PAYEES = 2;
/** «Nessun budget» offers two categories (mockup `budEmpty`). */
const SUGGESTIONS = 2;

export interface HomeDays {
  /** The rows of the period up to today, by day, newest day first. */
  settled: DayGroup<Transaction>[];
  /** The rows of the period after today, by day. */
  upcoming: DayGroup<Transaction>[];
}

export interface HomeData {
  /** False until every query answered: the screen shows the skeleton before. */
  loaded: boolean;
  currency: CurrencyCode;
  categories: Category[];
  accounts: Account[];
  summary: PeriodSummary;
  state: HomeSummaryState;
  /** Spent minus the usual to the same day. Null while there is no usual yet. */
  usualGap: MinorUnits | null;
  /** How the previous period closed, on the first day of the current one. */
  previousClose: PeriodClose | null;
  days: PeriodDay[];
  perDay: MinorUnits;
  budgets: BudgetView[];
  /** Only when there is no budget: the categories that «Nessun budget» offers. */
  suggestions: BudgetSuggestion[];
  byDay: HomeDays;
  start: GettingStarted;
  hideStart: () => void;
  /** The payees of the add bar's chips. */
  recent: string[];
  goalViews: ReturnType<typeof useGoalViews>['views'];
}

/** The queries of Home and the `@saldo/core` calls over them (docs/redesign.md 3.1). */
export function useHomeData(): HomeData {
  const settings = useSettings();
  const categories = useCategories();
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { rows: budgets, loaded: budgetsLoaded } = useBudgetsQuery();
  const goals = useGoalViews();
  const { has: hasTransactions, loaded: hasLoaded } = useHasTransactions();
  const { kv } = useDatabase();
  const { today, def, period } = usePeriod();
  const currency = settings?.currency ?? 'EUR';

  // The period on screen plus the six before it: what `usualToDate` and the budget suggestions read.
  const historyStart =
    previousPeriods(def, period.range, HISTORY_PERIODS).at(-1)?.start ?? period.range.start;
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery(historyStart, period.range.end);

  const [hidden, setHidden] = useState(() => kv.get(START_HIDDEN_KEY) === 'true');
  const hideStart = useCallback(() => {
    kv.set(START_HIDDEN_KEY, 'true');
    setHidden(true);
  }, [kv]);

  const summary = useMemo(
    () => summarizePeriod(rows, period.range, today),
    [rows, period.range, today],
  );
  const state = homeSummaryState(summary);
  const usualGap = useMemo(() => {
    const usual = usualToDate({ txs: rows, def, period: period.range, today, categories });
    return usual.periods === 0 ? null : summary.spent - usual.total;
  }, [rows, def, period.range, today, categories, summary.spent]);
  const previousClose = useMemo(
    () => (period.isCurrent ? previousPeriodClose(rows, def, period.range, today) : null),
    [rows, def, period.range, period.isCurrent, today],
  );
  const days = useMemo(
    () => periodDays(rows, period.range, today, categories),
    [rows, period.range, today, categories],
  );
  const perDay = useMemo(
    () => discretionaryPerDay(rows, period.range, today),
    [rows, period.range, today],
  );
  const views = useMemo(
    () =>
      budgetViews({ budgets, categories, transactions: rows, period: period.range, def, today }),
    [budgets, categories, rows, period.range, def, today],
  );
  const suggestions = useMemo(
    () =>
      budgets.length > 0
        ? []
        : budgetSuggestions({
            txs: rows,
            categories,
            budgets,
            def,
            period: period.range,
            today,
            count: SUGGESTIONS,
          }),
    [budgets, categories, rows, def, period.range, today],
  );
  const byDay = useMemo<HomeDays>(() => {
    const inPeriod = rows.filter((tx) => isWithin(period.range, tx.date));
    const { settled, upcoming } = splitUpcoming(inPeriod, today);
    return { settled: groupByDay(settled), upcoming: groupByDay(upcoming) };
  }, [rows, period.range, today]);
  const start = useMemo(
    () => gettingStarted({ accounts, hasTransactions, hasBudgets: budgets.length > 0, hidden }),
    [accounts, hasTransactions, budgets.length, hidden],
  );
  const recent = useMemo(
    () => recentPayees(rows, today, RECENT_PAYEES).map((payee) => payee.description),
    [rows, today],
  );

  return {
    loaded: rowsLoaded && budgetsLoaded && accountsLoaded && hasLoaded && goals.loaded,
    currency,
    categories,
    accounts,
    summary,
    state,
    usualGap,
    previousClose,
    days,
    perDay,
    budgets: views,
    suggestions,
    byDay,
    start,
    hideStart,
    recent,
    goalViews: goals.views,
  };
}
