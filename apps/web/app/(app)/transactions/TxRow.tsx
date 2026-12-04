'use client';

import { NEUTRAL_COLOR_INDEX } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { matchRange } from '../../../src/features/transactions/highlight';
import type { ListRowView } from '../../../src/features/transactions/listView';
import { PENDING_PREFIX } from '../../../src/features/transactions/useAddTransaction';
import { AmountText } from '../../../src/ui/AmountText';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import styles from './transactions.module.css';
import { useTransactions } from './transactionsContext';

/** The title with the search text in a `<mark>`, matched as the filter matches it (no accents, no case). */
function Marked({ text, query }: { text: string; query: string }) {
  const range = matchRange(text, query);
  if (range === null) return <>{text}</>;
  return (
    <>
      {text.slice(0, range.start)}
      <mark className={styles.mark}>{text.slice(range.start, range.end)}</mark>
      {text.slice(range.end)}
    </>
  );
}

/**
 * One row of Transactions (mockup `rowBtn`): the icon of its category, the title with the search marked, «Category
 * · Account», its tags and «esclusa», and the amount. A click opens its edit form in place. A row that the
 * server has not saved yet is not a button.
 */
export function TxRow({ row, upcoming }: { row: ListRowView; upcoming: boolean }) {
  const { t, locale, currency, filters, open, flashId } = useTransactions();
  const pending = row.id.startsWith(PENDING_PREFIX);
  const tint = {
    '--tint-colour': `var(--category-${paletteIndex(row.colorIndex ?? NEUTRAL_COLOR_INDEX)})`,
  } as CSSProperties;
  const excluded = row.tx.excludeFromTotals;
  const body = (
    <>
      <span className={styles.dot} style={tint}>
        <Icon name={row.icon as IconName} size={16} />
      </span>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>
          <Marked text={row.title} query={filters.query} />
          {row.recurring ? (
            <span className={styles.recurring}>
              <Icon name="repeat" size={12} />
              <VisuallyHidden>{t('recurrence.recurringRow')}</VisuallyHidden>
            </span>
          ) : null}
        </span>
        <span className={styles.rowSub}>
          {upcoming ? `${formatDayMonth(row.date, locale)} · ` : ''}
          {row.subtitle}
          {row.tagNames.map((name) => (
            <span key={name} className={styles.tag}>
              {` #${name}`}
            </span>
          ))}
          {excluded ? (
            <span className={styles.excluded}>{` · ${t('transactions.excludedMark')}`}</span>
          ) : null}
        </span>
      </span>
      <span className={styles.amount}>
        <AmountText
          minor={row.amount.minor}
          currency={currency}
          locale={locale}
          sign={row.amount.signDisplay}
          muted={upcoming || excluded || row.amount.muted}
          size="footnote"
        />
      </span>
    </>
  );
  if (pending) return <div className={`${styles.row} ${styles.pending}`}>{body}</div>;
  return (
    <button
      type="button"
      className={`${styles.row} ${flashId === row.id ? styles.flash : ''}`}
      onClick={() => open(row.id)}
      data-testid={`tx-row-${row.id}`}
      data-select-id={row.id}
    >
      {body}
    </button>
  );
}
