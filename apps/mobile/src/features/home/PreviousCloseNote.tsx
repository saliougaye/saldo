import type { CurrencyCode, LocalDate, PeriodClose } from '@saldo/core';
import { formatCycleRange } from '@saldo/i18n';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';

/**
 * The line on top of Home on the first day of a period (docs/redesign.md 3.1, mockup `prevNote`): how the
 * previous period closed, and «Rivedi», which steps back to it.
 */
export function PreviousCloseNote({
  close,
  today,
  currency,
  onReview,
}: {
  close: PeriodClose;
  today: LocalDate;
  currency: CurrencyCode;
  onReview: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const over = close.remaining < 0;
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 10,
        rowGap: 4,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: theme.radii.input,
        backgroundColor: theme.palette.raised,
      }}
    >
      <Icon name="check" size={15} color={theme.palette.textMuted} />
      <Text size="footnote" color="textMuted" style={{ flexShrink: 1 }}>
        <Trans
          t={t}
          i18nKey={over ? 'home.previousClosedOver' : 'home.previousClosedLeft'}
          values={{
            range: formatCycleRange(close.range, locale, today),
            amount: money(Math.abs(close.remaining), currency, locale),
          }}
          components={{
            b: <Text size="footnote" weight="medium" color={over ? 'accent' : 'text'} />,
          }}
        />
      </Text>
      <Pressable
        testID="home-review-previous"
        accessibilityRole="button"
        hitSlop={12}
        onPress={onReview}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 2,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text size="footnote" weight="medium">
          {t('home.review')}
        </Text>
        <Icon name="chevR" size={14} color={theme.palette.text} />
      </Pressable>
    </View>
  );
}
