import 'server-only';

import {
  dehydrate,
  type FetchQueryOptions,
  HydrationBoundary,
  type QueryKey,
} from '@tanstack/react-query';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import { headers } from 'next/headers';
import { cache, type ReactNode } from 'react';
import { makeQueryClient } from '../../client/queryClient';
import { loadUserData } from '../userData/load';
import { createContext } from './context';
import { appRouter } from './router';

/** One query client and one context for each server render: the prefetches of a page share them. */
export const getQueryClient = cache(() => makeQueryClient());
// The prefetches of a render read the user's data through the same `cache()`d load as the layout and
// `readFrame`: one render, one read of `sync_rows`.
const getContext = cache(async () =>
  createContext({ headers: await headers(), load: (_db, userId) => loadUserData(userId) }),
);

/** The options proxy for server components: `trpc.search.query.queryOptions({ … })`. */
export const trpc = createTRPCOptionsProxy({
  ctx: getContext,
  router: appRouter,
  queryClient: getQueryClient,
});

/**
 * Starts a query and does not wait (spec §04). The page shell streams at once; the result follows
 * into the same response. Call it in the page's server component for every query its islands read.
 */
export function prefetch<TQueryFnData, TError, TData, TQueryKey extends QueryKey>(
  queryOptions: FetchQueryOptions<TQueryFnData, TError, TData, TQueryKey>,
): void {
  void getQueryClient().prefetchQuery(queryOptions);
}

/** Hands the prefetched (and still pending) queries to the islands below it. */
export function HydrateClient({ children }: { children: ReactNode }) {
  return <HydrationBoundary state={dehydrate(getQueryClient())}>{children}</HydrationBoundary>;
}
