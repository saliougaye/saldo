// apps/web/src/features/stats/statsSections.ts
import {
  accountBalances,
  committedSpend,
  type DateRange,
  dailySeries,
  daySpike,
  expenseList,
  type ForecastPeriod,
  foldFlowCategories,
  forecastOccurrences,
  forecastPeriods,
  gapNoise,
  getCurrency,
  isWithin,
  type LocalDate,
  type MinorDigits,
  type MoneyFlow,
  moneyFlow,
  NEUTRAL_COLOR_INDEX,
  nearestPeriodWithData,
  netWorth,
  type PeriodColumn,
  type PeriodDef,
  periodColumns,
  periodContaining,
  periodDays,
  periodEnd,
  periodIsEmpty,
  type Recurrence,
  sharePercent,
  summarizePeriod,
  type Transaction,
  tagTotals,
  transactionRow,
  UNCATEGORIZED,
  type UserData,
  usualGap,
} from '@saldo/core';
import { formatDayMonth, formatPeriodTick, formatWeekday } from '@saldo/i18n/format';
import type { FinanceScope } from '../../server/trpc/scope';
import { periodFromParam, type WebPeriodView } from '../period/periodParams';
import { OTHERS_KEY } from './statsKeys';

export interface StatsCategory {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  /** A parent category of the user, or «Senza categoria»: an id that `filterCategory` accepts. */
  filterable: boolean;
}

/**
 * What every procedure of Statistics starts from: the scope of a finance procedure, the forecast of the
 * periods after the current one, and the period of the input, which may be one of those forecast periods.
 */
export interface StatsScope extends Omit<FinanceScope, 'period'> {
  period: WebPeriodView;
  /** The period that holds «today». */
  current: DateRange;
  /** `forecastPeriods` from the current period: null before three used periods. */
  forecast: ForecastPeriod[] | null;
  /** Net worth today: where the balance chain of the forecast starts. */
  balance: number;
  minorDigits: MinorDigits;
  categories: Map<string, StatsCategory>;
}

/** The category names of Statistics: every category, and «Senza categoria» for the rows without one. */
function categoryMap(data: UserData, t: FinanceScope['t']): Map<string, StatsCategory> {
  const map = new Map<string, StatsCategory>(
    data.categories.map((category) => [
      category.id,
      {
        id: category.id,
        name: category.name,
        icon: category.icon,
        colorIndex: category.colorIndex,
        filterable: category.parentId === null,
      },
    ]),
  );
  map.set(UNCATEGORIZED, {
    id: UNCATEGORIZED,
    name: t('recap.uncategorized'),
    icon: 'tag',
    colorIndex: NEUTRAL_COLOR_INDEX,
    filterable: true,
  });
  return map;
}

interface ForecastAhead {
  current: DateRange;
  balance: number;
  forecast: ForecastPeriod[] | null;
}

/**
 * `forecastAhead` of each `UserData` object, by day and period setting. A request loads its `UserData` once and
 * every procedure of its batch gets the same object, so the 8 procedures of a page share one forecast. A write
 * makes a new object on the next request; the old entry goes with it.
 */
const aheadCache = new WeakMap<UserData, Map<string, ForecastAhead>>();

/** The forecast of the periods after the current one, and where its balance chain starts. */
function forecastAhead(input: { data: UserData; def: PeriodDef; today: LocalDate }): ForecastAhead {
  const { data, def, today } = input;
  const key = `${today}|${def.kind}|${def.startDay}`;
  const cached = aheadCache.get(data)?.get(key);
  if (cached !== undefined) return cached;
  const txs = data.transactions;
  const current = periodContaining(def, today);
  const balance = netWorth(data.accounts, accountBalances(data.accounts, txs, today));
  const forecast = forecastPeriods({
    txs,
    recurrences: data.recurrences,
    def,
    period: current,
    today,
    balance,
  });
  const ahead = { current, balance, forecast };
  const byKey = aheadCache.get(data) ?? new Map<string, ForecastAhead>();
  byKey.set(key, ahead);
  aheadCache.set(data, byKey);
  return ahead;
}

