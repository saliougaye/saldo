'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/** How one page reads its state from the URL and writes it back. Keep each codec a module constant. */
export interface UrlCodec<S> {
  /** The parameters that the page owns. The others (a period of another page) stay in the URL. */
  ownParams: readonly string[];
  stateOf: (search: URLSearchParams) => S;
  /** The query of `state`, after `rest`: the parameters that are not the page's own. */
  queryOf: (state: S, rest: URLSearchParams) => string;
}

export interface InPlaceUrl<S> {
  state: S;
  select: (next: S) => void;
}

/**
 * The open form of a Profile page, in client state (tRPC spec §04: a click sends no navigation). The URL follows
 * with `history.replaceState`, so a reload or a shared link opens the same form. A link to the page while it is
 * open (the palette) changes the URL: the state then follows the URL, as `useBudgetsUrl` does.
 */
export function useInPlaceUrl<S>(codec: UrlCodec<S>): InPlaceUrl<S> {
  const searchParams = useSearchParams();
  const keyOf = useCallback((state: S) => codec.queryOf(state, new URLSearchParams()), [codec]);
  const [state, setState] = useState<S>(() => codec.stateOf(searchParams));
  const seen = useRef(keyOf(codec.stateOf(searchParams)));

  useEffect(() => {
    const fromUrl = codec.stateOf(searchParams);
    const key = keyOf(fromUrl);
    if (key === seen.current) return;
    seen.current = key;
    setState(fromUrl);
  }, [searchParams, codec, keyOf]);

  useEffect(() => {
    const key = keyOf(state);
    if (seen.current === key) return;
    const url = new URL(window.location.href);
    for (const name of codec.ownParams) url.searchParams.delete(name);
    const query = codec.queryOf(state, url.searchParams);
    seen.current = key;
    window.history.replaceState(null, '', query === '' ? url.pathname : `${url.pathname}?${query}`);
  }, [state, codec, keyOf]);

  const select = useCallback((next: S) => setState(next), []);
  return useMemo(() => ({ state, select }), [state, select]);
}

/** A value of the URL: a short non-empty string, or nothing. A longer one is not a row of the app. */
export function paramOf(value: string | null): string | null {
  return value === null || value === '' || value.length > 100 ? null : value;
}

/** `rest` first, then the parts of the page's own state. */
export function joinQuery(rest: URLSearchParams, own: readonly string[]): string {
  const head = rest.toString();
  return [...(head === '' ? [] : [head]), ...own].join('&');
}
