import {
  amountBufferToMinor,
  type CloseGoalUndo,
  emptyForm,
  getCurrency,
  newId,
  toTransactionInput,
} from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { removeAttachment } from '../../src/attachments/attachmentService';
import { useToast } from '../../src/components/Toast';
import { db } from '../../src/db/client';
import { useDatabase } from '../../src/db/DatabaseProvider';
import { closeGoalWithExpense } from '../../src/db/goalService';
import { useAccounts, useSettings } from '../../src/db/hooks';
import { startRecurrence } from '../../src/db/recurrenceService';
import { accountLinkForm, settlementForm } from '../../src/features/accounts/settlement';
import { useAccountWrites } from '../../src/features/accounts/useAccountWrites';
import { goalExpenseForm } from '../../src/features/goals/goalLinks';
import { useHiddenMoney } from '../../src/features/hidden/hiddenAmounts';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';
import { usePeriod } from '../../src/features/period/PeriodProvider';
import { TransactionForm } from '../../src/features/transactions/TransactionForm';
import { useAppLocale } from '../../src/i18n/useAppLocale';

export default function NewTransaction() {
  const router = useRouter();
  const { t } = useTranslation();
  const toast = useToast();
  const { repos } = useDatabase();
  const settings = useSettings();
  const accounts = useAccounts();
  const { today, def } = usePeriod();
  const writes = useAccountWrites();
  const locale = useAppLocale();
  const { format } = useHiddenMoney();
  const currency = settings?.currency ?? 'EUR';
  const { minorDigits } = getCurrency(currency);
  // "Salda carta" (§6.10) opens this same sheet with the transfer filled in. Read once: after the
  // first render the fields are the user's.
  const params = useLocalSearchParams();
  const [settlement] = useState(() => settlementForm(params, today, minorDigits));
  // «Registra la spesa» (§5.14): saving this expense closes the goal; leaving does not.
  const [closing] = useState(() => goalExpenseForm(params, today, minorDigits));
  // «Trasferisci» and «Nuova transazione» of an account detail (redesign 3.4): the form on that account.
  const [linked] = useState(() => accountLinkForm(params, today));
  const [values, setValues] = useState(
    () =>
      settlement?.values ?? closing?.values ?? linked ?? emptyForm(today, accounts[0]?.id ?? null),
  );
  const [saving, setSaving] = useState(false);
  const savedRef = useRef(false);
  // Generated here rather than by the repository: an attachment picked before the first save needs
  // a transaction to belong to (§10).
  const [transactionId] = useState(() => newId());

  // Leaving without saving would otherwise strand any attachment already taken against that id.
  useEffect(
    () => () => {
      if (!savedRef.current) {
        for (const row of repos.attachments.listFor(transactionId)) {
          removeAttachment(repos, row.id);
        }
      }
    },
    [repos, transactionId],
  );

  return (
    <>
      <TransactionForm
        today={today}
        transactionId={transactionId}
        values={values}
        onChange={setValues}
        mode="new"
        amountShortcuts={settlement?.shortcuts.map((shortcut) => ({
          ...shortcut,
          label:
            shortcut.key === 'statement'
              ? t('accounts.settleStatement')
              : t('accounts.settleBalance'),
        }))}
        submitting={saving}
        lockKind={closing !== null}
        onSubmit={() => {
          setSaving(true);
          savedRef.current = true;
          if (closing !== null) {
            // The expense and the close in one transaction (§6.38): from the goal, dated today at
            // the latest, never repeating — whatever the sheet was changed to. Its id is the
            // sheet's, so a receipt attached here belongs to it.
            let token: CloseGoalUndo;
            try {
              token = closeGoalWithExpense(db, repos, {
                goalId: closing.closeGoalId,
                expense: {
                  id: transactionId,
                  ...toTransactionInput(values, minorDigits),
                  recurrenceId: null,
                },
                today,
                nowIso: new Date().toISOString(),
              });
            } catch {
              // Nothing was written (one transaction): the sheet stays open and usable.
              savedRef.current = false;
              setSaving(false);
              return;
            }
            // «Annulla» reverts the expense and the close (D7). The amount follows hidden mode.
            writes.spentClosed(
              token,
              format(amountBufferToMinor(values.buffer, minorDigits), currency, locale),
            );
            // Out of the sheet, then the closed goal's detail gives way to the list.
            router.dismiss();
            router.replace('/goals');
            return;
          }
          const created = repos.transactions.create({
            id: transactionId,
            ...toTransactionInput(values, minorDigits),
            recurrenceId: null,
          });
          // "Ripeti" turns the saved row into the first occurrence of a new series (§5.9).
          if (values.recurrence !== null) {
            startRecurrence(db, repos, created, values.recurrence, today, def);
          }
          toast.show(t('transactions.created'));
          router.back();
        }}
      />
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
