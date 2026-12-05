import { readSettings } from '@saldo/core';
import { type AppLocale, catalogs, makeTranslator, type Translate } from '@saldo/i18n';
import type { AdminMessage } from '../../features/admin/message';
import { instantFormatter, resolveMessage } from '../../features/admin/resolveMessage';
import { webLocale } from '../../i18n/locale';
import type { TrpcContext } from '../trpc/context';

export interface AdminScope {
  t: Translate;
  locale: AppLocale;
  timeZone: string;
  /** An ISO instant as a date in the admin's zone and language: `long` for a fact, `short` for a row. */
  formatDate: Record<'long' | 'short', (iso: string) => string>;
  /** A view's `AdminMessage` as the sentence to send (M1). */
  say: (message: AdminMessage, style?: 'long' | 'short') => string;
}

/**
 * What an admin procedure needs to speak (redesign 3.6d, M1): the admin's language and time zone, from the same
 * context that the finance procedures read. It does not need onboarding: an admin who never onboarded gets the
 * browser's language and the instance's default zone (§17.1.7), as `adminContext` gave the old pages.
 */
export async function adminScope(
  ctx: Pick<TrpcContext, 'userData' | 'today' | 'acceptLanguage' | 'now'>,
): Promise<AdminScope> {
  const [data, { timeZone }] = await Promise.all([ctx.userData(), ctx.today()]);
  const settings = readSettings(data.settings);
  const locale = webLocale(settings.language, ctx.acceptLanguage);
  const t = makeTranslator(catalogs[locale]);
  const format = (style: 'long' | 'short') =>
    instantFormatter({ timeZone, locale, now: ctx.now, style });
  const formatDate = { long: format('long'), short: format('short') };
  return {
    t,
    locale,
    timeZone,
    formatDate,
    say: (message, style = 'long') =>
      resolveMessage(message, { t, locale, formatDate: formatDate[style] }),
  };
}
