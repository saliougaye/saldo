import { type Category, type LocalDate, recentPayees, type Transaction } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import type { AddBarRecent } from '../../components/AddBar';

/** The add bar shows two recent payees (mockup `.addbar`). */
const RECENT_PAYEES = 2;

/** The add bar's chips on Home and Transactions: each recent payee with the icon of its category. */
export function addBarRecent(
  rows: readonly Transaction[],
  categories: readonly Pick<Category, 'id' | 'icon'>[],
  today: LocalDate,
): AddBarRecent[] {
  const icons = new Map(categories.map((category) => [category.id, category.icon as IconName]));
  return recentPayees(rows, today, RECENT_PAYEES).map((payee) => ({
    description: payee.description,
    icon: payee.categoryId === null ? undefined : icons.get(payee.categoryId),
  }));
}
