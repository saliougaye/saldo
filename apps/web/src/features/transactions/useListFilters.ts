'use client';

import { EMPTY_FILTERS, type TransactionFilters } from '@saldo/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { searchFromFilters } from './listParams';
import { SELECTION_PARAM } from './panelState';

/** A search writes the URL after this pause without a key: a reload keeps it, a key costs nothing. */
const QUERY_WRITE_MS = 250;

/** The parameters that the filters and the open row own. The others (`p`, `new`, a prefill) stay. */
const OWNED_PARAMS = ['q', 'account', 'category', 'direction', 'tag', 'excluded', SELECTION_PARAM];

export interface ListFiltersState {
  filters: TransactionFilters;
  /** Merges a change into the filters and writes the URL. */
  set: (patch: Partial<TransactionFilters>) => void;
  /** «Azzera»: `EMPTY_FILTERS`. */
  reset: () => void;
  /** The row with its edit form open, or null. */
  openId: string | null;
  open: (id: string | null) => void;
}

/** The current URL with the filters and the open row of the state, and every other parameter kept. */
function hrefOf(filters: TransactionFilters, openId: string | null): string {
  const url = new URL(window.location.href);
  for (const key of OWNED_PARAMS) url.searchParams.delete(key);
  for (const [key, value] of Object.entries(searchFromFilters(filters))) {
    url.searchParams.set(key, value);
  }
  if (openId !== null) url.searchParams.set(SELECTION_PARAM, openId);
  const query = url.searchParams.toString();
  return query === '' ? url.pathname : `${url.pathname}?${query}`;
}

/**
 * The filters of Transactions and the open row, in client state (tRPC spec §04: a filter sends no request).
 * The URL follows with `history.replaceState`, so a reload or a shared link opens the same list, and the page
 * does not ask the server again. The first state comes from the server: the first client render must equal
 * the server render, so this hook never reads `window.location` during a render.
 */
export function useListFilters(initial: {
  filters: TransactionFilters;
  openId: string | null;
}): ListFiltersState {
  const [filters, setFilters] = useState(initial.filters);
  const [openId, setOpenId] = useState(initial.openId);
  const written = useRef({ filters: initial.filters, openId: initial.openId });

  useEffect(() => {
    if (written.current.filters === filters && written.current.openId === openId) return;
    const write = () => {
      window.history.replaceState(null, '', hrefOf(filters, openId));
      written.current = { filters, openId };
    };
    // Each key of a search changes the state; the URL waits for a pause.
    if (filters.query !== written.current.filters.query) {
      const timer = setTimeout(write, QUERY_WRITE_MS);
      return () => clearTimeout(timer);
    }
    write();
  }, [filters, openId]);

  const set = useCallback((patch: Partial<TransactionFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  }, []);
  const reset = useCallback(() => setFilters(EMPTY_FILTERS), []);
  const open = useCallback((id: string | null) => setOpenId(id), []);

  return { filters, set, reset, openId, open };
}
