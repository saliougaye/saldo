// apps/web/app/(app)/stats/WhereCard.tsx
'use client';

import { foldOthers } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { DonutChart, type DonutItem } from '../../../src/ui/charts/DonutChart';
import { paletteIndex } from '../../../src/ui/IconBox';
import { usePhone } from '../transactions/usePhone';
import { GhostChart, StatsCard } from './StatsCard';
import styles from './stats.module.css';
import { useStats } from './statsContext';

/** The rows of the list: five categories, then «Altre» (mockup `pieMini`, 6 rows). */
const NAMED = 5;
const OTHERS_ITEM = 'others';

/**
 * «Dove sono andati» (mockup `pieMini`): the donut of the expenses by category and its list. A slice or a row
 * filters the page; «Tutte» clears the filter.
 */
export function WhereCard() {
  const { t, locale, input, category, toggleCategory, setCategory, short } = useStats();
  const trpc = useTRPC();
  const phone = usePhone();
  const { data } = useSuspenseQuery(trpc.stats.where.queryOptions(input));
  const title = t('stats.whereTitle');
  const reset =
    category === null ? undefined : (
      <button type="button" className={styles.textButton} onClick={() => setCategory(null)}>
        {t('stats.allShort')}
      </button>
    );
  if (data.rows.length === 0) {
    return (
      <StatsCard title={title} aside={reset}>
        <GhostChart>{t('stats.noExpenses')}</GhostChart>
      </StatsCard>
    );
  }

  const folded = foldOthers(
    data.rows.map((row) => ({ ...row, key: row.category.id, value: row.amount })),
    NAMED,
  );
  const items: DonutItem[] = folded.kept.map((row) => ({
    key: row.key,
    label: row.category.name,
    value: row.value,
    colour: `var(--category-${paletteIndex(row.category.colorIndex)})`,
    selectable: row.category.filterable,
  }));
  if (folded.other !== null) {
    items.push({
      key: OTHERS_ITEM,
      label: t('stats.othersCount', { count: folded.other.count }),
      value: folded.other.value,
      colour: 'var(--color-segment-other)',
      selectable: false,
    });
  }

  return (
    <StatsCard
      title={title}
      meta={t(phone ? 'stats.tapToFilter' : 'stats.clickToFilter')}
      aside={reset}
    >
      <div className={`${styles.cardBody} ${styles.donutBody}`}>
        <DonutChart
          items={items}
          total={data.total}
          format={(minor) => short(minor)}
          selected={category}
          onSelect={toggleCategory}
          size={128}
          strings={{ title, centre: t('stats.expenses').toLocaleLowerCase(locale) }}
        />
      </div>
    </StatsCard>
  );
}
