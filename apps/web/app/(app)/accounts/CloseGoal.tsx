'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '../../../src/ui/Button';
import { ConfirmDialog } from '../../../src/ui/ConfirmDialog';
import { Icon } from '../../../src/ui/Icon';
import { useNavTransition } from '../../../src/ui/NavPending';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

interface Props {
  id: string;
  /** The row's version as the card loaded it: a phone's edit since then is a `conflict` (§17.4.2). */
  updatedAt: string;
  /** «Registra la spesa»: `goalExpenseHref` for a funded goal; the dialog offers it only then. */
  expenseHref: string | null;
  /** Funded: `goals.closeBody` with the balance; empty: `goals.closeEmpty`. */
  body: string;
  /** Funded goal, second answer: `goals.returnTo` with the parent's name. */
  returnTo: string;
}

/**
 * §6.38: closing a goal. An empty one only confirms; one that holds money asks what happened to it:
 * «Registra la spesa» goes to the expense form (saving that closes the goal), «Riporta in {conto}»
 * closes it here and now, the money back in the parent (`accounts.closeGoal`).
 */
export function CloseGoal({ id, updatedAt, expenseHref, body, returnTo }: Props) {
  const { t, writes } = useAccounts();
  const router = useRouter();
  const startNav = useNavTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const funded = expenseHref !== null;

  const close = () => {
    if (pending) return;
    startTransition(async () => {
      const refused = await writes.closeGoal(id, updatedAt);
      if (refused === null) setOpen(false);
      else setError(refused);
    });
  };

  const recordExpense = () => {
    if (expenseHref === null || pending) return;
    setOpen(false);
    startNav(() => router.push(expenseHref));
  };

  return (
    <>
      <button
        type="button"
        className={styles.footAction}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <Icon name="check" size={15} />
        {t('goals.close')}
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          setOpen(next);
        }}
        title={funded ? t('goals.closeTitle') : t('goals.close')}
        body={body}
        error={error ?? undefined}
        cancelLabel={t('common.cancel')}
        // Funded: the primary answer is the expense; the return is the second one. Empty: one answer.
        confirmLabel={funded ? t('goals.recordExpense') : t('goals.confirmClose')}
        busy={funded ? false : pending}
        busyLabel={t('common.loading')}
        onConfirm={funded ? recordExpense : close}
        secondary={
          funded ? (
            <Button
              variant="secondary"
              busy={pending}
              busyLabel={t('common.loading')}
              onClick={close}
            >
              {returnTo}
            </Button>
          ) : undefined
        }
      />
    </>
  );
}
