'use client';

import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { AmountText } from '../../../src/ui/AmountText';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { Icon } from '../../../src/ui/Icon';
import { IconBox } from '../../../src/ui/IconBox';
import { TargetRing } from '../../../src/ui/TargetRing';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/** The faded ring of a closed goal. */
const CLOSED_RING = 36;

/**
 * «Archivio» at the end of the list card (mockup `archived.js`, `av: 'inline'`): a row with the count that opens
 * the archived accounts and the closed goals in place. `?archive` in the URL keeps it open.
 */
export function ArchiveInline({ count }: { count: number }) {
  const { t, plural, url, sectionStrings } = useAccounts();
  const listId = useId();
  if (count === 0) return null;
  const open = url.archiveOpen;
  return (
    <>
      {/* The phone width: «Archivio» is a page of its own, «‹ Conti» above its card (mockup `conti.html`, 390 px). */}
      {open ? (
        <button
          type="button"
          className={`${styles.back} ${styles.archiveBack}`}
          onClick={() => url.setArchiveOpen(false)}
        >
          <Icon name="chevL" size={16} />
          {t('accounts.title')}
          <VisuallyHidden>{`, ${t('common.back')}`}</VisuallyHidden>
        </button>
      ) : null}
      <div className={styles.archive}>
        {/* The page's head and note, at the phone width only (the phone's «Archivio» page says the same). */}
        {open ? (
          <div className={styles.archiveIntro}>
            <div className={styles.detailHead}>
              <IconBox name="archive" />
              <div className={styles.detailHeadText}>
                <h2 className={styles.detailTitle}>{t('accounts.archiveTitle')}</h2>
                <span className={styles.detailSub}>{plural('accounts.archiveCount', count)}</span>
              </div>
            </div>
            <p className={styles.lead}>
              {`${t('accounts.archivedNote')} ${t('accounts.archivedRestoreNote')}`}
            </p>
          </div>
        ) : null}
        <button
          type="button"
          className={styles.archiveRow}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => url.setArchiveOpen(!open)}
        >
          <Icon name="archive" size={16} />
          <span className={styles.archiveTitle}>{t('accounts.archiveTitle')}</span>
          <span className={styles.archiveCount}>{count}</span>
          <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}>
            <Icon name="chevD" size={15} />
          </span>
        </button>
        {open ? (
          <div id={listId}>
            <AsyncSection
              skeleton={<span className={styles.sk} style={{ height: 120 }} />}
              strings={sectionStrings}
            >
              <ArchiveLists />
            </AsyncSection>
          </div>
        ) : null}
      </div>
    </>
  );
}

function ArchiveLists() {
  const { t, currency, locale, money, url, narrow, focus } = useAccounts();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.accounts.archive.queryOptions());
  const selection = url.selection;
  if (data.accounts.length === 0 && data.goals.length === 0) {
    return <p className={styles.lead}>{t('accounts.archiveEmpty')}</p>;
  }
  return (
    <>
      {data.accounts.length === 0 ? null : (
        <div className={styles.archiveGroup}>
          <h3 className={styles.archiveHeading}>{t('web.accounts.archivedAccounts')}</h3>
          <ul className={styles.rows}>
            {data.accounts.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className={styles.row}
                  aria-pressed={!narrow && selection?.kind === 'account' && selection.id === row.id}
                  data-row={`a:${row.id}`}
                  onClick={() => {
                    if (narrow) focus.requestDetail();
                    url.select({ kind: 'account', id: row.id, view: 'detail' });
                  }}
                >
                  <span className={styles.faded}>
                    <IconBox name={row.icon as IconName} colorIndex={row.colorIndex} />
                  </span>
                  <span className={styles.rowText}>
                    <span className={`${styles.rowName} ${styles.mutedName}`}>{row.name}</span>
                    <span className={styles.rowSub}>
                      {t('accounts.archivedOn', { date: row.archivedOn })}
                    </span>
                  </span>
                  <span className={styles.rowAmount}>
                    <b>
                      <AmountText minor={row.balance} currency={currency} locale={locale} />
                    </b>
                  </span>
                  <span className={styles.rowChevron} aria-hidden="true">
                    <Icon name="chevR" size={15} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.goals.length === 0 ? null : (
        <div className={styles.archiveGroup}>
          <h3 className={styles.archiveHeading}>{t('web.accounts.closedGoals')}</h3>
          <ul className={styles.rows}>
            {data.goals.map((goal) => {
              // Core picks the figure of the row (Q11); an empty goal says so.
              const how =
                goal.lead === null
                  ? t('goals.closedEmpty')
                  : goal.lead.kind === 'spent'
                    ? t('goals.closedSpent', { amount: money(goal.lead.amount) })
                    : t('goals.closedReturned', { amount: money(goal.lead.amount) });
              return (
                <li key={goal.id}>
                  <button
                    type="button"
                    className={styles.row}
                    aria-pressed={!narrow && selection?.kind === 'goal' && selection.id === goal.id}
                    data-row={`g:${goal.id}`}
                    onClick={() => {
                      if (narrow) focus.requestDetail();
                      url.select({ kind: 'goal', id: goal.id, view: 'detail' });
                    }}
                  >
                    <span className={styles.faded}>
                      <TargetRing
                        size={CLOSED_RING}
                        ratio={goal.ratio}
                        icon={goal.icon as IconName}
                        colorIndex={goal.colorIndex}
                      />
                    </span>
                    <span className={styles.rowText}>
                      <span className={`${styles.rowName} ${styles.mutedName}`}>{goal.name}</span>
                      <span className={styles.rowSub}>
                        {t('goals.closedOn', { date: goal.closedOn })} · {how}
                      </span>
                    </span>
                    <span className={styles.rowAmount}>
                      <b>{t('targets.percent', { value: Math.round(goal.ratio * 100) })}</b>
                    </span>
                    <span className={styles.rowChevron} aria-hidden="true">
                      <Icon name="chevR" size={15} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
