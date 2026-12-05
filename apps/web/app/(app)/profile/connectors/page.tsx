import { catalogs } from '@saldo/i18n';
import { profileMessages } from '../../../../src/i18n/profileMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { ConnectorsView } from './ConnectorsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Profilo › Connettori (§17.4.3, redesign 3.6): a tRPC island. `?connector=` went with the side panel (B11). */
export default async function ConnectorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await readFrame(searchParams);
  prefetch(trpc.profile.connectors.list.queryOptions());
  return (
    <HydrateClient>
      <ConnectorsView messages={profileMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
