// apps/web/src/server/trpc/scope.ts
import { isLocalDate, type PeriodDef, readSettings } from '@saldo/core';
import { catalogs, makeTranslator } from '@saldo/i18n';
import { z } from 'zod';
import { periodFromParam } from '../../features/period/periodParams';
import { webLocale } from '../../i18n/locale';
import type { TrpcContext } from './context';

/** tRPC spec §04: any date in the period. Without it, the server uses the current period. */
export const periodInput = z.object({
  period: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date').optional(),
});

/**
 * What every finance procedure starts from: the user's data, «today» in the user's time zone, the period that
 * the input names, and the translator of the user's language. A date ahead of the current period falls back to
 * the current period, as a `?p=` in the URL does.
 */
export async function financeScope(ctx: TrpcContext, period: string | undefined) {
  const data = await ctx.userData();
  const settings = readSettings(data.settings);
  const { today } = await ctx.today();
  const def: PeriodDef = { kind: settings.periodKind, startDay: settings.cycleStartDay };
  const locale = webLocale(settings.language, ctx.acceptLanguage);
  return {
    data,
    settings,
    today,
    def,
    currency: settings.currency,
    locale,
    t: makeTranslator(catalogs[locale]),
    period: periodFromParam(def, today, period),
  };
}

export type FinanceScope = Awaited<ReturnType<typeof financeScope>>;
