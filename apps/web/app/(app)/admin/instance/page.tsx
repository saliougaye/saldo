import { catalogs } from '@saldo/i18n';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { InstanceView } from './InstanceView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Admin → Istanza (§17.1.7, redesign 3.6d): what the server is, read from the environment and the build. */
export default async function AdminInstancePage() {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.instance.get.queryOptions());
  return (
    <HydrateClient>
      <InstanceView messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
