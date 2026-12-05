// apps/web/src/server/trpc/routers/accounts.ts
import { goalRestoreSnapshot } from '@saldo/core';
import { z } from 'zod';
import {
  archiveSection,
  detailSection,
  formSection,
  goalFormSection,
  goalSection,
  overviewSection,
  trendSection,
} from '../../../features/accounts/accountsSections';
import { loadRow } from '../../userData/row';
import {
  accountInputSchema,
  archiveAccount,
  restoreAccount,
  saveAccount,
} from '../../write/accounts';
import {
  closeGoal,
  closeGoalUndoSchema,
  goalInputSchema,
  goalRestoreSnapshotSchema,
  restoreGoal,
  saveGoal,
  undoCloseGoal,
  undoGoalRestore,
} from '../../write/goals';
import { postedVersion } from '../../write/writeChanges';
import { closeToken, closeTokenIsGenuine } from '../closeToken';
import { router, userProcedure } from '../init';
import { financeScope } from '../scope';
import { invalidInput, unwrapWrite } from '../writeFailed';

const idInput = z.object({ id: z.string().min(1) });
const versionedInput = idInput.extend({ expectedUpdatedAt: z.string().min(1).optional() });

/** A link's value: anything that is not a short string is dropped, and the form still opens. */
const lenient = (max: number) => z.string().max(max).optional().catch(undefined);

/** One procedure for each section of Conti that loads alone (tRPC spec §04), and the writes of 3.4. */
export const accountsRouter = router({
  overview: userProcedure.query(async ({ ctx }) =>
    overviewSection(await financeScope(ctx, undefined)),
  ),
  /** A live or an archived account. Null for a missing id, a pocket, or the id of another user's row. */
  detail: userProcedure
    .input(idInput)
    .query(async ({ ctx, input }) => detailSection(await financeScope(ctx, undefined), input.id)),
  /** «Ultimi 8 mesi» of an account. */
  trend: userProcedure
    .input(idInput)
    .query(async ({ ctx, input }) => trendSection(await financeScope(ctx, undefined), input.id)),
  /** The card of an open goal. */
  goal: userProcedure
    .input(idInput)
    .query(async ({ ctx, input }) => goalSection(await financeScope(ctx, undefined), input.id)),
  /** «Archivio»: the archived accounts and the closed goals. */
  archive: userProcedure.query(async ({ ctx }) =>
    archiveSection(await financeScope(ctx, undefined)),
  ),
  /** «Nuovo conto» (`id: null`) and «Modifica conto». Null for a missing id. The type step is client state. */
  form: userProcedure
    .input(z.object({ id: z.string().min(1).nullable() }))
    .query(async ({ ctx, input }) => formSection(await financeScope(ctx, undefined), input.id)),
  /** «Nuovo obiettivo» (`id: null`, with a preset of the link) and «Modifica obiettivo». Null for a missing id. */
  goalForm: userProcedure
    .input(z.object({ id: z.string().min(1).nullable(), preset: lenient(20) }))
    .query(async ({ ctx, input }) =>
      goalFormSection(await financeScope(ctx, undefined), input.id, input.preset),
    ),

  /** «Crea» / «Salva» of the account form (§6.22 v2). */
  save: userProcedure.input(accountInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveAccount(ctx.db, ctx.user.id, input, ctx.now);
    // The form checks `accountFormMissing` before it sends: a missing field here is a broken client.
    if (!result.ok && 'missing' in result) throw invalidInput();
    return unwrapWrite(result);
  }),
  /** «Crea» / «Salva» of the goal form (§6.37 v2). An edit keeps the goal's account (D4). */
  saveGoal: userProcedure.input(goalInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveGoal(ctx.db, ctx.user.id, input, ctx.now);
    if (!result.ok && 'missing' in result) throw invalidInput();
    return unwrapWrite(result);
  }),

  archiveAccount: userProcedure
    .input(versionedInput)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await archiveAccount(
          ctx.db,
          ctx.user.id,
          input.id,
          ctx.now,
          postedVersion(input.expectedUpdatedAt),
        ),
      ),
    ),
  /** «Ripristina conto», and «Annulla» after an archive. */
  restoreAccount: userProcedure
    .input(idInput)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await restoreAccount(ctx.db, ctx.user.id, input.id, ctx.now)),
    ),
  /**
   * «Ripristina obiettivo». `undo` is what «Annulla» sends back to `undoGoalRestore`: the fields before the restore,
   * and the version the restore wrote. Null when there is nothing to send back.
   */
  restoreGoal: userProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    // The data before the write: the closed goal that the snapshot needs.
    const data = await ctx.userData();
    const pocket = data.accounts.find((row) => row.id === input.id);
    const result = unwrapWrite(await restoreGoal(ctx.db, ctx.user.id, input.id, ctx.now));
    // `restoreGoal` refuses an id that is not a closed goal: here `pocket` is the user's closed goal.
    const snapshot = pocket === undefined ? null : goalRestoreSnapshot(pocket);
    // The version the restore stamped: «Annulla» applies on top of it only.
    const after = await loadRow(ctx.db, ctx.user.id, 'account', input.id);
    return {
      ...result,
      undo:
        snapshot === null || snapshot.archivedAt === null || after.status !== 'found'
          ? null
          : {
              expectedUpdatedAt: after.row.updatedAt,
              snapshot: { ...snapshot, archivedAt: snapshot.archivedAt },
            },
    };
  }),
  undoGoalRestore: userProcedure
    .input(
      idInput.extend({
        expectedUpdatedAt: z.string().min(1).max(64),
        snapshot: goalRestoreSnapshotSchema,
      }),
    )
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await undoGoalRestore(
          ctx.db,
          ctx.user.id,
          input.id,
          input.snapshot,
          input.expectedUpdatedAt,
          ctx.now,
        ),
      ),
    ),
  /** «Tornano liberi» and the close of an empty goal. `undo` is what «Annulla» sends back (D7). */
  closeGoal: userProcedure.input(versionedInput).mutation(async ({ ctx, input }) => {
    const result = unwrapWrite(
      await closeGoal(
        ctx.db,
        ctx.user.id,
        input.id,
        ctx.now,
        postedVersion(input.expectedUpdatedAt),
      ),
    );
    return { ok: true as const, undo: await closeToken(ctx, result.undo) };
  }),
  /** «Annulla» after a close (D7). A token that the server did not sign for this user is `conflict`. */
  undoCloseGoal: userProcedure
    .input(
      z.object({
        undo: closeGoalUndoSchema,
        expectedUpdatedAt: z.string().min(1).max(100),
        signature: z.string().min(1).max(100),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        closeTokenIsGenuine(ctx.user.id, input)
          ? await undoCloseGoal(ctx.db, ctx.user.id, input.undo, input.expectedUpdatedAt, ctx.now)
          : { ok: false as const, error: 'conflict' as const },
      ),
    ),
});
