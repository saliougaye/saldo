// apps/web/src/server/trpc/routers/stats.ts
import { isLocalDate } from '@saldo/core';
import { z } from 'zod';
import {
  type StatsScope,
  statsDaily,
  statsExpenses,
  statsFigures,
  statsFlow,
  statsForecast,
  statsPeriods,
  statsScopeOf,
  statsTags,
  statsWhere,
} from '../../../features/stats/statsSections';
import type { TrpcContext } from '../context';
import { router, userProcedure } from '../init';
import { financeScope, periodInput } from '../scope';

/**
 * The scope of a Statistics procedure: `financeScope` of the current period, then the period of the input
 * with the reach of the forecast (a ‹ › past the current period opens a forecast period).
 */
async function statsScope(ctx: TrpcContext, period: string | undefined): Promise<StatsScope> {
  return statsScopeOf(await financeScope(ctx, undefined), period);
}

const categoryInput = z.string().min(1).nullable().optional();
const periodAndCategory = periodInput.extend({ categoryId: categoryInput });

/** One procedure for each section of Statistics that loads alone (tRPC spec §04). */
export const statsRouter = router({
  figures: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => statsFigures(await statsScope(ctx, input.period))),
  periods: userProcedure
    .input(periodAndCategory)
    .query(async ({ ctx, input }) =>
      statsPeriods(await statsScope(ctx, input.period), input.categoryId),
    ),
  daily: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => statsDaily(await statsScope(ctx, input.period))),
  flow: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => statsFlow(await statsScope(ctx, input.period))),
  where: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => statsWhere(await statsScope(ctx, input.period))),
  tags: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => statsTags(await statsScope(ctx, input.period))),
  /**
   * How many periods past the current one ‹ › may reach: the forecast periods. The page draws its frame in the
   * browser and needs it for its period (spec 2026-12-07 §03).
   */
  reach: userProcedure.query(
    async ({ ctx }) => (await statsScope(ctx, undefined)).forecast?.length ?? 0,
  ),
  forecast: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => statsForecast(await statsScope(ctx, input.period))),
  /** A day or a category list. A day outside the period, or a category the user lacks, lists nothing. */
  expenses: userProcedure
    .input(
      periodInput.extend({
        day: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date').optional(),
        categoryId: categoryInput,
      }),
    )
    .query(async ({ ctx, input }) =>
      statsExpenses(await statsScope(ctx, input.period), {
        day: input.day,
        categoryId: input.categoryId,
      }),
    ),
});
