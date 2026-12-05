import { catalogs } from '@saldo/i18n';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { InvitesView } from './InvitesView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin → Inviti (§17.1.7, redesign 3.6d): a tRPC island. `?new` opens «Nuovo invito» in place, with «‹ Inviti».
 * The list and the form read the same query (`admin.invites.list`), so the page prefetches it for both states. The
 * code is never in this page's answer: it exists only in the answer of the mint (D18).
 */
export default async function AdminInvitesPage() {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.invites.list.queryOptions());
  return (
    <HydrateClient>
      <InvitesView locale={locale} messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
