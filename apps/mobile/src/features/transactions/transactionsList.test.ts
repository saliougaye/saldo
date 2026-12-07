import type { Transaction } from '@saldo/core';
import { transactionsList } from './transactionsList';

const TODAY = '2026-11-19';

function row(id: string, date: string, amount = 1000): Transaction {
  return {
    id,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '0',
    deletedAt: null,
    kind: 'expense',
    amount,
    date,
    accountId: 'acc',
    toAccountId: null,
    categoryId: 'cat',
    description: id,
    note: null,
    tagIds: [],
    excludeFromTotals: false,
    recurrenceId: null,
  };
}

describe('transactionsList', () => {
  // Bug (visual check of redesign v2, 2026-12-07): the list said «19 voci» and the «Filtri» sheet said
  // «Mostra 42 voci», because the sheet counted the 23 rows after today that sit behind «In arrivo».
  it('gives «Mostra N voci» the count of the summary line, without the rows after today', () => {
    const list = transactionsList(
      [row('a', '2026-11-18'), row('b', TODAY), row('c', '2026-11-21'), row('d', '2026-11-25')],
      TODAY,
    );
    expect(list.totals.count).toBe(2);
    expect(list.showCount).toBe(2);
  });

  it('lists the rows after today soonest first, and the days up to today newest first', () => {
    const list = transactionsList(
      [
        row('far', '2026-11-26'),
        row('old', '2026-11-02'),
        row('near', '2026-11-21'),
        row('new', TODAY),
      ],
      TODAY,
    );
    expect(list.upcoming.map((tx) => tx.id)).toEqual(['near', 'far']);
    expect(list.groups.map((group) => group.date)).toEqual([TODAY, '2026-11-02']);
    expect(list.upcomingNet).toBe(-2000);
  });
});
