'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { UrlCodec } from './urlCodec';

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
