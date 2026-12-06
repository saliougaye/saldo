import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { parseChosenScopes } from '../../../features/consent/consentView';
import { log, shortId } from '../../log';
import { submitConsent } from '../../mcp/consent';
import { router, userProcedure } from '../init';

/** Node refuses a request line above 16 KB, so the signed query of a real consent page is never longer (H3). */
export const CONSENT_QUERY_MAX = 16_384;

/**
 * «Autorizza» / «Nega» on `/oauth/consent` (§17.4.1, redesign 3.7e E15). The user is the session's: the input has
 * no user id, and the plugin's signature does not name a user (H4). `submitConsent` verifies the signed query again
 * and chooses where the browser goes — the authorize endpoint, the client's own `redirect_uri` with
 * `access_denied`, or this page again. The client never picks that URL.
 */
export const consentRouter = router({
  answer: userProcedure
    .input(
      z.object({
        query: z.string().max(CONSENT_QUERY_MAX),
        accept: z.boolean(),
        scopes: z.array(z.string()).max(2),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const chosen = input.accept ? parseChosenScopes(input.scopes) : [];
      if (chosen === null) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalidScopes' });
      try {
        return await submitConsent({
          searchParams: new URLSearchParams(input.query),
          userId: ctx.user.id,
          accept: input.accept,
          scopes: chosen,
        });
      } catch (error) {
        log('mcp', 'a consent answer failed', {
          user: shortId(ctx.user.id),
          error: error instanceof Error ? error.name : 'unknown',
        });
        // No cause: the route logs a crash, and the error text could name the database.
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'consentFailed' });
      }
    }),
});
