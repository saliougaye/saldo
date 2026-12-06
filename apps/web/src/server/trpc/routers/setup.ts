import { z } from 'zod';
import { SETUP_MODES, saveSetupServer } from '../../setup/write';
import { adminProcedure, router } from '../init';
import { unwrapWrite } from '../writeFailed';

/**
 * `/setup` (0.3h, redesign 3.7c E14). The wizard calls `saveServer` after the passkey ceremony of step 3, which signs
 * the browser in as the admin. Only that admin can save the step (review 3.7, finding 4): a racer who lost the
 * instance has no session. The admin can change the same two settings in `/admin/settings`, so no count guard.
 */
export const setupRouter = router({
  saveServer: adminProcedure
    .input(z.object({ name: z.string().max(60), mode: z.enum(SETUP_MODES) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveSetupServer(ctx.db, ctx.user.id, input, ctx.now)),
    ),
});
