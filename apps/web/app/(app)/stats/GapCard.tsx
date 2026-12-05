// apps/web/app/(app)/stats/GapCard.tsx
'use client';

import { plural } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { DeltaBars } from '../../../src/ui/charts/DeltaBars';
import { paletteIndex } from '../../../src/ui/IconBox';
import { Rich } from '../../../src/ui/Rich';
import { GhostChart, StatsCard } from './StatsCard';
import styles from './stats.module.css';
import { useStats } from './statsContext';

/** The rows of «Rispetto al solito» (mockup `diffCard`, 6 rows). */
const SHOWN = 6;

/**
 * «Rispetto al solito» (mockup `diffCard`): the categories far from their usual, as bars from a centre line,
 * and the gap of the whole period. A row filters the page.
 */
export function GapCard() {
  const { t, locale, input, period, category, toggleCategory, short } = useStats();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.stats.where.queryOptions(input));
  const { gap } = data;
  const title = t('stats.vsUsualTitle');
  const meta = t(period.isCurrent ? 'stats.toDate' : 'stats.atEnd');
  if (gap.notable.length === 0) {
    return (
      <StatsCard title={title} meta={meta}>
        <GhostChart>{t(gap.hasHistory ? 'stats.allAsUsual' : 'stats.comparisonLater')}</GhostChart>
      </StatsCard>
    );
  }

  const shown = gap.notable.slice(0, SHOWN);
  const more = gap.notable.length - shown.length;
  const total = gap.total ?? 0;
  return (
    <StatsCard title={title} meta={meta}>
      <div className={styles.cardBody}>
        <DeltaBars
          rows={shown.map((row) => ({
            key: row.category.id,
            label: row.category.name,
            colour: `var(--category-${paletteIndex(row.category.colorIndex)})`,
            delta: row.usual === null ? null : row.gap,
            usual: row.usual,
            actual: row.spent,
          }))}
          format={(minor) => short(minor, 'always')}
          selected={category}
          onSelect={toggleCategory}
          noise={gap.noise}
          total={total}
          more={more > 0 ? plural(t, locale, 'stats.moreCategories', more) : undefined}
          strings={{
            title,
            total: (formatted) => (
              <Rich
                text={t('stats.inAll', { amount: formatted })}
                strongClassName={total > 0 ? styles.over : styles.pos}
              />
            ),
            isNew: t('stats.newLabel'),
            same: t('stats.asUsual'),
            soFar: t('stats.tipSoFar'),
            usualSoFar: t('stats.tipUsualToDate'),
            gap: t('stats.tipGap'),
          }}
        />
      </div>
    </StatsCard>
  );
}
