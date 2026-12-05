import { catalogs } from '@saldo/i18n';
import { budgetMessages } from '../../../../src/i18n/budgetMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { BudgetsView } from './BudgetsView';
import { formInput, stateOf } from './budgetsUrlState';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Budget (§5.8, §17.1.7, redesign 3.5): a tRPC island. `?new` opens «Nuovo budget» in place of the
 * list, `?new&category=&amount=` a suggestion, `?b={id}` one budget. A budget has no read-only detail here (its
 * chart stays on the phone), so a row opens its form.
 */
export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const frame = await readFrame(searchParams);
  const { locale, currency, params } = frame;
  prefetch(trpc.budgets.list.queryOptions());
  // The island reads the URL with the same function: the server starts the query of the form it will mount.
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined) search.set(name, value);
  }
  const state = stateOf(search);
  if (state.kind !== 'list') prefetch(trpc.budgets.form.queryOptions(formInput(state)));
  return (
    <HydrateClient>
      <BudgetsView
        locale={locale}
        currency={currency}
        messages={budgetMessages(catalogs[locale])}
      />
    </HydrateClient>
  );
}
