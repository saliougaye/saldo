import { MAX_SEARCH_QUERY, readSettings, type UserData } from '@saldo/core';
import { catalogs, makeTranslator } from '@saldo/i18n';
import { type SearchResult, searchView } from '../../features/search/searchView';
import { webLocale } from '../../i18n/locale';
import { pageState } from '../page/context';
import { loadUserData } from '../userData/load';

export interface SearchRequest {
  now: Date;
  fallbackTimeZone: string;
  acceptLanguage: string | null;
}

/**
 * Palette spec §05: the data search over one user's `UserData`. The caller loaded that data for the
 * user of the session, so this never sees another user's rows.
 */
export function searchIn(data: UserData, query: string, request: SearchRequest): SearchResult {
  const locale = webLocale(readSettings(data.settings).language, request.acceptLanguage);
  const state = pageState({
    data,
    now: request.now,
    fallbackTimeZone: request.fallbackTimeZone,
    params: {},
  });
  return searchView({
    data,
    query: query.slice(0, MAX_SEARCH_QUERY),
    today: state.today,
    def: state.def,
    currency: state.currency,
    locale,
    t: makeTranslator(catalogs[locale]),
  });
}

/** `searchIn` for a user id. `userId` comes from the session, never from the request. */
export async function searchFor(
  userId: string,
  query: string,
  request: SearchRequest,
): Promise<SearchResult> {
  return searchIn(await loadUserData(userId), query, request);
}
