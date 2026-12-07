import { router } from './init';
import { accountsRouter } from './routers/accounts';
import { adminRouter } from './routers/admin';
import { budgetsRouter } from './routers/budgets';
import { consentRouter } from './routers/consent';
import { homeRouter } from './routers/home';
import { onboardingRouter } from './routers/onboarding';
import { periodRouter } from './routers/period';
import { profileRouter } from './routers/profile';
import { searchRouter } from './routers/search';
import { setupRouter } from './routers/setup';
import { statsRouter } from './routers/stats';
import { transactionsRouter } from './routers/transactions';

/** One router for each feature (spec §03). */
export const appRouter = router({
  accounts: accountsRouter,
  admin: adminRouter,
  budgets: budgetsRouter,
  consent: consentRouter,
  home: homeRouter,
  onboarding: onboardingRouter,
  period: periodRouter,
  profile: profileRouter,
  search: searchRouter,
  setup: setupRouter,
  stats: statsRouter,
  transactions: transactionsRouter,
});

export type AppRouter = typeof appRouter;
