'use client';

import {
  amountBufferToMinor,
  type BalancePreview,
  type CloseGoalUndo,
  fillsFromBalances,
  type MissingField,
  missingForSave,
  previewFromBalances,
  type TransactionFormValues,
  transferOverdrawsSource,
  transferOverpaysCard,
} from '@saldo/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import type { inferRouterInputs } from '@trpc/server';
import { useCallback, useMemo, useState } from 'react';
import { useFinanceInvalidation } from '../../client/invalidate';
import { useTRPC } from '../../client/trpc';
import type { AppRouter } from '../../server/trpc/router';
import type { FormView } from './formView';
import { useWritesRefresh } from './useWritesRefresh';

export type SaveInput = inferRouterInputs<AppRouter>['transactions']['save'];

/** What «Annulla» after «Li ho spesi» sends back (D7): the close token, and the version the close wrote. */
export type CloseUndoToken = { undo: CloseGoalUndo; expectedUpdatedAt: string; signature: string };

/** The form as the user left it: what a refused optimistic save brings back. */
export interface FormDraft {
  values: TransactionFormValues;
  note: string;
  error: string | null;
}

export interface TransactionFormState {
  values: TransactionFormValues;
  note: string;
  set: (patch: Partial<TransactionFormValues>) => void;
  /** Replaces the values with a function of them: `changeKind`. */
  update: (change: (current: TransactionFormValues) => TransactionFormValues) => void;
  setNote: (note: string) => void;
  /** True when a value differs from the version the form started from: «Modifiche non salvate». */
  dirty: boolean;
  /** The first missing field after a save attempt, or null. */
  missing: MissingField | null;
  saving: boolean;
  /** The sentence of a refused write. */
  error: string | null;
  save: () => void;
  /** Creates a tag, adds it to the form, and answers its id (null when it failed). */
  createTag: (name: string) => Promise<string | null>;
  /** The tags to offer: the view's, and the ones made in this form. */
  tags: readonly { id: string; name: string }[];
  /** A transfer: the balances before and after it, and its warnings (§5.14). */
  transfer: {
    preview: { from: BalancePreview | null; to: BalancePreview | null };
    overdrawn: boolean;
    overpays: boolean;
    fills: ReturnType<typeof fillsFromBalances>;
  };
}

/** The reason of a refused write; `null` for a network error. */
export function reasonOf(error: unknown): string | null {
  const reason = error instanceof TRPCClientError ? error.data?.reason : null;
  return typeof reason === 'string' ? reason : null;
}

function sameValues(a: TransactionFormValues, b: TransactionFormValues): boolean {
  return (
    a.kind === b.kind &&
    a.buffer === b.buffer &&
    a.date === b.date &&
    a.accountId === b.accountId &&
    a.toAccountId === b.toAccountId &&
    a.categoryId === b.categoryId &&
    a.description === b.description &&
    a.excludeFromTotals === b.excludeFromTotals &&
    a.tagIds.length === b.tagIds.length &&
    a.tagIds.every((id, index) => b.tagIds[index] === id)
  );
}

/**
 * The state and the checks of the transaction form (§6.16, §17.1.7): the values, `missingForSave`, the
 * transfer's preview and the save through `transactions.save`. Every rule is `@saldo/core`'s. The row editor
 * of Transactions and the full form of `?new` share it.
 *
 * With `optimistic`, the save changes the cached list before the server answers (tRPC spec §05): `apply`
 * changes it and answers the undo; a refusal calls the undo and `refused` with the form as the user left it.
 */
