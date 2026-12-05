'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type BudgetsState, keyOf, OWN_PARAMS, queryOf, stateOf } from './budgetsUrlState';

export type { BudgetsState } from './budgetsUrlState';

export interface BudgetsUrl {
  state: BudgetsState;
  select: (next: BudgetsState) => void;
}

/**
 * The open form of Profilo → Budget, in client state (tRPC spec §04: a click sends no navigation). The URL follows
 * with `history.replaceState`, so a reload or a shared link opens the same form. A link to this page while it is
 * open (the palette, Home's «Crea») changes the URL: the state then follows the URL, as `useAccountsUrl` does.
 */
export function useBudgetsUrl(): BudgetsUrl {
  const searchParams = useSearchParams();
  const [state, setState] = useState<BudgetsState>(() => stateOf(searchParams));
  const seen = useRef(keyOf(stateOf(searchParams)));

  useEffect(() => {
    const fromUrl = stateOf(searchParams);
    const key = keyOf(fromUrl);
    if (key === seen.current) return;
    seen.current = key;
    setState(fromUrl);
  }, [searchParams]);

  useEffect(() => {
    const key = keyOf(state);
    if (seen.current === key) return;
    const url = new URL(window.location.href);
    for (const name of OWN_PARAMS) url.searchParams.delete(name);
    const query = queryOf(state, url.searchParams);
    seen.current = key;
    window.history.replaceState(null, '', query === '' ? url.pathname : `${url.pathname}?${query}`);
  }, [state]);

  const select = useCallback((next: BudgetsState) => setState(next), []);
  return useMemo(() => ({ state, select }), [state, select]);
}
