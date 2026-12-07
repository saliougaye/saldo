// apps/web/src/server/page/frame.ts
import { redirect } from 'next/navigation';
import { userI18n, type WebI18n } from '../../i18n/server';
import { requireWebUser } from '../auth/currentUser';
import { env } from '../env';
import { loadSettings } from '../userData/load';
import { narrowParams, type PageState, pageState } from './context';

export interface PageFrame extends PageState, WebI18n {
  /** The query narrowed once, for the parameters that a page reads itself. */
  params: Record<string, string | undefined>;
}

/**
 * The beginning of a page on tRPC (tRPC spec §07): what the frame needs and nothing else. It gives the period,
 * «today», the currency and the translator. It gives no rows: the islands read them through tRPC.
 *
 * An account without a `settings` row has never onboarded: it goes to `/onboarding`.
 * It reads the settings row only (`loadSettings`, `cache()`d for the request).
 */
export async function readFrame(
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<PageFrame> {
  const [user, rawParams] = await Promise.all([requireWebUser(), searchParams]);
  const [settings, i18n] = await Promise.all([loadSettings(user.id), userI18n(user.id)]);
  if (settings === null) redirect('/onboarding');
  const params = narrowParams(rawParams);
  return {
    ...pageState({
      data: { settings },
      now: new Date(),
      fallbackTimeZone: env().defaultTimeZone,
      params,
    }),
    ...i18n,
    params,
  };
}

/**
 * The server part of a page that draws its frame in the browser (spec 2026-12-07 §01): the redirect of an
 * account that has never onboarded, and the language of the messages. It reads no data and no URL, so the
 * page is cheap to prefetch.
 */
export async function readPageLocale(): Promise<WebI18n> {
  const user = await requireWebUser();
  const [settings, i18n] = await Promise.all([loadSettings(user.id), userI18n(user.id)]);
  if (settings === null) redirect('/onboarding');
  return i18n;
}
