import type { LocalDate } from '@saldo/core';
import {
  firstWeekdayFor,
  formatDayMonth,
  formatPeriodTick,
  formatWeekday,
  upperFirst,
  weekdayLabels,
} from '@saldo/i18n';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { HeatCalendar } from '../../components/charts';
import { useAppLocale } from '../../i18n/useAppLocale';
import { expanding } from '../../theme/motion';
import { useTheme } from '../../theme/ThemeProvider';
import { ChartCard } from './ChartCard';
import { DayList } from './StatsLists';
import type { StatsData } from './useStatsData';

export interface DailyCardProps {
  data: StatsData;
  today: LocalDate;
  /** The days of the period up to today. */
  elapsed: number;
  categoryId: string | null;
  /** The day whose list is open inside the card. */
  openDay: LocalDate | null;
  /** A tap on a day: its list opens, or closes when it was open. */
  onDay: (date: LocalDate | null) => void;
}

/**
 * «Giorno per giorno» (docs/redesign.md 3.3, mockup `calHeat`, the phone): the period as a calendar heated by
 * the spend of each day, of the chosen category only when the filter is on. A tap on a past day with expenses
 * opens its list inside the card.
 */
export function DailyCard({ data, today, elapsed, categoryId, openDay, onDay }: DailyCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { days } = data;
  const start = days[0]?.date;
  const end = days.at(-1)?.date;

  const { totals, topCategory } = useMemo(() => {
    const totals: Record<LocalDate, number> = {};
    const topCategory: Record<LocalDate, string> = {};
    for (const day of days) {
      const parts =
        categoryId === null
          ? day.byCategory
          : day.byCategory.filter((part) => part.categoryId === categoryId);
      totals[day.date] = categoryId === null ? day.spent : (parts[0]?.amount ?? 0);
      const top = parts[0];
      const category = top === undefined ? undefined : data.categories.get(top.categoryId);
      if (category !== undefined) topCategory[day.date] = theme.categoryColor(category.colorIndex);
    }
    return { totals, topCategory };
  }, [days, categoryId, data.categories, theme]);

  if (start === undefined || end === undefined) return null;
  const dayText = (date: LocalDate) =>
    upperFirst(`${formatWeekday(date, locale)} ${formatDayMonth(date, locale)}`, locale);

  return (
    <ChartCard title={t('stats.daily')}>
      <HeatCalendar
        start={start}
        end={end}
        today={today}
        totals={totals}
        topCategory={topCategory}
        currency={data.currency}
        selectedDay={openDay}
        onSelectDay={(date) => onDay(date === openDay ? null : date)}
        disableEmpty
        dayTestID={(date) => `stats-day-${date}`}
        strings={{
          less: t('home.heatLess'),
          more: t('home.heatMore'),
          weekdays: weekdayLabels(locale, firstWeekdayFor(locale)),
          hint: openDay === null ? t('stats.dayHintTap') : '',
          monthShort: (date) => formatPeriodTick(date, 'month', locale),
          dayLabel: dayText,
        }}
      />
      {openDay === null ? null : (
        <Animated.View layout={expanding}>
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: theme.palette.border,
              paddingTop: 12,
            }}
          >
            <DayList
              data={data}
              date={openDay}
              categoryId={categoryId}
              today={today}
              elapsed={elapsed}
              onClose={() => onDay(null)}
            />
          </View>
        </Animated.View>
      )}
    </ChartCard>
  );
}
