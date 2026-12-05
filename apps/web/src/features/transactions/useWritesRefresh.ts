'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useFinanceInvalidation } from '../../client/invalidate';
import { useTRPC } from '../../client/trpc';

/**
 * Refreshes the finance routers once no write of a transaction is on its way (tRPC spec §05). A refetch
 * while another save, delete or restore is still pending would bring a list without that write's change:
 * the deleted row comes back for a moment, or the new one goes. The last write to settle refreshes.
 *
 * `own` is how many of the pending writes are the caller's: 1 from the `onSettled` of `mutationOptions`
 * (TanStack Query runs it while the mutation is still pending), 0 after `mutateAsync` settles (the
 * mutation is `success` or `error` by then).
 */
export function useWritesRefresh(): (own: 0 | 1) => void {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const invalidate = useFinanceInvalidation();
  return useCallback(
    (own) => {
      const pending = [
        trpc.transactions.save,
        trpc.transactions.delete,
        trpc.transactions.restore,
      ].reduce(
        (count, procedure) =>
          count + queryClient.isMutating({ mutationKey: procedure.mutationKey() }),
        0,
      );
      if (pending <= own) void invalidate();
    },
    [trpc, queryClient, invalidate],
  );
}
