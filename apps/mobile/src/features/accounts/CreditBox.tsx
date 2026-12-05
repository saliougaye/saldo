import type { CreditCardBox, CurrencyCode } from '@saldo/core';
import { formatDayMonth, formatDayMonthLong } from '@saldo/i18n';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AmountText } from '../../components/AmountText';
import { SecondaryButton } from '../../components/Button';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { swapIn } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * The credit card box of an account detail (redesign 3.4, mockup `.dcc`), from `creditCardBox` of `@saldo/core`: in
 * two columns «Maturato nel ciclo» and «Prossimo addebito», then «Salda carta» full width and the note.
 */
export function CreditBox({
  box,
  currency,
  paymentName,
  closeDay,
  chargeDay,
  onSettle,
}: {
  box: CreditCardBox;
  currency: CurrencyCode;
  /** The account that pays the card, or null. */
  paymentName: string | null;
  closeDay: number | null;
  chargeDay: number | null;
  /** «Salda carta», or null when the card owes nothing. */
  onSettle: (() => void) | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  if (box.accrued === null && box.nextCharge === null && onSettle === null) return null;

  const column = (label: string, children: ReactNode) => (
    <View style={{ flex: 1, gap: 2 }}>
      <Text size="caption" color="textMuted">
        {label}
      </Text>
      {children}
    </View>
  );
  const chargeDate = box.due?.date ?? box.nextCharge;
  const from = paymentName === null ? null : t('accounts.chargeFrom', { account: paymentName });

  return (
    <View
      style={{
        gap: 12,
        padding: 14,
        borderRadius: theme.radii.card,
        borderWidth: 1,
        borderColor: theme.palette.border,
        backgroundColor: theme.palette.raised,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {box.accrued === null
          ? null
          : column(
              t('accounts.accruedInCycle'),
              <>
                <AmountText
                  minor={box.accrued}
                  currency={currency}
                  locale={locale}
                  weight="medium"
                />
                {box.accruedSince === null ? null : (
                  <Text size="caption" color="textFaint">
                    {t('accounts.since', { date: formatDayMonth(box.accruedSince, locale) })}
                  </Text>
                )}
              </>,
            )}
        {chargeDate === null
          ? null
          : column(
              t('accounts.nextCharge'),
              // Keyed on the state, so paying the card swaps the column in rather than replacing it silently.
              <Animated.View
                key={box.due === null ? (box.paid ? 'paid' : 'plain') : 'due'}
                entering={swapIn(0.96)}
                style={{ gap: 2 }}
              >
                <Text weight="medium">{formatDayMonthLong(chargeDate, locale)}</Text>
                {from === null ? null : (
                  <Text size="caption" color="textFaint" numberOfLines={1}>
                    {from}
                  </Text>
                )}
                {box.due !== null ? (
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                    <Text size="caption" color="textFaint">
                      {t('accounts.statementShort')}
                    </Text>
                    <AmountText
                      minor={box.due.amount}
                      currency={currency}
                      locale={locale}
                      size="caption"
                      weight="medium"
                    />
                  </View>
                ) : box.paid ? (
                  <View
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                    accessible
                    accessibilityLabel={t('accounts.paidShort')}
                  >
                    <Icon name="check" size={12} color={theme.palette.positive} />
                    <Text size="caption" color="positive">
                      {t('accounts.paidShort')}
                    </Text>
                  </View>
                ) : null}
              </Animated.View>,
            )}
      </View>
      {onSettle === null ? null : (
        <SecondaryButton label={t('accounts.settleCard')} onPress={onSettle} />
      )}
      {closeDay === null || chargeDay === null || paymentName === null ? null : (
        <Text size="caption" color="textFaint">
          {t('accounts.creditNote', { close: closeDay, charge: chargeDay, account: paymentName })}
        </Text>
      )}
    </View>
  );
}
