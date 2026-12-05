'use client';

import { useSearchParams } from 'next/navigation';
import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { UrlCodec } from './adminUrl';

/** A click that a link should handle in this tab: not a middle click, not with a modifier (M16). */
export function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/**
 * The state of an Admin page that lives in the URL (`?u=`, `?new`), changed in client state: a click sends no
 * navigation (tRPC spec §04). The URL follows with `history.replaceState`, so a reload or a shared link opens the
 * same state. A link to this page while it is open changes the URL, and the state then follows it, as
 * `useBudgetsUrl` does. `codec` must be a module constant.
 */
export function useUrlState<S>(codec: UrlCodec<S>): [S, (next: S) => void] {
  const searchParams = useSearchParams();
  const [state, setState] = useState<S>(() => codec.read(searchParams));
  const seen = useRef(codec.write(codec.read(searchParams)));

  useEffect(() => {
    const fromUrl = codec.read(searchParams);
    const key = codec.write(fromUrl);
    if (key === seen.current) return;
    seen.current = key;
    setState(fromUrl);
  }, [searchParams, codec]);

  useEffect(() => {
    const key = codec.write(state);
    if (key === seen.current) return;
    seen.current = key;
    const url = new URL(window.location.href);
    for (const name of codec.own) url.searchParams.delete(name);
    const query = [url.searchParams.toString(), key].filter((part) => part !== '').join('&');
    window.history.replaceState(null, '', query === '' ? url.pathname : `${url.pathname}?${query}`);
  }, [state, codec]);

  const select = useCallback((next: S) => setState(next), []);
  return [state, select];
}
