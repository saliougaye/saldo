import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { allowSetupRequest } from '../../setup/rateLimit';
import { SETUP_MODES, saveSetupServer } from '../../setup/write';
import { publicProcedure, router } from '../init';
import { unwrapWrite, WriteFailed } from '../writeFailed';

/** The limit runs before the input check, so a malformed call counts too. */
const limitedProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!allowSetupRequest(ctx.headers, ctx.now)) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'rateLimited',
      cause: new WriteFailed('rateLimited'),
    });
  }
  return next();
});

/**
 * `/setup` (0.3h, redesign 3.7c E14). No session exists yet: `saveSetupServer` refuses with `alreadySetUp` by
 * itself once an account exists, so the guard is inside the write, not in the procedure.
 */
export const setupRouter = router({
  saveServer: limitedProcedure
    .input(z.object({ name: z.string().max(60), mode: z.enum(SETUP_MODES) }))
    .mutation(async ({ ctx, input }) => unwrapWrite(await saveSetupServer(ctx.db, input, ctx.now))),
});
