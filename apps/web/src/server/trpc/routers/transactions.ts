// apps/web/src/server/trpc/routers/transactions.ts
import { EMPTY_FILTERS } from '@saldo/core';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { composerData } from '../../../features/transactions/composerData';
import { listView } from '../../../features/transactions/listView';
import { createTag } from '../../write/tags';
import {
  deleteTransaction,
  restoreTransaction,
  saveTransaction,
  transactionInputSchema,
} from '../../write/transactions';
import { postedVersion } from '../../write/writeChanges';
import { router, userProcedure } from '../init';
import { financeScope, periodInput } from '../scope';
import { unwrapWrite, WriteFailed } from '../writeFailed';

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

  /** What the composer and the add sheet need: accounts, categories, tags and payees. */
  composer: userProcedure.query(async ({ ctx }) =>
    composerData(await financeScope(ctx, undefined)),
  ),

  /** In place of `saveTransactionAction`: the same schema, the same write function. */
  save: userProcedure.input(transactionInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveTransaction(ctx.db, ctx.user.id, input, ctx.now);
    if (!result.ok && 'missing' in result) {
      // The island checks `missingForSave` before it sends: a missing field here is a broken client.
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'invalid',
        cause: new WriteFailed('invalid'),
      });
    }
    return unwrapWrite(result);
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

  /** «Annulla» after a delete. It works for 10 minutes (§17.1.3). */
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
