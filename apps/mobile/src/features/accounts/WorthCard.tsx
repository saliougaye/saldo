import {
  ACCOUNT_TREND_MONTHS,
  type AccountsOverview,
  type CurrencyCode,
  type LocalDate,
  monthEndDates,
} from '@saldo/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountText, AnimatedAmount } from '../../components/AmountText';
import { Card } from '../../components/Card';
import { BalanceLine } from '../../components/charts/BalanceLine';
import { chartMoney } from '../../components/charts/chartText';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenAmounts } from '../hidden/hiddenAmounts';
import { withAmount } from '../stats/statsText';

/**
 * The worth card of Conti on the phone (redesign 3.4, mockup `worthCard`): «Patrimonio complessivo», the change
 * over the line, the 8-month line, then «Totale spendibile». No group bar on the phone.
 */
export function WorthCard({
  overview,
  today,
  currency,
}: {
  overview: AccountsOverview;
  today: LocalDate;
  currency: CurrencyCode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { hidden } = useHiddenAmounts();
  const months = useMemo(() => monthEndDates(today, ACCOUNT_TREND_MONTHS), [today]);
  const { points, change } = overview.trend;
  const count = Math.max(0, points.length - 1);

  return (
    <Card>
      <Text size="footnote" color="textMuted">
        {t('accounts.netWorth')}
      </Text>
      <AnimatedAmount
        minor={overview.netWorth}
        currency={currency}
        locale={locale}
        size="hero"
        weight="semibold"
        tracking="tightest"
      />
      {count === 0 ? null : (
        <Text size="footnote" color="textMuted">
          {withAmount(
            (amount) => t('accounts.netWorthChange', { amount, count }),
            chartMoney(change, currency, locale, hidden, 'always'),
            {
              size: 'footnote',
              weight: 'medium',
              color: change < 0 ? 'accent' : change > 0 ? 'positive' : 'textMuted',
            },
          )}
        </Text>
      )}
      <View style={{ marginTop: 14 }}>
        <BalanceLine
          points={points}
          months={months}
          colour={theme.palette.text}
          currency={currency}
          width={302}
          height={130}
          label={t('accounts.trendLabel', { count: points.length })}
          testID="worth-line"
        />
      </View>
      <View
        style={{
          gap: 2,
          marginTop: 14,
          paddingTop: 12,
          borderTopWidth: 1,
          borderTopColor: theme.palette.border,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text size="footnote" color="textMuted" style={{ flex: 1 }}>
            {t('accounts.spendable')}
          </Text>
          <AmountText
            align="end"
            minor={overview.spendable}
            currency={currency}
            locale={locale}
            weight="medium"
          />
        </View>
        <Text size="caption" color="textFaint">
          {t('accounts.spendableNote')}
        </Text>
      </View>
    </Card>
  );
}
