// apps/web/app/(app)/accounts/page.tsx
import { getCurrency } from '@saldo/core';
import { catalogs } from '@saldo/i18n';
import { accountMessages } from '../../../src/i18n/accountMessages';
import { readFrame } from '../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { AccountsView } from './AccountsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Conti (docs/redesign.md 3.4): the server draws the frame and starts the queries of what the URL names; the
 * island shows the data, one section at a time (tRPC spec §04). `?a=` selects an account, `?g=` a goal, `?new` the
 * form, and `?archive` (or `?archived` of an old link) opens «Archivio».
 */
export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const frame = await readFrame(searchParams);
  const { locale, currency, params } = frame;
  prefetch(trpc.accounts.overview.queryOptions());
  const creating = params.new !== undefined;
  const account = params.a;
  const goal = params.g;
  if (creating) {
    const type = params.type;
    prefetch(
      trpc.accounts.form.queryOptions(
        type === undefined || type === '' ? { id: null } : { id: null, type },
      ),
    );
  } else if (goal !== undefined && goal !== '') {
    prefetch(trpc.accounts.goal.queryOptions({ id: goal }));
    // A closed goal reads its detail from «Archivio».
    prefetch(trpc.accounts.archive.queryOptions());
  } else if (account !== undefined && account !== '') {
    if (params.edit !== undefined) {
      prefetch(trpc.accounts.form.queryOptions({ id: account }));
    } else {
      prefetch(trpc.accounts.detail.queryOptions({ id: account }));
      prefetch(trpc.accounts.trend.queryOptions({ id: account }));
    }
  }
  if (params.archive !== undefined || params.archived !== undefined) {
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
