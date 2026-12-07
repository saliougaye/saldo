'use client';

import type { IconName } from '@saldo/ui';
import type { QueryClient } from '@tanstack/react-query';
import { useCallback, useId } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type {
  OverviewRowView,
  OverviewSection,
} from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { Sparkline } from '../../../src/ui/charts/Sparkline';
import { Icon } from '../../../src/ui/Icon';
import { IconBox } from '../../../src/ui/IconBox';
import { useIntentPrefetch } from '../../../src/ui/useIntentPrefetch';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/** The account the right card shows: the one the URL names, or the first one on the desktop. */
export function useShownAccount(firstId: string | null): string | null {
  const { url, narrow } = useAccounts();
  const { selection } = url;
  // At 959 px and less the list and the card are two pages: no row of the list is pressed.
  if (narrow) return null;
  if (selection === null) return firstId;
  return selection.kind === 'account' ? selection.id : null;
}

/** «Da spendere» and «Risparmi e investimenti» (mockup `lists`, `accRow`). */
export function AccountGroups({ overview }: { overview: OverviewSection }) {
  const { t, plural } = useAccounts();
  const shown = useShownAccount(overview.firstId);
  return (
    <>
      <Group
        title={t('accounts.spending')}
        meta={plural('accounts.count', overview.spending.length)}
        rows={overview.spending}
        shown={shown}
      />
      {overview.savings.length === 0 ? null : (
        <Group
          title={t('accounts.savings')}
          meta={t('accounts.outsideSpendable')}
          rows={overview.savings}
          shown={shown}
        />
      )}
    </>
  );
}

function Group({
  title,
  meta,
  rows,
  shown,
}: {
  title: string;
  meta: string;
  rows: OverviewRowView[];
  shown: string | null;
}) {
  const titleId = useId();
  return (
    <section className={styles.group} aria-labelledby={titleId}>
      <div className={styles.groupHead}>
        <h2 className={styles.groupTitle} id={titleId}>
          {title}
        </h2>
        <span className={styles.meta}>{meta}</span>
      </div>
      <ul className={styles.rows}>
        {rows.map((row) => (
          <li key={row.id}>
            <AccountRow row={row} pressed={row.id === shown} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function AccountRow({ row, pressed }: { row: OverviewRowView; pressed: boolean }) {
  const { t, currency, locale, whole, url, narrow, focus } = useAccounts();
  const trpc = useTRPC();
  const prefetch = useCallback(
    (client: QueryClient) => {
      void client.prefetchQuery(trpc.accounts.detail.queryOptions({ id: row.id }));
      void client.prefetchQuery(trpc.accounts.trend.queryOptions({ id: row.id }));
    },
    [trpc, row.id],
  );
  const intent = useIntentPrefetch(prefetch);
  const negative = row.amount < 0;
  return (
    <button
      type="button"
      className={styles.row}
      aria-pressed={pressed}
      data-row={`a:${row.id}`}
      onClick={() => {
        // The detail replaces the list at 959 px and less: its heading takes the focus.
        if (narrow) focus.requestDetail();
        url.select({ kind: 'account', id: row.id, view: 'detail' });
      }}
      {...intent}
    >
      <IconBox name={row.icon as IconName} colorIndex={row.colorIndex} />
      <span className={styles.rowText}>
        <span className={styles.rowName}>{row.name}</span>
        <span className={styles.rowSub}>{row.subtitle}</span>
      </span>
      <span className={styles.rowSpark}>
        <Sparkline series={row.series} width={64} height={22} tone={negative ? 'over' : 'muted'} />
      </span>
      <span className={styles.rowAmount}>
        <b className={negative ? styles.over : undefined}>
          <AmountText minor={row.amount} currency={currency} locale={locale} />
        </b>
        <span className={`${styles.rowSubAmount} ${row.owes ? styles.lower : ''}`}>
          {row.owes
            ? t('accounts.toRepay')
            : // Q5: whole units with the symbol, as the mockup prints them; the cents clipped the line.
              t('accounts.periodDelta', { amount: whole(row.periodNet, 'always') })}
        </span>
      </span>
      <span className={styles.rowChevron} aria-hidden="true">
        <Icon name="chevR" size={15} />
      </span>
    </button>
  );
}
