import { MAX_SEARCH_QUERY } from '@saldo/core';
import { z } from 'zod';
import { env } from '../../env';
import { searchIn } from '../../search/search';
import { router, userProcedure } from '../init';

export const searchRouter = router({
  /** The command palette's data search (palette spec §05), in place of `searchAction`. */
  query: userProcedure
    // The palette cuts a query at `MAX_SEARCH_QUERY`; anything far longer is not from the palette.
    .input(z.object({ query: z.string().max(MAX_SEARCH_QUERY * 4) }))
    .query(async ({ ctx, input }) =>
      searchIn(await ctx.userData(), input.query, {
        now: ctx.now,
        fallbackTimeZone: env().defaultTimeZone,
        acceptLanguage: ctx.acceptLanguage,
      }),
    ),
});
