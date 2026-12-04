import type { LocalDate } from './dates';
import {
  EMPTY_FILTERS,
  type FilterLookup,
  filterTransactions,
  type TransactionFilters,
} from './filters';
import { isUpcoming, type LedgerTx } from './ledger';
import type { MinorUnits } from './money';

export interface TransactionFacets {
  /** The rows of each kind. `all` is every row that the other filters keep. */
  kinds: Record<TransactionFilters['direction'], number>;
  /** Parent categories with one row or more, the largest amount first. */
  categories: { categoryId: string; count: number; amount: MinorUnits }[];
  /** Every account that the caller offers, in the caller's order. */
  accounts: { accountId: string; count: number }[];
  /** Every tag that the caller offers, in the caller's order. */
  tags: { tagId: string; count: number }[];
  /** The rows that are out of the totals: the figure beside «Solo escluse». */
  excluded: number;
}

/**
 * The facets of Transactions (docs/redesign.md 3.2). Each group counts the rows that the **other** filters
 * keep, without its own filter: the user reads «Ristoranti with the card» before the click. The search text
 * applies to every group. Give it the rows of the period on screen.
 *
 * The amount of a category follows the rule of the summary line (`totalsOf`): it adds excluded rows too, so
 * that «Solo escluse» does not read zero everywhere. A row after today adds to the count, not to the amount.
 * A transfer has no category, so it is in no category facet.
 */
export function transactionFacets(input: {
  txs: readonly LedgerTx[];
  filters: TransactionFilters;
  lookup: FilterLookup;
  today: LocalDate;
  /** The accounts and the tags to offer, in the order to show them. */
  accountIds: readonly string[];
  tagIds: readonly string[];
}): TransactionFacets {
  const { txs, filters, lookup, today, accountIds, tagIds } = input;
  const without = (patch: Partial<TransactionFilters>) =>
    filterTransactions(txs, { ...filters, ...patch }, lookup);

  const kinds = { all: 0, expense: 0, income: 0, transfer: 0 };
  for (const tx of without({ direction: EMPTY_FILTERS.direction })) {
    kinds.all += 1;
    kinds[tx.kind] += 1;
  }

  const byCategory = new Map<string, { count: number; amount: MinorUnits }>();
  for (const tx of without({ categoryId: null })) {
    if (tx.categoryId === null) continue;
    const id = lookup.categoryParentId(tx.categoryId) ?? tx.categoryId;
    const entry = byCategory.get(id) ?? { count: 0, amount: 0 };
    entry.count += 1;
    if (!isUpcoming(tx, today)) entry.amount += tx.amount;
    byCategory.set(id, entry);
  }
  const categories = [...byCategory]
    .map(([categoryId, entry]) => ({ categoryId, ...entry }))
    .sort((a, b) => b.amount - a.amount || a.categoryId.localeCompare(b.categoryId));

  const forAccounts = without({ accountId: null });
  const accounts = accountIds.map((accountId) => ({
    accountId,
    count: forAccounts.filter((tx) => tx.accountId === accountId || tx.toAccountId === accountId)
      .length,
  }));

  const forTags = without({ tagIds: [] });
  const tags = tagIds.map((tagId) => ({
    tagId,
    count: forTags.filter((tx) => tx.tagIds.includes(tagId)).length,
  }));

  const excluded = without({ onlyExcluded: false }).filter((tx) => tx.excludeFromTotals).length;

  return { kinds, categories, accounts, tags, excluded };
}