/** How many periods past the current one Statistics reaches: the forecast periods (§5.17). */
export function navigatorReach(input: {
  data: UserData;
  def: PeriodDef;
  today: LocalDate;
}): number {
  return forecastAhead(input).forecast?.length ?? 0;
}

/**
 * The scope of a Statistics procedure. `financeScope` cannot reach a forecast period: here `?p=` may go as
 * far past the current period as the forecast reaches, as the ‹ › of the page do.
 */
export function statsScopeOf(scope: FinanceScope, period: string | undefined): StatsScope {
  const { data, def, today } = scope;
  const { current, balance, forecast } = forecastAhead({ data, def, today });
  return {
    ...scope,
    period: periodFromParam(def, today, period, forecast?.length ?? 0),
    current,
    forecast,
    balance,
    minorDigits: getCurrency(scope.currency).minorDigits,
    categories: categoryMap(data, scope.t),
  };
}

/** A parent category (or «Senza categoria») of the user: the only ids that filter Statistics. */
export function filterCategory(
  scope: StatsScope,
  id: string | null | undefined,
): StatsCategory | null {
  if (id === null || id === undefined) return null;
  if (id === UNCATEGORIZED) return scope.categories.get(UNCATEGORIZED) ?? null;
  const category = scope.data.categories.find((entry) => entry.id === id);
  if (category === undefined || category.parentId !== null) return null;
  return scope.categories.get(id) ?? null;
}

function categoryOf(scope: StatsScope, id: string): StatsCategory {
  return (
    scope.categories.get(id) ?? {
      id,
      name: scope.t('common.missing'),
      icon: 'tag',
      colorIndex: NEUTRAL_COLOR_INDEX,
      // A deleted parent: the filter would clear itself at once.
      filterable: false,
    }
  );
}

/** The selected forecast period, when the page shows one. */
function forecastOf(scope: StatsScope): ForecastPeriod | null {
  if (scope.period.ahead === 0) return null;
  return scope.forecast?.find((entry) => entry.range.start === scope.period.range.start) ?? null;
}

// ─── Figures ────────────────────────────────────────────────────────────────────────────────────

interface FixedShare {
  amount: number;
  variable: number;
  /** `sharePercent` of `amount` in the expenses. */
  share: number;
}

/** The four cards of the left column. `kind` says which set of cards to draw. */
export type StatsFigures =
  | {
      kind: 'running' | 'closed';
      spent: number;
      /** `usualGap`: null before the first used period. */
      gap: number | null;
      /** «Soprattutto …»: up to two categories with their gap. */
      explains: { category: StatsCategory; gap: number }[];
      income: number;
      /** How many income rows of the period are out of the totals. */
      incomeExcluded: number;
      /** `periodEnd` on a running period; null on a closed one or when it has no estimate. */
      end: {
        balance: number;
        overUsual: boolean;
        daysLeft: number;
        net: number;
        perDay: { kind: 'usual' | 'even'; amount: number } | null;
        /** The last day of the period: «fino al {date}». */
        until: LocalDate;
      } | null;
      net: number;
      /** `committedSpend` and its share of `spent`. */
      fixed: FixedShare;
      /** A period without a row: the empty card, and the period that «Vai a …» opens. */
      empty: { nearest: DateRange | null } | null;
    }
  | {
      kind: 'forecast';
      spent: number;
      spread: { min: number; max: number };
      income: number;
      net: number;
      fixed: FixedShare;
    };

