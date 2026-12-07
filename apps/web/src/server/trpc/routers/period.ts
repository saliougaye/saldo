// apps/web/src/server/trpc/routers/period.ts
import { z } from 'zod';
import { periodPicker } from '../../../features/period/periodPicker';
import { router, userProcedure } from '../init';
import { financeScope } from '../scope';

const pageInput = z.object({
  year: z.number().int().min(1900).max(9999),
  month: z.number().int().min(1).max(12),
});

/** The period picker of the page head: one page of periods with their spending. */
export const periodRouter = router({
  picker: userProcedure
    .input(pageInput)
    .query(async ({ ctx, input }) => periodPicker(await financeScope(ctx, undefined), input)),
});
