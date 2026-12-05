import { catalogs } from '@saldo/i18n';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { SettingsView } from './SettingsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin → Impostazioni (§17.1.8, redesign 3.6d): three cards on one page, no panels. `?edit=smtp` shows the mail
 * card alone (the setup wizard links there); another `?edit=` value is ignored. The query is the same in both
 * states. The SMTP password never reaches this page: the query gives only whether there is one.
 */
export default async function AdminSettingsPage() {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.settings.get.queryOptions());
  return (
    <HydrateClient>
      <SettingsView messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
