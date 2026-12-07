import { tagSpendListView } from '@saldo/core';
import { z } from 'zod';
import {
  deleteTagUndoSchema,
  deleteTagWithUndo,
  mergeTagsInputSchema,
  mergeTagsUndoSchema,
  mergeTagsWithUndo,
  newTag,
  renameTag,
  renameTagInputSchema,
  undoDeleteTag,
  undoMergeTags,
} from '../../../write/tags';
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';
import { signUndo, undoIsGenuine } from '../../undoToken';
import { unwrapWrite } from '../../writeFailed';

const signature = z.string().min(1).max(100);
const refused = { ok: false as const, error: 'conflict' as const };

/** Profilo → Tag (§5.10, redesign 3.6): the list, create, rename, merge and delete with signed «Annulla» (D4). */
export const profileTagsRouter = router({
  /** The live tags, the most used first (D10: uses over all dates), with what each spent up to today (G18). */
  list: userProcedure.query(async ({ ctx }) => {
    const { data, today, currency } = await financeScope(ctx, undefined);
    return { currency, rows: tagSpendListView(data.tags, data.transactions, today) };
  }),
  create: userProcedure
    .input(z.object({ name: z.string().trim().min(1).max(40) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await newTag(ctx.db, ctx.user.id, input.name, ctx.now)),
    ),
  rename: userProcedure
    .input(renameTagInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await renameTag(ctx.db, ctx.user.id, input, ctx.now)),
    ),
  merge: userProcedure.input(mergeTagsInputSchema).mutation(async ({ ctx, input }) => {
    const result = unwrapWrite(await mergeTagsWithUndo(ctx.db, ctx.user.id, input, ctx.now));
    return { undo: signUndo('tag-merge', ctx.user.id, result.undo) };
  }),
  delete: userProcedure
    .input(
      z.object({
        id: z.string().min(1).max(100),
        expectedUpdatedAt: z.string().min(1).max(100).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const result = unwrapWrite(
        await deleteTagWithUndo(ctx.db, ctx.user.id, input.id, ctx.now, input.expectedUpdatedAt),
      );
      return { undo: signUndo('tag-delete', ctx.user.id, result.undo) };
    }),
  undoMerge: userProcedure
    .input(z.object({ undo: mergeTagsUndoSchema, signature }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        undoIsGenuine('tag-merge', ctx.user.id, input)
          ? await undoMergeTags(ctx.db, ctx.user.id, input.undo, ctx.now)
          : refused,
      ),
    ),
  undoDelete: userProcedure
    .input(z.object({ undo: deleteTagUndoSchema, signature }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        undoIsGenuine('tag-delete', ctx.user.id, input)
          ? await undoDeleteTag(ctx.db, ctx.user.id, input.undo, ctx.now)
          : refused,
      ),
    ),
});
