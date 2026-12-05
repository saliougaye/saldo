import { readSettings } from '@saldo/core';
import { formatDayMonth, localDateOf, wallClock } from '@saldo/i18n';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { canDeletePasskey, passkeyRows } from '../../../../features/passkeys/list';
import { auth } from '../../../auth/auth';
import { listPasskeysForUser } from '../../../auth/passkeys';
import { env } from '../../../env';
import { log } from '../../../log';
import { resolveTimeZone } from '../../../userData/today';
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';
import { WriteFailed } from '../../writeFailed';

/** Saldo's own label: the authenticator's name does not change (§17.1.7). */
const MAX_NAME_LENGTH = 60;

const refused = (reason: 'last_one' | 'failed') =>
  new TRPCError({ code: 'BAD_REQUEST', message: reason, cause: new WriteFailed(reason) });

/**
 * Profilo → Passkey (§17.1.4, §17.1.7, redesign 3.6): the list, a rename and a delete, never the last one. The
 * rows come newest first; «in uso ora» is this browser's fact, so the island marks it.
 */
export const passkeysRouter = router({
  list: userProcedure.query(async ({ ctx }) => {
    const { t, locale, data } = await financeScope(ctx, undefined);
    const timeZone = resolveTimeZone(readSettings(data.settings).timeZone, env().defaultTimeZone);
    /** The day the passkey was added, in the user's own zone (§17.1.5), not the server's. */
    const addedOn = (iso: string | null): string | null => {
      if (iso === null) return null;
      const clock = wallClock(timeZone, new Date(iso));
      if (clock === null) return null;
      return t('web.passkeys.addedOn', { date: formatDayMonth(localDateOf(clock), locale) });
    };
    const rows = passkeyRows(await listPasskeysForUser(ctx.db, ctx.user.id), null);
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      credentialId: row.credentialId,
      aaguid: row.aaguid,
      backedUp: row.backedUp,
      createdAt: row.createdAt,
      addedOn: addedOn(row.createdAt),
    }));
  }),
  rename: userProcedure
    .input(z.object({ id: z.string().min(1).max(200), name: z.string().trim().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      try {
        // The endpoint checks that the passkey belongs to the session, so an id of another user is refused there.
        await auth().api.updatePasskey({
          body: { id: input.id, name: input.name.slice(0, MAX_NAME_LENGTH) },
          headers: ctx.headers,
        });
      } catch (error) {
        log('auth', 'renaming a passkey failed', { user: ctx.user.id, error: String(error) });
        throw refused('failed');
      }
      return { ok: true as const };
    }),
  delete: userProcedure
    .input(z.object({ id: z.string().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const existing = await listPasskeysForUser(ctx.db, ctx.user.id);
      // The promise of §17.1.7: never the last one. A disabled button is only a courtesy.
      if (!canDeletePasskey(existing.length)) throw refused('last_one');
      try {
        await auth().api.deletePasskey({ body: { id: input.id }, headers: ctx.headers });
      } catch (error) {
        log('auth', 'deleting a passkey failed', { user: ctx.user.id, error: String(error) });
        throw refused('failed');
      }
      return { ok: true as const };
    }),
});
