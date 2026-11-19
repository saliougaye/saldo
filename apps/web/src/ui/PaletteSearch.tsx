'use client';

import { useQueryClient } from '@tanstack/react-query';
import { type ComponentProps, useCallback } from 'react';
import { useTRPC } from '../client/trpc';
import { CommandPalette } from './CommandPalette';

type Props = Omit<ComponentProps<typeof CommandPalette>, 'search'>;

/**
 * The palette with `search.query` as its data search. `fetchQuery` keeps each answer in the cache
 * for the stale time, so typing a query again answers at once.
 */
export function PaletteSearch(props: Props) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const search = useCallback(
    (query: string) => queryClient.fetchQuery(trpc.search.query.queryOptions({ query })),
    [queryClient, trpc],
  );
  return <CommandPalette {...props} search={search} />;
}
