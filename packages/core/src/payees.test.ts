// packages/core/src/payees.test.ts
import { describe, expect, it } from 'vitest';
import { payeeSuggestions, recentPayees } from './payees';

type Tx = Parameters<typeof payeeSuggestions>[0][number];

let seq = 0;
function tx(over: Partial<Tx>): Tx {
  seq += 1;
  return {
    id: `t${seq}`,
    kind: 'expense',
    date: '2026-11-10',
    description: 'Esselunga',
    accountId: 'acc-main',
    categoryId: 'cat-groceries',
    ...over,
  } as Tx;
}

describe('payeeSuggestions', () => {
  it('finds a payee by any part of its name, ignoring case and spaces around', () => {
    const list = [tx({ description: 'Esselunga' }), tx({ description: 'Bar Centrale' })];
    expect(payeeSuggestions(list, '  sselu ').map((s) => s.description)).toEqual(['Esselunga']);
  });

  it('remembers the category and the account of the most recent use', () => {
    const list = [
      tx({
        description: 'Bar Centrale',
        date: '2026-10-01',
        categoryId: 'cat-food',
        accountId: 'acc-main',
      }),
      tx({
        description: 'bar centrale',
        date: '2026-11-15',
        categoryId: 'cat-bar',
        accountId: 'acc-cash',
      }),
    ];
    const [first] = payeeSuggestions(list, 'bar');
    expect(first).toMatchObject({
      description: 'bar centrale',
      categoryId: 'cat-bar',
      accountId: 'acc-cash',
      count: 2,
      lastDate: '2026-11-15',
    });
  });

  it('puts names that start with the query first, then the most used', () => {
    const list = [
      tx({ description: 'Il Mercato' }),
      tx({ description: 'Il Mercato' }),
      tx({ description: 'Il Mercato' }),
      tx({ description: 'Mercato rionale' }),
    ];
    expect(payeeSuggestions(list, 'merc').map((s) => s.description)).toEqual([
      'Mercato rionale',
      'Il Mercato',
    ]);
  });

  it('skips transfers and transactions without a description', () => {
    const list = [tx({ kind: 'transfer', description: 'Esselunga' }), tx({ description: '' })];
    expect(payeeSuggestions(list, 'e')).toEqual([]);
  });

  it('returns nothing for an empty query, and at most `limit` payees', () => {
    const list = ['A1', 'A2', 'A3', 'A4'].map((description) => tx({ description }));
    expect(payeeSuggestions(list, ' ')).toEqual([]);
    expect(payeeSuggestions(list, 'a', 2)).toHaveLength(2);
  });
});

describe('recentPayees', () => {
  it('ranks the payees used in the last 90 days by use, then by the last date', () => {
    const list = [
      tx({ description: 'Bar', date: '2026-11-18' }),
      tx({ description: 'Bar', date: '2026-11-17' }),
      tx({ description: 'Mercato', date: '2026-11-19' }),
      tx({ description: 'Mercato', date: '2026-11-01' }),
      tx({ description: 'Eni', date: '2026-11-19' }),
      tx({ description: 'Old shop', date: '2026-07-01' }),
      tx({ description: 'Old shop', date: '2026-07-02' }),
      tx({ description: 'Old shop', date: '2026-07-03' }),
    ];
    expect(recentPayees(list, '2026-11-19', 3).map((s) => s.description)).toEqual([
      'Mercato',
      'Bar',
      'Eni',
    ]);
  });

  it('ignores a transaction dated after today', () => {
    const list = [tx({ description: 'Affitto', date: '2026-11-27' })];
    expect(recentPayees(list, '2026-11-19')).toEqual([]);
  });
});
