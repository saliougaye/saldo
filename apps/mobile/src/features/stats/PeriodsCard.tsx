import type { PeriodColumn, PeriodDef } from '@saldo/core';
import { formatMoneyWhole, formatPeriodTick } from '@saldo/i18n';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import {
  PeriodsChart,
  type PeriodsChartProps,
  type PeriodsLegendItem,
  type PhonePeriod,
} from '../../components/charts';
import { Segmented } from '../../components/Segmented';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { ChartCard } from './ChartCard';
import type { StatsCategory, StatsData } from './useStatsData';

export type PeriodsMode = 'spent' | 'left';

export interface PeriodsCardProps {
  data: StatsData;
  def: PeriodDef;
  /** The period on screen: its column is the selected one. */
  selectedStart: string;
  /** A tap on a column moves the screen to that period. */
  onSelect: (column: PeriodColumn) => void;
  mode: PeriodsMode;
  onMode: (mode: PeriodsMode) => void;
  /** The category filter: «{name} per periodo» in its colour. */
  category: StatsCategory | undefined;
}

/**
 * «Periodi» (docs/redesign.md 3.3, mockup `periodsCard`, the phone): the used closed periods, the current one
 * with its estimate, and the forecast periods. «Uscite» draws the spend and the income tick; «Restano» draws
 * what each period left. A column is a button that moves the screen to its period.
 */
export function PeriodsCard({
  data,
  def,
  selectedStart,
  onSelect,
  mode: chosenMode,
  onMode,
  category,
}: PeriodsCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money, hidden } = useHiddenMoney();
  const { columns, usual } = data.periods;
  const mode: PeriodsMode = category === undefined ? chosenMode : 'spent';
  const colour = category === undefined ? undefined : theme.categoryColor(category.colorIndex);
  const title =
    category === undefined
      ? t('stats.periods')
      : t('stats.categoryByPeriod', { name: category.name });

  if (columns.filter((column) => column.kind !== 'forecast').length < 2) {
    return (
      <ChartCard title={title} testID="stats-periods">
        <View
          style={{
            height: 80,
            paddingHorizontal: 20,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: theme.radii.button,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: theme.palette.borderStrong,
          }}
        >
          <Text size="footnote" color="textFaint" style={{ textAlign: 'center' }}>
            {t('stats.periodsLater')}
          </Text>
        </View>
      </ChartCard>
    );
  }

  const periods = columns.map((column) =>
    toPeriod(column, mode, def, locale, category === undefined),
  );
  const hasForecast = columns.some((column) => column.kind === 'forecast');
  // In whole units, as the mockup («il solito 1617 €»).
  const usualLabel =
    usual === null
      ? null
      : t('stats.usualIs', {
          amount: hidden
            ? money(usual, data.currency, locale)
            : formatMoneyWhole(usual, data.currency, locale),
        });
  const legend: PeriodsLegendItem[] =
    category !== undefined
      ? [
          { key: 'category', mark: 'bar', label: category.name, colour },
          ...(usualLabel === null
            ? []
            : [{ key: 'usual', mark: 'usual' as const, label: usualLabel }]),
        ]
      : mode === 'spent'
        ? [
            { key: 'spent', mark: 'bar', label: t('stats.expenses') },
            { key: 'income', mark: 'tick', label: t('stats.income') },
            ...(usualLabel === null
              ? []
              : [{ key: 'usual', mark: 'usual' as const, label: usualLabel }]),
            ...(hasForecast
              ? [{ key: 'forecast', mark: 'forecast' as const, label: t('period.forecast') }]
              : []),
          ]
        : [
            {
              key: 'left',
              mark: 'bar',
              label: t('stats.legendLeft'),
              colour: theme.palette.positive,
            },
            {
              key: 'short',
              mark: 'bar',
              label: t('stats.legendShort'),
              colour: theme.palette.accent,
            },
            { key: 'estimate', mark: 'forecast', label: t('stats.legendEstimate') },
          ];
  const strings: PeriodsChartProps['strings'] = {
    spent: t('stats.expenses'),
    income: t('stats.income'),
    usual: usualLabel ?? '',
    forecast: t('period.forecast'),
    forecastLabel: (formatted) => t('stats.atEndLabel', { amount: formatted }),
    previous: t('budgets.previousPeriods'),
    next: t('stats.nextPeriods'),
    hint: category === undefined && mode === 'spent' ? t('stats.incomeTickHint') : '',
    left: t('stats.left'),
  };

  return (
    <ChartCard
      title={title}
      testID="stats-periods"
      // «Uscite | Restano» right after the title (mockup `periodsCard`).
      asideAfterTitle
      aside={
        category === undefined ? (
          <Segmented
            fit
            accessibilityLabel={t('stats.showWhat')}
            options={[
              { value: 'spent', label: t('stats.expenses'), testID: 'stats-mode-spent' },
              { value: 'left', label: t('stats.left'), testID: 'stats-mode-left' },
            ]}
            value={mode}
            onChange={onMode}
          />
        ) : undefined
      }
    >
      <PeriodsChart
        periods={periods}
        usual={mode === 'spent' ? usual : null}
        currency={data.currency}
        strings={strings}
        selectedKey={periods.some((period) => period.key === selectedStart) ? selectedStart : null}
        onSelect={(key) => {
          const column = columns.find((candidate) => candidate.range.start === key);
          if (column !== undefined) onSelect(column);
        }}
        mode={mode}
        colour={colour}
        legend={legend}
        openAt="end"
        columnTestID={(key) => `stats-period-${key}`}
      />
    </ChartCard>
  );
}

/** One column of `periodColumns` as the chart draws it, in the mode on screen. */
function toPeriod(
  column: PeriodColumn,
  mode: PeriodsMode,
  def: PeriodDef,
  locale: ReturnType<typeof useAppLocale>,
  /** The income tick: not with a category, whose bars are its spend only. */
  withTick: boolean,
): PhonePeriod {
  const base = {
    key: column.range.start,
    // A pay cycle is named by the month it mostly covers, the one it ends in (mockup: «set», «ott», «nov»).
    label:
      def.kind === 'cycle'
        ? formatPeriodTick(column.range.end, 'month', locale)
        : formatPeriodTick(column.range.start, def.kind, locale),
    current: column.kind === 'current',
  };
  if (mode === 'left') {
    const left = column.remaining ?? 0;
    return {
      ...base,
      value: column.kind === 'forecast' ? null : left,
      tick: null,
      forecast: column.kind === 'forecast' ? { value: left, low: left, high: left } : null,
      // The current column draws its estimate; the outline is what is left today.
      outline: column.projected === null ? null : column.income - column.spent,
    };
  }
  if (column.kind === 'forecast') {
    return {
      ...base,
      value: null,
      tick: withTick && column.income > 0 ? column.income : null,
      forecast: {
        value: column.spent,
        low: column.spread?.min ?? column.spent,
        high: column.spread?.max ?? column.spent,
      },
    };
  }
  const estimate =
    column.projected !== null && column.projected > column.spent ? column.projected : null;
  return {
    ...base,
    value: column.spent,
    tick: withTick && column.income > 0 ? column.income : null,
    forecast: estimate === null ? null : { value: estimate, low: estimate, high: estimate },
  };
}
