'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { useFinanceInvalidation } from '../../../src/client/invalidate';
import { useTRPC } from '../../../src/client/trpc';
import { EmptyState } from '../../../src/ui/EmptyState';
import { useToast } from '../../../src/ui/ToastProvider';
import { TransactionForm } from '../transactions/TransactionForm';
import styles from './accounts.module.css';
import { useAccounts, useDetailHeading } from './accountsContext';

/** The frame of both cards: the `h2` takes the focus that the way in asked for. */
function TxFrame({ title, children }: { title: string; children: ReactNode }) {
  const heading = useDetailHeading();
  const headingId = useId();
  return (
    <section className={styles.detail} aria-labelledby={headingId}>
      <h2 className={styles.detailTitle} id={headingId} ref={heading} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * «Nuova transazione» of an account (D17, `?a=<id>&tx`): the full transaction form in the right card, with the
 * account chosen. A save or «Annulla» goes back to the account's detail.
 */
export function AccountTxCard({ accountId }: { accountId: string }) {
  const { t, locale, currency, url, focus } = useAccounts();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useFinanceInvalidation();
  const { data } = useSuspenseQuery(
    // `from` alone opens a transfer: an expense names its kind, as the old link did.
    trpc.transactions.form.queryOptions({
      id: null,
      prefill: { from: accountId, kind: 'expense' },
    }),
  );
  if (data === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  const back = () => {
    focus.requestDetail();
    url.select({ kind: 'account', id: accountId, view: 'detail' });
  };
  return (
    <TxFrame title={t('transactions.newTransaction')}>
      <TransactionForm
        view={data}
        t={t}
        locale={locale}
        currency={currency}
        onCancel={back}
        onSaved={() => {
          void invalidate();
          toast.show({ message: t('transactions.created') });
          back();
        }}
      />
    </TxFrame>
  );
}

/**
 * The expense of «Li ho spesi» (D6, `?g=<id>&spend`): the server's `closeGoal` prefill, from the goal and for its
 * whole balance. Saving it closes the goal; the toast offers «Annulla».
 */
export function GoalSpendCard({ goalId }: { goalId: string }) {
  const { t } = useAccounts();
  const trpc = useTRPC();
  const { data: goal } = useSuspenseQuery(trpc.accounts.goal.queryOptions({ id: goalId }));
  if (goal === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  return <SpendForm goalId={goalId} name={goal.name} saved={goal.saved} />;
}

function SpendForm({ goalId, name, saved }: { goalId: string; name: string; saved: number }) {
  const { t, locale, currency, money, url, focus, writes } = useAccounts();
  const trpc = useTRPC();
  const invalidate = useFinanceInvalidation();
  const { data } = useSuspenseQuery(
    trpc.transactions.form.queryOptions({
      id: null,
      prefill: { closeGoal: goalId, amount: String(saved), description: name },
    }),
  );
  if (data === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  return (
    <TxFrame title={t('goals.close')}>
      <TransactionForm
        view={data}
        t={t}
        locale={locale}
        currency={currency}
        onCancel={() => {
          focus.requestDetail();
          url.select({ kind: 'goal', id: goalId, view: 'detail' });
        }}
        onSaved={(_id, closeUndo) => {
          void invalidate();
          writes.spentClose(money(saved), closeUndo);
        }}
      />
    </TxFrame>
  );
}
