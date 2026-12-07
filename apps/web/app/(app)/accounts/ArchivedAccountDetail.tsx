'use client';

import { useId, useState, useTransition } from 'react';
import type { DetailSection } from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { AppLink as Link } from '../../../src/ui/AppLink';
import { Button } from '../../../src/ui/Button';
import { Icon } from '../../../src/ui/Icon';
import { DetailHead } from './AccountDetail';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';
import { RecentRows } from './RecentRows';

/**
 * The read-only detail of an archived account (mockup `archDetail`): the balance on the day it was archived, a line
 * on the net worth, «Ripristina conto» and its rows. No edit, no figures, no line, no shortcut into Transactions.
 */
export function ArchivedAccountDetail({ detail }: { detail: DetailSection }) {
  const { t, currency, locale, writes } = useAccounts();
  const headingId = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const archive = detail.archive;
  const restore = () => {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      setError(await writes.restoreAccount(detail.id, detail.name));
    });
  };
  return (
    <section className={styles.detail} aria-labelledby={headingId}>
      <DetailHead
        headingId={headingId}
        icon={detail.icon}
        colorIndex={detail.colorIndex}
        title={detail.name}
        subtitle={detail.subtitle}
        trailing={<span className={styles.chip}>{t('accounts.archivedBadge')}</span>}
      />
      <div className={styles.hero}>
        <span className={styles.label}>
          {archive === null
            ? t('accounts.balance')
            : t('accounts.balanceOn', { date: archive.archivedOn })}
        </span>
        <AmountText
          minor={detail.hero.amount}
          currency={currency}
          locale={locale}
          size="large"
          faintCents
        />
        <span className={styles.small}>
          {detail.hero.amount === 0 ? t('accounts.zeroBalance') : t('accounts.outOfNetWorth')}
          {archive?.lastMovement == null
            ? null
            : ` ${t('accounts.lastMovement', { date: archive.lastMovement })}`}
        </span>
      </div>
      <div className={`${styles.actions} ${styles.compactActions}`}>
        <Button busy={pending} busyLabel={t('common.loading')} onClick={restore}>
          {t('accounts.restoreAccount')}
        </Button>
        <Link className={styles.ghostButton} href={detail.links.all}>
          {t('accounts.seeAllTransactions')}
          <Icon name="chevR" size={14} />
        </Link>
      </div>
      {error === null ? null : (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <RecentRows
        title={t('accounts.lastTransactions')}
        rows={detail.recent}
        empty={t('transactions.empty')}
      />
    </section>
  );
}
