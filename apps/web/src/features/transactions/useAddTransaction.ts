// apps/web/src/features/transactions/useAddTransaction.ts
'use client';

import {
  type LedgerTx,
  type LocalDate,
  type MinorDigits,
  NEUTRAL_COLOR_INDEX,
  type PeriodDef,
  periodContaining,
  type TransactionFormValues,
  toTransactionInput,
  transactionRow,
} from '@saldo/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server';
import { useCallback, useRef } from 'react';
import { useFinanceInvalidation } from '../../client/invalidate';
import { useTRPC } from '../../client/trpc';
import type { AppRouter } from '../../server/trpc/router';
import { useToast } from '../../ui/ToastProvider';
import type { ComposerData } from './composerData';
import type { DayView, ListRowView } from './listView';

type ByPeriod = inferRouterOutputs<AppRouter>['transactions']['byPeriod'];
type SaveInput = inferRouterInputs<AppRouter>['transactions']['save'];

export interface AddTransactionStrings {
  /** «Transazione aggiunta». */
  created: string;
  /** «Aggiunta al periodo 27 set – 26 ott», for a date outside the period on screen. */
  addedToPeriod: (range: string) => string;
  undo: string;
  /** The toast of a refused write, from its `data.reason` (`null` for a network error). */
  failed: (reason: string | null) => string;
}

/** The id of a row that the server has not saved yet. A pending row is not a link. */
export const PENDING_PREFIX = 'pending-';

/** Puts a row in a list of days, newest day first, making its day when it is not there. */
function withRow(days: readonly DayView[], row: ListRowView): DayView[] {
  const found = days.some((day) => day.date === row.date);
  if (found) {
    return days.map((day) => (day.date === row.date ? { ...day, rows: [row, ...day.rows] } : day));
  }
  // The totals refresh from the server (tRPC spec §05): a new day starts at zero.
  const day: DayView = { date: row.date, expenseTotal: 0, net: 0, rows: [row] };
  return [...days, day].sort((a, b) => b.date.localeCompare(a.date));
}

/** Takes one row out of a list of days, and the day too when the row was its only one. */
function withoutRow(days: readonly DayView[], id: string): DayView[] {
  return days
    .map((day) => ({ ...day, rows: day.rows.filter((row) => row.id !== id) }))
    .filter((day) => day.rows.length > 0);
}

/**
 * The composer's add (tRPC spec §05, figure 3): the row shows at once in the cached list of its period,
 * the server saves it, and the finance routers refresh. A refusal takes its row out again and says why.
 *
 * Two quick adds must not undo each other. A refusal takes out only its own row, not a snapshot taken
 * before the other add. The finance routers refresh when the last add settles: a refetch while
 * another add is still on its way would bring a list without that add's row.
 */
