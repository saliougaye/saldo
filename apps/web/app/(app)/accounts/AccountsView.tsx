// apps/web/app/(app)/accounts/AccountsView.tsx
'use client';

import type { CurrencyCode, LocalDate, MinorDigits } from '@saldo/core';
import { type AppLocale, formatMajor, formatMoney, type SignDisplay } from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { type ReactNode, useEffect, useMemo } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type { OverviewSection } from '../../../src/features/accounts/accountsSections';
import type { AccountMessages } from '../../../src/i18n/accountMessages';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { Icon } from '../../../src/ui/Icon';
import { PageTitleBar } from '../../../src/ui/PageTitleBar';
import { SaveStatus } from '../../../src/ui/SaveStatus';
import { SplitLayout } from '../../../src/ui/SplitLayout';
import { AccountDetail } from './AccountDetail';
import { ArchiveInline } from './ArchiveInline';
import styles from './accounts.module.css';
import { AccountsContext, type AccountsEnv, useAccounts } from './accountsContext';
import { FirstAccount } from './FirstAccount';
import { FormCard } from './FormCard';
import { GoalCard } from './GoalDetail';
import { DetailSkeleton, ListCard, ListSkeleton } from './ListCard';
import { useAccountsUrl } from './useAccountsUrl';
import { useAccountWrites } from './useAccountWrites';

export interface AccountsViewProps {
  today: LocalDate;
  currency: CurrencyCode;
  locale: AppLocale;
  minorDigits: MinorDigits;
  messages: AccountMessages;
}

/**
 * Conti, redesign v2 «Dettaglio accanto» (docs/redesign.md 3.4, mockup `conti.html`, `Confirmed`): the list card
 * on the left (net worth, the groups, «Obiettivi», «Archivio» that opens in place), the detail card on the right.
 * The island holds the selection and the open archive (in the URL); each section reads its own query (tRPC spec
 * §04). It calculates no money: the server gives the figures.
 */
export function AccountsView(props: AccountsViewProps) {
  const { today, currency, locale, minorDigits, messages } = props;
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const url = useAccountsUrl();
  const writes = useAccountWrites(t, url);

  const env = useMemo(
    (): AccountsEnv => ({
      t,
      plural: (key, count, vars) => plural(t, locale, key, count, vars),
      locale,
      currency,
      minorDigits,
      today,
      money: (minor, sign: SignDisplay = 'negative') => formatMoney(minor, currency, locale, sign),
      major: (minor, sign: SignDisplay = 'negative') => formatMajor(minor, currency, locale, sign),
      url,
      writes,
      sectionStrings: { sectionError: t('web.status.sectionError'), retry: t('common.retry') },
      messages,
    }),
    [t, locale, currency, minorDigits, today, url, writes, messages],
  );

  return (
    <AccountsContext.Provider value={env}>
      <div className={styles.page}>
        <PageTitleBar
          title={t('accounts.title')}
          trailing={
            <div className={styles.headActions}>
              <SaveStatus
                strings={{
                  saving: t('web.status.saving'),
                  saved: t('web.status.saved'),
                  notSaved: t('web.status.notSaved'),
                  retry: t('common.retry'),
                }}
              />
              <button
                type="button"
                className={styles.newButton}
                onClick={() => url.select({ kind: 'new', type: null })}
              >
                <Icon name="plus" size={15} />
                {t('accounts.newAccount')}
              </button>
            </div>
          }
        />
        <AsyncSection skeleton={<PageSkeleton />} strings={env.sectionStrings}>
          <AccountsBody />
        </AsyncSection>
      </div>
    </AccountsContext.Provider>
  );
}

/** The layout once the overview is there: it knows the first account and whether there is any. */
function AccountsBody() {
  const { url } = useAccounts();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { data: overview } = useSuspenseQuery(trpc.accounts.overview.queryOptions());
  const { selection } = url;

  // Without a selection the desktop shows the first account: start its queries as soon as the list is there.
  const firstId = overview.firstId;
  useEffect(() => {
    if (selection !== null || firstId === null) return;
    void queryClient.prefetchQuery(trpc.accounts.detail.queryOptions({ id: firstId }));
    void queryClient.prefetchQuery(trpc.accounts.trend.queryOptions({ id: firstId }));
  }, [selection, firstId, queryClient, trpc]);

  // No account and nothing chosen: the first step is the page (mockup `firstAccount`).
  if (overview.empty && selection === null) {
    return (
      <div className={styles.emptyPage}>
        <section className={`${styles.card} ${styles.firstCard}`}>
          <FirstAccount types={overview.types} columns={3} />
        </section>
        {overview.archiveCount === 0 ? null : (
          <section className={`${styles.card} ${styles.listCard}`}>
            <ArchiveInline count={overview.archiveCount} />
          </section>
        )}
      </div>
    );
  }

  return (
    <SplitLayout
      kind="listDetail"
      focus={selection === null ? 'first' : 'second'}
      first={<ListCard overview={overview} />}
      second={<RightCard overview={overview} />}
    />
  );
}

/** The detail card: what the URL names, or the first account. At 959 px and less it is a page with «‹ Conti». */
function RightCard({ overview }: { overview: OverviewSection }) {
  const { t, url, sectionStrings } = useAccounts();
  const { selection } = url;
  let content: ReactNode;
  let key: string;
  if (selection === null) {
    key = `a:${overview.firstId ?? ''}`;
    content =
      overview.firstId === null ? (
        <FirstAccount types={overview.types} columns={3} />
      ) : (
        <AccountDetail id={overview.firstId} />
      );
  } else if (selection.kind === 'account') {
    key = `a:${selection.id}:${selection.edit ? 'edit' : ''}`;
    content = selection.edit ? (
      <FormCard id={selection.id} type={null} />
    ) : (
      <AccountDetail id={selection.id} />
    );
  } else if (selection.kind === 'goal') {
    key = `g:${selection.id}`;
    content = <GoalCard id={selection.id} />;
  } else {
    key = `new:${selection.type ?? ''}`;
    content = <FormCard id={null} type={selection.type} />;
  }
  return (
    <div className={styles.right}>
      <button
        type="button"
        className={styles.back}
        aria-label={t('common.back')}
        onClick={() => url.select(null)}
      >
        <Icon name="chevL" size={16} />
        {t('accounts.title')}
      </button>
      <div className={`${styles.card} ${styles.detailCard}`}>
        <AsyncSection key={key} skeleton={<DetailSkeleton />} strings={sectionStrings}>
          {content}
        </AsyncSection>
      </div>
    </div>
  );
}

/** The page while the overview loads (mockup `skel`): the list card and the detail card. */
function PageSkeleton() {
  return (
    <SplitLayout
      kind="listDetail"
      first={<ListSkeleton />}
      second={
        <div className={`${styles.card} ${styles.detailCard}`}>
          <DetailSkeleton />
        </div>
      }
    />
  );
}
