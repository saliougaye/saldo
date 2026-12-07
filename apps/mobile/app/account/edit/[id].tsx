import { accountBalances, accountFormBalance, accountFormFrom, getCurrency } from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PrimaryButton } from '../../../src/components/Button';
import { LoadingScreen } from '../../../src/components/LoadingScreen';
import { NotFoundScreen } from '../../../src/components/NotFoundScreen';
import { Screen } from '../../../src/components/Screen';
import { useToast } from '../../../src/components/Toast';
import { restoreAccount } from '../../../src/db/adminService';
import { useRepositories } from '../../../src/db/DatabaseProvider';
import { useAccountsQuery, useSettings, useTransactionsInRangeQuery } from '../../../src/db/hooks';
import { AccountSheet } from '../../../src/features/accounts/AccountSheet';
import { PrivacyOverlay } from '../../../src/features/lock/PrivacyOverlay';
import { usePeriod } from '../../../src/features/period/PeriodProvider';
import { Text } from '../../../src/theme/Text';

/** «Modifica conto» (redesign 3.5): the account sheet on the stored account, its type locked (D10). */
export default function EditAccount() {
  const router = useRouter();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const repos = useRepositories();
  const toast = useToast();
  const settings = useSettings();
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { today } = usePeriod();
  const { minorDigits } = getCurrency(settings?.currency ?? 'EUR');
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery('1970-01-01', today);
  const loaded = accountsLoaded && rowsLoaded;
  // A pocket is a goal (§5.14): it has its own sheet.
  const account = accounts.find((candidate) => candidate.id === id && candidate.type !== 'pocket');

  const body = () => {
    if (!loaded) return <LoadingScreen />;
    if (account === undefined) return <NotFoundScreen />;
    // Nothing in the app offers this for an archived account any more (§5.6), but a deep link or a
    // stale back stack can still land here: restoring it is the only thing on offer.
    if (account.archivedAt !== null) {
      return (
        <Screen
          sheet
          footer={
            <PrimaryButton
              label={t('accounts.restore')}
              onPress={() => {
                restoreAccount(repos, account.id);
                toast.show(t('accounts.restored', { name: account.name }));
                router.back();
              }}
            />
          }
        >
          <Text size="display" weight="semibold" tracking="tighter">
            {account.name}
          </Text>
          <Text color="textMuted">{t('accounts.archivedNote')}</Text>
        </Screen>
      );
    }
    // Read once, when the sheet opens: the sheet keeps the balance it showed as the one the user did not change. It is
    // the bank balance of the account list, the goal money included (regression: the form left it out).
    const balance = accountFormBalance(
      accounts,
      accountBalances(accounts, rows, today),
      account.id,
    );
    return (
      <AccountSheet
        mode="edit"
        account={account}
        accounts={accounts}
        rows={rows}
        initial={accountFormFrom(account, balance, minorDigits)}
        startType={null}
        onDone={() => router.back()}
      />
    );
  };

  return (
    <>
      {body()}
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
