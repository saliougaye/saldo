// apps/web/src/features/transactions/composerData.ts
import {
  addDays,
  diffDays,
  type LocalDate,
  newestFirst,
  type PayeeSuggestion,
  recentPayees,
  type TransactionKind,
} from '@saldo/core';
import type { FinanceScope } from '../../server/trpc/scope';
import { accountsFor, formView } from './formView';

export interface ComposerData {
  accounts: {
    id: string;
    name: string;
    icon: string;
    colorIndex: number | null;
    balance: number;
  }[];
  categories: {
    id: string;
    name: string;
    icon: string;
    colorIndex: number | null;
    direction: 'expense' | 'income';
    parentId: string | null;
  }[];
  tags: { id: string; name: string }[];
  /** The account of the newest expense or income, or the first live account. */
  defaultAccountId: string | null;
  /** The quick chips of the bar: `recentPayees(data.transactions, today)`. */
  recent: PayeeSuggestion[];
  /** What `payeeSuggestions` reads, so «Dove» filters in the browser without a request. */
  history: {
    kind: TransactionKind;
    date: LocalDate;
    description: string;
    accountId: string;
    categoryId: string | null;
  }[];
}

/** How far back «Dove» remembers a payee in the browser. */
const HISTORY_DAYS = 400;

/** Plain code-unit order: the order of `listView`'s tags. */
function binary(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * What the composer and the add sheet read (docs/redesign.md 2.3). The accounts and the categories are the
 * ones that the full form offers for a new expense or income (`formView`, `accountsFor`): live accounts
 * without the pockets, live categories.
 */
export function composerData(scope: FinanceScope): ComposerData {
  const { data, today, currency } = scope;
  const view = formView({ data, today, currency, mode: 'new', id: null });
  const parents = new Map(data.categories.map((category) => [category.id, category.parentId]));
  const accounts =
    view === null
      ? []
      : accountsFor(view, 'expense')
          .filter((account) => !account.archived)
          .map((account) => ({
            id: account.id,
            name: account.name,
            icon: account.icon,
            colorIndex: account.colorIndex,
            balance: account.balance,
          }));
  const categories =
    view === null
      ? []
      : view.categories
          .filter((category) => !category.archived)
          .map((category) => ({
            id: category.id,
            name: category.name,
            icon: category.icon,
            colorIndex: category.colorIndex,
            direction: category.direction,
            parentId: parents.get(category.id) ?? null,
          }));
  const offered = new Set(accounts.map((account) => account.id));
  // A transfer does not say where the user spends: a goal top-up or a move out of savings is often the
  // newest row, and it would make a savings account the default of a new expense.
  const newest = [...data.transactions]
    .filter((tx) => tx.kind !== 'transfer' && tx.date <= today && offered.has(tx.accountId))
    .sort(newestFirst)[0];
  const from = addDays(today, -HISTORY_DAYS);
  return {
    accounts,
    categories,
    tags: [...data.tags]
      .sort((a, b) => binary(a.name, b.name))
      .map((tag) => ({ id: tag.id, name: tag.name })),
    defaultAccountId: newest?.accountId ?? accounts[0]?.id ?? null,
    recent: recentPayees(data.transactions, today),
    history: data.transactions
      .filter(
        (tx) =>
          tx.kind !== 'transfer' &&
          tx.description.trim() !== '' &&
          tx.date >= from &&
          diffDays(tx.date, today) >= 0,
      )
      .sort(newestFirst)
      .map((tx) => ({
        kind: tx.kind,
        date: tx.date,
        description: tx.description,
        accountId: tx.accountId,
        categoryId: tx.categoryId,
      })),
  };
}
