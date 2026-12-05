import { catalogs } from '@saldo/i18n';
import { accountsCodec, searchOf } from '../../../../src/features/admin/adminUrl';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { AccountsView } from './AccountsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin → Account (§17.1.7, redesign 3.6d): a tRPC island. `?u=<id>` opens that account in place, with «‹ Account».
 * The guard runs here and in every admin procedure (M17: no `readFrame`, an admin who never onboarded still
 * administers).
 */
export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [admin, params] = await Promise.all([requireWebAdmin(), searchParams]);
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.accounts.list.queryOptions());
  // The island reads the URL with the same codec: the server starts the query that it will mount (React #419).
  const state = accountsCodec.read(searchOf(params));
  if (state.kind === 'detail') prefetch(trpc.admin.accounts.detail.queryOptions({ id: state.id }));
  return (
    <HydrateClient>
      <AccountsView locale={locale} messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
