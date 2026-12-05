'use client';

import { useSyncExternalStore } from 'react';

/** `SplitLayout` `listDetail` shows one column at a time from here down (`SplitLayout.module.css`). */
export const NARROW_QUERY = '(max-width: 959px)';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(NARROW_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Whether Conti shows the list and the detail as two pages. The server has no window: it renders the two columns,
 * and a narrow window switches after hydration (no mismatch: `useSyncExternalStore` hydrates with the server's
 * answer), as `usePhone` of Transactions does.
 */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
}
