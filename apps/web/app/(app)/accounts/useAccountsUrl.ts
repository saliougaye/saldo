'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  keyOf,
  OWN_PARAMS,
  queryOf,
  type Selection,
  stateOf,
  type UrlState,
} from './accountsUrlState';

export type { Selection } from './accountsUrlState';

export interface AccountsUrl {
  /** What the URL names. Null: nothing (the desktop shows `firstId`). */
  selection: Selection;
  /** `?archive`, or `?archived` of an old link. */
  archiveOpen: boolean;
  /** Selects a card. `archiveOpen` changes «Archivio» in the same write; without it «Archivio» stays as it is. */
  select: (next: Selection, options?: { archiveOpen?: boolean }) => void;
  setArchiveOpen: (open: boolean) => void;
}

/**
 * The selection and the open «Archivio» of Conti, in client state (tRPC spec §04: a click sends no navigation).
 * The URL follows with `history.replaceState`, so a reload or a shared link opens the same card. A link to this
 * page while it is open (the palette, a search result) changes the URL: the state then follows the URL, as
 * `useCategoryFilter` of Statistics does.
 */
export function useAccountsUrl(): AccountsUrl {
  const searchParams = useSearchParams();
  const [state, setState] = useState<UrlState>(() => stateOf(searchParams));
  const seen = useRef(keyOf(stateOf(searchParams)));
  // An old link `?archived` is written again as `?archive` on the first render.
  const written = useRef(searchParams.has('archived') ? '' : seen.current);

  useEffect(() => {
    const fromUrl = stateOf(searchParams);
    const key = keyOf(fromUrl);
    if (key === seen.current) return;
    seen.current = key;
    written.current = key;
    setState(fromUrl);
  }, [searchParams]);

  useEffect(() => {
    const key = keyOf(state);
    if (written.current === key) return;
    const url = new URL(window.location.href);
    for (const name of OWN_PARAMS) url.searchParams.delete(name);
    const query = queryOf(state, url.searchParams);
    seen.current = key;
    written.current = key;
    window.history.replaceState(null, '', query === '' ? url.pathname : `${url.pathname}?${query}`);
  }, [state]);

  const select = useCallback((next: Selection, options?: { archiveOpen?: boolean }) => {
    setState((current) => ({
      selection: next,
      archiveOpen: options?.archiveOpen ?? current.archiveOpen,
    }));
  }, []);

  const setArchiveOpen = useCallback((open: boolean) => {
    setState((current) => ({ ...current, archiveOpen: open }));
  }, []);

  return useMemo(
    () => ({
      selection: state.selection,
      archiveOpen: state.archiveOpen,
      select,
      setArchiveOpen,
    }),
    [state, select, setArchiveOpen],
  );
}
