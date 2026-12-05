// apps/web/src/server/trpc/routers/budgets.ts
import { z } from 'zod';
import { budgetFormSection, budgetsListSection } from '../../../features/budgets/budgetSections';
import {
  budgetFormInputSchema,
  deleteBudget,
  restoreBudget,
  saveBudgetForm,
} from '../../write/budgets';
import { router, userProcedure } from '../init';
import { financeScope } from '../scope';
import { invalidInput, unwrapWrite } from '../writeFailed';

/** A link's value: anything that is not a short string is dropped, and the form still opens. */
const lenient = (max: number) => z.string().max(max).optional().catch(undefined);

/** Profilo → Budget (redesign 3.5): the list, the form, and its writes. */
export const budgetsRouter = router({
  list: userProcedure.query(async ({ ctx }) =>
    budgetsListSection(await financeScope(ctx, undefined)),
  ),
  /** `id: null` is «Nuovo budget»; `category` and `amount` are a suggestion's link (W11). Null for a missing id. */
  form: userProcedure
    .input(
      z.object({
        id: z.string().min(1).nullable(),
        category: lenient(100),
        amount: lenient(20),
      }),
    )
    .query(async ({ ctx, input }) => {
      const prefill: { category?: string; amount?: string } = {};
      if (input.category !== undefined) prefill.category = input.category;
      if (input.amount !== undefined) prefill.amount = input.amount;
      return budgetFormSection(await financeScope(ctx, undefined), input.id, prefill);
    }),
  /** «Crea» / «Salva» (D1): the category and the limit; the server builds the other fields. */
  save: userProcedure.input(budgetFormInputSchema).mutation(async ({ ctx, input }) => {
    const scope = await financeScope(ctx, undefined);
    const result = await saveBudgetForm(ctx.db, ctx.user.id, input, scope.t('common.and'), ctx.now);
    if (!result.ok && 'missing' in result) throw invalidInput();
    return unwrapWrite(result);
  }),
  delete: userProcedure
    .input(z.object({ id: z.string().min(1), expectedUpdatedAt: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await deleteBudget(ctx.db, ctx.user.id, input.id, ctx.now, input.expectedUpdatedAt),
      ),
    ),
  /** «Annulla» after a delete (D8). */
  restore: userProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await restoreBudget(ctx.db, ctx.user.id, input.id, ctx.now)),
    ),
});
