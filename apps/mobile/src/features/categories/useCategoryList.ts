import { type CategoryListView, categoryListView } from '@saldo/core';
import { useMemo } from 'react';
import {
  useBudgetsQuery,
  useCategoriesQuery,
  useRecurrencesQuery,
  useTransactionsInRangeQuery,
} from '../../db/hooks';
import { ALL_DATES_END, ALL_DATES_START } from '../profile/allDates';

/** Categorie (redesign 3.6, F6): core `categoryListView` over every live transaction. */
export function useCategoryList(): { view: CategoryListView; loaded: boolean } {
  const categories = useCategoriesQuery();
  const budgets = useBudgetsQuery();
  const recurrences = useRecurrencesQuery();
  const transactions = useTransactionsInRangeQuery(ALL_DATES_START, ALL_DATES_END);
  const view = useMemo(
    () =>
      categoryListView({
        categories: categories.rows,
        transactions: transactions.rows,
        recurrences: recurrences.rows,
        budgets: budgets.rows,
      }),
    [categories.rows, transactions.rows, recurrences.rows, budgets.rows],
  );
  return {
    view,
    loaded: categories.loaded && transactions.loaded && recurrences.loaded && budgets.loaded,
  };
}
