// apps/web/src/server/page/frame.ts
import { redirect } from 'next/navigation';
import { userI18n, type WebI18n } from '../../i18n/server';
import { requireWebUser } from '../auth/currentUser';
import { env } from '../env';
import { loadUserData } from '../userData/load';
import { narrowParams, type PageState, pageState } from './context';

export interface PageFrame extends PageState, WebI18n {
  /** The query narrowed once, for the parameters that a page reads itself. */
  params: Record<string, string | undefined>;
}

/**
 * The beginning of a page on tRPC (tRPC spec §07): what the frame needs and nothing else. It gives the period,
 * «today», the currency and the translator. It gives no rows: the islands read them through tRPC.
 *
 * An account without a `settings` row has never onboarded: it goes to `/onboarding`, as `readPage` sends it.
 * `loadUserData` is the `cache()`d load that the layout and the tRPC server context share.
 */
export async function readFrame(
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<PageFrame> {
  const [user, rawParams] = await Promise.all([requireWebUser(), searchParams]);
  const [data, i18n] = await Promise.all([loadUserData(user.id), userI18n(user.id)]);
  if (data.settings === null) redirect('/onboarding');
  const params = narrowParams(rawParams);
  return {
    ...pageState({ data, now: new Date(), fallbackTimeZone: env().defaultTimeZone, params }),
    ...i18n,
    params,
  };
}
