import type { ReadonlyURLSearchParams } from 'next/navigation';

/**
 * `useSearchParams()` as the record that the server pages read (`narrowParams`): the first value of a repeated
 * key, as `URLSearchParams.get` gives it.
 */
export function searchRecord(search: ReadonlyURLSearchParams): Record<string, string | undefined> {
  const record: Record<string, string | undefined> = {};
  for (const key of search.keys()) record[key] ??= search.get(key) ?? undefined;
  return record;
}