export function statsFigures(scope: StatsScope): StatsFigures {
  const { data, def, today, period } = scope;
  const txs = data.transactions;
  const ahead = forecastOf(scope);
  if (ahead !== null) {
    return {
      kind: 'forecast',
      spent: ahead.expenses,
      spread: { min: ahead.expensesMin, max: ahead.expensesMax },
      income: ahead.income,
      net: ahead.income - ahead.expenses,
      fixed: {
        amount: ahead.scheduledExpenses,
        variable: ahead.expenses - ahead.scheduledExpenses,
        share: sharePercent(ahead.scheduledExpenses, ahead.expenses),
      },
    };
  }
  const range = period.range;
  const summary = summarizePeriod(txs, range, today);
  const gap = usualGap({
    txs,
    def,
    period: range,
    today,
    categories: data.categories,
    noise: gapNoise(scope.minorDigits),
  });
  const end = period.isCurrent ? periodEnd({ txs, def, period: range, today }) : null;
  const committed = committedSpend(txs, range, today);
  const empty = periodIsEmpty({ txs, range, today });
  return {
    kind: period.isCurrent ? 'running' : 'closed',
    spent: summary.spent,
    gap: gap.gap,
    explains: gap.explains.map((row) => ({
      category: categoryOf(scope, row.categoryId),
      gap: row.gap,
    })),
    income: summary.income,
    incomeExcluded: txs.filter(
      (tx) =>
        tx.kind === 'income' &&
        tx.excludeFromTotals &&
        tx.date <= today &&
        isWithin(range, tx.date),
    ).length,
    end:
      end === null
        ? null
        : {
            balance: end.balance,
            overUsual: end.overUsual,
            daysLeft: end.daysLeft,
            net: summary.remaining,
            perDay: end.perDay,
            until: range.end,
          },
    net: summary.remaining,
    fixed: {
      amount: committed,
      variable: summary.spent - committed,
      share: sharePercent(committed, summary.spent),
    },
    empty: empty ? { nearest: nearestPeriodWithData({ txs, def, period: range }) } : null,
  };
}

// ─── Periodi ────────────────────────────────────────────────────────────────────────────────────

export interface StatsPeriodColumn extends PeriodColumn {
  /** «nov»: the tick of the column. */
  label: string;
  selected: boolean;
  /** Income − spent, so far. The dashed outline of the current column in «Restano». Null with a category. */
  net: number | null;
}

export interface StatsPeriods {
  columns: StatsPeriodColumn[];
  usual: number | null;
  /** The category of `periodColumns`, when the filter is on. */
  category: StatsCategory | null;
}

export function statsPeriods(scope: StatsScope, categoryId?: string | null): StatsPeriods {
  const { data, def, today, period, locale } = scope;
  const category = filterCategory(scope, categoryId);
  const { columns, usual } = periodColumns({
    txs: data.transactions,
    recurrences: data.recurrences,
    def,
    current: scope.current,
    today,
    balance: scope.balance,
    categories: data.categories,
    categoryId: category?.id ?? null,
    forecast: scope.forecast,
  });
  return {
    columns: columns.map((column) => ({
      ...column,
      // A pay cycle is named by the month it mostly covers, the one it ends in (mockup: «set», «ott», «nov»), as on
      // the phone.
      label:
        def.kind === 'cycle'
          ? formatPeriodTick(column.range.end, 'month', locale)
          : formatPeriodTick(column.range.start, def.kind, locale),
      selected: column.range.start === period.range.start,
      net:
        category !== null
          ? null
          : column.kind === 'current'
            ? summarizePeriod(data.transactions, column.range, today).remaining
            : column.remaining,
    })),
    usual,
    category,
  };
}

// ─── Giorno per giorno ──────────────────────────────────────────────────────────────────────────

export interface StatsDaily {
  days: {
    date: LocalDate;
    future: boolean;
    today: boolean;
    spent: number;
    /** The day's expenses by parent category (`periodDays`): the top 5 of the period, then «Altre». */
    segments: { key: string; value: number }[];
    /** Every parent category of the day: the island keeps the one of the filter. */
    byCategory: { key: string; value: number }[];
  }[];
  /** The top 5 categories of the period, then «others» when it has more. */
  series: { key: string; category: StatsCategory | null }[];
}

