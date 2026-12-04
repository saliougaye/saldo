'use client';

import { useSyncExternalStore } from 'react';

/** The phone layout of the shell (`--layout-shell-breakpoint`): sheets take the place of popovers. */
export const PHONE_QUERY = '(max-width: 759px)';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Whether the window has the phone layout. The server has no window: it renders the wide layout, and the
 * phone switches after hydration (no mismatch: `useSyncExternalStore` hydrates with the server's answer).
 */
export function usePhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}
