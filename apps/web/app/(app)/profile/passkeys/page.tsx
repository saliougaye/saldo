import { catalogs } from '@saldo/i18n';
import { profileMessages } from '../../../../src/i18n/profileMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebUser } from '../../../../src/server/auth/currentUser';
import { isSyntheticEmail } from '../../../../src/server/auth/email';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { PasskeysView } from './PasskeysView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Passkey (§17.1.4, redesign 3.6): a tRPC island. `?recovered` is where a magic link lands (0.3f-3). The
 * page reads the session itself, not `readFrame`, so an account that never onboarded is not sent to
 * `/onboarding` and sees the alert.
 */
export default async function PasskeysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireWebUser();
  const { locale } = await userI18n(user.id);
  const recovered = (await searchParams).recovered !== undefined;
  prefetch(trpc.profile.passkeys.list.queryOptions());
  return (
    <HydrateClient>
      <PasskeysView
        messages={profileMessages(catalogs[locale])}
        recoveredEmail={recovered && !isSyntheticEmail(user.email) ? user.email : null}
      />
    </HydrateClient>
  );
}
