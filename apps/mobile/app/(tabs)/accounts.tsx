import type { OverviewRow } from '@saldo/core';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { HeaderIconButton } from '../../src/components/ScreenHeader';
import { TabHeader } from '../../src/components/TabHeader';
import { useSettings } from '../../src/db/hooks';
import { AccountRow } from '../../src/features/accounts/AccountRow';
import { AccountsSkeleton } from '../../src/features/accounts/AccountsSkeleton';
import { ArchiveRow } from '../../src/features/accounts/ArchiveRow';
import { backTo } from '../../src/features/accounts/backTo';
import { FirstAccount } from '../../src/features/accounts/FirstAccount';
import { GoalsGroup } from '../../src/features/accounts/GoalsGroup';
import { GroupHead } from '../../src/features/accounts/GroupHead';
import { useAccountsData } from '../../src/features/accounts/useAccountsData';
import { WorthCard } from '../../src/features/accounts/WorthCard';
import { HideAmountsButton } from '../../src/features/hidden/HideAmountsButton';
import { usePeriod } from '../../src/features/period/PeriodProvider';
import { entering } from '../../src/theme/motion';

/**
 * Conti of redesign v2 (docs/redesign.md 3.4, mockup `conti.html`, the phone): the worth card with the 8-month line,
 * «Da spendere», «Risparmi e investimenti», «Obiettivi» and the «Archivio» row. Every figure comes from
 * `accountsOverview` of `@saldo/core`.
 */
export default function AccountsTab() {
  const router = useRouter();
  const { t } = useTranslation();
  const settings = useSettings();
  const { today } = usePeriod();
  const { overview, names, canAddGoal, emergency, loaded } = useAccountsData();
  const currency = settings?.currency ?? 'EUR';

  const open = (id: string) =>
    router.push({ pathname: '/account/[id]', params: { id, ...backTo('accounts') } });
  const rows = (items: readonly OverviewRow[]) =>
    items.map((row) => (
      <AccountRow
        key={row.account.id}
        row={row}
        currency={currency}
        paymentName={
          row.charge?.paymentAccountId == null
            ? null
            : (names.get(row.charge.paymentAccountId) ?? null)
        }
        onPress={() => open(row.account.id)}
      />
    ));

  const body = () => {
    if (!loaded || overview === null) return <AccountsSkeleton />;
    if (overview.spending.length === 0 && overview.savings.length === 0) {
      return (
        <>
          <FirstAccount
            onPick={(type) => router.push({ pathname: '/account/new', params: { type } })}
          />
          <ArchiveRow
            count={overview.archiveCount}
            onPress={() =>
              router.push({ pathname: '/settings/archived-accounts', params: backTo('accounts') })
            }
          />
        </>
      );
    }
    return (
      <>
        <Animated.View entering={entering(0)}>
          <WorthCard overview={overview} today={today} currency={currency} />
        </Animated.View>
        {overview.spending.length === 0 ? null : (
          <Animated.View entering={entering(1)}>
            <Card style={{ paddingBottom: 6 }}>
              <GroupHead
                title={t('accounts.spending')}
                meta={t('accounts.count', { count: overview.spending.length })}
              />
              <View style={{ marginTop: 4 }}>{rows(overview.spending)}</View>
            </Card>
          </Animated.View>
        )}
        {overview.savings.length === 0 ? null : (
          <Animated.View entering={entering(2)}>
            <Card style={{ paddingBottom: 6 }}>
              <GroupHead title={t('accounts.savings')} meta={t('accounts.outsideSpendable')} />
              <View style={{ marginTop: 4 }}>{rows(overview.savings)}</View>
            </Card>
          </Animated.View>
        )}
        <Animated.View entering={entering(3)}>
          <GoalsGroup
            goals={overview.goals}
            status={overview.goalStatus}
            canAdd={canAddGoal}
            emergency={emergency}
          />
        </Animated.View>
        <ArchiveRow
          count={overview.archiveCount}
          onPress={() =>
            router.push({ pathname: '/settings/archived-accounts', params: backTo('accounts') })
          }
        />
      </>
    );
  };

  return (
    <Screen underTabBar refreshable>
      <TabHeader
        title={t('accounts.title')}
        trailing={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <HideAmountsButton />
            <HeaderIconButton
              icon="plus"
              label={t('accounts.newAccount')}
              onPress={() => router.push('/account/new')}
            />
          </View>
        }
      />
      {body()}
    </Screen>
  );
}
