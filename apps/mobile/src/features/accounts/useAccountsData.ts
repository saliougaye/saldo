import {
  type AccountsOverview,
  accountsOverview,
  addDays,
  emergencyFundTarget,
  type MinorUnits,
  pocketParentCandidates,
} from '@saldo/core';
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

export interface AccountsData {
  overview: AccountsOverview | null;
  /** The live account names, for «Addebito il {date} su {account}». */
  names: ReadonlyMap<string, string>;
  /** «Nuovo obiettivo»: a live account can hold a goal. */
  canAddGoal: boolean;
  /** The target of the «Fondo emergenza» preset, or null without a history. */
  emergency: MinorUnits | null;
  loaded: boolean;
}

/** Conti (redesign 3.4): the totals, the groups, the goals and the count of «Archivio». */
export function useAccountsData(): AccountsData {
  const { accounts, rows, today, def, loaded } = useAccountsLedger();
  const overview = useMemo(
    () => (loaded ? accountsOverview({ accounts, txs: rows, today, def }) : null),
    [accounts, rows, today, def, loaded],
  );
  const names = useMemo(
    () => new Map(accounts.map((account) => [account.id, account.name])),
    [accounts],
  );
  const emergency = useMemo(
    () =>
      loaded && overview !== null && overview.goals.length === 0
        ? emergencyFundTarget({ txs: rows, def, today })
        : null,
    [rows, def, today, loaded, overview],
  );
  return {
    overview,
    names,
    canAddGoal: pocketParentCandidates(accounts).length > 0,
    emergency,
    loaded,
  };
}
