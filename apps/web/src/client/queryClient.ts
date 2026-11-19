import {
  defaultShouldDehydrateQuery,
  MutationCache,
  QueryCache,
  QueryClient,
} from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';

/** Spec §04: data the user saw shows at once, and refreshes behind it after this long. */
export const STALE_TIME_MS = 30_000;

function isUnauthorized(error: unknown): boolean {
  return error instanceof TRPCClientError && error.data?.code === 'UNAUTHORIZED';
}

/**
 * One factory for the server render and the browser. `onUnauthorized` is the browser's: the
 * session ended, so the user signs in again (spec §06). The server passes nothing.
 */
export function makeQueryClient(options: { onUnauthorized?: () => void } = {}): QueryClient {
  const onError = (error: unknown) => {
    if (isUnauthorized(error)) options.onUnauthorized?.();
  };
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        refetchOnWindowFocus: true,
        // A refusal will not change on a retry; a network error may (spec §06: two retries).
        retry: (count, error) =>
          count < 2 && !(error instanceof TRPCClientError && (error.data?.httpStatus ?? 500) < 500),
      },
      mutations: { retry: false },
      dehydrate: {
        // Spec §04: the server does not wait for its prefetches. A query still pending goes to the
        // client with the HTML and resolves there when its result streams in.
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) || query.state.status === 'pending',
      },
    },
  });
}
