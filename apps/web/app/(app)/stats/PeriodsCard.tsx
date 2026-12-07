// apps/web/app/(app)/stats/PeriodsCard.tsx
'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { PeriodsChart, type PeriodsChartPeriod } from '../../../src/ui/charts/PeriodsChart';
import { paletteIndex } from '../../../src/ui/IconBox';
import { Segmented } from '../../../src/ui/Segmented';
import { GhostChart, StatsCard } from './StatsCard';
import styles from './stats.module.css';
import { type PeriodsMode, useStats } from './statsContext';

/**
 * «Periodi» (mockup `periodsCard`): the closed periods, the current one and the forecast ones. A column opens its
 * period. «Uscite» shows the spend with the income tick; «Restano» what was left. With the category filter,
 * the spend of that category.
 */
export function PeriodsCard() {
  const { t, input, category, mode, setMode, short, rangeLabel, goTo, prefetchPeriod } = useStats();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.stats.periods.queryOptions({ ...input, categoryId: category }),
  );
  const chosen = data.category;
  const title =
    chosen === null ? t('stats.periods') : t('stats.categoryByPeriod', { name: chosen.name });

  if (data.columns.length < 2) {
    return (
      <StatsCard title={title}>
        <GhostChart>{t('stats.periodsLater')}</GhostChart>
      </StatsCard>
    );
  }

  const shown: PeriodsMode = chosen === null ? mode : 'spent';
  const periods = data.columns.map((column): PeriodsChartPeriod => {
    const forecast = column.kind === 'forecast';
    const base = {
      key: column.range.start,
      label: column.label,
      title: rangeLabel(column.range),
      current: column.kind === 'current',
    };
    if (shown === 'left') {
      const left = column.remaining ?? 0;
      return {
        ...base,
        value: forecast ? null : left,
        tick: null,
        forecast: forecast ? { value: left, low: left, high: left } : null,
        outline: column.kind === 'current' ? column.net : null,
      };
    }
    return {
      ...base,
      value: forecast ? null : column.spent,
      tick: chosen !== null || column.income <= 0 ? null : column.income,
      forecast: forecast
        ? {
            value: column.spent,
            low: column.spread?.min ?? column.spent,
            high: column.spread?.max ?? column.spent,
          }
        : null,
      outline: column.kind === 'current' ? column.projected : null,
    };
  });
  const selected = data.columns.find((column) => column.selected);
  const rangeOf = new Map(data.columns.map((column) => [column.range.start, column.range]));

  return (
    <StatsCard
      title={title}
      lead={
        chosen === null ? (
          <div className={styles.segmented}>
            <Segmented<PeriodsMode>
              label={t('stats.showWhat')}
              value={mode}
              options={[
                { value: 'spent', label: t('stats.expenses') },
                { value: 'left', label: t('stats.left') },
              ]}
              onChange={setMode}
              size="small"
            />
          </div>
        ) : undefined
      }
    >
      <div className={styles.cardBody}>
        <PeriodsChart
          periods={periods}
          usual={shown === 'spent' ? data.usual : null}
          format={(minor) => short(minor, shown === 'left' ? 'always' : 'negative')}
          mode={shown}
          colour={
            chosen === null ? undefined : `var(--category-${paletteIndex(chosen.colorIndex)})`
          }
          selectedKey={selected?.range.start ?? null}
          onSelect={(key) => {
            const range = rangeOf.get(key);
            if (range !== undefined && key !== selected?.range.start) goTo(range);
          }}
          onIntent={prefetchPeriod}
          strings={{
            title,
            spent: t('stats.expenses'),
            income: t('stats.income'),
            usual:
              data.usual === null
                ? t('stats.usual')
                : t('stats.usualIs', { amount: short(data.usual) }),
            forecast: t('period.forecast'),
            forecastLabel: (formatted) => t('stats.atEndLabel', { amount: formatted }),
            range: t('stats.spendRange'),
            left: t('stats.legendLeft'),
            short: t('stats.legendShort'),
            estimate: t('stats.legendEstimate'),
            series: chosen?.name,
            previous: t('period.previous'),
            next: t('period.next'),
          }}
        />
      </div>
      {chosen === null && shown === 'spent' ? (
        <p className={styles.cardHint}>{t('stats.incomeTickHint')}</p>
      ) : null}
    </StatsCard>
  );
}