export function useAddTransaction(input: {
  /** The start date of the period on screen: the list to change at once. */
  period: LocalDate;
  data: ComposerData;
  def: PeriodDef;
  today: LocalDate;
  minorDigits: MinorDigits;
  strings: AddTransactionStrings;
  /** «27 ott – 26 nov» for a period that holds a date. */
  periodLabel: (date: LocalDate) => string;
}): {
  submit: (values: TransactionFormValues, note: string) => Promise<boolean>;
  createTag: (name: string) => Promise<string | null>;
} {
  const { period, data, def, today, minorDigits, strings, periodLabel } = input;
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const toast = useToast();
  const invalidate = useFinanceInvalidation();
  const pending = useRef(0);
  const saveKey = trpc.transactions.save.mutationKey();

  /** The reason of a refused write, for `strings.failed`; `null` for a network error. */
  const reasonOf = (error: unknown): string | null => {
    const reason = error instanceof TRPCClientError ? error.data?.reason : null;
    return typeof reason === 'string' ? reason : null;
  };

  /**
   * Refreshes the finance routers unless an add is still on its way: that add refreshes them when it
   * settles. `isMutating` counts the add that calls this from its own `onSettled`, hence `extra`.
   */
  const refresh = (extra: number) => {
    if (queryClient.isMutating({ mutationKey: saveKey }) <= extra) void invalidate();
  };

  const remove = useMutation(
    trpc.transactions.delete.mutationOptions({
      onError: (error) => toast.show({ message: strings.failed(reasonOf(error)) }),
      onSettled: () => refresh(0),
    }),
  );

  const save = useMutation(
    trpc.transactions.save.mutationOptions({
      onMutate: async (variables) => {
        const key = trpc.transactions.byPeriod.queryKey({
          period: periodContaining(def, variables.date).start,
        });
        await queryClient.cancelQueries({ queryKey: key });
        pending.current += 1;
        const rowId = `${PENDING_PREFIX}${pending.current}`;
        const previous = queryClient.getQueryData<ByPeriod>(key);
        if (previous !== undefined) {
          const row = provisionalRow(variables, rowId);
          queryClient.setQueryData<ByPeriod>(key, {
            ...previous,
            days: row.date > today ? previous.days : withRow(previous.days, row),
            upcomingDays:
              row.date > today ? withRow(previous.upcomingDays, row) : previous.upcomingDays,
          });
        }
        return { key, rowId };
      },
      onError: (error, _variables, context) => {
        if (context !== undefined) {
          queryClient.setQueryData<ByPeriod>(context.key, (current) =>
            current === undefined
              ? current
              : {
                  ...current,
                  days: withoutRow(current.days, context.rowId),
                  upcomingDays: withoutRow(current.upcomingDays, context.rowId),
                },
          );
        }
        toast.show({ message: strings.failed(reasonOf(error)) });
      },
      onSuccess: (result, variables) => {
        const elsewhere = periodContaining(def, variables.date).start !== period;
        toast.show({
          message: elsewhere ? strings.addedToPeriod(periodLabel(variables.date)) : strings.created,
          undo: {
            label: strings.undo,
            onUndo: () => remove.mutate({ id: result.id }),
          },
        });
      },
      onSettled: () => refresh(1),
    }),
  );

  const tag = useMutation(trpc.transactions.createTag.mutationOptions());

  /** The row as `listView` would give it, from what the composer sends. */
  function provisionalRow(variables: SaveInput, id: string): ListRowView {
    const fields = toTransactionInput({ ...variables, recurrence: null }, minorDigits);
    const categories = new Map(data.categories.map((category) => [category.id, category]));
    const accountName = (accountId: string) =>
      data.accounts.find((account) => account.id === accountId)?.name ?? '';
    const tx: LedgerTx = {
      id,
      kind: fields.kind,
      date: fields.date,
      amount: fields.amount,
      accountId: fields.accountId,
      toAccountId: fields.toAccountId,
      categoryId: fields.categoryId,
      tagIds: fields.tagIds,
      excludeFromTotals: fields.excludeFromTotals,
      recurrenceId: null,
      description: fields.description,
    };
    const row = transactionRow(
      tx,
      {
        category: (categoryId) => {
          const category = categories.get(categoryId);
          return category === undefined
            ? undefined
            : {
                name: category.name,
                icon: category.icon,
                colorIndex: category.colorIndex ?? NEUTRAL_COLOR_INDEX,
              };
        },
        accountName,
        kindLabel: (kind) => kind,
        viewpointAccountId: null,
      },
    );
    const account = accountName(fields.accountId);
    return {
      ...row,
      subtitle: account === '' ? row.subtitle : `${row.subtitle} · ${account}`,
      id,
      date: fields.date,
      recurring: false,
      tagNames: data.tags
        .filter((item) => fields.tagIds.includes(item.id))
        .map((item) => item.name),
      tx,
      // Not saved: a delete of this row sends no `expectedUpdatedAt`.
      updatedAt: '',
    };
  }

  const submit = useCallback(
    async (values: TransactionFormValues, note: string): Promise<boolean> => {
      if (values.accountId === null) return false;
      save.mutate({
        id: null,
        kind: values.kind,
        buffer: values.buffer,
        date: values.date,
        accountId: values.accountId,
        toAccountId: null,
        categoryId: values.categoryId,
        description: values.description,
        tagIds: values.tagIds,
        excludeFromTotals: false,
        note,
      });
      // The composer empties itself at once and stays open for the next row (tRPC spec §05).
      return true;
    },
    [save.mutate],
  );

  const createTag = useCallback(
    async (name: string): Promise<string | null> => {
      try {
        const result = await tag.mutateAsync({ name });
        await invalidate();
        return result.tag.id;
      } catch {
        return null;
      }
    },
    [tag.mutateAsync, invalidate],
  );

  return { submit, createTag };
}
