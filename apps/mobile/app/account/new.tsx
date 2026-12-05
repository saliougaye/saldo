import { ACCOUNT_TYPES, emptyAccountForm } from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LoadingScreen } from '../../src/components/LoadingScreen';
import { useAccountsQuery, useTransactionsInRangeQuery } from '../../src/db/hooks';
import { AccountSheet } from '../../src/features/accounts/AccountSheet';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';
import { usePeriod } from '../../src/features/period/PeriodProvider';

/**
 * «Nuovo conto» (redesign 3.5): the type step, then the form. `?type=` (a tile of «Che conto vuoi aggiungere?»)
 * opens the form on that type; any other value is ignored.
 */
export default function NewAccount() {
  const router = useRouter();
  const { today } = usePeriod();
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery('1970-01-01', today);
  const { type } = useLocalSearchParams<{ type?: string }>();
  const startType = ACCOUNT_TYPES.find((candidate) => candidate === type) ?? null;

  return (
    <>
      {/* The sheet reads the accounts once, for a card's default paying account: it waits for them. */}
      {accountsLoaded && rowsLoaded ? (
        <AccountSheet
          mode="new"
          account={null}
          accounts={accounts}
          rows={rows}
          initial={emptyAccountForm()}
          startType={startType}
          onDone={() => router.back()}
        />
      ) : (
        <LoadingScreen />
      )}
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
