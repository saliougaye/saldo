import { catalogs } from '@saldo/i18n';
import { profileMessages } from '../../../../src/i18n/profileMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebUser } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { AccountView } from './AccountView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Account (§17.1.4, redesign 3.6): a tRPC island. `?edit=name|email` opens an editor in place. Like the
 * frame, it does not send an account that never onboarded to `/onboarding`: the name and the address are the
 * account's, not its finance data.
 */
export default async function ProfileAccountPage() {
  const user = await requireWebUser();
  const { locale } = await userI18n(user.id);
  prefetch(trpc.profile.account.get.queryOptions());
  return (
    <HydrateClient>
      <AccountView messages={profileMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
