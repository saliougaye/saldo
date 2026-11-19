'use client';

import { type QueryKey, type UseQueryOptions, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

/**
 * Spec §04: a link of the top bar or a ‹ › of the period starts the next page's queries when the
 * pointer rests on it or it gets the focus. Spread the result on the link:
 * `<Link {...useIntentPrefetch([trpc.home.remaining.queryOptions({ period })])} …>`.
 */
export function useIntentPrefetch(
  queries: readonly UseQueryOptions<unknown, Error, unknown, QueryKey>[],
): { onPointerEnter: () => void; onFocus: () => void } {
  const queryClient = useQueryClient();
  const start = useCallback(() => {
    for (const query of queries) void queryClient.prefetchQuery(query);
  }, [queryClient, queries]);
  return { onPointerEnter: start, onFocus: start };
}
