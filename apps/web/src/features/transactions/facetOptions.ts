import type { UserData } from '@saldo/core';
import { filterChoices } from './listView';

/**
 * What the facets and the rows of Transactions name (docs/redesign.md 3.2). It has no counts: the island
 * counts with `transactionFacets` of `@saldo/core`, on the rows that the other filters keep.
 */
export interface FacetOptions {
  /** Every account, archived ones too, in the order of the Accounts page. */
  accounts: { id: string; name: string; icon: string; archived: boolean }[];
  /** Every tag, the most used first. */
  tags: { id: string; name: string }[];
  /** Every category, archived ones too: a row of last year can have one. */
  categories: {
    id: string;
    name: string;
    icon: string;
    colorIndex: number;
    parentId: string | null;
  }[];
}

export function facetOptions(data: UserData): FacetOptions {
  const choices = filterChoices(data);
  const icons = new Map(data.accounts.map((account) => [account.id, account.icon]));
  return {
    accounts: choices.accounts.map((account) => ({
      ...account,
      icon: icons.get(account.id) ?? 'wallet',
    })),
    tags: choices.tags,
    categories: data.categories.map((category) => ({
      id: category.id,
      name: category.name,
      icon: category.icon,
      colorIndex: category.colorIndex,
      parentId: category.parentId,
    })),
  };
}
