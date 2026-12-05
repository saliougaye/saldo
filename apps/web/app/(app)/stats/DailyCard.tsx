// apps/web/app/(app)/stats/DailyCard.tsx
'use client';

import type { LocalDate } from '@saldo/core';
import {
  formatDayMonth,
  formatPeriodTick,
  formatWeekday,
  upperFirst,
  weekdayLabels,
} from '@saldo/i18n/format';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { OTHERS_KEY } from '../../../src/features/stats/statsKeys';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { DailyBarsChart, type DailyBarsDay } from '../../../src/ui/charts/DailyBarsChart';
import { HeatCalendar } from '../../../src/ui/charts/HeatCalendar';
import { paletteIndex } from '../../../src/ui/IconBox';
import { usePhone } from '../transactions/usePhone';
import { ExpenseList, ExpenseListSkeleton } from './ExpenseList';
import { StatsCard } from './StatsCard';
import styles from './stats.module.css';
import { useStats } from './statsContext';

const OTHERS_COLOUR = 'var(--color-segment-other)';

/** Which days carry a label under the bars (mockup `dailyBars`): the first, every third, and today. */
function labelled(index: number, todayIndex: number): boolean {
  if (index === todayIndex) return true;
  if (todayIndex >= 0 && Math.abs(index - todayIndex) <= 1) return false;
  return index === 0 || index % 3 === 0;
}

/**
 * «Giorno per giorno» (mockup `dailyCard`): the period's days, their expenses stacked by category (bars; a
 * calendar on the phone). A day opens its list under the chart; a legend item filters the page.
 */
export function DailyCard({
  sectionStrings,
}: {
  sectionStrings: { sectionError: string; retry: string };
}) {
  const {
    t,
    locale,
    today,
    period,
    input,
    category,
    toggleCategory,
    list,
    toggleList,
    short,
    money,
  } = useStats();
  const trpc = useTRPC();
  const phone = usePhone();
  const { data } = useSuspenseQuery(trpc.stats.daily.queryOptions(input));
  // The name and colour of a filter outside the top five: the periods query of the same filter has them.
  const { data: periods } = useQuery({
    ...trpc.stats.periods.queryOptions({ ...input, categoryId: category }),
    enabled: category !== null,
  });
  const colourOf = (colorIndex: number) => `var(--category-${paletteIndex(colorIndex)})`;
  const chosen =
    category === null
      ? null
      : (data.series.find((entry) => entry.key === category)?.category ??
        periods?.category ??
        null);

  const series =
    chosen !== null
      ? [{ key: chosen.id, label: chosen.name, colour: colourOf(chosen.colorIndex) }]
      : data.series.map((entry) =>
          entry.category === null
            ? { key: OTHERS_KEY, label: t('stats.others'), colour: OTHERS_COLOUR, toggles: false }
            : {
                key: entry.key,
                label: entry.category.name,
                colour: colourOf(entry.category.colorIndex),
                toggles: entry.category.filterable,
              },
        );
  const segmentsOf = (day: (typeof data.days)[number]) =>
    chosen === null
      ? day.segments
      : day.byCategory.filter((entry) => entry.key === chosen.id && entry.value > 0);
  const totalOf = (day: (typeof data.days)[number]) =>
    segmentsOf(day).reduce((sum, entry) => sum + entry.value, 0);
  const todayIndex = data.days.findIndex((day) => day.today);
  const titleOf = (date: LocalDate) =>
    upperFirst(`${formatWeekday(date, locale)} ${formatDayMonth(date, locale)}`, locale);
  const days = data.days.map(
    (day, index): DailyBarsDay => ({
      key: day.date,
      label: !labelled(index, todayIndex)
        ? ''
        : day.today
          ? t('txForm.today').toLocaleLowerCase(locale)
          : index === 0 || day.date.endsWith('-01')
            ? formatDayMonth(day.date, locale)
            : String(Number(day.date.slice(8))),
      title: titleOf(day.date),
      today: day.today,
      future: day.future,
      segments: segmentsOf(day),
    }),
  );
  const selectedDay = list?.kind === 'day' ? list.date : null;
  const openDay = (date: string) => {
    const day = data.days.find((entry) => entry.date === date);
    if (day === undefined) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    toggleList({ kind: 'day', date: day.date }, opener);
  };
  const hint = list === null ? t(phone ? 'stats.dayHintTap' : 'stats.dayHintClick') : '';

  return (
    <StatsCard title={t('stats.daily')}>
      <div className={styles.cardBody}>
        {phone ? (
          <HeatCalendar
            start={period.start}
            end={period.end}
            today={today}
            totals={Object.fromEntries(data.days.map((day) => [day.date, totalOf(day)]))}
            topCategory={Object.fromEntries(
              data.days.flatMap((day) => {
                const top = [...segmentsOf(day)].sort((a, b) => b.value - a.value)[0];
                const colour = series.find((entry) => entry.key === top?.key)?.colour;
                return colour === undefined ? [] : [[day.date, colour]];
              }),
            )}
            format={(minor) => money(minor)}
            selectedDay={selectedDay}
            onSelectDay={openDay}
            selectable={(date) => {
              const day = data.days.find((entry) => entry.date === date);
              return day !== undefined && !day.future && totalOf(day) > 0;
            }}
            strings={{
              title: t('stats.daily'),
              less: t('home.heatLess'),
              more: t('home.heatMore'),
              weekdays: weekdayLabels(locale, 'monday'),
              hint,
              dayLabel: titleOf,
              monthShort: (date) => formatPeriodTick(date, 'month', locale),
            }}
          />
        ) : (
          <DailyBarsChart
            days={days}
            series={series}
            format={(minor) => short(minor)}
            selectedDay={selectedDay}
            onSelectDay={openDay}
            onToggleSeries={chosen === null ? toggleCategory : undefined}
            pressedSeries={category}
            strings={{
              title: t('stats.daily'),
              total: t('stats.total'),
              hint,
            }}
          />
        )}
      </div>
      {list?.kind === 'day' ? (
        <div className={styles.drillIn}>
          <AsyncSection skeleton={<ExpenseListSkeleton />} strings={sectionStrings}>
            <ExpenseList list={list} />
          </AsyncSection>
        </div>
      ) : null}
    </StatsCard>
  );
}
