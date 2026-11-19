'use client';

import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createTRPCClient, httpBatchStreamLink } from '@trpc/client';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import { type ReactNode, useState } from 'react';
import type { AppRouter } from '../server/trpc/router';
import { makeQueryClient } from './queryClient';

export const { TRPCProvider, useTRPC, useTRPCClient } = createTRPCContext<AppRouter>();

let browserQueryClient: QueryClient | undefined;

function signInAgain(): void {
  window.location.assign('/login');
}

/**
 * The server render gets a fresh client for each request, so no user's data outlives the request.
 * The browser keeps one client for the whole visit: that is the cache that makes a later
 * navigation instant.
 */
function getQueryClient(): QueryClient {
  if (typeof window === 'undefined') return makeQueryClient();
  browserQueryClient ??= makeQueryClient({ onUnauthorized: signInAgain });
  return browserQueryClient;
}

/**
 * Rule for every island: the page's server component prefetches each query the island reads
 * (`prefetch` in `src/server/trpc/server.tsx`). The server render then never fetches through this
 * link, which has no cookie and a relative URL there.
 */
export function TRPCReactProvider({ children }: { children: ReactNode }) {
  const queryClient = getQueryClient();
  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({ links: [httpBatchStreamLink({ url: '/api/trpc' })] }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}
