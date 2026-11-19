import { router } from './init';
import { searchRouter } from './routers/search';

/** One router for each feature (spec §03). Phase 3 adds home, transactions, stats, accounts, profile, admin. */
export const appRouter = router({
  search: searchRouter,
});

export type AppRouter = typeof appRouter;
