import { z } from 'zod';
import { activeInviteCount, inviteRows } from '../../../../features/admin/invitesView';
import { INVITE_TTL_CHOICES, mintInvite, revokeInviteById } from '../../../admin/invites';
import { adminScope } from '../../../admin/scope';
import {
  DEFAULT_INVITE_TTL_DAYS,
  listInvites,
  MAX_INVITE_LABEL_LENGTH,
} from '../../../auth/invites';
import { env } from '../../../env';
import { adminProcedure, router } from '../../init';
import { unwrapWrite } from '../../writeFailed';

/**
 * Admin → Inviti (§17.1.7, redesign 3.6d). The database keeps the hash of a code, never the code: `listInvites`
 * does not select it. The code exists in the answer of `mint` and nowhere else (D18): the client keeps it in the
 * mutation state, never in a query.
 */
export const adminInvitesRouter = router({
  list: adminProcedure.query(async ({ ctx }) => {
    const [all, { t, say }] = await Promise.all([listInvites(ctx.db, ctx.now), adminScope(ctx)]);
    return {
      active: activeInviteCount(all),
      rows: inviteRows(all).map((row) => ({
        id: row.id,
        label: row.label ?? t('admin.invites.noLabel'),
        status: row.status,
        statusLabel: t(row.statusKey),
        muted: row.muted,
        subtitle: say(row.subtitle, 'short'),
      })),
      // The client has no copy of the server's limits (D11).
      form: {
        maxLabelLength: MAX_INVITE_LABEL_LENGTH,
        ttlDays: [...INVITE_TTL_CHOICES],
        defaultTtlDays: DEFAULT_INVITE_TTL_DAYS,
      },
    };
  }),

  /** `mintInvite` checks the input again with its own schema: an expiry it does not offer is `invalid`. */
  mint: adminProcedure
    .input(z.object({ label: z.string().max(1_000).optional(), ttlDays: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const minted = unwrapWrite(
        await mintInvite(ctx.db, ctx.user.id, input, ctx.now, env().publicUrl),
      );
      const { formatDate } = await adminScope(ctx);
      return {
        code: minted.code,
        link: minted.link,
        qr: minted.qr,
        expiresOn: formatDate.long(minted.expiresAt),
      };
    }),

  revoke: adminProcedure
    .input(z.object({ id: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await revokeInviteById(ctx.db, input.id, ctx.now)),
    ),
});
