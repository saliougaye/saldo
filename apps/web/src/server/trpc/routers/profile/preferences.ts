import { readSettings, shownCycleStartDay } from '@saldo/core';
import { canonicalTimeZone } from '@saldo/i18n';
import { saveSetting, settingInputSchema } from '../../../write/settings';
import { router, userProcedure } from '../../init';
import { unwrapWrite } from '../../writeFailed';

/**
 * Profilo → Preferenze (§6.8, redesign 3.6): the stored values, and one value saved on each tap (B7). The input
 * schema refuses a bad day or zone before the procedure runs, so tRPC answers `BAD_REQUEST` itself.
 */
export const preferencesRouter = router({
  get: userProcedure.query(async ({ ctx }) => {
    const settings = readSettings((await ctx.userData()).settings);
    const { today } = await ctx.today();
    return {
      settings: {
        language: settings.language,
        theme: settings.theme,
        currency: settings.currency,
        periodKind: settings.periodKind,
        cycleStartDay: shownCycleStartDay(settings.cycleStartDay),
        // Under the id the time zone list holds it.
        timeZone: settings.timeZone == null ? null : canonicalTimeZone(settings.timeZone),
      },
      today,
    };
  }),
  save: userProcedure
    .input(settingInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveSetting(ctx.db, ctx.user.id, input, ctx.now)),
    ),
});
