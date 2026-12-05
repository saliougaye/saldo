import {
  daySpike,
  expenseList,
  type LocalDate,
  type MinorUnits,
  NEUTRAL_COLOR_INDEX,
  type Transaction,
} from '@saldo/core';
import { formatDayMonth, formatMoneyParts, formatWeekday, upperFirst } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { ExpenseList } from './ExpenseList';
import type { StatsData } from './useStatsData';

/** The list open under a chart: the expenses of a day, or of a category. */
export type OpenList = { kind: 'day'; date: LocalDate } | { kind: 'category'; id: string } | null;

export function categoryAmount(data: StatsData, id: string): MinorUnits {
  return data.flow.categories.find((entry) => entry.categoryId === id)?.amount ?? 0;
}

export function categoryRows(data: StatsData, id: string, today: LocalDate): Transaction[] {
  return expenseList({
    txs: data.rows,
    range: data.range,
    today,
    categoryId: id,
    categories: data.categoryList,
  });
}

/** The expenses of a category in the period, under the category bar (mockup `drillBody`, `cat`). */
export function CategoryList({
  data,
  id,
  today,
  onClose,
}: {
  data: StatsData;
  id: string;
  today: LocalDate;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const category = data.look(id);
  const row = data.gap.rows.find((entry) => entry.categoryId === id);
  const note =
    row === undefined || row.usual === null
      ? null
      : `${t('stats.vsUsual', { delta: money(row.gap, data.currency, locale, 'always') })} · ${t(
          'stats.usualIs',
          { amount: money(row.usual, data.currency, locale) },
        )}`;
  return (
    <ExpenseList
      kind="category"
      title={category?.name ?? t('common.missing')}
      icon={(category?.icon ?? 'tag') as IconName}
      colour={theme.categoryColor(category?.colorIndex ?? NEUTRAL_COLOR_INDEX)}
      total={categoryAmount(data, id)}
      rows={categoryRows(data, id, today)}
      note={note}
      data={data}
      today={today}
      onClose={onClose}
    />
  );
}

/** The expenses of a day, inside «Giorno per giorno» (mockup `drillBody`, `day`). */
export function DayList({
  data,
  date,
  categoryId,
  today,
  elapsed,
  onClose,
}: {
  data: StatsData;
  date: LocalDate;
  categoryId: string | null;
  today: LocalDate;
  /** The days of the period up to today: the average day of `daySpike`. */
  elapsed: number;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const day = data.days.find((entry) => entry.date === date);
  const total =
    categoryId === null
      ? (day?.spent ?? 0)
      : (day?.byCategory.find((entry) => entry.categoryId === categoryId)?.amount ?? 0);
  const spent = categoryId === null ? data.summary.spent : categoryAmount(data, categoryId);
  const spike = daySpike({ dayTotal: total, spent, elapsed });
  const { decimalSeparator } = formatMoneyParts(0, data.currency, locale);
  const rows = expenseList({
    txs: data.rows,
    range: { start: date, end: date },
    today,
    categoryId,
    categories: data.categoryList,
  });
  return (
    <ExpenseList
      kind="day"
      title={upperFirst(`${formatWeekday(date, locale)} ${formatDayMonth(date, locale)}`, locale)}
      icon="cal"
      colour={theme.palette.textMuted}
      total={total}
      rows={rows}
      note={
        spike === null
          ? null
          : t('stats.daySpike', {
              ratio: spike.ratio.toFixed(1).replace('.', decimalSeparator),
              amount: money(spike.average, data.currency, locale),
            })
      }
      data={data}
      today={today}
      onClose={onClose}
    />
  );
}
