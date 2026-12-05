'use client';

import type { Translate } from '@saldo/i18n/translate';
import { useMutation } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import type { inferRouterInputs } from '@trpc/server';
import { useCallback, useMemo } from 'react';
import { useFinanceInvalidation } from '../../../src/client/invalidate';
import { useTRPC } from '../../../src/client/trpc';
import { accountWriteErrors } from '../../../src/features/accounts/writeErrors';
import type { CloseUndoToken } from '../../../src/features/transactions/useTransactionForm';
import type { AppRouter } from '../../../src/server/trpc/router';
import { useToast } from '../../../src/ui/ToastProvider';
import type { AccountsFocus } from './accountsContext';
import type { AccountsUrl } from './useAccountsUrl';

export type AccountSaveInput = inferRouterInputs<AppRouter>['accounts']['save'];
export type GoalSaveInput = inferRouterInputs<AppRouter>['accounts']['saveGoal'];

/** The saved id, or the sentence of the refusal. */
export type SaveAnswer = { id: string } | { error: string };

/** Each write answers with the sentence of its refusal, or null when it worked. */
export interface AccountWrites {
  archive: (id: string, name: string, updatedAt: string) => Promise<string | null>;
  restoreAccount: (id: string, name: string) => Promise<string | null>;
  restoreGoal: (id: string, name: string) => Promise<string | null>;
  /** «Tornano liberi» (D6). `amount` is the formatted balance, null for an empty goal. */
  closeGoal: (id: string, updatedAt: string, amount: string | null) => Promise<string | null>;
  /** After the expense of «Li ho spesi»: the toast and «Annulla». */
  spentClose: (amount: string, token: CloseUndoToken | null) => void;
  /** «Crea» / «Salva» of the account form. */
  saveAccount: (input: AccountSaveInput, name: string) => Promise<SaveAnswer>;
  /** «Crea» / «Salva» of the goal form. */
  saveGoal: (input: GoalSaveInput, name: string) => Promise<SaveAnswer>;
}

/** The reason of a refused write (`data.reason`, tRPC spec §05); null for the network. */
function reasonOf(error: unknown): string | null {
  const reason = error instanceof TRPCClientError ? error.data?.reason : null;
  return typeof reason === 'string' ? reason : null;
}

/**
 * The writes of Conti (redesign 3.4): each one calls its mutation, refreshes the finance queries and shows the
 * toast, with «Annulla» where the write can be undone (docs/redesign.md 2.5). The promises of `mutateAsync`, not
 * the callbacks of `mutate`: a second write must not take the first one's toast.
 */
