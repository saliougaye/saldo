'use client';

import type { OverviewSection } from '../../../src/features/accounts/accountsSections';
import { AccountGroups } from './AccountGroups';
import { ArchiveInline } from './ArchiveInline';
import styles from './accounts.module.css';
import { FirstAccount } from './FirstAccount';
import { GoalsGroup } from './GoalsGroup';
import { WorthBlock } from './WorthBlock';

/**
 * The list card of «Dettaglio accanto» (mockup `deskPage`): the net worth, «Da spendere», «Risparmi e
 * investimenti», «Obiettivi» and «Archivio». With no account, the first step takes the place of the groups.
 */
export function ListCard({ overview }: { overview: OverviewSection }) {
  return (
    <div className={`${styles.card} ${styles.listCard}`}>
      {overview.empty ? (
        <FirstAccount types={overview.types} columns={1} />
      ) : (
        <>
          <WorthBlock overview={overview} />
          <div className={styles.lists}>
            <AccountGroups overview={overview} />
            <GoalsGroup overview={overview} />
          </div>
        </>
      )}
      <ArchiveInline count={overview.archiveCount} />
    </div>
  );
}

/** The list card while the overview loads (mockup `skel`): a line at 30 % and six rows. */
export function ListSkeleton() {
  return (
    <div className={`${styles.card} ${styles.listCard} ${styles.skeletonCard}`} aria-hidden="true">
      <span className={styles.sk} style={{ height: 14, width: '30%' }} />
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <span key={row} className={styles.skRow}>
          <span className={styles.sk} style={{ height: 32, width: 32 }} />
          <span className={styles.sk} style={{ height: 14, flex: 1 }} />
          <span className={styles.sk} style={{ height: 14, width: 72 }} />
        </span>
      ))}
    </div>
  );
}

/** A detail while its query loads: the head, the hero and a block for the rest. */
export function DetailSkeleton() {
  return (
    <div className={styles.skeletonCard} aria-hidden="true">
      <span className={styles.skRow}>
        <span className={styles.sk} style={{ height: 40, width: 40 }} />
        <span className={styles.sk} style={{ height: 18, width: '40%' }} />
      </span>
      <span className={styles.sk} style={{ height: 40, width: '50%' }} />
      <span className={styles.sk} style={{ height: 320 }} />
    </div>
  );
}
