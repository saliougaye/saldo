import { catalogs } from '@saldo/i18n';
import { importMessages } from '../../../../src/i18n/importMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { ImportView } from './ImportView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Dati → Importa (redesign 3.6e, A15): a tRPC island in the Profile frame. The file lives in the page
 * memory (E6): no URL state, so the prefetch is the island's one query, with no input.
 */
export default async function ImportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, currency } = await readFrame(searchParams);
  prefetch(trpc.profile.import.start.queryOptions());
  return (
    <HydrateClient>
      <ImportView locale={locale} currency={currency} messages={importMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
