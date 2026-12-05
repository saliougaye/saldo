'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CATEGORY_PARAM, LEGACY_CATEGORY_PARAM } from './categoryParam';

/** What the page of before read and the filter now replaces: they go when the filter writes the URL. */
const DROPPED_PARAMS = [LEGACY_CATEGORY_PARAM, 'direction'];

function categoryOf(search: URLSearchParams): string | null {
  const value = search.get(CATEGORY_PARAM) ?? search.get(LEGACY_CATEGORY_PARAM);
  return value === null || value === '' ? null : value;
}

/**
 * The category filter of Statistics, in client state (tRPC spec §04: a filter sends no request of its own).
 * The URL follows with `history.replaceState`, so a reload or a shared link opens the same filter. A link to
 * this page while it is open changes the URL and not the period: the state then follows the URL, as
 * `useListFilters` of Transactions does.
 */
export function useCategoryFilter(
  initial: string | null,
): [string | null, (id: string | null) => void] {
  const [category, setCategory] = useState(initial);
  const written = useRef(initial);
  const searchParams = useSearchParams();
  const seen = useRef(categoryOf(searchParams));

  useEffect(() => {
    const fromUrl = categoryOf(searchParams);
    if (fromUrl === seen.current) return;
    seen.current = fromUrl;
    written.current = fromUrl;
    setCategory(fromUrl);
  }, [searchParams]);

  useEffect(() => {
    if (written.current === category) return;
    const url = new URL(window.location.href);
    for (const key of DROPPED_PARAMS) url.searchParams.delete(key);
    if (category === null) url.searchParams.delete(CATEGORY_PARAM);
    else url.searchParams.set(CATEGORY_PARAM, category);
    const query = url.searchParams.toString();
    seen.current = category;
    written.current = category;
    window.history.replaceState(null, '', query === '' ? url.pathname : `${url.pathname}?${query}`);
  }, [category]);

  const set = useCallback((id: string | null) => setCategory(id), []);
  return [category, set];
}
