// apps/web/app/(app)/stats/CategoryBar.tsx
'use client';

import { plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { type CSSProperties, useEffect } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import styles from './stats.module.css';
import { useStats } from './statsContext';

/**
 * «Grafici filtrati su» (mockup `catBar`): the filter, said once, where every chart can see it. The chip
 * removes the filter; «Vedi le spese» opens the list of the category under the bar. A filter that names no
 * category of the person (an old link, a deleted category) goes away.
 */
export function CategoryBar() {
  const { t, locale, input, category, setCategory, money, list, toggleList } = useStats();
  const trpc = useTRPC();
  const { data: periods } = useSuspenseQuery(
    trpc.stats.periods.queryOptions({ ...input, categoryId: category }),
  );
  const { data: where } = useSuspenseQuery(trpc.stats.where.queryOptions(input));
  const chosen = periods.category;

  useEffect(() => {
    if (chosen === null) setCategory(null);
  }, [chosen, setCategory]);

  if (chosen === null) return null;
  const row = where.rows.find((entry) => entry.category.id === chosen.id);
  const colour = `var(--category-${paletteIndex(chosen.colorIndex)})`;
  const open = list?.kind === 'category' && list.id === chosen.id;
  return (
    <div className={styles.catBar}>
      <span className={styles.catBarLabel}>{t('stats.filteredOn')}</span>
      <span className={styles.chip} style={{ '--chip-colour': colour } as CSSProperties}>
        <span className={styles.chipIcon} aria-hidden="true">
          <Icon name={chosen.icon as IconName} size={12} />
        </span>
        {chosen.name}
        <button
          type="button"
          className={styles.chipRemove}
          aria-label={t('transactions.removeFilter', { name: chosen.name })}
          onClick={() => setCategory(null)}
        >
          <Icon name="x" size={12} />
        </button>
      </span>
      <span className={styles.catBarLabel}>
        {plural(t, locale, 'stats.amountItems', row?.count ?? 0, {
          amount: money(row?.amount ?? 0),
        })}
      </span>
      <button
        type="button"
        className={styles.textButton}
        aria-expanded={open}
        onClick={(event) => toggleList({ kind: 'category', id: chosen.id }, event.currentTarget)}
      >
        {t('stats.seeExpenses')}
        <Icon name="chevR" size={14} />
      </button>
    </div>
  );
}

export function CategoryBarSkeleton() {
  return (
    <div className={styles.catBar} aria-hidden="true">
      <span className={styles.sk} style={{ height: 16, width: '60%' }} />
    </div>
  );
}
