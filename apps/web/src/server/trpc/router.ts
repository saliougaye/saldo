import { router } from './init';
import { accountsRouter } from './routers/accounts';
import { adminRouter } from './routers/admin';
import { budgetsRouter } from './routers/budgets';
import { homeRouter } from './routers/home';
import { onboardingRouter } from './routers/onboarding';
import { profileRouter } from './routers/profile';
import { searchRouter } from './routers/search';
import { statsRouter } from './routers/stats';
import { transactionsRouter } from './routers/transactions';

/** One router for each feature (spec §03). */
export const appRouter = router({
  accounts: accountsRouter,
  admin: adminRouter,
  budgets: budgetsRouter,
  home: homeRouter,
  onboarding: onboardingRouter,
  profile: profileRouter,
  search: searchRouter,
  stats: statsRouter,
  transactions: transactionsRouter,
});

export type AppRouter = typeof appRouter;
