// apps/web/src/server/trpc/routers/transactions.ts
import { EMPTY_FILTERS, MAX_SEARCH_QUERY } from '@saldo/core';
import { z } from 'zod';
import { composerData } from '../../../features/transactions/composerData';
import { facetOptions } from '../../../features/transactions/facetOptions';
import { type FormPrefill, formView } from '../../../features/transactions/formView';
import { listView } from '../../../features/transactions/listView';
import { otherPeriodsView } from '../../../features/transactions/otherPeriodsView';
import { createTag } from '../../write/tags';
import {
  deleteTransaction,
  restoreTransaction,
  saveTransaction,
  transactionInputSchema,
} from '../../write/transactions';
import { postedVersion } from '../../write/writeChanges';
import { closeToken } from '../closeToken';
import { router, userProcedure } from '../init';
import { financeScope, periodInput } from '../scope';
import { invalidInput, unwrapWrite } from '../writeFailed';

/** `TransactionFilters` as the island sends it. */
const filtersInput = z.object({
  query: z.string().max(MAX_SEARCH_QUERY),
  accountId: z.string().min(1).nullable(),
  categoryId: z.string().min(1).nullable(),
  direction: z.enum(['all', 'expense', 'income', 'transfer']),
  tagIds: z.array(z.string().min(1)).max(50),
  onlyExcluded: z.boolean(),
});

/**
 * A field of a link's prefill. The values come from the URL: one that is too long or not a string is dropped, and
 * the rest of the form still opens (`formView` checks each value and ignores a bad one).
 */
const prefillField = (max: number) => z.string().max(max).optional().catch(undefined);

/** What a link can fill in a new form: `FormPrefill`. */
const prefillInput = z.object({
  from: prefillField(200),
  to: prefillField(200),
  description: prefillField(120),
  closeGoal: prefillField(200),
  amount: prefillField(32),
  date: prefillField(32),
  kind: prefillField(32),
});

/** The parsed prefill without its `undefined` fields (`exactOptionalPropertyTypes`). */
function prefillOf(input: z.infer<typeof prefillInput>): FormPrefill {
  const prefill: FormPrefill = {};
  if (input.from !== undefined) prefill.from = input.from;
  if (input.to !== undefined) prefill.to = input.to;
  if (input.description !== undefined) prefill.description = input.description;
  if (input.closeGoal !== undefined) prefill.closeGoal = input.closeGoal;
  if (input.amount !== undefined) prefill.amount = input.amount;
  if (input.date !== undefined) prefill.date = input.date;
  if (input.kind !== undefined) prefill.kind = input.kind;
  return prefill;
}

export const transactionsRouter = router({
  /** Every row of one period, by day, and the rows after today behind «In arrivo» (tRPC spec §04). */
  byPeriod: userProcedure.input(periodInput).query(async ({ ctx, input }) => {
    const scope = await financeScope(ctx, input.period);
    const view = listView({
      data: scope.data,
      filters: EMPTY_FILTERS,
      today: scope.today,
      period: scope.period,
      kindLabel: (kind) => scope.t(`kinds.${kind}`),
    });
    return {
      period: { start: scope.period.range.start, end: scope.period.range.end },
      days: view.days,
      upcomingDays: view.upcomingDays,
    };
  }),

  /** The names that the facets and the rows show. The counts are the island's (`transactionFacets`). */
  facets: userProcedure.query(async ({ ctx }) =>
    facetOptions((await financeScope(ctx, undefined)).data),
  ),

  /** «No results»: the periods, not the one on screen, where the same filters match (W11). */
  otherPeriods: userProcedure
    .input(periodInput.extend({ filters: filtersInput }))
    .query(async ({ ctx, input }) => {
      const scope = await financeScope(ctx, input.period);
      return otherPeriodsView({
        data: scope.data,
        filters: input.filters,
        def: scope.def,
        exclude: scope.period.range,
        kindLabel: (kind) => scope.t(`kinds.${kind}`),
      });
    }),

  /**
   * The form of one row, or of a new one (`id: null`). Null when the row is not there: a deleted row, or the
   * id of another user's row. It takes the place of `transactions.detail` of the tRPC spec: a row opens its
   * form, not a detail.
   */
  form: userProcedure
    .input(z.object({ id: z.string().min(1).nullable(), prefill: prefillInput.optional() }))
    .query(async ({ ctx, input }) => {
      const scope = await financeScope(ctx, undefined);
      const view = formView({
        data: scope.data,
        today: scope.today,
        currency: scope.currency,
        mode: input.id === null ? 'new' : 'edit',
        id: input.id,
        ...(input.id === null && input.prefill !== undefined
          ? { prefill: prefillOf(input.prefill) }
          : {}),
      });
      if (view === null) return null;
      const row = scope.data.transactions.find((tx) => tx.id === input.id);
      return { ...view, note: row?.note ?? '' };
    }),

  /** What the composer and the add sheet need: accounts, categories, tags and payees. */
  composer: userProcedure.query(async ({ ctx }) =>
    composerData(await financeScope(ctx, undefined)),
  ),

  /** In place of `saveTransactionAction`: the same schema, the same write function. */
  save: userProcedure.input(transactionInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveTransaction(ctx.db, ctx.user.id, input, ctx.now);
    // The island checks `missingForSave` before it sends: a missing field here is a broken client.
    if (!result.ok && 'missing' in result) throw invalidInput();
    const saved = unwrapWrite(result);
    return {
      ok: true as const,
      id: saved.id,
      /** «Li ho spesi» (D7): the token of the close that the expense made, else null. */
      closeUndo: saved.closeUndo === null ? null : await closeToken(ctx, saved.closeUndo),
    };
  }),

  delete: userProcedure
    .input(z.object({ id: z.string().min(1), expectedUpdatedAt: z.string().min(1).optional() }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await deleteTransaction(
          ctx.db,
          ctx.user.id,
          input.id,
          ctx.now,
          postedVersion(input.expectedUpdatedAt),
        ),
      ),
    ),

  /** «Annulla» after a delete. It works for 60 seconds (§17.1.3). */
  restore: userProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await restoreTransaction(ctx.db, ctx.user.id, input.id, ctx.now)),
    ),

  /** «Crea «X»» in the composer's tag popover. */
  createTag: userProcedure
    .input(z.object({ name: z.string().max(200) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await createTag(ctx.db, ctx.user.id, input.name, ctx.now)),
    ),
});
