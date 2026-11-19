import 'server-only';

import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { createTRPCOptionsProxy, type TRPCQueryOptions } from '@trpc/tanstack-react-query';
import { headers } from 'next/headers';
import { cache, type ReactNode } from 'react';
import { makeQueryClient } from '../../client/queryClient';
import { createContext } from './context';
import { appRouter } from './router';

/** One query client and one context for each server render: the prefetches of a page share them. */
export const getQueryClient = cache(() => makeQueryClient());
const getContext = cache(async () => createContext({ headers: await headers() }));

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
// biome-ignore lint/suspicious/noExplicitAny: the tRPC docs' own signature; the options stay typed at the call site.
export function prefetch<T extends ReturnType<TRPCQueryOptions<any>>>(queryOptions: T): void {
  void getQueryClient().prefetchQuery(queryOptions);
}

/** Hands the prefetched (and still pending) queries to the islands below it. */
export function HydrateClient({ children }: { children: ReactNode }) {
  return <HydrationBoundary state={dehydrate(getQueryClient())}>{children}</HydrationBoundary>;
}