export function statsDaily(scope: StatsScope): StatsDaily {
  const { data, today, period } = scope;
  const days = periodDays(data.transactions, period.range, today, data.categories);
  const { categoryIds: top, hasOthers } = dailySeries({
    txs: data.transactions,
    range: period.range,
    today,
    categories: data.categories,
  });
  return {
    days: days.map((day) => {
      const segments = top.flatMap((key) => {
        const value = day.byCategory.find((entry) => entry.categoryId === key)?.amount ?? 0;
        return value > 0 ? [{ key, value }] : [];
      });
      const others = day.byCategory
        .filter((entry) => !top.includes(entry.categoryId))
        .reduce((sum, entry) => sum + entry.amount, 0);
      return {
        date: day.date,
        future: day.future,
        today: day.date === today,
        spent: day.spent,
        segments: others > 0 ? [...segments, { key: OTHERS_KEY, value: others }] : segments,
        byCategory: day.byCategory.map((entry) => ({
          key: entry.categoryId,
          value: entry.amount,
        })),
      };
    }),
    series: [
      ...top.map((key) => ({ key, category: categoryOf(scope, key) })),
      ...(hasOthers ? [{ key: OTHERS_KEY, category: null }] : []),
    ],
  };
}

// ─── Dove vanno i soldi ─────────────────────────────────────────────────────────────────────────

/** How many categories the money flow names: the rest is «Altre (n)». */
const FLOW_CATEGORIES = 7;

export interface StatsFlow {
  flow: Omit<MoneyFlow, 'categories' | 'sources'>;
  /** What the first column holds: the income, or the expenses when the savings cover a part. */
  total: number;
  /** «46% fisse». */
  fixedShare: number;
  /** The top 7 categories, the most fixed first, then the largest. */
  categories: { category: StatsCategory; amount: number; fixed: number; variable: number }[];
  /** The other categories in one node. */
  others: {
    count: number;
    amount: number;
    fixed: number;
    variable: number;
    names: string[];
  } | null;
}

export function statsFlow(scope: StatsScope): StatsFlow {
  const { data, today, period } = scope;
  const flow = moneyFlow({
    txs: data.transactions,
    range: period.range,
    today,
    categories: data.categories,
  });
  const folded = foldFlowCategories(flow.categories, FLOW_CATEGORIES);
  return {
    flow: {
      income: flow.income,
      spent: flow.spent,
      fixed: flow.fixed,
      variable: flow.variable,
      left: flow.left,
      fromSavings: flow.fromSavings,
    },
    total: flow.income + flow.fromSavings,
    fixedShare: sharePercent(flow.fixed, flow.spent),
    categories: folded.kept.map((entry) => ({
      category: categoryOf(scope, entry.categoryId),
      amount: entry.amount,
      fixed: entry.fixed,
      variable: entry.variable,
    })),
    others:
      folded.others === null
        ? null
        : {
            count: folded.others.count,
            amount: folded.others.amount,
            fixed: folded.others.fixed,
            variable: folded.others.variable,
            names: folded.others.categoryIds.map((id) => categoryOf(scope, id).name),
          },
  };
}

// ─── Dove sono andati, Rispetto al solito ───────────────────────────────────────────────────────

export interface StatsGapRow {
  category: StatsCategory;
  spent: number;
  usual: number | null;
  gap: number;
}

export interface StatsWhere {
  /** Expenses by parent category, the largest first (`moneyFlow().categories`). */
  rows: { category: StatsCategory; amount: number; share: number; count: number }[];
  total: number;
  /** `usualGap`. `notable` drives «Rispetto al solito». */
  gap: {
    hasHistory: boolean;
    total: number | null;
    noise: number;
    notable: StatsGapRow[];
  };
}

