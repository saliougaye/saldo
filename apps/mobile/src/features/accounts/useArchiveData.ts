import { type ArchiveList, archiveList, todayLocal } from '@saldo/core';
import { useMemo } from 'react';
import { useAccountsLedger } from './useAccountsData';

/** «Archivio»: the archived accounts and the closed goals, newest first, the days in the device's zone. */
export function useArchiveData(): { list: ArchiveList | null; loaded: boolean } {
  const { accounts, rows, today, loaded } = useAccountsLedger();
  const list = useMemo(
    () =>
      loaded
        ? archiveList({ accounts, txs: rows, today, dayOf: (iso) => todayLocal(new Date(iso)) })
        : null,
    [accounts, rows, today, loaded],
  );
  return { list, loaded };
}
