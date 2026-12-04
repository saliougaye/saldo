import { describe, expect, it } from 'vitest';
import { CATEGORIES, TODAY, tx } from './__tests__/fixtures';
import { transactionFacets } from './facets';
import { EMPTY_FILTERS, type FilterLookup } from './filters';

const lookup: FilterLookup = {
  accountName: (id) => id,
  categoryName: (id) => id,
  categoryParentId: (id) => CATEGORIES.find((category) => category.id === id)?.parentId ?? null,
};

const rows = [
  tx({
    date: '2026-04-01',
    amount: 5000,
    categoryId: 'cat-groceries',
    accountId: 'acc-card',
    tagIds: ['tag-trip'],
  }),
  tx({
    date: '2026-04-02',
    amount: 3000,
    categoryId: 'cat-supermarket',
    accountId: 'acc-checking',
  }),
  tx({ date: '2026-04-03', amount: 78000, categoryId: 'cat-rent', accountId: 'acc-checking' }),
  tx({
    date: '2026-04-04',
    amount: 9000,
    categoryId: 'cat-health',
    accountId: 'acc-card',
    excludeFromTotals: true,
  }),
  tx({
    date: '2026-04-05',
    amount: 231000,
    kind: 'income',
    categoryId: 'cat-salary',
    accountId: 'acc-checking',
  }),
  tx({
    date: '2026-04-06',
    amount: 20000,
    kind: 'transfer',
    categoryId: null,
    accountId: 'acc-checking',
    toAccountId: 'acc-savings',
  }),
];

const facets = (filters = EMPTY_FILTERS) =>
  transactionFacets({
    txs: rows,
    filters,
    lookup,
    today: TODAY,
    accountIds: ['acc-card', 'acc-checking', 'acc-savings'],
    tagIds: ['tag-trip', 'tag-work'],
  });

describe('transactionFacets', () => {
  it('counts the rows of each kind', () => {
    expect(facets().kinds).toEqual({ all: 6, expense: 4, income: 1, transfer: 1 });
  });

  it('adds the categories at the parent level, the largest amount first', () => {
    expect(facets().categories).toEqual([
      { categoryId: 'cat-salary', count: 1, amount: 231000 },
      { categoryId: 'cat-home', count: 1, amount: 78000 },
      // Excluded from the totals, and still in the amount: the rule of the summary line.
      { categoryId: 'cat-health', count: 1, amount: 9000 },
      { categoryId: 'cat-groceries', count: 2, amount: 8000 },
    ]);
  });

  it('counts a row after today, and does not add its amount', () => {
    const later = transactionFacets({
      txs: [tx({ date: '2026-04-20', amount: 7800, categoryId: 'cat-transport' })],
      filters: EMPTY_FILTERS,
      lookup,
      today: TODAY,
      accountIds: [],
      tagIds: [],
    });
    expect(later.categories).toEqual([{ categoryId: 'cat-transport', count: 1, amount: 0 }]);
  });

  it('counts an account for the rows that leave it or reach it', () => {
    expect(facets().accounts).toEqual([
      { accountId: 'acc-card', count: 2 },
      { accountId: 'acc-checking', count: 4 },
      { accountId: 'acc-savings', count: 1 },
    ]);
  });

  it('keeps a tag without rows, with a count of 0', () => {
    expect(facets().tags).toEqual([
      { tagId: 'tag-trip', count: 1 },
      { tagId: 'tag-work', count: 0 },
    ]);
  });

  it('counts the excluded rows', () => {
    expect(facets().excluded).toBe(1);
  });

  it('makes each group follow the other filters, and not its own', () => {
    const onCard = facets({ ...EMPTY_FILTERS, accountId: 'acc-card' });
    // The kinds and the categories follow the account filter.
    expect(onCard.kinds).toEqual({ all: 2, expense: 2, income: 0, transfer: 0 });
    expect(onCard.categories.map((entry) => entry.categoryId)).toEqual([
      'cat-health',
      'cat-groceries',
    ]);
    // The accounts do not: the user must see what the other accounts would give.
    expect(onCard.accounts).toEqual(facets().accounts);
  });

  it('makes the kinds ignore the kind filter', () => {
    const income = facets({ ...EMPTY_FILTERS, direction: 'income' });
    expect(income.kinds).toEqual({ all: 6, expense: 4, income: 1, transfer: 1 });
    expect(income.categories).toEqual([{ categoryId: 'cat-salary', count: 1, amount: 231000 }]);
  });
});
