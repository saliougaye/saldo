import { catalogs } from '@saldo/i18n';
import { recurrencesUrl } from '../../../../src/features/recurrences/recurrencesUrl';
import { recurrenceMessages } from '../../../../src/i18n/recurrenceMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { RecurrencesView } from './RecurrencesView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Ricorrenti (§6.33, redesign 3.6, A16): a tRPC island. `?r={id}` opens «Modifica ricorrenza» in place of
 * the list. The island reads the URL with the same codec: the server starts the query of the form it will mount.
 */
export default async function RecurrencesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, params } = await readFrame(searchParams);
  prefetch(trpc.profile.recurrences.list.queryOptions());
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined) search.set(name, value);
  }
  const state = recurrencesUrl.stateOf(search);
  if (state.kind === 'edit') prefetch(trpc.profile.recurrences.form.queryOptions({ id: state.id }));
  return (
    <HydrateClient>
      <RecurrencesView locale={locale} messages={recurrenceMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
