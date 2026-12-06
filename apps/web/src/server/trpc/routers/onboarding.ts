import { webLocale } from '../../../i18n/locale';
import { env } from '../../env';
import {
  finishWebOnboarding,
  firstRunInputSchema,
  firstRunPreviewSchema,
  previewFirstRunImport,
} from '../../write/onboarding';
import { router, userProcedure } from '../init';
import { unwrapWrite } from '../writeFailed';

/**
 * The web first run (redesign 3.7c, E13, E15). Both are mutations: the preview carries the file (up to 2 MB), as
 * 3.6e's. The account has no settings yet, so the seed names take the browser's language.
 */
export const onboardingRouter = router({
  importPreview: userProcedure.input(firstRunPreviewSchema).mutation(async ({ ctx, input }) =>
    unwrapWrite(
      await previewFirstRunImport(ctx.db, ctx.user.id, input, {
        now: ctx.now,
        defaultTimeZone: env().defaultTimeZone,
      }),
    ),
  ),
  finish: userProcedure.input(firstRunInputSchema).mutation(async ({ ctx, input }) =>
    unwrapWrite(
      await finishWebOnboarding(ctx.db, ctx.user.id, input, {
        locale: webLocale('system', ctx.acceptLanguage),
        now: ctx.now,
        defaultTimeZone: env().defaultTimeZone,
      }),
    ),
  ),
});