export function statsWhere(scope: StatsScope): StatsWhere {
  const { data, def, today, period } = scope;
  const txs = data.transactions;
  const flow = moneyFlow({ txs, range: period.range, today, categories: data.categories });
  const noise = gapNoise(scope.minorDigits);
  const gap = usualGap({
    txs,
    def,
    period: period.range,
    today,
    categories: data.categories,
    noise,
  });
  // One pass: the rows of each parent category, as `expenseList` lists them.
  const parentOf = new Map(data.categories.map((category) => [category.id, category.parentId]));
  const counts = new Map<string, number>();
  for (const tx of listOf(scope, period.range, null)) {
    const key =
      tx.categoryId === null ? UNCATEGORIZED : (parentOf.get(tx.categoryId) ?? tx.categoryId);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return {
    rows: flow.categories.map((entry) => ({
      category: categoryOf(scope, entry.categoryId),
      amount: entry.amount,
      share: sharePercent(entry.amount, flow.spent),
      count: counts.get(entry.categoryId) ?? 0,
    })),
    total: flow.spent,
    gap: {
      hasHistory: gap.hasHistory,
      total: gap.gap,
      noise,
      notable: gap.notable.map((row) => ({
        category: categoryOf(scope, row.categoryId),
        spent: row.spent,
        usual: row.usual,
        gap: row.gap,
      })),
    },
  };
}

// ─── Per tag ────────────────────────────────────────────────────────────────────────────────────

export interface StatsTags {
  /** Counted expenses for each tag, the largest first. */
  rows: { id: string; name: string; count: number; amount: number }[];
  untagged: { count: number; amount: number };
}

export function statsTags(scope: StatsScope): StatsTags {
  const { data, today, period } = scope;
  const names = new Map(data.tags.map((tag) => [tag.id, tag.name]));
  // «Per tag» counts expenses (mockup `tagCard`): the income rows stay out of the counts too.
  const totals = tagTotals(
    data.transactions.filter((tx) => tx.kind === 'expense'),
    period.range,
    today,
  );
  return {
    rows: totals.tags
      .filter((row) => row.expense > 0)
      .map((row) => ({
        id: row.tagId,
        name: names.get(row.tagId) ?? scope.t('common.missing'),
        count: row.count,
        amount: row.expense,
      })),
    untagged: { count: totals.untaggedCount, amount: totals.untagged },
  };
}

// ─── The expense list under a chart ─────────────────────────────────────────────────────────────

export interface StatsExpenseRow {
  id: string;
  date: LocalDate;
  title: string;
  subtitle: string;
  amount: number;
  recurring: boolean;
  category: StatsCategory | null;
}

export interface StatsExpenses {
  rows: StatsExpenseRow[];
  total: number;
  /** The category of a category list. */
  category: StatsCategory | null;
  /** A day list: `daySpike`. A category list: the category's gap and usual. */
  note:
    | { kind: 'spike'; ratio: number; average: number }
    | { kind: 'usual'; gap: number; usual: number }
    | null;
}

const NO_EXPENSES: StatsExpenses = { rows: [], total: 0, category: null, note: null };

/** The counted expenses of a parent category, or of the rows without a category. */
function listOf(
  scope: StatsScope,
  range: DateRange,
  category: StatsCategory | null,
): Transaction[] {
  const { data, today } = scope;
  return expenseList({
    txs: data.transactions,
    range,
    today,
    categoryId: category?.id ?? null,
    categories: data.categories,
  });
}

export function statsExpenses(
  scope: StatsScope,
  input: { day?: LocalDate; categoryId?: string | null },
): StatsExpenses {
  const { data, today, period, locale, t } = scope;
  const category = filterCategory(scope, input.categoryId);
  if (input.categoryId !== null && input.categoryId !== undefined && category === null) {
    return NO_EXPENSES;
  }
  const day = input.day;
  if (day === undefined && category === null) return NO_EXPENSES;
  if (day !== undefined && !isWithin(period.range, day)) return NO_EXPENSES;
  const range = day === undefined ? period.range : { start: day, end: day };
  const list = listOf(scope, range, category);
  const accounts = new Map(data.accounts.map((account) => [account.id, account.name]));
  const rows = list.map((tx): StatsExpenseRow => {
    const row = transactionRow(tx, {
      category: (id) => scope.categories.get(id),
      accountName: (id) => accounts.get(id) ?? '',
      kindLabel: (kind) => t(`kinds.${kind}`),
      viewpointAccountId: null,
    });
    const account = accounts.get(tx.accountId) ?? '';
    // A day list names the category, a category list the day (mockup `drillBody`).
    // The day with its weekday («mercoledì 4 nov»), as the phone's list reads it.
    const lead =
      day === undefined
        ? `${formatWeekday(tx.date, locale)} ${formatDayMonth(tx.date, locale)}`
        : row.subtitle;
    return {
      id: tx.id,
      date: tx.date,
      title: row.title,
      subtitle: account === '' ? lead : `${lead} · ${account}`,
      amount: tx.amount,
      recurring: tx.recurrenceId !== null,
      category:
        tx.categoryId === null
          ? (scope.categories.get(UNCATEGORIZED) ?? null)
          : (scope.categories.get(tx.categoryId) ?? null),
    };
  });
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  let note: StatsExpenses['note'] = null;
  if (day !== undefined) {
    const spent =
      category === null
        ? summarizePeriod(data.transactions, period.range, today).spent
        : listOf(scope, period.range, category).reduce((sum, tx) => sum + tx.amount, 0);
    const spike = daySpike({ dayTotal: total, spent, elapsed: period.elapsed });
    if (spike !== null) note = { kind: 'spike', ...spike };
  } else if (category !== null) {
    const gap = usualGap({
      txs: data.transactions,
      def: scope.def,
      period: period.range,
      today,
      categories: data.categories,
      noise: gapNoise(scope.minorDigits),
    });
    const row = gap.rows.find((entry) => entry.categoryId === category.id);
    if (row !== undefined && row.usual !== null) {
      note = { kind: 'usual', gap: row.gap, usual: row.usual };
    }
  }
  return { rows, total, category: day === undefined ? category : null, note };
}

// ─── Ricorrenze attese ──────────────────────────────────────────────────────────────────────────

export interface StatsForecast {
  rows: {
    id: string;
    title: string;
    category: StatsCategory | null;
    kind: 'expense' | 'income';
    count: number;
    total: number;
  }[];
}

export function statsForecast(scope: StatsScope): StatsForecast {
  const selected = forecastOf(scope);
  if (selected === null) return { rows: [] };
  // One row for each recurrence, with how many times it falls in the period: the heaviest first, an expense
  // before an income on a tie.
  const byRecurrence = new Map<string, { recurrence: Recurrence; count: number }>();
  for (const { recurrence } of forecastOccurrences({
    recurrences: scope.data.recurrences,
    range: selected.range,
  })) {
    const entry = byRecurrence.get(recurrence.id) ?? { recurrence, count: 0 };
    byRecurrence.set(recurrence.id, { ...entry, count: entry.count + 1 });
  }
  const rows = [...byRecurrence.values()]
    .map(({ recurrence, count }) => {
      const { template } = recurrence;
      const category =
        template.categoryId === null ? null : (scope.categories.get(template.categoryId) ?? null);
      return {
        id: recurrence.id,
        title:
          template.description === ''
            ? (category?.name ?? scope.t('common.missing'))
            : template.description,
        category,
        kind: template.kind === 'income' ? ('income' as const) : ('expense' as const),
        count,
        total: template.amount * count,
      };
    })
    .sort(
      (a, b) =>
        b.total - a.total ||
        (a.kind === b.kind ? 0 : a.kind === 'expense' ? -1 : 1) ||
        a.id.localeCompare(b.id),
    );
  return { rows };
}
