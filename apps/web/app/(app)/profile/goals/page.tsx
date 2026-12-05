import { goalPresetOf, goalViews } from '@saldo/core';
import { catalogs } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import {
  goalAccountsHref,
  goalEditHref,
  goalPresetHref,
  NEW_GOAL_HREF,
} from '../../../../src/features/accounts/goalLinks';
import { profileMessages } from '../../../../src/i18n/profileMessages';
import { requireWebUser } from '../../../../src/server/auth/currentUser';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { loadUserData } from '../../../../src/server/userData/load';
import { GoalsView } from './GoalsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Obiettivi (§5.14, redesign 3.6): a tRPC island. An old link (`?new`, `?g={id}`) redirects to Conti,
 * where the goal forms live (3.5, D15): an open goal opens its edit card, a closed one its read-only card.
 */
export default async function ProfileGoalsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, params, today, def } = await readFrame(searchParams);
  if (params.new !== undefined) {
    const preset = goalPresetOf(params);
    redirect(preset === null ? NEW_GOAL_HREF : goalPresetHref({ key: preset }));
  }
  const goalParam = params.g;
  if (goalParam !== undefined && goalParam !== '') {
    // The `cache()`d load that `readFrame` already made.
    const data = await loadUserData((await requireWebUser()).id);
    const open = goalViews(data.accounts, data.transactions, today, def).some(
      (item) => item.account.id === goalParam,
    );
    redirect(open ? goalEditHref(goalParam) : goalAccountsHref(goalParam));
  }
  prefetch(trpc.profile.goals.list.queryOptions());
  return (
    <HydrateClient>
      <GoalsView messages={profileMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
