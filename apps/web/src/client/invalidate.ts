'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTRPC } from './trpc';

/**
 * tRPC spec §05: every finance view comes from the same `UserData`, so a finance write refreshes every
 * router that reads it. Only the queries on screen fetch again; the others refresh when they are opened.
 *
 * The list of the finance routers is here and nowhere else. The profile and admin paths are here too.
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

export interface ProfileInvalidation {
  /** Every `profile.*` query, the menu counts too. */
  profile: () => Promise<void>;
  /** Every `admin.*` query and the menu (the Admin group shows counts and the instance name). */
  admin: () => Promise<void>;
  /** A preference changes every figure: the profile queries and the finance routers. */
  preferences: () => Promise<void>;
}

/**
 * Redesign 3.6: what a Profile or Admin write refreshes. A write that changes finance rows (categories, tags,
 * recurrences, an import) calls `useFinanceInvalidation()` too.
 */
export function useProfileInvalidation(): ProfileInvalidation {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const finance = useFinanceInvalidation();
  return useMemo(() => {
    const profile = () => queryClient.invalidateQueries(trpc.profile.pathFilter());
    return {
      profile,
      admin: async () => {
        await Promise.all([
          queryClient.invalidateQueries(trpc.admin.pathFilter()),
          queryClient.invalidateQueries(trpc.profile.menu.pathFilter()),
        ]);
      },
      preferences: async () => {
        await Promise.all([profile(), finance()]);
      },
    };
  }, [queryClient, trpc, finance]);
}
