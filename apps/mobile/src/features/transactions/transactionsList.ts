import {
  type DayGroup,
  groupByDay,
  type ListTotals,
  type LocalDate,
  splitUpcoming,
  type Transaction,
  totalsOf,
} from '@saldo/core';

export interface TransactionsList {
  /** What happened, by day, newest day first. */
  groups: DayGroup<Transaction>[];
  /** The summary line: the rows up to today only (§5.12). */
  totals: ListTotals;
  /** What is still to come in the period, soonest first (mockup «In arrivo»: 21, 24, 25, 26 nov). */
  upcoming: Transaction[];
  upcomingNet: number;
  /**
   * «Mostra N voci» of the «Filtri» sheet: the rows the list shows under its days, the same number as the summary
   * line (mockup `facetFoot`, `view().n = settled.length`). The rows after today are behind «In arrivo».
   */
  showCount: number;
}

/** The Transactions tab's list of the filtered rows of a period (docs/redesign.md 3.2). */
export function transactionsList(
  filtered: readonly Transaction[],
  today: LocalDate,
): TransactionsList {
  const { upcoming, settled, upcomingNet } = splitUpcoming(filtered, today);
  const totals = totalsOf(settled);
  return {
    groups: groupByDay(settled),
    totals,
    upcoming: [...upcoming].sort((a, b) => a.date.localeCompare(b.date)),
    upcomingNet,
    showCount: totals.count,
  };
}