export function useTransactionForm(input: {
  view: FormView & { note: string };
  /** A form that a refused save brings back. */
  draft?: FormDraft;
  /** After the server accepts the write. `closeUndo` is the token of «Li ho spesi» (D7), else null. */
  onSaved: (id: string, closeUndo: CloseUndoToken | null) => void;
  /** The sentence for a refused write, by its reason. */
  failed: (reason: string | null) => string;
  optimistic?: {
    apply: (variables: SaveInput) => () => void;
    refused: (draft: FormDraft) => void;
  };
}): TransactionFormState {
  const { view, draft, onSaved, failed, optimistic } = input;
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const invalidate = useFinanceInvalidation();
  const [values, setValues] = useState<TransactionFormValues>(draft?.values ?? view.initial);
  const [note, setNoteState] = useState(draft?.note ?? view.note);
  const [missing, setMissing] = useState<MissingField | null>(null);
  const [error, setError] = useState<string | null>(draft?.error ?? null);
  const [tags, setTags] = useState(view.tags);
  const { minorDigits, today } = view;

  /**
   * The version that the values come from: the save sends its `updatedAt` as `expectedUpdatedAt`
   * (§17.4.2). A newer version of the row can arrive while the form is open (a refetch on focus, another
   * write's refresh). An untouched form follows it, values and version together. A form with changes keeps
   * its values and its version, so a save over a newer row answers `conflict` instead of overwriting it.
   * After a conflict the next version becomes the base: the user has seen that the row moved.
   */
  const [base, setBase] = useState(view);
  const [rebase, setRebase] = useState(false);
  if (base.updatedAt !== view.updatedAt) {
    const untouched = sameValues(values, base.initial) && note === base.note;
    if (untouched || rebase) {
      setBase(view);
      setRebase(false);
      if (untouched) {
        setValues(view.initial);
        setNoteState(view.note);
      }
    }
  }

  const save = useMutation(trpc.transactions.save.mutationOptions());
  const tag = useMutation(trpc.transactions.createTag.mutationOptions());

  const set = useCallback((patch: Partial<TransactionFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setMissing(null);
    setError(null);
  }, []);
  const update = useCallback(
    (change: (current: TransactionFormValues) => TransactionFormValues) => {
      setValues(change);
      setMissing(null);
      setError(null);
    },
    [],
  );
  const setNote = useCallback((next: string) => {
    setNoteState(next);
    setError(null);
  }, []);

  // The transfer's balances: `now` over the whole ledger, `without` with the edited row left out.
  const now = useMemo(
    () => new Map(view.accounts.map((account) => [account.id, account.balanceNow])),
    [view.accounts],
  );
  const without = useMemo(
    () => new Map(view.accounts.map((account) => [account.id, account.balance])),
    [view.accounts],
  );
  const isTransfer = values.kind === 'transfer';
  const draftTx = {
    id: view.id ?? 'draft',
    amount: amountBufferToMinor(values.buffer, minorDigits),
    date: values.date,
    fromAccountId: values.accountId,
    toAccountId: values.toAccountId,
  };
  const preview = isTransfer
    ? previewFromBalances(now, without, draftTx, today)
    : { from: null, to: null };
  const source = view.accounts.find((account) => account.id === values.accountId);
  const destination = view.accounts.find((account) => account.id === values.toAccountId);
  const overdrawn = transferOverdrawsSource(source, preview.from);
  const overpays = transferOverpaysCard(destination, preview.to);
  const fills = isTransfer ? fillsFromBalances(view.accounts, without, draftTx) : [];

  const dirty = !sameValues(values, base.initial) || note !== base.note;

  const refresh = useWritesRefresh();

  const submit = () => {
    if (save.isPending) return;
    const gap = missingForSave(values, minorDigits, overdrawn);
    if (gap !== null) {
      setMissing(gap);
      return;
    }
    const variables: SaveInput = {
      id: view.id,
      kind: values.kind,
      buffer: values.buffer,
      date: values.date,
      accountId: values.accountId,
      toAccountId: isTransfer ? values.toAccountId : null,
      categoryId: isTransfer ? null : values.categoryId,
      description: values.description,
      tagIds: values.tagIds,
      excludeFromTotals: values.excludeFromTotals,
      note,
      closeGoalId: view.closeGoalId,
      ...(base.updatedAt === null ? {} : { expectedUpdatedAt: base.updatedAt }),
    };
    const undo = optimistic?.apply(variables);
    const kept: FormDraft = { values, note, error: null };
    // The promise, not the callbacks of `mutate`: an optimistic save closes the row editor at once, and
    // TanStack Query skips the callbacks of `mutate` once the component that called it is gone.
    save
      .mutateAsync(variables)
      .then(
        (result) => {
          onSaved(result.id, result.closeUndo);
          // The cached form holds the values before this save: the next open must read the row again.
          if (view.id !== null) {
            queryClient.removeQueries({
              queryKey: trpc.transactions.form.queryKey({ id: view.id }),
            });
          }
        },
        (refusal: unknown) => {
          const reason = reasonOf(refusal);
          const message = failed(reason);
          if (undo !== undefined && optimistic !== undefined) {
            undo();
            // The editor opens again on the draft: it reads the row again, and that version is its base.
            if (reason === 'conflict' && view.id !== null) {
              queryClient.removeQueries({
                queryKey: trpc.transactions.form.queryKey({ id: view.id }),
              });
            }
            optimistic.refused({ ...kept, error: message });
            return;
          }
          // The form stays open: the refresh brings the newer version, and it becomes the base.
          if (reason === 'conflict') setRebase(true);
          setError(message);
        },
      )
      // The promise settles after the mutation does: this save no longer counts as pending.
      .finally(() => refresh(0));
  };

  const createTag = useCallback(
    async (name: string): Promise<string | null> => {
      try {
        const result = await tag.mutateAsync({ name });
        setTags((current) =>
          current.some((item) => item.id === result.tag.id) ? current : [...current, result.tag],
        );
        setValues((current) =>
          current.tagIds.includes(result.tag.id)
            ? current
            : { ...current, tagIds: [...current.tagIds, result.tag.id] },
        );
        void invalidate();
        return result.tag.id;
      } catch (refusal) {
        setError(failed(reasonOf(refusal)));
        return null;
      }
    },
    [tag.mutateAsync, invalidate, failed],
  );

  return {
    values,
    note,
    set,
    update,
    setNote,
    dirty,
    missing,
    saving: save.isPending,
    error,
    save: submit,
    createTag,
    tags,
    transfer: { preview, overdrawn, overpays, fills },
  };
}
