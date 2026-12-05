import { type TagListRow, tagListView } from '@saldo/core';
import { useMemo } from 'react';
import { useTagsQuery, useTransactionsInRangeQuery } from '../../db/hooks';
import { ALL_DATES_END, ALL_DATES_START } from '../profile/allDates';

/** Tag (redesign 3.6, F6): core `tagListView` over every live transaction, the most used first. */
export function useTagList(): { rows: TagListRow[]; loaded: boolean } {
  const tags = useTagsQuery();
  const transactions = useTransactionsInRangeQuery(ALL_DATES_START, ALL_DATES_END);
  const rows = useMemo(
    () => tagListView(tags.rows, transactions.rows),
    [tags.rows, transactions.rows],
  );
  return { rows, loaded: tags.loaded && transactions.loaded };
}
