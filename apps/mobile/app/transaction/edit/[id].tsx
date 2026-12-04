import {
  formFromTransaction,
  getCurrency,
  toTransactionInput,
  touchesClosedGoal,
} from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { removeAttachment } from '../../../src/attachments/attachmentService';
import { ConfirmDialog } from '../../../src/components/ConfirmDialog';
import { NotFoundScreen } from '../../../src/components/NotFoundScreen';
import { Screen } from '../../../src/components/Screen';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { useToast } from '../../../src/components/Toast';
import { db } from '../../../src/db/client';
import { useDatabase } from '../../../src/db/DatabaseProvider';
import { useAccounts, useSettings } from '../../../src/db/hooks';
import { startRecurrence } from '../../../src/db/recurrenceService';
import { PrivacyOverlay } from '../../../src/features/lock/PrivacyOverlay';
import { usePeriod } from '../../../src/features/period/PeriodProvider';
import { RecurrenceScopeSheet } from '../../../src/features/transactions/RecurrenceScopeSheet';
import { TransactionForm } from '../../../src/features/transactions/TransactionForm';
import { useLeaveGone, useLeaveRenamed } from '../../../src/navigation/leave';
import { Text } from '../../../src/theme/Text';

export default function EditTransaction() {
  const router = useRouter();
  const leaveGone = useLeaveGone();
  const leaveRenamed = useLeaveRenamed();
  const { t } = useTranslation();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repos } = useDatabase();
  const settings = useSettings();
  const accounts = useAccounts();
  const { today, def } = usePeriod();
  const { minorDigits } = getCurrency(settings?.currency ?? 'EUR');

  const [transaction] = useState(() => (id === undefined ? null : repos.transactions.byId(id)));
  const [values, setValues] = useState(() =>
    transaction === null ? null : formFromTransaction(transaction, minorDigits),
  );
  const [scopeOpen, setScopeOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (transaction === null || values === null) {
    return <NotFoundScreen />;
  }

  // A row of a closed goal is read-only: changing it would move money inside an archived pocket,
  // which the totals no longer show (§5.14).
  if (touchesClosedGoal(transaction, accounts)) {
    return (
      <Screen>
        <ScreenHeader title={transaction.description || t('common.thisOne')} />
        <Text color="textMuted">{t('goals.closedLocked')}</Text>
      </Screen>
    );
  }

  const name = transaction.description.length > 0 ? transaction.description : t('common.thisOne');

  const save = () => {
    // A recurring occurrence must first ask which occurrences the edit applies to (§5.9).
    if (transaction.recurrenceId !== null) {
      setScopeOpen(true);
      return;
    }
    const updated = repos.transactions.update(
      transaction.id,
      toTransactionInput(values, minorDigits),
    );
    // A plain transaction can start repeating from the edit form too, exactly as from the new one.
    if (values.recurrence !== null) {
      const { occurrence } = startRecurrence(db, repos, updated, values.recurrence, today, def);
      toast.show(t('transactions.saved'));
      // The row now lives under the series' deterministic id, so the detail underneath — and any
      // other copy of it in the stack — follows it there instead of showing an empty screen.
      leaveRenamed({ kind: 'transaction', from: transaction.id, to: occurrence.id });
      return;
    }
    toast.show(t('transactions.saved'));
    router.back();
  };

  // A row without attachments goes at once, and the toast offers «Annulla», as a swipe on the list does
  // (docs/redesign.md 3.2). A row with attachments still asks first: its files leave this device at once
  // (§10), so an undo would bring it back with its receipts missing.
  const remove = () => {
    const attachments = repos.attachments.listFor(transaction.id);
    for (const row of attachments) {
      removeAttachment(repos, row.id);
    }
    repos.transactions.remove(transaction.id);
    setConfirmingDelete(false);
    const message =
      transaction.recurrenceId === null
        ? t('transactions.deleted', { name })
        : t('transactions.deletedOccurrence');
    toast.show(
      message,
      attachments.length > 0
        ? undefined
        : { label: t('common.undo'), onPress: () => repos.transactions.restore(transaction.id) },
    );
    // The screen underneath can be the detail of the row that no longer exists, so going back one step
    // would land on an empty screen.
    leaveGone({ kind: 'transaction', ids: [transaction.id] });
  };

  const askRemove = () => {
    if (repos.attachments.listFor(transaction.id).length > 0) setConfirmingDelete(true);
    else remove();
  };

  return (
    <>
      <TransactionForm
        today={today}
        transactionId={transaction.id}
        values={values}
        onChange={setValues}
        mode="edit"
        recurrenceId={transaction.recurrenceId}
        onSubmit={save}
        onDelete={askRemove}
      />
      <RecurrenceScopeSheet
        visible={scopeOpen}
        onClose={() => setScopeOpen(false)}
        transaction={transaction}
        values={values}
        minorDigits={minorDigits}
        today={today}
        def={def}
        onDone={() => {
          setScopeOpen(false);
          toast.show(t('transactions.saved'));
          router.back();
        }}
      />
      <ConfirmDialog
        visible={confirmingDelete}
        title={t('transactions.deleteTitle', { name })}
        body={
          transaction.recurrenceId === null
            ? t('transactions.deleteBody')
            : t('transactions.deleteRecurringBody')
        }
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={remove}
        onCancel={() => setConfirmingDelete(false)}
      />
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
