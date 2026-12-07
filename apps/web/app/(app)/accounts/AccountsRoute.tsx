'use client';

import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useFrame } from '../../../src/client/frame';
import { useTRPC } from '../../../src/client/trpc';
import type { AccountMessages } from '../../../src/i18n/accountMessages';
import { BrowserSections } from '../../../src/ui/AsyncSection';
import { AccountsView } from './AccountsView';
import { accountTxInput, goalSpendInput, stateOf } from './accountsUrlState';

type Trpc = ReturnType<typeof useTRPC>;

/**
 * The queries of the card that the URL opens, started together with the overview. The right card mounts only
 * after the overview, so without this its queries would wait for it. The server prefetch did the same.
 */
function prefetchAccounts(trpc: Trpc, client: QueryClient, search: URLSearchParams): void {
  void client.prefetchQuery(trpc.accounts.overview.queryOptions());
  const { selection, archiveOpen } = stateOf(search);
  if (archiveOpen) void client.prefetchQuery(trpc.accounts.archive.queryOptions());
  if (selection?.kind === 'new') {
    void client.prefetchQuery(trpc.accounts.form.queryOptions({ id: null }));
  } else if (selection?.kind === 'newGoal') {
    void client.prefetchQuery(
      trpc.accounts.goalForm.queryOptions(
        selection.preset === null ? { id: null } : { id: null, preset: selection.preset },
      ),
    );
  } else if (selection?.kind === 'goal') {
    if (selection.view === 'edit') {
      void client.prefetchQuery(trpc.accounts.goalForm.queryOptions({ id: selection.id }));
    } else if (selection.view === 'detail') {
      void client.prefetchQuery(trpc.accounts.goal.queryOptions({ id: selection.id }));
      // A closed goal reads its detail from «Archivio».
      void client.prefetchQuery(trpc.accounts.archive.queryOptions());
    } else {
      // `spend`: the prefill of the expense comes from the goal.
      void client
        .fetchQuery(trpc.accounts.goal.queryOptions({ id: selection.id }))
        .then((goal) => {
          if (goal !== null) {
            void client.prefetchQuery(trpc.transactions.form.queryOptions(goalSpendInput(goal)));
          }
        })
        .catch(() => undefined);
    }
  } else if (selection?.kind === 'account') {
    if (selection.view === 'edit') {
      void client.prefetchQuery(trpc.accounts.form.queryOptions({ id: selection.id }));
    } else if (selection.view === 'detail') {
      void client.prefetchQuery(trpc.accounts.detail.queryOptions({ id: selection.id }));
      void client.prefetchQuery(trpc.accounts.trend.queryOptions({ id: selection.id }));
    } else {
      void client.prefetchQuery(trpc.transactions.form.queryOptions(accountTxInput(selection.id)));
    }
  }
  // No selection: `AccountsBody` starts the first account's queries once the overview names it.
}

/**
 * Accounts' frame, drawn in the browser (spec 2026-12-07). The view reads the open card from the URL
 * (`useAccountsUrl`) and each card reads its own query.
 */
export function AccountsRoute({ messages }: { messages: AccountMessages }) {
  const { today, currency, locale, minorDigits } = useFrame();
  const trpc = useTRPC();
  const client = useQueryClient();
  // Once, for the URL the page opens with: a later selection is client state, and its card fetches on hover.
  useEffect(() => {
    prefetchAccounts(trpc, client, new URLSearchParams(window.location.search));
  }, [trpc, client]);
  return (
    <BrowserSections>
      <AccountsView
        today={today}
        currency={currency}
        locale={locale}
        minorDigits={minorDigits}
        messages={messages}
      />
    </BrowserSections>
  );
}
