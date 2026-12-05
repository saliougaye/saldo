import {
  filtersFromParams,
  type LocalDate,
  type PeriodDef,
  periodContaining,
  type TransactionFilters,
} from '@saldo/core';
import { periodHref } from '../period/periodParams';

/** `?t={id}`: the row whose edit form is open (W3). */
export const SELECTION_PARAM = 't';

/** `?new`: the full form «Nuova transazione» in the dialog (decision 8). */
export const NEW_PARAM = 'new';

/**
 * The filters of §5.12, read out of a URL.
 *
 * They live in the URL rather than in client state so a filtered list is shareable, survives a
 * reload, and can be reached by a link from Statistics, a tag or the command palette.
 * The account, the direction and «solo escluse» are read by `@saldo/core`'s own `filtersFromParams`,
 * so a hand-edited `?direction=sideways` is dropped by the same rule on both apps: anything
 * unreadable reads as «not filtered», never as a silently wrong slice.
 */
export function filtersFromSearch(params: Record<string, string | undefined>): TransactionFilters {
  const tag = params.tag;
  const category = params.category;
  return {
    ...filtersFromParams({
      accountId: params.account,
      direction: params.direction,
      onlyExcluded: params.excluded,
    }),
    query: params.q ?? '',
    // Empty is «no filter», as `filtersFromParams` already reads an empty account.
    categoryId: category === undefined || category === '' ? null : category,
    tagIds: tag === undefined || tag === '' ? [] : tag.split(','),
  };
}

/** The other way: only what is set, so an unfiltered list has a clean URL. */
export function searchFromFilters(filters: TransactionFilters): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.query !== '') out.q = filters.query;
  if (filters.accountId !== null) out.account = filters.accountId;
  if (filters.categoryId !== null) out.category = filters.categoryId;
  if (filters.direction !== 'all') out.direction = filters.direction;
  if (filters.tagIds.length > 0) out.tag = filters.tagIds.join(',');
  if (filters.onlyExcluded) out.excluded = '1';
  return out;
}

/**
 * The link that opens a row's edit form on Transactions, with `?p=` for the period that holds its date: the
 * page lists that period, so the form opens in the row. Without `?p=` (the MCP's `{id}` template) the page
 * opens the form in a dialog.
 */
export function rowHref(
  row: { id: string; date: LocalDate },
  def: PeriodDef,
  today: LocalDate,
): string {
  return periodHref('/transactions', periodContaining(def, row.date), def, today, {
    [SELECTION_PARAM]: row.id,
  });
}
