import { z } from 'zod';
import {
  type AccountActions,
  accountActions,
  accountCounts,
  accountFacts,
  accountRows,
  deleteConfirmation,
} from '../../../../features/admin/accountsView';
import { initials } from '../../../../ui/initials';
import {
  deleteAccount,
  promoteAccount,
  restoreAccount,
  revokeAccount,
} from '../../../admin/accounts';
import { adminScope } from '../../../admin/scope';
import { ADMIN_ROLE, accountDetail, accountDetails } from '../../../auth/admin';
import type { ServerDatabase } from '../../../db/types';
import { getStore } from '../../../storage';
import { adminProcedure, router } from '../../init';
import { unwrapWrite } from '../../writeFailed';

const idInput = z.object({ id: z.string().min(1).max(100) });

/** M11: the facts of the mockup, in its order. «Stato» is the chip of the card instead. */
const FACT_ORDER = ['email', 'created', 'lastSignIn', 'passkeys', 'syncedRows', 'role'] as const;

/** A refusal as the `TRPCError` that `unwrapWrite` throws: `self` is BAD_REQUEST, `conflict` CONFLICT. */
function refuse(reason: 'self' | 'conflict' | 'notFound'): never {
  return unwrapWrite({ ok: false, error: reason } as const);
}

/**
 * M10: the server decides again what the detail offers, from the stored row, with the rule that shows the buttons.
 * A click on a button that the page should not have shown (a stale page, a hand-made request) is refused.
 */
async function requireAction(
  db: ServerDatabase,
  actorId: string,
  id: string,
  action: Exclude<keyof AccountActions, 'self'>,
): Promise<void> {
  const detail = await accountDetail(db, id);
  if (detail === null) refuse('notFound');
  const actions = accountActions(actorId, detail);
  if (actions.self) refuse('self');
  if (!actions[action]) refuse('conflict');
}

/**
 * Admin → Account (§17.1.7, redesign 3.6d). Every procedure is an `adminProcedure`: the role is read again on each
 * call. The sentences are resolved here (M1).
 */
export const adminAccountsRouter = router({
  list: adminProcedure.query(async ({ ctx }) => {
    const [accounts, { t, say }] = await Promise.all([accountDetails(ctx.db), adminScope(ctx)]);
    const counts = accountCounts(accounts);
    return {
      total: counts.total,
      revoked: counts.revoked,
      rows: accountRows(accounts).map((row, index) => ({
        id: row.id,
        initials: row.initials,
        name: row.name,
        // The mockup's line: «email · ultimo accesso 12 nov».
        subtitle: `${row.email ?? t('admin.noEmail')} · ${say(row.lastSignIn, 'short')}`,
        admin: accounts[index]?.role === ADMIN_ROLE,
        revoked: row.revoked,
        // «tu» on one's own row (mockup).
        self: row.id === ctx.user.id,
      })),
    };
  }),

  detail: adminProcedure.input(idInput).query(async ({ ctx, input }) => {
    const account = await accountDetail(ctx.db, input.id);
    if (account === null) return null;
    const { t, say } = await adminScope(ctx);
    const facts = accountFacts(account);
    const confirm = deleteConfirmation(account);
    const [row] = accountRows([account]);
    return {
      id: account.id,
      name: account.displayName,
      initials: initials(account.displayName),
      email: row?.email ?? null,
      admin: account.role === ADMIN_ROLE,
      revoked: account.revoked,
      syncedRows: account.syncedRows,
      facts: FACT_ORDER.flatMap((id) => {
        const fact = facts.find((entry) => entry.id === id);
        return fact === undefined ? [] : [{ id, label: t(fact.labelKey), value: say(fact.value) }];
      }),
      actions: accountActions(ctx.user.id, account),
      // M13: the page already shows this text; the server checks the typed one again.
      deleteConfirmation: { label: t(confirm.labelKey), expected: confirm.expected },
    };
  }),

  promote: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    await requireAction(ctx.db, ctx.user.id, input.id, 'promote');
    return unwrapWrite(await promoteAccount(ctx.db, ctx.user.id, input.id));
  }),

  revoke: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    await requireAction(ctx.db, ctx.user.id, input.id, 'revoke');
    return unwrapWrite(await revokeAccount(ctx.db, ctx.user.id, input.id, ctx.now));
  }),

  restore: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    await requireAction(ctx.db, ctx.user.id, input.id, 'restore');
    return unwrapWrite(await restoreAccount(ctx.db, ctx.user.id, input.id));
  }),

  delete: adminProcedure
    .input(idInput.extend({ confirmation: z.string().max(400) }))
    .mutation(async ({ ctx, input }) => {
      await requireAction(ctx.db, ctx.user.id, input.id, 'delete');
      return unwrapWrite(
        await deleteAccount(ctx.db, await getStore(), ctx.user.id, {
          id: input.id,
          confirmation: input.confirmation,
        }),
      );
    }),
});
