import {
  type Account,
  accountBalances,
  type Category,
  type CurrencyCode,
  type DateRange,
  FORECAST_PERIODS,
  type ForecastPeriod,
  forecastPeriods,
  gapNoise,
  getCurrency,
  isWithin,
  type LocalDate,
  type MinorUnits,
  type MoneyFlow,
  moneyFlow,
  NEUTRAL_COLOR_INDEX,
  netWorth,
  type PeriodColumn,
  type PeriodDay,
  type PeriodEnd,
  type PeriodSummary,
  periodColumns,
  periodContaining,
  periodDays,
  periodEnd,
  periodIsEmpty,
  type Recurrence,
  sharePercent,
  shiftPeriod,
  summarizePeriod,
  type Transaction,
  UNCATEGORIZED,
  type UsualGap,
  usualGap,
} from '@saldo/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useAccountsQuery,
  useCategoriesQuery,
  useRecurrencesQuery,
  useSettings,
  useTransactionsInRangeQuery,
} from '../../db/hooks';
import { usePeriod } from '../period/PeriodProvider';

/** The start of any history: the net worth of today covers every row ever entered (§5.3). */
const EVERYTHING = '1970-01-01';

export type StatsKind = 'running' | 'closed' | 'forecast';

/** How a category reads in Statistics: a category of the user, or «Senza categoria» (`UNCATEGORIZED`). */
export interface StatsCategory {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
}

export interface StatsData {
  loaded: boolean;
  /** No row in the period up to today: the empty state. Never on a forecast period. */
  empty: boolean;
  kind: StatsKind;
  /** The period on screen. */
  range: DateRange;
  currency: CurrencyCode;
  gap: UsualGap;
  end: PeriodEnd | null;
  summary: PeriodSummary;
  /** Income rows of the period, up to today, that the user flagged out of the totals. */
  incomeExcluded: number;
  /** «Spese fisse»: the expenses of recurring rows, the rest, and the share of the first in %. */
  fixed: { amount: MinorUnits; variable: MinorUnits; share: number };
  periods: { columns: PeriodColumn[]; usual: MinorUnits | null };
  days: PeriodDay[];
  flow: MoneyFlow;
  /** The forecast period on screen, when `kind` is `forecast`. */
  forecast: ForecastPeriod | null;
  categories: Map<string, Category>;
  /** The live categories, for the `@saldo/core` calls that roll a category up to its parent. */
  categoryList: readonly Category[];
  /**
   * A category of the user, or «Senza categoria» for `UNCATEGORIZED`. Undefined for a category the user
   * deleted: its rows still count, but it neither has a name nor filters the charts.
   */
  look: (id: string) => StatsCategory | undefined;
  accounts: Map<string, Account>;
  /** The live recurrences: «Ricorrenze attese» lists their occurrences in a forecast period. */
  recurrences: Recurrence[];
  /** The rows of the period, for the expense lists. */
  rows: Transaction[];
}

/**
 * The queries of Statistics and the `@saldo/core` calls over them (docs/redesign.md 3.3). One query from the
 * first row to the end of the last forecast period: the net worth of today needs every row, and the history of
 * any period on screen is inside it, so a change of period reads nothing new.
 */
export function useStatsData(categoryId: string | null): StatsData {
  const { t } = useTranslation();
  const settings = useSettings();
  const currency = settings?.currency ?? 'EUR';
  const { today, def, period } = usePeriod();
  const range = period.range;
  const current = useMemo(() => periodContaining(def, today), [def, today]);
  const lastForecast = useMemo(
    () => shiftPeriod(def, current, FORECAST_PERIODS).end,
    [def, current],
  );
  const end = range.end > lastForecast ? range.end : lastForecast;

  const { rows: allRows, loaded: rowsLoaded } = useTransactionsInRangeQuery(EVERYTHING, end);
  const { rows: recurrences, loaded: recurrencesLoaded } = useRecurrencesQuery();
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { rows: categoryRows, loaded: categoriesLoaded } = useCategoriesQuery();

  const kind: StatsKind = period.isCurrent
    ? 'running'
    : range.start > today
      ? 'forecast'
      : 'closed';
  const noise = gapNoise(getCurrency(currency).minorDigits);

  const balance = useMemo(() => balanceToday(accounts, allRows, today), [accounts, allRows, today]);
  // `periodColumns` runs `forecastPeriods` itself and does not return the `ForecastPeriod`s. Only a forecast
  // period on screen needs one of them (its scheduled part), so only then does it run a second time.
  const forecast = useMemo(
    () =>
      kind !== 'forecast'
        ? null
        : (forecastPeriods({
            txs: allRows,
            recurrences,
            def,
            period: current,
            today,
            balance,
          })?.find((candidate) => candidate.range.start === range.start) ?? null),
    [kind, allRows, recurrences, def, current, today, balance, range],
  );

  const rows = useMemo(() => allRows.filter((tx) => isWithin(range, tx.date)), [allRows, range]);
  const summary = useMemo(() => summarizePeriod(rows, range, today), [rows, range, today]);
  const gap = useMemo(
    () => usualGap({ txs: allRows, def, period: range, today, categories: categoryRows, noise }),
    [allRows, def, range, today, categoryRows, noise],
  );
  const periodEndValue = useMemo(
    () => periodEnd({ txs: allRows, def, period: range, today }),
    [allRows, def, range, today],
  );
  const periods = useMemo(
    () =>
      periodColumns({
        txs: allRows,
        recurrences,
        def,
        current,
        today,
        balance,
        categories: categoryRows,
        categoryId,
      }),
    [allRows, recurrences, def, current, today, balance, categoryRows, categoryId],
  );
  const days = useMemo(
    () => periodDays(rows, range, today, categoryRows),
    [rows, range, today, categoryRows],
  );
  const flow = useMemo(
    () => moneyFlow({ txs: rows, range, today, categories: categoryRows }),
    [rows, range, today, categoryRows],
  );
  const incomeExcluded = useMemo(
    () =>
      rows.filter((tx) => tx.kind === 'income' && tx.excludeFromTotals && tx.date <= today).length,
    [rows, today],
  );
  const categories = useMemo(
    () => new Map(categoryRows.map((category) => [category.id, category])),
    [categoryRows],
  );
  const look = useMemo(() => {
    const uncategorized: StatsCategory = {
      id: UNCATEGORIZED,
      name: t('recap.uncategorized'),
      icon: 'tag',
      colorIndex: NEUTRAL_COLOR_INDEX,
    };
    return (id: string): StatsCategory | undefined =>
      id === UNCATEGORIZED ? uncategorized : categories.get(id);
  }, [categories, t]);
  const accountById = useMemo(
    () => new Map(accounts.map((account) => [account.id, account])),
    [accounts],
  );
  const empty = kind !== 'forecast' && periodIsEmpty({ txs: rows, range, today });

  return {
    loaded: rowsLoaded && recurrencesLoaded && accountsLoaded && categoriesLoaded,
    empty,
    kind,
    range,
    currency,
    gap,
    end: periodEndValue,
    summary,
    incomeExcluded,
    fixed: {
      amount: flow.fixed,
      variable: flow.variable,
      share: sharePercent(flow.fixed, flow.spent),
    },
    periods,
    days,
    flow,
    forecast,
    categories,
    categoryList: categoryRows,
    look,
    accounts: accountById,
    recurrences,
    rows,
  };
}

function balanceToday(
  accounts: readonly Account[],
  rows: readonly Transaction[],
  today: LocalDate,
): MinorUnits {
  return netWorth(accounts, accountBalances(accounts, rows, today));
}
