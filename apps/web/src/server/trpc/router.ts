import { router } from './init';
import { accountsRouter } from './routers/accounts';
import { budgetsRouter } from './routers/budgets';
import { homeRouter } from './routers/home';
import { searchRouter } from './routers/search';
import { statsRouter } from './routers/stats';
import { transactionsRouter } from './routers/transactions';

/** One router for each feature (spec §03). Phase 3 adds profile, admin. */
export const appRouter = router({
  accounts: accountsRouter,
  budgets: budgetsRouter,
  home: homeRouter,
  search: searchRouter,
  stats: statsRouter,
  transactions: transactionsRouter,
});

export type AppRouter = typeof appRouter;
