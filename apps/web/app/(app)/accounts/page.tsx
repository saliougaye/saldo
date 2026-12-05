// apps/web/app/(app)/accounts/page.tsx
import { getCurrency } from '@saldo/core';
import { catalogs } from '@saldo/i18n';
import { accountMessages } from '../../../src/i18n/accountMessages';
import { readFrame } from '../../../src/server/page/frame';
import { getQueryClient, HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { AccountsView } from './AccountsView';
import { accountTxInput, goalSpendInput, stateOf } from './accountsUrlState';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Conti (docs/redesign.md 3.4): the server draws the frame and starts the queries of what the URL names; the
 * island shows the data, one section at a time (tRPC spec §04). `?a=` selects an account, `?g=` a goal; `?new`,
 * `?newGoal`, `&edit`, `&tx` and `&spend` open a form in the right card (redesign 3.5); `?archive` (or `?archived`
 * of an old link) opens «Archivio».
 */
export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const frame = await readFrame(searchParams);
  const { locale, currency, params } = frame;
  prefetch(trpc.accounts.overview.queryOptions());
  // The island reads the URL with the same function: the server starts the queries of the card it will mount.
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined) search.set(name, value);
  }
  const { selection, archiveOpen } = stateOf(search);
  if (selection?.kind === 'new') {
    prefetch(trpc.accounts.form.queryOptions({ id: null }));
  } else if (selection?.kind === 'newGoal') {
    prefetch(
      trpc.accounts.goalForm.queryOptions(
        selection.preset === null ? { id: null } : { id: null, preset: selection.preset },
      ),
    );
  } else if (selection?.kind === 'goal') {
    if (selection.view === 'edit') {
      prefetch(trpc.accounts.goalForm.queryOptions({ id: selection.id }));
    } else if (selection.view === 'detail') {
      prefetch(trpc.accounts.goal.queryOptions({ id: selection.id }));
      // A closed goal reads its detail from «Archivio».
      prefetch(trpc.accounts.archive.queryOptions());
    } else {
      // `spend`: the prefill of the expense comes from the goal, so wait for it.
      const goal = await getQueryClient().fetchQuery(
        trpc.accounts.goal.queryOptions({ id: selection.id }),
      );
      if (goal !== null) prefetch(trpc.transactions.form.queryOptions(goalSpendInput(goal)));
    }
  } else if (selection?.kind === 'account') {
    if (selection.view === 'edit') {
      prefetch(trpc.accounts.form.queryOptions({ id: selection.id }));
    } else if (selection.view === 'detail') {
      prefetch(trpc.accounts.detail.queryOptions({ id: selection.id }));
      prefetch(trpc.accounts.trend.queryOptions({ id: selection.id }));
    } else {
      // `tx`
      prefetch(trpc.transactions.form.queryOptions(accountTxInput(selection.id)));
    }
  } else {
    // No selection: the right card shows the first account. Only the overview knows which one, so wait for it
    // (it reads the data that `readFrame` has loaded): a query that the server render did not start fails there.
    const overview = await getQueryClient().fetchQuery(trpc.accounts.overview.queryOptions());
    if (overview.firstId !== null) {
      prefetch(trpc.accounts.detail.queryOptions({ id: overview.firstId }));
      prefetch(trpc.accounts.trend.queryOptions({ id: overview.firstId }));
    }
  }
  if (archiveOpen) {
    prefetch(trpc.accounts.archive.queryOptions());
  }
  return (
    <HydrateClient>
      <AccountsView
        today={frame.today}
        currency={currency}
        locale={locale}
        minorDigits={getCurrency(currency).minorDigits}
        messages={accountMessages(catalogs[locale])}
      />
    </HydrateClient>
  );
}
