import { categoryListView } from '@saldo/core';
import { z } from 'zod';
import {
  archiveCategoryInputSchema,
  archiveCategoryUndoSchema,
  archiveCategoryWithUndo,
  categoryFormInputSchema,
  reorderCategory,
  reorderCategoryInputSchema,
  restoreCategory,
  saveCategoryForm,
  undoArchiveCategory,
} from '../../../write/categories';
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';
import { signUndo, undoIsGenuine } from '../../undoToken';
import { unwrapWrite } from '../../writeFailed';

const version = z.string().min(1).max(100).optional();

/**
 * Profilo → Categorie (§5.11, redesign 3.6): one list query, the form save, the arrows, «Archivia» with its signed
 * «Annulla» (D4), «Ripristina». Every write is scoped to the session user by the write function.
 */
export const profileCategoriesRouter = router({
  /** The two cards, and every live row (archived included) for the form, the targets and the archived list. */
  list: userProcedure.query(async ({ ctx }) => {
    const { data, currency } = await financeScope(ctx, undefined);
    return {
      currency,
      view: categoryListView({
        categories: data.categories,
        transactions: data.transactions,
        recurrences: data.recurrences,
        budgets: data.budgets,
      }),
      categories: data.categories,
    };
  }),
  save: userProcedure
    .input(categoryFormInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveCategoryForm(ctx.db, ctx.user.id, input, ctx.now)),
    ),
  reorder: userProcedure
    .input(reorderCategoryInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await reorderCategory(ctx.db, ctx.user.id, input, ctx.now)),
    ),
  archive: userProcedure.input(archiveCategoryInputSchema).mutation(async ({ ctx, input }) => {
    const result = unwrapWrite(await archiveCategoryWithUndo(ctx.db, ctx.user.id, input, ctx.now));
    return {
      moved: result.moved,
      undo: result.undo === null ? null : signUndo('category-archive', ctx.user.id, result.undo),
    };
  }),
  undoArchive: userProcedure
    .input(z.object({ undo: archiveCategoryUndoSchema, signature: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        undoIsGenuine('category-archive', ctx.user.id, input)
          ? await undoArchiveCategory(ctx.db, ctx.user.id, input.undo, ctx.now)
          : { ok: false as const, error: 'conflict' as const },
      ),
    ),
  restore: userProcedure
    .input(z.object({ id: z.string().min(1).max(100), expectedUpdatedAt: version }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await restoreCategory(ctx.db, ctx.user.id, input.id, ctx.now, input.expectedUpdatedAt),
      ),
    ),
});
