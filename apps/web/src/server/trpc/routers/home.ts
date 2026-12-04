// apps/web/src/server/trpc/routers/home.ts
import {
  homeBudgets,
  homeCalendar,
  homeRemaining,
  homeStart,
  homeUpcoming,
} from '../../../features/home/homeSections';
import { router, userProcedure } from '../init';
import { financeScope, periodInput } from '../scope';

/** One procedure for each section of Home that loads alone (tRPC spec §04). */
export const homeRouter = router({
  remaining: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => homeRemaining(await financeScope(ctx, input.period))),
  calendar: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => homeCalendar(await financeScope(ctx, input.period))),
  budgets: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => homeBudgets(await financeScope(ctx, input.period))),
  upcoming: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => homeUpcoming(await financeScope(ctx, input.period))),
  gettingStarted: userProcedure.query(async ({ ctx }) =>
    homeStart(await financeScope(ctx, undefined)),
  ),
});
