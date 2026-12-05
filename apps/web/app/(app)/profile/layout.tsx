import { catalogs } from '@saldo/i18n';
import type { ReactNode } from 'react';
import { profileMessages } from '../../../src/i18n/profileMessages';
import { userI18n } from '../../../src/i18n/server';
import { requireWebUser } from '../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { ProfileFrame } from '../../../src/ui/profile/ProfileFrame';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo (redesign 3.6): the frame and the page. It does not send an account that never onboarded to
 * `/onboarding`: an admin of such an account still administers the instance (§17.1.7).
 */
export default async function ProfileLayout({ children }: { children: ReactNode }) {
  const user = await requireWebUser();
  const { locale } = await userI18n(user.id);
  prefetch(trpc.profile.menu.queryOptions());
  return (
    <HydrateClient>
      <ProfileFrame messages={profileMessages(catalogs[locale])}>{children}</ProfileFrame>
    </HydrateClient>
  );
}
