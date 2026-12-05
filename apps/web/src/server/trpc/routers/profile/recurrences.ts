import {
  categoryLook,
  nextOccurrence,
  type Recurrence,
  type RecurrenceListRow,
  recurrenceListView,
  type UserData,
} from '@saldo/core';
import { z } from 'zod';
import {
  recurrenceFormInputSchema,
  saveRecurrenceForm,
  stopRecurrence,
  stopRecurrenceInputSchema,
  stopRecurrenceUndoSchema,
  undoStopRecurrence,
} from '../../../write/recurrences';
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';
import { signUndo, undoIsGenuine } from '../../undoToken';
import { unwrapWrite } from '../../writeFailed';

/** What a row and the form show of a series: plain data; the island makes the strings. */
function seriesFacts(recurrence: Recurrence, data: UserData) {
  const { template } = recurrence;
  const category =
    template.categoryId === null
      ? undefined
      : data.categories.find((row) => row.id === template.categoryId);
  const look = category === undefined ? null : categoryLook(category, data.categories);
  const account = data.accounts.find((row) => row.id === template.accountId);
  return {
    id: recurrence.id,
    updatedAt: recurrence.updatedAt,
    /** The description, else the category name; null when both are missing. */
    name: template.description.trim() !== '' ? template.description : (category?.name ?? null),
    kind: template.kind,
    amount: template.amount,
    frequency: recurrence.frequency,
    interval: recurrence.interval,
    startDate: recurrence.startDate,
    endDate: recurrence.endDate,
    categoryName: category?.name ?? null,
    accountName: account?.name ?? null,
    icon: look?.icon ?? null,
    colorIndex: look?.colorIndex ?? null,
  };
}

/**
 * Profilo → Ricorrenti (§6.33, redesign 3.6, A16): the list, the edit form, «Salva» (D3), «Interrompi» with its
 * signed «Annulla» (D4). Every write is scoped to the session user by the write function.
 */
export const profileRecurrencesRouter = router({
  list: userProcedure.query(async ({ ctx }) => {
    const { data, today, currency } = await financeScope(ctx, undefined);
    const view = recurrenceListView(data.recurrences, today);
    const rowOf = (row: RecurrenceListRow) => ({
      ...seriesFacts(row.recurrence, data),
      next: row.next,
      perMonth: row.perMonth,
    });
    return {
      currency,
      summary: view.summary,
      groups: view.groups.map((group) => ({
        frequency: group.frequency,
        interval: group.interval,
        expensePerMonth: group.expensePerMonth,
        rows: group.rows.map(rowOf),
      })),
      ended: view.ended.map(rowOf),
    };
  }),
  /** One live series, or null for a missing id or the id of another user's row. */
  form: userProcedure
    .input(z.object({ id: z.string().min(1).max(100) }))
    .query(async ({ ctx, input }) => {
      const { data, today, currency } = await financeScope(ctx, undefined);
      const recurrence = data.recurrences.find((row) => row.id === input.id);
      if (recurrence === undefined) return null;
      const rows = data.transactions.filter((row) => row.recurrenceId === recurrence.id);
      return {
        ...seriesFacts(recurrence, data),
        currency,
        today,
        /** Null once the series has ended: the form is read-only (A6). */
        next: nextOccurrence(recurrence, today),
        upcomingCount: rows.filter((row) => row.date > today).length,
        /** «Ultime registrate»: the last three rows up to today. */
        recent: rows
          .filter((row) => row.date <= today)
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 3)
          .map((row) => ({ id: row.id, date: row.date, amount: row.amount })),
      };
    }),
  save: userProcedure
    .input(recurrenceFormInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveRecurrenceForm(ctx.db, ctx.user.id, input, ctx.now)),
    ),
  stop: userProcedure.input(stopRecurrenceInputSchema).mutation(async ({ ctx, input }) => {
    const result = unwrapWrite(await stopRecurrence(ctx.db, ctx.user.id, input, ctx.now));
    return { undo: signUndo('recurrence-stop', ctx.user.id, result.undo) };
  }),
  undoStop: userProcedure
    .input(z.object({ undo: stopRecurrenceUndoSchema, signature: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        undoIsGenuine('recurrence-stop', ctx.user.id, input)
          ? await undoStopRecurrence(ctx.db, ctx.user.id, input.undo, ctx.now)
          : { ok: false as const, error: 'conflict' as const },
      ),
    ),
});
