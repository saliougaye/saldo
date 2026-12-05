'use client';

import type { IconName } from '@saldo/ui';
import type { RecentRowView } from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { EmptyState } from '../../../src/ui/EmptyState';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import { ListRow } from '../../../src/ui/ListRow';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/** The rows of «Ultime transazioni» and «Movimenti»: each one opens in Transactions, in its period. */
export function RecentRows({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: readonly RecentRowView[];
  empty: string;
}) {
  const { currency, locale } = useAccounts();
  return (
    <div className={styles.recent}>
      <h3 className={styles.subTitle}>{title}</h3>
      {rows.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        rows.map((row) => (
          <ListRow
            key={row.id}
            href={row.href}
            leading={
              // W9: the glyph in its category's colour, as on Transactions and the Home.
              <span
                className={styles.recentIcon}
                style={{ color: `var(--category-${paletteIndex(row.colorIndex)})` }}
              >
                <Icon name={row.icon as IconName} size={16} />
              </span>
            }
            title={row.title}
            subtitle={row.subtitle}
            trailing={
              <AmountText
                minor={row.amount.minor}
                currency={currency}
                locale={locale}
                sign={row.amount.sign}
                muted={row.amount.muted}
              />
            }
          />
        ))
      )}
    </div>
  );
}
