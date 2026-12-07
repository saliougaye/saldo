import {
  dayNet,
  type FilterLookup,
  filterTransactions,
  groupByDay,
  type LedgerTx,
  type ListTotals,
  type LocalDate,
  splitUpcoming,
  type TransactionFacets,
  type TransactionFilters,
  totalsOf,
  transactionFacets,
  transactionRow,
} from '@saldo/core';
import type { FacetOptions } from './facetOptions';
import type { DayView, ListRowView } from './listView';

export interface ListModel {
  /** The rows up to today that the filters keep, by day, newest day first. */
  days: DayView[];
  /** The rows after today that the filters keep: behind «In arrivo». */
  upcomingDays: DayView[];
  upcoming: { count: number; net: number };
  /** The summary line: the count, the expenses and the income of the rows up to today. */
  totals: ListTotals;
  facets: TransactionFacets;
  /**
   * «Mostra N voci» on the phone sheet: the rows up to today that the filters keep, the same number as the
   * summary line. The rows after today wait behind «In arrivo» and do not count (the mockup's `facetFoot`).
   */
  count: number;
  /** True when the period has no row at all, before any filter: the empty state. */
  empty: boolean;
}

/** What `filterTransactions` and `transactionFacets` read, from the names that `transactions.facets` gives. */
export function lookupOf(options: FacetOptions): FilterLookup {
  const accounts = new Map(options.accounts.map((account) => [account.id, account]));
  const categories = new Map(options.categories.map((category) => [category.id, category]));
  return {
    accountName: (id) => accounts.get(id)?.name ?? '',
    categoryName: (id) => categories.get(id)?.name ?? '',
    categoryParentId: (id) => categories.get(id)?.parentId ?? null,
  };
}

/**
 * Transactions (docs/redesign.md 3.2): the rows of one period, as `transactions.byPeriod` gives them, and
 * the filters → what the island shows. Every rule is a rule of `@saldo/core`: this function only maps the
 * rows that core keeps back to the rows that the server made.
 */
export function listModel(input: {
  /** `days` and `upcomingDays` of `transactions.byPeriod`. */
  days: readonly DayView[];
  upcomingDays: readonly DayView[];
  filters: TransactionFilters;
  options: FacetOptions;
  today: LocalDate;
}): ListModel {
  const { filters, options, today } = input;
  const lookup = lookupOf(options);
  const rows = [...input.days, ...input.upcomingDays].flatMap((day) => day.rows);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const txs = rows.map((row) => row.tx);
  const kept = filterTransactions(txs, filters, lookup);
  const split = splitUpcoming(kept, today);

  /**
   * With an account filter, a transfer reads from that account: «−50» out, «+50» in (§5.3). The server
   * listed it with no viewpoint, so the island asks `transactionRow` again for its amount only.
   */
  const viewed = (row: ListRowView): ListRowView => {
    if (row.tx.kind !== 'transfer' || filters.accountId === null) return row;
    const { amount } = transactionRow(row.tx, {
      category: () => undefined,
      accountName: lookup.accountName,
      kindLabel: (kind) => kind,
      viewpointAccountId: filters.accountId,
    });
    return { ...row, amount };
  };

  const toDays = (group: readonly LedgerTx[]): DayView[] =>
    groupByDay(group).map((day) => ({
      date: day.date,
      expenseTotal: day.expenseTotal,
      net: dayNet(day.items),
      rows: day.items.flatMap((tx) => {
        const row = byId.get(tx.id);
        return row === undefined ? [] : [viewed(row)];
      }),
    }));

  return {
    days: toDays(split.settled),
    upcomingDays: toDays(split.upcoming),
    upcoming: { count: split.upcoming.length, net: split.upcomingNet },
    totals: totalsOf(split.settled),
    facets: transactionFacets({
      txs,
      filters,
      lookup,
      today,
      accountIds: options.accounts.map((account) => account.id),
      tagIds: options.tags.map((tag) => tag.id),
    }),
    count: split.settled.length,
    empty: rows.length === 0,
  };
}
