import { plural } from '@saldo/i18n/translate';
import { z } from 'zod';
import { insecurePublicUrl, lockedVariable, offWarning } from '../../../../features/admin/mcpView';
import {
  AUTHORIZATION_SERVER_PATH,
  mcpEndpoint,
  PROTECTED_RESOURCE_PATH,
} from '../../../../features/connectors/connectorsView';
import { adminScope } from '../../../admin/scope';
import { env } from '../../../env';
import { mcpAdminStats } from '../../../mcp/connectors';
import { readServerSettings } from '../../../settings/serverSettings';
import { saveMcpEnabled } from '../../../settings/write';
import { adminProcedure, router } from '../../init';
import { unwrapWrite } from '../../writeFailed';

/**
 * Admin → MCP (§17.4.3, redesign 3.6d): the switch, three aggregate numbers (no client names, no user's detail) and
 * what to give a client. `MCP_ENABLED` locks the switch; `saveMcpEnabled` decides it again (`locked`).
 * `mcpAdminStats` reads `getDb()` (M7).
 */
export const adminMcpRouter = router({
  get: adminProcedure.query(async ({ ctx }) => {
    const [server, stats, { t, locale }] = await Promise.all([
      readServerSettings(ctx.db),
      mcpAdminStats(ctx.now),
      adminScope(ctx),
    ]);
    const lock = lockedVariable(server.mcpEnabled);
    const warning = offWarning(stats);
    const { publicUrl } = env();
    return {
      enabled: server.mcpEnabled.value,
      locked: lock === null ? null : t('admin.mcp.locked', { variable: lock }),
      stats,
      offBody:
        warning.kind === 'none'
          ? t('admin.mcp.offNone')
          : plural(t, locale, 'admin.mcp.offBody', warning.users, {
              connectors: plural(t, locale, 'admin.mcp.connectors', warning.connectors),
            }),
      endpoint: mcpEndpoint(publicUrl),
      paths: [PROTECTED_RESOURCE_PATH, AUTHORIZATION_SERVER_PATH],
      insecure: insecurePublicUrl(publicUrl) ? t('admin.mcp.httpBody', { url: publicUrl }) : null,
    };
  }),

  save: adminProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveMcpEnabled(ctx.db, ctx.user.id, input.enabled, ctx.now)),
    ),
});
