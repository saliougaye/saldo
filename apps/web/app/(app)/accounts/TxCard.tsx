'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { useFinanceInvalidation } from '../../../src/client/invalidate';
import { useTRPC } from '../../../src/client/trpc';
import { EmptyState } from '../../../src/ui/EmptyState';
import formStyles from '../../../src/ui/form/form.module.css';
import { Icon } from '../../../src/ui/Icon';
import { useToast } from '../../../src/ui/ToastProvider';
import { TransactionForm } from '../transactions/TransactionForm';
import styles from './accounts.module.css';
import { useAccounts, useDetailHeading } from './accountsContext';
import { accountTxInput, goalSpendInput } from './accountsUrlState';

/**
 * The frame of both cards. The form draws its own visible title («Nuova transazione»), so the `h2` that names the
 * region is for a screen reader only.
 */
function TxFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useAccounts();
  const heading = useDetailHeading();
  const headingId = useId();
  return (
    <section className={`${styles.detail} ${styles.txFrame}`} aria-labelledby={headingId}>
      <h2 className={styles.hiddenTitle} id={headingId} ref={heading} tabIndex={-1}>
        {title}
      </h2>
      {/* ✕ in the title row, as the other forms of the card (mockup `nuovo.html`). */}
      <button
        type="button"
        className={`${formStyles.iconButton} ${styles.txClose}`}
        onClick={onClose}
        aria-label={t('common.close')}
      >
        <Icon name="x" size={16} />
      </button>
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
  const { data } = useSuspenseQuery(trpc.transactions.form.queryOptions(accountTxInput(accountId)));
  if (data === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  const back = () => {
    focus.requestDetail();
    url.select({ kind: 'account', id: accountId, view: 'detail' });
  };
  return (
    <TxFrame title={t('transactions.newTransaction')} onClose={back}>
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
    trpc.transactions.form.queryOptions(goalSpendInput({ id: goalId, name, saved })),
  );
  if (data === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  const back = () => {
    focus.requestDetail();
    url.select({ kind: 'goal', id: goalId, view: 'detail' });
  };
  return (
    <TxFrame title={t('goals.close')} onClose={back}>
      <TransactionForm
        view={data}
        t={t}
        locale={locale}
        currency={currency}
        onCancel={back}
        onSaved={(_id, closeUndo) => {
          void invalidate();
          writes.spentClose(money(saved), closeUndo);
        }}
      />
    </TxFrame>
  );
}
