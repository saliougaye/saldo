import { importMatchCandidates } from '@saldo/core';
import { readUserData } from '../../../userData/read';
import { applyImport, importInputSchema, previewImport } from '../../../write/import';
import { router, userProcedure } from '../../init';
import { unwrapWrite } from '../../writeFailed';

/**
 * Profilo → Dati → Importa (redesign 3.6e, A15). The server never takes a plan from the client (D19): `preview` and
 * `apply` read the file again and plan with the session user's own rows (A8).
 *
 * `preview` is a mutation (E1): a query would put the file (up to 2 MB) in the URL and in the query key.
 */
export const profileImportRouter = router({
  /** The accounts of the default-account chips: live, not pockets. No input (E12). */
  start: userProcedure.query(async ({ ctx }) => {
    const data = await readUserData(ctx.db, ctx.user.id);
    return { accounts: importMatchCandidates(data).accounts };
  }),
  preview: userProcedure
    .input(importInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await previewImport(ctx.db, ctx.user.id, input)),
    ),
  /** «Importa». `apply` is a reserved word of a tRPC router. */
  confirm: userProcedure
    .input(importInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await applyImport(ctx.db, ctx.user.id, input, ctx.now)),
    ),
});
