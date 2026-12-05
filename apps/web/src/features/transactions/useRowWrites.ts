'use client';

import {
  type DateRange,
  type LedgerTx,
  type LocalDate,
  type MinorDigits,
  NEUTRAL_COLOR_INDEX,
  type TransactionKind,
  toTransactionInput,
  transactionRow,
} from '@saldo/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { useCallback } from 'react';
import { useTRPC } from '../../client/trpc';
import type { AppRouter } from '../../server/trpc/router';
import { useToast } from '../../ui/ToastProvider';
import type { FacetOptions } from './facetOptions';
import type { DayView, ListRowView } from './listView';
import { PENDING_PREFIX } from './useAddTransaction';
import { reasonOf, type SaveInput } from './useTransactionForm';
import { useWritesRefresh } from './useWritesRefresh';

type ByPeriod = inferRouterOutputs<AppRouter>['transactions']['byPeriod'];

/** Where a row sat in the cached list: its day and its index in the day. */
interface Place {
  date: LocalDate;
  index: number;
}

/** Plain code-unit order, as `listView` orders the tags of a row. */
function binary(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function placeOf(days: readonly DayView[], id: string): Place | null {
  for (const day of days) {
    const index = day.rows.findIndex((row) => row.id === id);
    if (index !== -1) return { date: day.date, index };
  }
  return null;
}

function withoutRow(days: readonly DayView[], id: string): DayView[] {
  return days
    .map((day) => ({ ...day, rows: day.rows.filter((row) => row.id !== id) }))
    .filter((day) => day.rows.length > 0);
}

/** Puts a row in a list of days at `index` of its day (first when absent), making the day when needed. */
function withRowAt(days: readonly DayView[], row: ListRowView, index = 0): DayView[] {
  if (days.some((day) => day.date === row.date)) {
    return days.map((day) =>
      day.date === row.date
        ? { ...day, rows: [...day.rows.slice(0, index), row, ...day.rows.slice(index)] }
        : day,
    );
  }
  // The day totals refresh from the server (tRPC spec §05); the island adds with `dayNet` meanwhile.
  const day: DayView = { date: row.date, expenseTotal: 0, net: 0, rows: [row] };
  return [...days, day].sort((a, b) => b.date.localeCompare(a.date));
}

/** The cached list with `row` in it, in `days` or behind «In arrivo» by its date. */
function placed(list: ByPeriod, row: ListRowView, today: LocalDate, place: Place | null): ByPeriod {
  const index = place !== null && place.date === row.date ? place.index : 0;
  return row.date > today
    ? { ...list, upcomingDays: withRowAt(list.upcomingDays, row, index) }
    : { ...list, days: withRowAt(list.days, row, index) };
}

function without(list: ByPeriod, id: string): ByPeriod {
  return {
    ...list,
    days: withoutRow(list.days, id),
    upcomingDays: withoutRow(list.upcomingDays, id),
  };
}

export interface RowWritesStrings {
  saved: string;
  deleted: (name: string) => string;
  deletedOccurrence: string;
  undo: string;
  failed: (reason: string | null) => string;
}

/**
 * The edit and the delete of a row of Transactions (tRPC spec §05): both change the cached list at once. The
 * server answers after; a refusal takes back only its own change and says why. The finance routers refresh
 * when the last write settles, so a refetch does not bring back a list without another write's change.
 */
export function useRowWrites(input: {
  /** The period on screen: the cached list to change. */
  range: DateRange;
  today: LocalDate;
  minorDigits: MinorDigits;
  options: FacetOptions;
  kindLabel: (kind: TransactionKind) => string;
  strings: RowWritesStrings;
  /** Closes the edit form of a row: an edit and a delete close it at once. */
  close: () => void;
  /** Shows the highlight of a changed row. */
  flash: (id: string) => void;
}): {
  /** Puts the edited row in the cached list at once. Answers the function that puts the old row back. */
  applyEdit: (row: ListRowView, next: SaveInput) => () => void;
  /** The server saved the edit. */
  saved: (id: string) => void;
  /** Takes the row out at once, deletes it, and shows the toast with «Annulla». */
  remove: (row: ListRowView, updatedAt: string | null) => void;
} {
  const { range, today, minorDigits, options, kindLabel, strings, close, flash } = input;
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const toast = useToast();
  const refresh = useWritesRefresh();
  const key = trpc.transactions.byPeriod.queryKey({ period: range.start });

  /** The row as `listView` would give it (`Category · Account`, the tags by name), from the form. */
  const rowFrom = useCallback(
    (old: ListRowView, next: SaveInput): ListRowView => {
      const fields = toTransactionInput({ ...next, recurrence: null }, minorDigits);
      const tx: LedgerTx = {
        id: old.id,
        kind: fields.kind,
        date: fields.date,
        amount: fields.amount,
        accountId: fields.accountId,
        toAccountId: fields.toAccountId,
        categoryId: fields.categoryId,
        tagIds: fields.tagIds,
        excludeFromTotals: fields.excludeFromTotals,
        recurrenceId: old.tx.recurrenceId,
        description: fields.description,
      };
      const categories = new Map(options.categories.map((category) => [category.id, category]));
      const accountName = (id: string) =>
        options.accounts.find((account) => account.id === id)?.name ?? '';
      const row = transactionRow(tx, {
        category: (id) => {
          const category = categories.get(id);
          return category === undefined
            ? undefined
            : {
                name: category.name,
                icon: category.icon,
                colorIndex: category.colorIndex ?? NEUTRAL_COLOR_INDEX,
              };
        },
        accountName,
        kindLabel,
        viewpointAccountId: null,
      });
      const account = accountName(tx.accountId);
      return {
        ...row,
        subtitle:
          tx.kind === 'transfer' || account === '' ? row.subtitle : `${row.subtitle} · ${account}`,
        id: old.id,
        date: tx.date,
        recurring: old.recurring,
        tagNames: [...options.tags]
          .sort((a, b) => binary(a.name, b.name))
          .filter((tag) => tx.tagIds.includes(tag.id))
          .map((tag) => tag.name),
        tx,
        updatedAt: old.updatedAt,
      };
    },
    [minorDigits, options, kindLabel],
  );

  const applyEdit = useCallback(
    (old: ListRowView, next: SaveInput) => {
      void queryClient.cancelQueries({ queryKey: key });
      const list = queryClient.getQueryData<ByPeriod>(key);
      const place =
        list === undefined ? null : placeOf([...list.days, ...list.upcomingDays], old.id);
      const row = rowFrom(old, next);
      const inPeriod = row.date >= range.start && row.date <= range.end;
      queryClient.setQueryData<ByPeriod>(key, (current) => {
        if (current === undefined) return current;
        const rest = without(current, old.id);
        // A new date outside the period on screen takes the row to that period.
        return inPeriod ? placed(rest, row, today, place) : rest;
      });
      close();
      flash(old.id);
      return () => {
        queryClient.setQueryData<ByPeriod>(key, (current) =>
          current === undefined ? current : placed(without(current, old.id), old, today, place),
        );
      };
    },
    [queryClient, key, rowFrom, range, today, close, flash],
  );

  const saved = useCallback(
    (_id: string) => toast.show({ message: strings.saved }),
    [toast, strings.saved],
  );

  const restore = useMutation(trpc.transactions.restore.mutationOptions());
  const destroy = useMutation(trpc.transactions.delete.mutationOptions());

  // The promises of `mutateAsync`, not the callbacks of `mutate`: those follow only the last call of the
  // hook, so a second delete took the first one's toast and rollback, and a page left before the answer
  // lost both. The promise settles after the mutation does, so it counts as no pending write (0).
  const undoDelete = useCallback(
    (id: string) => {
      restore
        .mutateAsync({ id })
        .then(
          () => flash(id),
          (error: unknown) => toast.show({ message: strings.failed(reasonOf(error)) }),
        )
        .finally(() => refresh(0));
    },
    [restore.mutateAsync, flash, toast, strings, refresh],
  );

  const remove = useCallback(
    (row: ListRowView, updatedAt: string | null) => {
      if (row.id.startsWith(PENDING_PREFIX)) return;
      void queryClient.cancelQueries({ queryKey: key });
      const list = queryClient.getQueryData<ByPeriod>(key);
      const place =
        list === undefined ? null : placeOf([...list.days, ...list.upcomingDays], row.id);
      queryClient.setQueryData<ByPeriod>(key, (current) =>
        current === undefined ? current : without(current, row.id),
      );
      close();
      const version = updatedAt ?? row.updatedAt;
      destroy
        .mutateAsync({ id: row.id, ...(version === '' ? {} : { expectedUpdatedAt: version }) })
        .then(
          () => {
            // The edit form of a deleted row has nothing left to show.
            queryClient.removeQueries({
              queryKey: trpc.transactions.form.queryKey({ id: row.id }),
            });
            toast.show({
              message: row.recurring ? strings.deletedOccurrence : strings.deleted(row.title),
              undo: { label: strings.undo, onUndo: () => undoDelete(row.id) },
            });
          },
          (error: unknown) => {
            queryClient.setQueryData<ByPeriod>(key, (current) =>
              current === undefined ? current : placed(current, row, today, place),
            );
            toast.show({ message: strings.failed(reasonOf(error)) });
          },
        )
        .finally(() => refresh(0));
    },
    [
      queryClient,
      trpc,
      key,
      close,
      destroy.mutateAsync,
      undoDelete,
      toast,
      strings,
      today,
      refresh,
    ],
  );

  return { applyEdit, saved, remove };
}
