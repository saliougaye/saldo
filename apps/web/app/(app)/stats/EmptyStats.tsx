// apps/web/app/(app)/stats/EmptyStats.tsx
'use client';

import type { DateRange } from '@saldo/core';
import { AppLink } from '../../../src/ui/AppLink';
import { Icon } from '../../../src/ui/Icon';
import { NewTransactionLink } from '../../../src/ui/NewTransactionLink';
import styles from './stats.module.css';
import { useStats } from './statsContext';

/** Where the web imports a CSV (Profilo → Dati): the web has no import of its own. */
const IMPORT_HREF = '/profile/data';

/**
 * A period without a row (mockup `emptyCard`): what fills the page, the two ways to the first row, and the
 * nearest period that has rows.
 */
export function EmptyStats({ label, nearest }: { label: string; nearest: DateRange | null }) {
  const { t, rangeLabel, statsHref } = useStats();
  return (
    <section className={styles.empty}>
      <h2 className={styles.emptyTitle}>{t('stats.emptyPeriod', { period: label })}</h2>
      <p className={styles.emptyBody}>{t('stats.emptyBodyFull')}</p>
      <div className={styles.emptyActions}>
        <NewTransactionLink className={`${styles.button} ${styles.buttonInk}`}>
          <Icon name="plus" size={15} />
          {t('stats.recordExpense')}
        </NewTransactionLink>
        <AppLink className={`${styles.button} ${styles.buttonGhost}`} href={IMPORT_HREF}>
          {t('transactions.importCsv')}
        </AppLink>
      </div>
      {nearest === null ? null : (
        <AppLink className={styles.textButton} href={statsHref(nearest)} scroll={false}>
          {t('stats.goToPeriod', { period: rangeLabel(nearest) })}
          <Icon name="chevR" size={14} />
        </AppLink>
      )}
    </section>
  );
}
