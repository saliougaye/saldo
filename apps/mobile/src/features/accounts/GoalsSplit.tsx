import type { Account, CurrencyCode, MinorUnits } from '@saldo/core';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { SplitBar } from '../stats/SplitBar';

/**
 * The goals inside an account (redesign 3.4, mockup `.dsplit`): one segment for each goal in its colour and one for
 * the free money in the track colour; under it «{n} obiettivi {x}» and «Liberi {x}».
 */
export function GoalsSplit({
  goals,
  inGoals,
  free,
  currency,
}: {
  goals: readonly { account: Account; saved: MinorUnits }[];
  /** `AccountDetail.inGoals`: the balance less the free money. */
  inGoals: MinorUnits;
  free: MinorUnits;
  currency: CurrencyCode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const segments = [
    ...goals.map((goal) => ({
      key: goal.account.id,
      amount: Math.max(0, goal.saved),
      colour: theme.categoryColor(goal.account.colorIndex),
    })),
    { key: 'free', amount: Math.max(0, free), colour: theme.palette.track },
  ];
  return (
    <View style={{ gap: 6, marginTop: 10 }}>
      <SplitBar segments={segments} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text size="caption" color="textMuted" tabular>
          {t('accounts.inGoals', { count: goals.length, amount: money(inGoals, currency, locale) })}
        </Text>
        <Text size="caption" color="textMuted" tabular>
          {t('accounts.freeAmount', { amount: money(free, currency, locale) })}
        </Text>
      </View>
    </View>
  );
}
