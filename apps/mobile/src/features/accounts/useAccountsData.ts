import { type AccountsOverview, accountsOverview, addDays } from '@saldo/core';
import { useMemo } from 'react';
import { useAccountsQuery, useTransactionsInRangeQuery } from '../../db/hooks';
import { usePeriod } from '../period/PeriodProvider';
import { SETTLEMENT_LOOKAHEAD_DAYS } from './settlement';

/**
 * The ledger that the Conti screens read: every row up to the last charge day that can settle a card. A payment
 * scheduled for the charge day settles the statement; the core views ignore the rows after today everywhere else.
 */
export function useAccountsLedger() {
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { today, def } = usePeriod();
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery(
    '1970-01-01',
    addDays(today, SETTLEMENT_LOOKAHEAD_DAYS),
  );
  return { accounts, rows, today, def, loaded: accountsLoaded && rowsLoaded };
}

/** Conti (redesign 3.4): the totals, the groups, the goals and the count of «Archivio». */
export function useAccountsData(): { overview: AccountsOverview | null; loaded: boolean } {
  const { accounts, rows, today, def, loaded } = useAccountsLedger();
  const overview = useMemo(
    () => (loaded ? accountsOverview({ accounts, txs: rows, today, def }) : null),
    [accounts, rows, today, def, loaded],
  );
  return { overview, loaded };
}
