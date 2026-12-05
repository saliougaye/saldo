// apps/web/app/(app)/stats/TagCard.tsx
'use client';

import { plural } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { TagBars } from '../../../src/ui/charts/TagBars';
import { GhostChart, StatsCard } from './StatsCard';
import styles from './stats.module.css';
import { useStats } from './statsContext';

/**
 * «Per tag» (mockup `tagCard`): the expenses of each tag, and the expenses without one. A row opens
 * Transactions on that tag. The category filter does not change it (mockup).
 */
export function TagCard() {
  const { t, locale, input, short, transactionsHref } = useStats();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.stats.tags.queryOptions(input));
  const title = t('stats.byTag');
  const foot = plural(t, locale, 'stats.tagsUntagged', data.untagged.count, {
    amount: short(data.untagged.amount),
  });
  return (
    <StatsCard title={title}>
      <div className={styles.cardBody}>
        {data.rows.length === 0 ? (
          <GhostChart>{t('stats.tagsEmpty')}</GhostChart>
        ) : (
          <TagBars
            rows={data.rows.map((row) => ({
              key: row.id,
              label: `#${row.name}`,
              count: plural(t, locale, 'categories.uses', row.count),
              value: row.amount,
              href: transactionsHref({ tag: row.id }),
            }))}
            format={(minor) => short(minor)}
            foot={foot}
          />
        )}
      </div>
    </StatsCard>
  );
}
