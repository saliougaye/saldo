// apps/web/app/(app)/accounts/AccountsView.tsx
'use client';

import type { CurrencyCode, LocalDate, MinorDigits } from '@saldo/core';
import {
  type AppLocale,
  formatMajor,
  formatMoney,
  formatMoneyWhole,
  type SignDisplay,
} from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type { OverviewSection } from '../../../src/features/accounts/accountsSections';
import type { AccountMessages } from '../../../src/i18n/accountMessages';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { Icon } from '../../../src/ui/Icon';
import { PageTitleBar } from '../../../src/ui/PageTitleBar';
import { SaveStatus } from '../../../src/ui/SaveStatus';
import { SplitLayout } from '../../../src/ui/SplitLayout';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import { AccountDetail } from './AccountDetail';
import { AccountFormCard } from './AccountFormCard';
import { ArchiveInline } from './ArchiveInline';
import styles from './accounts.module.css';
import {
  AccountsContext,
  type AccountsEnv,
  type AccountsFocus,
  useAccounts,
} from './accountsContext';
import { FirstAccount } from './FirstAccount';
import { GoalCard } from './GoalDetail';
import { GoalFormCard } from './GoalFormCard';
import { DetailSkeleton, ListCard, ListSkeleton } from './ListCard';
import { AccountTxCard, GoalSpendCard } from './TxCard';
import { type Selection, useAccountsUrl } from './useAccountsUrl';
import { useAccountWrites } from './useAccountWrites';
import { useNarrow } from './useNarrow';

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
  const narrow = useNarrow();
  const pendingFocus = useRef(false);
  const focus = useMemo(
    (): AccountsFocus => ({
      requestDetail: () => {
        pendingFocus.current = true;
      },
      claimDetail: (element) => {
        if (!pendingFocus.current || element === null) return;
        pendingFocus.current = false;
        element.focus();
      },
      takeRequest: () => {
        const waiting = pendingFocus.current;
        pendingFocus.current = false;
        return waiting;
      },
    }),
    [],
  );
  const writes = useAccountWrites(t, url, focus);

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
      whole: (minor, sign: SignDisplay = 'negative') =>
        formatMoneyWhole(minor, currency, locale, sign),
      url,
      writes,
      focus,
      narrow,
      sectionStrings: { sectionError: t('web.status.sectionError'), retry: t('common.retry') },
      messages,
    }),
    [t, locale, currency, minorDigits, today, url, writes, focus, narrow, messages],
  );

  return (
    <AccountsContext.Provider value={env}>
      <div
        className={styles.page}
        data-detail={url.selection !== null}
        data-archive={url.archiveOpen && url.selection === null}
      >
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
                onClick={() => {
                  focus.requestDetail();
                  url.select({ kind: 'new', type: null });
                }}
              >
                <Icon name="plus" size={15} />
                {/* The phone width shows the «+» only (mockup `conti.html`, 390 px); the name stays for a reader. */}
                <span className={styles.newLabel}>{t('accounts.newAccount')}</span>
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

/** The key of a row of the list (`data-row`): «‹ Conti» gives it the focus back. */
function rowKey(selection: Selection): string | null {
  if (selection === null || selection.kind === 'new' || selection.kind === 'newGoal') return null;
  return selection.kind === 'account' ? `a:${selection.id}` : `g:${selection.id}`;
}

/** The layout once the overview is there: it knows the first account and whether there is any. */
function AccountsBody() {
  const { url, narrow, focus } = useAccounts();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { data: overview } = useSuspenseQuery(trpc.accounts.overview.queryOptions());
  const { selection } = url;
  const listRef = useRef<HTMLDivElement>(null);
  // «‹ Conti»: the row the detail came from takes the focus once the list is back.
  const backTo = useRef<string | null>(null);

  // Without a selection the desktop shows the first account: start its queries as soon as the list is there.
  // At 959 px and less the list fills the screen and no detail mounts.
  const firstId = overview.firstId;
  useEffect(() => {
    if (narrow || selection !== null || firstId === null) return;
    void queryClient.prefetchQuery(trpc.accounts.detail.queryOptions({ id: firstId }));
    void queryClient.prefetchQuery(trpc.accounts.trend.queryOptions({ id: firstId }));
  }, [narrow, selection, firstId, queryClient, trpc]);

  // The list is the page again: «‹ Conti» focuses its row; a write that wanted a detail focuses the first row.
  useEffect(() => {
    if (selection !== null) return;
    const list = listRef.current;
    const key = backTo.current;
    backTo.current = null;
    if (list === null) return;
    const row =
      key !== null
        ? list.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`)
        : narrow && focus.takeRequest()
          ? list.querySelector<HTMLElement>('[data-row]')
          : null;
    row?.focus();
  }, [selection, narrow, focus]);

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

  const back = () => {
    backTo.current = rowKey(selection);
    url.select(null);
  };
  return (
    <SplitLayout
      kind="listDetail"
      focus={selection === null ? 'first' : 'second'}
      first={
        <div ref={listRef}>
          <ListCard overview={overview} />
        </div>
      }
      // 959 px and less with nothing chosen: the list is the page, and the detail does not mount.
      second={narrow && selection === null ? null : <RightCard overview={overview} onBack={back} />}
    />
  );
}

/** The detail card: what the URL names, or the first account. At 959 px and less it is a page with «‹ Conti». */
function RightCard({ overview, onBack }: { overview: OverviewSection; onBack: () => void }) {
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
    key = `a:${selection.id}:${selection.view}`;
    content =
      selection.view === 'edit' ? (
        <AccountFormCard id={selection.id} type={null} />
      ) : selection.view === 'tx' ? (
        <AccountTxCard accountId={selection.id} />
      ) : (
        <AccountDetail id={selection.id} />
      );
  } else if (selection.kind === 'goal') {
    key = `g:${selection.id}:${selection.view}`;
    content =
      selection.view === 'edit' ? (
        <GoalFormCard id={selection.id} preset={null} />
      ) : selection.view === 'spend' ? (
        <GoalSpendCard goalId={selection.id} />
      ) : (
        <GoalCard id={selection.id} />
      );
  } else if (selection.kind === 'newGoal') {
    // A preset chip writes the URL: it must not remount the form.
    key = 'newGoal';
    content = <GoalFormCard id={null} preset={selection.preset} />;
  } else {
    // The type step is state of the card: a picked type must not remount it.
    key = 'new';
    content = <AccountFormCard id={null} type={selection.type} />;
  }
  return (
    <div className={styles.right}>
      {/* WCAG 2.5.3: the name starts with the visible «Conti». */}
      <button type="button" className={styles.back} onClick={onBack}>
        <Icon name="chevL" size={16} />
        {t('accounts.title')}
        <VisuallyHidden>{`, ${t('common.back')}`}</VisuallyHidden>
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
