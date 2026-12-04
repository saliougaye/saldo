// apps/web/src/ui/composer/useComposer.ts
'use client';

import {
  emptyForm,
  type LocalDate,
  type MinorDigits,
  type MissingField,
  missingForSave,
  type PayeeSuggestion,
  sanitizeAmountInput,
  type TransactionFormValues,
} from '@saldo/core';
import { useCallback, useEffect, useState } from 'react';

/**
 * The composer's state: the core form values, plus the note the form values do not carry. The composer and
 * the mobile sheet both use it, so they follow the same rules (`missingForSave`, the amount buffer).
 */
export function useComposer({
  today,
  minorDigits,
  defaultAccountId,
  presetDate,
}: {
  today: LocalDate;
  minorDigits: MinorDigits;
  defaultAccountId: string | null;
  presetDate?: LocalDate;
}) {
  const fresh = useCallback(
    () => ({ ...emptyForm(today, defaultAccountId), date: presetDate ?? today }),
    [today, defaultAccountId, presetDate],
  );
  const [values, setValues] = useState<TransactionFormValues>(fresh);
  const [note, setNote] = useState('');

  // The chosen day of the Home calendar moves the date of a composer that is still empty. With no chosen
  // day (or a future one) the date goes back to today, so the bar text and the date always agree.
  const presetOrToday = presetDate ?? today;
  useEffect(() => {
    setValues((current) =>
      current.buffer === '' && current.date !== presetOrToday
        ? { ...current, date: presetOrToday }
        : current,
    );
  }, [presetOrToday]);

  const set = useCallback((patch: Partial<TransactionFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
  }, []);

  const setAmountText = useCallback(
    (text: string) => set({ buffer: sanitizeAmountInput(text, minorDigits) }),
    [set, minorDigits],
  );

  const toggleSign = useCallback(() => {
    setValues((current) => ({
      ...current,
      kind: current.kind === 'income' ? 'expense' : 'income',
      // A category of the other kind would be wrong: the user picks again.
      categoryId: null,
    }));
  }, []);

  /** «Dove» chose a payee: it brings its category and account, if that account is still offered. */
  const choosePayee = useCallback((payee: PayeeSuggestion, accountIds: readonly string[]) => {
    setValues((current) => ({
      ...current,
      description: payee.description,
      kind: payee.kind,
      categoryId: payee.categoryId,
      accountId: accountIds.includes(payee.accountId) ? payee.accountId : current.accountId,
    }));
  }, []);

  const toggleTag = useCallback((id: string) => {
    setValues((current) => ({
      ...current,
      tagIds: current.tagIds.includes(id)
        ? current.tagIds.filter((tag) => tag !== id)
        : [...current.tagIds, id],
    }));
  }, []);

  const reset = useCallback(() => {
    setValues(fresh());
    setNote('');
  }, [fresh]);

  const missing: MissingField | null = missingForSave(values, minorDigits);

  return {
    values,
    note,
    setNote,
    set,
    setAmountText,
    toggleSign,
    choosePayee,
    toggleTag,
    reset,
    missing,
  };
}

export type ComposerState = ReturnType<typeof useComposer>;
