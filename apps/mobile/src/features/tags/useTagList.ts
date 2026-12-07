import { type TagListRow, tagListView, tagTotals } from '@saldo/core';
import { useMemo } from 'react';
import { useTagsQuery, useTransactionsInRangeQuery } from '../../db/hooks';
import { usePeriod } from '../period/PeriodProvider';
import { ALL_DATES_END, ALL_DATES_START } from '../profile/allDates';

/** A row of Tag, with what the tag spent: the amount at the end of the row and in the sheet's box (redesign v2). */
export interface TagRow extends TagListRow {
  /** The counted expenses that carry the tag, over every date up to today (core `tagTotals`). */
  spent: number;
}

/** Tag (redesign 3.6, F6): core `tagListView` over every live transaction, the most used first. */
export function useTagList(): { rows: TagRow[]; loaded: boolean } {
  const tags = useTagsQuery();
  const transactions = useTransactionsInRangeQuery(ALL_DATES_START, ALL_DATES_END);
  const { today } = usePeriod();
  const rows = useMemo(() => {
    const totals = tagTotals(
      transactions.rows.filter((row) => row.deletedAt === null),
      { start: ALL_DATES_START, end: ALL_DATES_END },
      today,
    );
    const spent = new Map(totals.tags.map((total) => [total.tagId, total.expense]));
    return tagListView(tags.rows, transactions.rows).map((row) => ({
      ...row,
      spent: spent.get(row.tag.id) ?? 0,
    }));
  }, [tags.rows, transactions.rows, today]);
  return { rows, loaded: tags.loaded && transactions.loaded };
}