export function useAccountWrites(
  t: Translate,
  url: AccountsUrl,
  focus: AccountsFocus,
): AccountWrites {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useFinanceInvalidation();
  const errors = useMemo(
    () =>
      accountWriteErrors({
        error_invalid: t('web.accounts.error_invalid'),
        error_notFound: t('web.accounts.error_notFound'),
        error_conflict: t('web.accounts.error_conflict'),
        error_holdsGoals: t('web.accounts.error_holdsGoals'),
        error_parentArchived: t('web.accounts.error_parentArchived'),
        error_unexpected: t('web.accounts.error_unexpected'),
      }),
    [t],
  );
  const failed = useCallback(
    (error: unknown): string => {
      const reason = reasonOf(error);
      return reason !== null && reason in errors
        ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
        : errors.unexpected;
    },
    [errors],
  );

  const archiveMutation = useMutation(trpc.accounts.archiveAccount.mutationOptions());
  const restoreAccountMutation = useMutation(trpc.accounts.restoreAccount.mutationOptions());
  const restoreGoalMutation = useMutation(trpc.accounts.restoreGoal.mutationOptions());
  const undoGoalMutation = useMutation(trpc.accounts.undoGoalRestore.mutationOptions());
  const closeGoalMutation = useMutation(trpc.accounts.closeGoal.mutationOptions());
  const undoCloseMutation = useMutation(trpc.accounts.undoCloseGoal.mutationOptions());
  const saveAccountMutation = useMutation(trpc.accounts.save.mutationOptions());
  const saveGoalMutation = useMutation(trpc.accounts.saveGoal.mutationOptions());
  const { select: selectCard } = url;
  // Each write changes the card: the button that started it is gone, so the next detail's heading takes the
  // focus (WCAG 2.4.3), or the first row where the list fills the screen.
  const select = useCallback<AccountsUrl['select']>(
    (next, options) => {
      focus.requestDetail();
      selectCard(next, options);
    },
    [focus, selectCard],
  );

  /**
   * «Annulla»: the write, the refresh, then the card; a refusal shows its sentence and changes nothing else.
   * `refused` names a refusal of its own (the undo of a close says `common.undoFailed` for a `conflict`).
   */
  const undo = useCallback(
    (
      write: () => Promise<unknown>,
      after: () => void,
      refused: (error: unknown) => string = failed,
    ) => {
      write()
        .then(
          async () => {
            await invalidate();
            after();
          },
          (error: unknown) => toast.show({ message: refused(error) }),
        )
        .catch(() => undefined);
    },
    [invalidate, toast, failed],
  );

  const archive = useCallback(
    async (id: string, name: string, updatedAt: string) => {
      try {
        await archiveMutation.mutateAsync({ id, expectedUpdatedAt: updatedAt });
      } catch (error) {
        return failed(error);
      }
      await invalidate();
      // The desktop shows the first account again.
      select(null);
      toast.show({
        message: t('accounts.archivedToast', { name }),
        undo: {
          label: t('common.undo'),
          onUndo: () =>
            undo(
              () => restoreAccountMutation.mutateAsync({ id }),
              () => select({ kind: 'account', id, view: 'detail' }),
            ),
        },
      });
      return null;
    },
    [
      archiveMutation.mutateAsync,
      restoreAccountMutation.mutateAsync,
      invalidate,
      select,
      toast,
      t,
      failed,
      undo,
    ],
  );

  const restoreAccount = useCallback(
    async (id: string, name: string) => {
      try {
        await restoreAccountMutation.mutateAsync({ id });
      } catch (error) {
        return failed(error);
      }
      await invalidate();
      select({ kind: 'account', id, view: 'detail' }, { archiveOpen: false });
      toast.show({
        message: t('accounts.restored', { name }),
        undo: {
          label: t('common.undo'),
          // Archived again: its read-only detail.
          onUndo: () =>
            undo(
              () => archiveMutation.mutateAsync({ id }),
              () => select({ kind: 'account', id, view: 'detail' }),
            ),
        },
      });
      return null;
    },
    [
      archiveMutation.mutateAsync,
      restoreAccountMutation.mutateAsync,
      invalidate,
      select,
      toast,
      t,
      failed,
      undo,
    ],
  );

  const restoreGoal = useCallback(
    async (id: string, name: string) => {
      let undoInput: Awaited<ReturnType<typeof restoreGoalMutation.mutateAsync>>['undo'];
      try {
        ({ undo: undoInput } = await restoreGoalMutation.mutateAsync({ id }));
      } catch (error) {
        return failed(error);
      }
      await invalidate();
      select({ kind: 'goal', id, view: 'detail' }, { archiveOpen: false });
      toast.show({
        message: t('accounts.restored', { name }),
        undo:
          undoInput === null
            ? undefined
            : {
                label: t('common.undo'),
                // Closed again: its read-only detail.
                onUndo: () =>
                  undo(
                    () => undoGoalMutation.mutateAsync({ id, ...undoInput }),
                    () => select({ kind: 'goal', id, view: 'detail' }),
                  ),
              },
      });
      return null;
    },
    [
      restoreGoalMutation.mutateAsync,
      undoGoalMutation.mutateAsync,
      invalidate,
      select,
      toast,
      t,
      failed,
      undo,
    ],
  );

  /** The toast of a close, with «Annulla» when the server gave a token (D7). */
  const closeToast = useCallback(
    (message: string, token: CloseUndoToken | null) => {
      toast.show({
        message,
        undo:
          token === null
            ? undefined
            : {
                label: t('common.undo'),
                onUndo: () =>
                  undo(
                    () => undoCloseMutation.mutateAsync(token),
                    () => select({ kind: 'goal', id: token.undo.goalId, view: 'detail' }),
                    (error) =>
                      reasonOf(error) === 'conflict' ? t('common.undoFailed') : failed(error),
                  ),
              },
      });
    },
    [toast, t, undo, undoCloseMutation.mutateAsync, select, failed],
  );

  const closeGoal = useCallback(
    async (id: string, updatedAt: string, amount: string | null) => {
      let token: CloseUndoToken | null;
      try {
        ({ undo: token } = await closeGoalMutation.mutateAsync({
          id,
          expectedUpdatedAt: updatedAt,
        }));
      } catch (error) {
        return failed(error);
      }
      await invalidate();
      select(null);
      closeToast(
        amount === null ? t('goals.closed') : t('goals.closedFreeToast', { amount }),
        token,
      );
      return null;
    },
    [closeGoalMutation.mutateAsync, invalidate, select, closeToast, t, failed],
  );

  const spentClose = useCallback(
    (amount: string, token: CloseUndoToken | null) => {
      select(null);
      closeToast(t('goals.closedSpentToast', { amount }), token);
    },
    [select, closeToast, t],
  );

  const saveAccount = useCallback(
    async (input: AccountSaveInput, name: string): Promise<SaveAnswer> => {
      let id: string;
      try {
        ({ id } = await saveAccountMutation.mutateAsync(input));
      } catch (error) {
        return { error: failed(error) };
      }
      await invalidate();
      select({ kind: 'account', id, view: 'detail' });
      // D9: no «Annulla» after a create or an edit.
      toast.show({
        message:
          input.id === null ? t('accounts.created', { name }) : t('transactions.changesSaved'),
      });
      return { id };
    },
    [saveAccountMutation.mutateAsync, invalidate, select, toast, t, failed],
  );

  const saveGoal = useCallback(
    async (input: GoalSaveInput, name: string): Promise<SaveAnswer> => {
      let id: string;
      try {
        ({ id } = await saveGoalMutation.mutateAsync(input));
      } catch (error) {
        return { error: failed(error) };
      }
      await invalidate();
      select({ kind: 'goal', id, view: 'detail' });
      // D9: no «Annulla» after a create or an edit.
      toast.show({
        message:
          input.id === null ? t('goals.createdToast', { name }) : t('transactions.changesSaved'),
      });
      return { id };
    },
    [saveGoalMutation.mutateAsync, invalidate, select, toast, t, failed],
  );

  return useMemo(
    () => ({
      archive,
      restoreAccount,
      restoreGoal,
      closeGoal,
      spentClose,
      saveAccount,
      saveGoal,
    }),
    [archive, restoreAccount, restoreGoal, closeGoal, spentClose, saveAccount, saveGoal],
  );
}
