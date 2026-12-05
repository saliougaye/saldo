import { catalogs } from '@saldo/i18n';
import { tagMessages } from '../../../../src/i18n/tagMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { TagsView } from './TagsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Tag (§5.10, redesign 3.6): a tRPC island. `?new` opens «Nuovo tag» in place of the list, `?tag={id}`
 * one tag (C14).
 */
export default async function TagsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await readFrame(searchParams);
  prefetch(trpc.profile.tags.list.queryOptions());
  return (
    <HydrateClient>
      <TagsView locale={locale} messages={tagMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
