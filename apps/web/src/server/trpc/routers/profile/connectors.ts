import { plural } from '@saldo/i18n/translate';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { instantFormatter } from '../../../../features/admin/resolveMessage';
import {
  claudeCodeCommand,
  connectorRows,
  connectorsNotice,
  LAST_USED_KEYS,
  mcpEndpoint,
  mcpRemoteCommand,
  PROTECTED_RESOURCE_PATH,
} from '../../../../features/connectors/connectorsView';
import { isAdmin } from '../../../auth/admin';
import { env } from '../../../env';
import { log, shortId } from '../../../log';
import { listConnectors, revokeConnector } from '../../../mcp/connectors';
import { mcpSetting } from '../../../settings/serverSettings';
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';
import { WriteFailed } from '../../writeFailed';

/**
 * Profilo → Connettori (§17.4.3, redesign 3.6, B11): «Collega» (or the notice while MCP is off) and the authorized
 * clients, each with its facts and «Revoca». The facts are sentences made here: the island cannot import the
 * formatters of `@saldo/i18n`'s root.
 */
export const connectorsRouter = router({
  list: userProcedure.query(async ({ ctx }) => {
    const [{ t, locale }, { timeZone }, connectors, admin, mcp] = await Promise.all([
      financeScope(ctx, undefined),
      ctx.today(),
      listConnectors(ctx.user.id),
      isAdmin(ctx.db, ctx.user.id),
      mcpSetting(ctx.db),
    ]);
    const { publicUrl } = env();
    const endpoint = mcpEndpoint(publicUrl);
    const short = instantFormatter({ timeZone, locale, now: ctx.now, style: 'short' });
    const long = instantFormatter({ timeZone, locale, now: ctx.now, style: 'long' });
    return {
      notice: connectorsNotice({ enabled: mcp.value, lockedByEnv: mcp.source === 'env', admin }),
      endpoint,
      claudeCode: claudeCodeCommand(endpoint),
      mcpRemote: mcpRemoteCommand(endpoint),
      discoveryUrl: `${publicUrl}${PROTECTED_RESOURCE_PATH}`,
      rows: connectorRows(connectors, ctx.now, timeZone).map((row) => ({
        clientId: row.clientId,
        name: row.name,
        initial: row.initial,
        host: row.redirectHost,
        scopes:
          row.scopes.length === 2
            ? t('web.connectors.scopeReadWrite')
            : row.scopes
                .map((scope) =>
                  t(scope === 'read' ? 'web.connectors.scopeRead' : 'web.connectors.scopeWrite'),
                )
                .join(' · '),
        facts: [
          t('web.connectors.authorizedOn', { date: short(row.authorizedIso) }),
          row.lastUsed.kind === 'on'
            ? t('web.connectors.usedOn', { date: short(row.lastUsed.iso) })
            : t(LAST_USED_KEYS.row[row.lastUsed.kind]),
          plural(t, locale, 'web.connectors.calls', row.calls, { date: long(row.authorizedIso) }),
        ].join(' · '),
      })),
    };
  }),
  /** The consent of the session user only: `revokeConnector` scopes by the user id (§17.4.1). */
  revoke: userProcedure
    .input(z.object({ clientId: z.string().min(1).max(255) }))
    .mutation(async ({ ctx, input }) => {
      try {
        await revokeConnector(ctx.user.id, input.clientId);
      } catch (error) {
        log('mcp', 'revoking a connector failed', {
          user: shortId(ctx.user.id),
          error: error instanceof Error ? error.name : 'unknown',
        });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'failed',
          cause: new WriteFailed('failed'),
        });
      }
      return { ok: true as const };
    }),
});
