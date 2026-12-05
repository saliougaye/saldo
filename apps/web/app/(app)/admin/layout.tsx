import { catalogs } from '@saldo/i18n';
import type { ReactNode } from 'react';
import { profileMessages } from '../../../src/i18n/profileMessages';
import { userI18n } from '../../../src/i18n/server';
import { requireWebAdmin } from '../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { ProfileFrame } from '../../../src/ui/profile/ProfileFrame';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin keeps its routes and takes Profilo's frame (D13). The guard is here, before anything streams, and in every
 * admin page, Server Action and procedure: a layout does not run for an action or for a request to `/api/trpc`.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.profile.menu.queryOptions());
  return (
    <HydrateClient>
      <ProfileFrame messages={profileMessages(catalogs[locale])}>{children}</ProfileFrame>
    </HydrateClient>
  );
}
