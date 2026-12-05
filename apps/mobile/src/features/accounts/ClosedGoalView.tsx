import {
  type Account,
  type ClosedGoalItem,
  type ClosedGoalTx,
  type CurrencyCode,
  canRestoreGoal,
  closedGoalSummary,
  goalRatio,
  todayLocal,
} from '@saldo/core';
import { formatLongDate } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { PrimaryButton } from '../../components/Button';
import { IconBox } from '../../components/ListRow';
import { NotFoundScreen } from '../../components/NotFoundScreen';
import { Screen } from '../../components/Screen';
import { BackButton } from '../../components/ScreenHeader';
import { TargetRing } from '../../components/TargetRing';
import { useSettings } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { useBackLabel } from './backTo';
import { DetailHead, StateChip } from './DetailHead';
import { useAccountWrites } from './useAccountWrites';

/** The ring of a closed goal's detail (mockup `archDetail`, 88). */
const RING = 88;

const BOLD = { b: <Text size="footnote" weight="medium" /> };

/**
 * The read-only detail of a closed goal (redesign 3.4, mockup `archDetail` of a goal): what it held, how it ended,
 * and «Ripristina obiettivo». The ring is never in the «behind» colour: the goal is over. `rows` are the pockets'
 * own rows (`useGoalViews`): `closedGoalSummary` reads only this goal's expenses and its close movement.
 */
export function ClosedGoalView({
  goal,
  accounts,
  rows,
}: {
  goal: Account;
  accounts: readonly Account[];
  rows: readonly ClosedGoalTx[];
}) {
  const router = useRouter();
  const settings = useSettings();
  const writes = useAccountWrites();
  const item = useMemo(() => closedGoalItem(goal, accounts, rows), [goal, accounts, rows]);
  if (item === null) return <NotFoundScreen />;
  return (
    <ClosedGoal
      item={item}
      currency={settings?.currency ?? 'EUR'}
      onRestore={() => {
        if (writes.restoreGoal(item.account)) router.dismissTo('/(tabs)/accounts');
      }}
    />
  );
}

/** `archiveList`'s item for one goal, without the whole ledger. Null while the goal is open. */
function closedGoalItem(
  goal: Account,
  accounts: readonly Account[],
  rows: readonly ClosedGoalTx[],
): ClosedGoalItem | null {
  if (goal.archivedAt === null) return null;
  const closedOn = todayLocal(new Date(goal.archivedAt));
  const summary = closedGoalSummary(goal, rows, closedOn);
  const target = goal.goalTarget ?? 0;
  return {
    account: goal,
    parent: accounts.find((candidate) => candidate.id === goal.parentAccountId),
    closedOn,
    summary,
    target,
    ratio: goalRatio(summary.saved, target),
    canRestore: canRestoreGoal(goal, accounts),
  };
}

function ClosedGoal({
  item,
  currency,
  onRestore,
}: {
  item: ClosedGoalItem;
  currency: CurrencyCode;
  onRestore: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const { account, parent, summary, target, closedOn, canRestore } = item;
  const amount = (minor: number) => money(minor, currency, locale);
  const backLabel = useBackLabel();
  const sentence = {
    mixed: {
      key: 'goals.closedMixedSentence',
      values: { spent: amount(summary.spent), returned: amount(summary.returned) },
    },
    spent: { key: 'goals.closedSpentSentence', values: { amount: amount(summary.spent) } },
    returned: { key: 'goals.closedReturnedSentence', values: { amount: amount(summary.returned) } },
    empty: { key: 'goals.closedEmptySentence', values: {} },
  }[summary.outcome];

  return (
    <Screen refreshable>
      <BackButton label={backLabel} />
      <DetailHead
        icon={
          <IconBox
            name={account.icon as IconName}
            colour={theme.categoryColor(account.colorIndex)}
          />
        }
        name={account.name}
        subtitle={parent === undefined ? undefined : t('goals.inAccount', { name: parent.name })}
        trailing={<StateChip label={t('goals.closedBadge')} />}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <TargetRing
          size={RING}
          ratio={item.ratio}
          pace={null}
          tone="plain"
          icon={account.icon as IconName}
          colour={theme.categoryColor(account.colorIndex)}
        />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <AmountText
            minor={summary.saved}
            currency={currency}
            locale={locale}
            size="amountLg"
            weight="semibold"
            tracking="tightest"
          />
          <Text size="footnote" color="textMuted">
            {`${t('goals.ofTarget', { amount: amount(target) })} · ${t('goals.closedOn', {
              date: formatLongDate(closedOn, locale),
            })}`}
          </Text>
          <Text size="footnote" color="textMuted">
            <Trans t={t} i18nKey={sentence.key} values={sentence.values} components={BOLD} />
          </Text>
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <PrimaryButton
          testID="goal-restore"
          label={t('goals.restore')}
          disabled={!canRestore}
          onPress={onRestore}
        />
        {canRestore ? null : (
          <Text size="footnote" color="textMuted">
            {t('goals.parentArchived')}
          </Text>
        )}
      </View>
      {summary.spent > 0 ? (
        <Text size="footnote" color="textMuted">
          {t('goals.restoreSpentNote')}
        </Text>
      ) : null}
    </Screen>
  );
}
