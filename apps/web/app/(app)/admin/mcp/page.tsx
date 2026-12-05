import { catalogs } from '@saldo/i18n';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { McpView } from './McpView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Admin → MCP (§17.4.3, redesign 3.6d): the switch, the numbers and what to give a client. */
export default async function AdminMcpPage() {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.mcp.get.queryOptions());
  return (
    <HydrateClient>
      <McpView messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
