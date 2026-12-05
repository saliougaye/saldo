import type { IconName } from '@saldo/ui';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AnimatedAmount } from '../../src/components/AmountText';
import { SecondaryButton } from '../../src/components/Button';
import { ConfirmDialog } from '../../src/components/ConfirmDialog';
import { BalanceLine } from '../../src/components/charts/BalanceLine';
import { DetailSkeleton } from '../../src/components/DetailSkeleton';
import { IconBox } from '../../src/components/ListRow';
import { NotFoundScreen } from '../../src/components/NotFoundScreen';
import { Screen } from '../../src/components/Screen';
import { BackButton, HeaderIconButton } from '../../src/components/ScreenHeader';
import { useDelayed } from '../../src/components/useDelayed';
import { useAccountsQuery, useSettings } from '../../src/db/hooks';
import { ArchivedAccountView } from '../../src/features/accounts/ArchivedAccountView';
import { useBackLabel } from '../../src/features/accounts/backTo';
import { CreditBox } from '../../src/features/accounts/CreditBox';
import { DetailHead } from '../../src/features/accounts/DetailHead';
import { FlowCards } from '../../src/features/accounts/FlowCards';
import { GoalsSplit } from '../../src/features/accounts/GoalsSplit';
import { RecentRows } from '../../src/features/accounts/RecentRows';
import { useAccountDetail } from '../../src/features/accounts/useAccountDetail';
import { useAccountWrites } from '../../src/features/accounts/useAccountWrites';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { useLeaveGone } from '../../src/navigation/leave';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * The detail of an account (§6.10, redesign 3.4, mockup `detailOf`, the phone): the balance, the goals inside it,
 * the account's own «Entrate» and «Uscite», the card box, the 8-month line, «Trasferisci», «Nuova transazione»,
 * the last rows and «Archivia conto». An archived account opens its read-only detail. Every figure comes from
 * `accountDetailView` of `@saldo/core`.
 */
export default function AccountScreen() {
  const theme = useTheme();
  const router = useRouter();
  const leaveGone = useLeaveGone();
  const { t } = useTranslation();
  const backLabel = useBackLabel();
  const locale = useAppLocale();
  const { id } = useLocalSearchParams<{ id: string }>();
  const settings = useSettings();
  const { accounts } = useAccountsQuery();
  const { detail, months, recent, settle, openGoals, archivedOn, loaded } = useAccountDetail(id);
  const writes = useAccountWrites();
  const slow = useDelayed(!loaded);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const currency = settings?.currency ?? 'EUR';

  if (!loaded) return <DetailSkeleton show={slow} />;
  if (detail === null) {
    // A pocket is a goal (§5.14): its screen is the goal's.
    const pocket = accounts.find((candidate) => candidate.id === id && candidate.type === 'pocket');
    if (pocket !== undefined) {
      return <Redirect href={{ pathname: '/goal/[id]', params: { id: pocket.id } }} />;
    }
    return <NotFoundScreen />;
  }

  const { account } = detail;
  const seeAll = () =>
    router.push({ pathname: '/(tabs)/transactions', params: { accountId: account.id } });
  const backToAccounts = () => router.dismissTo('/(tabs)/accounts');

  if (detail.archived) {
    return (
      <ArchivedAccountView
        detail={detail}
        archivedOn={archivedOn}
        accounts={accounts}
        recent={recent}
        currency={currency}
        onRestore={() => {
          if (writes.restoreAccount(account)) backToAccounts();
        }}
        onSeeAll={seeAll}
      />
    );
  }

  const owes = detail.due !== null && detail.due > 0;
  const last = detail.series[detail.series.length - 1] ?? 0;
  const paymentName =
    detail.card?.paymentAccountId == null
      ? null
      : (accounts.find((candidate) => candidate.id === detail.card?.paymentAccountId)?.name ??
        null);
  const newTransaction = (kind: 'transfer' | 'expense') =>
    router.push({ pathname: '/transaction/new', params: { from: account.id, kind } });

  return (
    <Screen refreshable>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BackButton label={backLabel} />
        <HeaderIconButton
          icon="pencil"
          label={t('accounts.editAccount')}
          onPress={() =>
            router.push({ pathname: '/account/edit/[id]', params: { id: account.id } })
          }
        />
      </View>
      <DetailHead
        icon={
          <IconBox
            name={account.icon as IconName}
            colour={theme.categoryColor(account.colorIndex)}
          />
        }
        name={account.name}
        subtitle={
          account.institution === null
            ? t(`accountTypes.${account.type}`)
            : `${t(`accountTypes.${account.type}`)} · ${account.institution}`
        }
      />

      <View>
        <Text size="footnote" color="textMuted">
          {owes ? t('accounts.toRepay') : t('accounts.balance')}
        </Text>
        <AnimatedAmount
          minor={owes ? (detail.due ?? 0) : detail.balance}
          currency={currency}
          locale={locale}
          size="amountLg"
          weight="semibold"
          tracking="tightest"
          color={!owes && detail.balance < 0 ? 'accent' : 'text'}
        />
        {detail.goals.length === 0 ? null : (
          <GoalsSplit
            goals={detail.goals}
            inGoals={detail.inGoals}
            free={detail.free}
            currency={currency}
          />
        )}
      </View>

      <FlowCards flows={detail.flows} period={detail.period} currency={currency} />

      {detail.card === null ? null : (
        <CreditBox
          box={detail.card}
          currency={currency}
          paymentName={paymentName}
          closeDay={account.creditCloseDay}
          chargeDay={account.creditChargeDay}
          onSettle={
            settle === null
              ? null
              : () => router.push({ pathname: '/transaction/new', params: settle })
          }
        />
      )}

      <View style={{ gap: 6 }}>
        <Text size="footnote" color="textMuted">
          {t('accounts.monthsDelta')}
        </Text>
        <BalanceLine
          points={detail.series}
          months={months}
          colour={last < 0 ? theme.palette.accent : theme.categoryColor(account.colorIndex)}
          currency={currency}
          width={326}
          height={120}
          label={t('accounts.trendLabel', { count: detail.series.length })}
          testID="account-line"
        />
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label={t('accounts.transfer')}
            onPress={() => newTransaction('transfer')}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label={t('transactions.newTransaction')}
            onPress={() => newTransaction('expense')}
          />
        </View>
      </View>

      <RecentRows
        account={account}
        accounts={accounts}
        rows={recent}
        currency={currency}
        onSeeAll={seeAll}
      />

      {openGoals > 0 ? (
        <Text size="footnote" color="textMuted" style={{ textAlign: 'center' }}>
          {t('accounts.closeGoalsFirst', { count: openGoals })}
        </Text>
      ) : (
        <SecondaryButton label={t('accounts.archive')} onPress={() => setConfirmArchive(true)} />
      )}

      <ConfirmDialog
        visible={confirmArchive}
        title={t('accounts.archiveConfirmTitle', { name: account.name })}
        body={t('accounts.archiveConfirmBody')}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        confirmTestID="account-archive-confirm"
        onConfirm={() => {
          setConfirmArchive(false);
          if (writes.archive(account)) leaveGone({ kind: 'account', ids: [account.id] });
        }}
        onCancel={() => setConfirmArchive(false)}
      />
    </Screen>
  );
}
