import { catalogs } from '@saldo/i18n';
import { categoryMessages } from '../../../../src/i18n/categoryMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { CategoriesView } from './CategoriesView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Categorie (§5.11, redesign 3.6): a tRPC island. `?new=expense|income` opens «Nuova categoria» in place
 * of the list, `?c={id}` one category, `?archived` the archived categories (C13, C14). Every state reads the one
 * list query, so the page prefetches only that one.
 */
export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await readFrame(searchParams);
  prefetch(trpc.profile.categories.list.queryOptions());
  return (
    <HydrateClient>
      <CategoriesView locale={locale} messages={categoryMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
