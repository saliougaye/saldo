'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useTRPC } from './trpc';

/**
 * tRPC spec §05: every finance view comes from the same `UserData`, so a finance write refreshes every
 * router that reads it. Only the queries on screen fetch again; the others refresh when they are opened.
 *
 * The list of the finance routers is here and nowhere else.
 */
export function useFinanceInvalidation(): () => Promise<void> {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries(trpc.accounts.pathFilter()),
      queryClient.invalidateQueries(trpc.budgets.pathFilter()),
      queryClient.invalidateQueries(trpc.home.pathFilter()),
      queryClient.invalidateQueries(trpc.transactions.pathFilter()),
      queryClient.invalidateQueries(trpc.stats.pathFilter()),
    ]);
  }, [queryClient, trpc]);
}
