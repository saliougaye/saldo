import { addDays, type CurrencyCode, dayNet, type LedgerTx, type LocalDate } from '@saldo/core';
import { formatDayMonth, formatMoney, formatWeekday, upperFirst } from '@saldo/i18n';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useAppLocale } from '../../i18n/useAppLocale';
import { appearing, leaving, reflowing } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useHiddenMoney } from '../hidden/hiddenAmounts';

/**
 * «Oggi», «Ieri», «Venerdì»: the title of a day group. `dayName` is the day inside a sentence, «ieri 23 nov»: the
 * filter bar, the empty line and the add bar name a chosen day with it.
 */
export function useDayNames(today: LocalDate): {
  dayTitle: (date: LocalDate) => string;
  dayName: (date: LocalDate) => string;
} {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const yesterday = addDays(today, -1);
  const dayTitle = (date: LocalDate) =>
    date === today
      ? t('txForm.today')
      : date === yesterday
        ? t('txForm.yesterday')
        : upperFirst(formatWeekday(date, locale), locale);
  const dayName = (date: LocalDate) =>
    `${dayTitle(date).toLocaleLowerCase(locale)} ${formatDayMonth(date, locale)}`;
  return { dayTitle, dayName };
}

export interface DaySectionProps {
  date: LocalDate;
  /** The rows of the day: the head shows their signed net (`dayNet`). */
  items: readonly LedgerTx[];
  today: LocalDate;
  currency: CurrencyCode;
  /** On the head of the group, for the end-to-end flows. */
  testID: string;
  /**
   * Whether the net follows hidden mode. Home hides it, as every aggregate; the Transactions tab hides nothing
   * (it has no eye, by decision), so its net stays readable.
   */
  hideable?: boolean;
  /** The rows. */
  children: ReactNode;
}

/**
 * One day of a list by day (docs/redesign.md 3.1 and 3.2, mockup `.dgroup`): the day name and the date on the
 * left, the signed net of the day on the right, then the rows. Home and the Transactions tab share it.
 */
export function DaySection({
  date,
  items,
  today,
  currency,
  testID,
  hideable = true,
  children,
}: DaySectionProps) {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: hiddenFormat } = useHiddenMoney();
  const money = hideable ? hiddenFormat : formatMoney;
  const { dayTitle } = useDayNames(today);

  return (
    <Animated.View
      layout={reflowing}
      entering={appearing}
      exiting={leaving}
      style={{ marginTop: 8 }}
    >
      <View
        testID={testID}
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          gap: 8,
          paddingTop: 8,
          paddingBottom: 4,
          paddingHorizontal: 8,
        }}
      >
        <Text weight="semibold">{dayTitle(date)}</Text>
        <Text size="footnote" color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
          {date > today
            ? `${formatDayMonth(date, locale)} · ${t('home.upcomingTag')}`
            : formatDayMonth(date, locale)}
        </Text>
        <Text size="footnote" weight="medium" tabular style={{ marginStart: 'auto' }}>
          {money(dayNet(items), currency, locale, 'always')}
        </Text>
      </View>
      <View style={{ paddingHorizontal: 8 }}>{children}</View>
    </Animated.View>
  );
}
