'use client';

import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

/**
 * Spec §04: a link of the top bar or a ‹ › of the period starts the next page's queries when the
 * pointer rests on it or it gets the focus. Spread the result on the link:
 *
 *   <Link {...useIntentPrefetch((client) => {
 *     void client.prefetchQuery(trpc.home.remaining.queryOptions({ period }));
 *   })} …>
 *
 * A callback and not a list of options: each `prefetchQuery` call then infers the types of its
 * own procedure, which a single array of options of different procedures cannot.
 */
export function useIntentPrefetch(start: (client: QueryClient) => void): {
  onPointerEnter: () => void;
  onFocus: () => void;
} {
  const queryClient = useQueryClient();
  const run = useCallback(() => start(queryClient), [queryClient, start]);
  return { onPointerEnter: run, onFocus: run };
}
