import { type TagSpendRow, tagSpendListView } from '@saldo/core';
import { useMemo } from 'react';
import { useTagsQuery, useTransactionsInRangeQuery } from '../../db/hooks';
import { usePeriod } from '../period/PeriodProvider';
import { ALL_DATES_END, ALL_DATES_START } from '../profile/allDates';

/** A row of Tag, with what the tag spent: the amount at the end of the row and in the sheet's box (redesign v2). */
export type TagRow = TagSpendRow;

/** Tag (redesign 3.6, F6): core `tagSpendListView` over every live transaction, the most used first. */
export function useTagList(): { rows: TagRow[]; loaded: boolean } {
  const tags = useTagsQuery();
  const transactions = useTransactionsInRangeQuery(ALL_DATES_START, ALL_DATES_END);
  const { today } = usePeriod();
  const rows = useMemo(
    () => tagSpendListView(tags.rows, transactions.rows, today),
    [tags.rows, transactions.rows, today],
  );
  return { rows, loaded: tags.loaded && transactions.loaded };
}
