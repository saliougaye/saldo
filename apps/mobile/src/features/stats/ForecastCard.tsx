import { type LocalDate, NEUTRAL_COLOR_INDEX, occurrenceDates } from '@saldo/core';
import { formatCycleRange, formatMoney } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { IconBox } from '../../components/ListRow';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useDayNames } from '../transactions/DaySection';
import { ChartCard } from './ChartCard';
import type { StatsData } from './useStatsData';

export interface ForecastCardProps {
  data: StatsData;
  today: LocalDate;
}

/**
 * «Ricorrenze attese» (docs/redesign.md 3.3, mockup `forecastCard`): each occurrence that the recurrences set
 * for the forecast period, by date, then «Come si calcola». Transfers and excluded templates do not count in
 * the forecast, so they are not listed.
 */
export function ForecastCard({ data, today }: ForecastCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { dayName } = useDayNames(today);
  const range = data.forecast?.range ?? data.range;

  const occurrences = useMemo(
    () =>
      data.recurrences
        .filter(
          (recurrence) =>
            recurrence.deletedAt === null &&
            recurrence.template.kind !== 'transfer' &&
            !recurrence.template.excludeFromTotals,
        )
        .flatMap((recurrence) =>
          occurrenceDates(recurrence, range.end)
            .filter((date) => date >= range.start)
            .map((date) => ({ recurrence, date, key: `${recurrence.id}-${date}` })),
        )
        .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key)),
    [data.recurrences, range],
  );

  return (
    <ChartCard
      title={t('stats.forecastRecurrences')}
      aside={
        <Text size="footnote" color="textMuted">
          {formatCycleRange(range, locale, today)}
        </Text>
      }
    >
      {occurrences.length === 0 ? (
        <Text size="footnote" color="textMuted">
          {t('stats.forecastNoRecurrences')}
        </Text>
      ) : (
        <View>
          {occurrences.map(({ recurrence, date, key }) => {
            const { template } = recurrence;
            const category =
              template.categoryId === null ? undefined : data.categories.get(template.categoryId);
            const name =
              template.description.length > 0
                ? template.description
                : (category?.name ?? t(`kinds.${template.kind}`));
            const income = template.kind === 'income';
            return (
              <View
                key={key}
                accessible
                accessibilityLabel={`${name}, ${dayName(date)}, ${formatMoney(
                  template.amount,
                  data.currency,
                  locale,
                )}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: theme.layout.minHitTarget + 4,
                }}
              >
                <IconBox
                  small
                  name={(category?.icon ?? 'repeat') as IconName}
                  colour={theme.categoryColor(category?.colorIndex ?? NEUTRAL_COLOR_INDEX)}
                />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text size="footnote" numberOfLines={1}>
                    {name}
                  </Text>
                  <Text size="figureNote" color="textMuted" numberOfLines={1}>
                    {dayName(date)}
                  </Text>
                </View>
                <AmountText
                  plain
                  align="end"
                  minor={income ? template.amount : -template.amount}
                  currency={data.currency}
                  locale={locale}
                  signDisplay="always"
                  size="footnote"
                  weight="medium"
                  color={income ? 'positive' : 'text'}
                />
              </View>
            );
          })}
        </View>
      )}
      <View
        style={{
          paddingVertical: 12,
          paddingHorizontal: 14,
          borderRadius: theme.radii.input,
          backgroundColor: theme.palette.raised,
        }}
      >
        <Text size="figureNote" weight="medium">
          {t('stats.forecastHowTitle')}
        </Text>
        <Text size="figureNote" color="textMuted" style={{ marginTop: 4, lineHeight: 19 }}>
          {t('stats.forecastHow')}
        </Text>
      </View>
    </ChartCard>
  );
}
