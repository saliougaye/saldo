import { describe, expect, it } from 'vitest';
import {
  accountPeriodFlows,
  bankBalanceSeries,
  lastMovementDate,
  monthEndBalances,
  monthEndDates,
  netWorthSeries,
  openingBalanceForCurrent,
} from './accountSeries';
import { accountBalances, netWorth } from './accounts';
import type { LedgerTx } from './ledger';

function tx(overrides: Partial<LedgerTx> & Pick<LedgerTx, 'date' | 'amount'>): LedgerTx {
  return {
    id: `${overrides.date}-${overrides.amount}`,
    kind: 'expense',
    accountId: 'acc-1',
    toAccountId: null,
    categoryId: 'cat-1',
    tagIds: [],
    excludeFromTotals: false,
    recurrenceId: null,
    description: '',
    ...overrides,
  };
}

describe('monthEndBalances', () => {
  it('returns one point per month, ending with the balance today', () => {
    const series = monthEndBalances({
      accountId: 'acc-1',
      openingBalance: 100000,
      txs: [tx({ date: '2026-02-10', amount: 20000 })],
      today: '2026-04-18',
      months: 3,
    });
    // Feb, Mar, Apr: the February expense lands in the first point and stays.
    expect(series).toEqual([80000, 80000, 80000]);
  });

  it('accumulates month by month', () => {
    const series = monthEndBalances({
      accountId: 'acc-1',
      openingBalance: 0,
      txs: [
        tx({ date: '2026-02-05', amount: 1000 }),
        tx({ date: '2026-03-05', amount: 2000 }),
        tx({ date: '2026-04-05', amount: 3000 }),
      ],
      today: '2026-04-18',
      months: 3,
    });
    expect(series).toEqual([-1000, -3000, -6000]);
  });

  it('counts both legs of a transfer', () => {
    const out = monthEndBalances({
      accountId: 'acc-1',
      openingBalance: 50000,
      txs: [
        tx({
          date: '2026-03-10',
          amount: 10000,
          kind: 'transfer',
          categoryId: null,
          toAccountId: 'acc-2',
        }),
      ],
      today: '2026-04-18',
      months: 2,
    });
    expect(out).toEqual([40000, 40000]);

    const incoming = monthEndBalances({
      accountId: 'acc-2',
      openingBalance: 0,
      txs: [
        tx({
          date: '2026-03-10',
          amount: 10000,
          kind: 'transfer',
          categoryId: null,
          accountId: 'acc-1',
          toAccountId: 'acc-2',
        }),
      ],
      today: '2026-04-18',
      months: 2,
    });
    expect(incoming).toEqual([10000, 10000]);
  });

  it('counts excluded transactions, like every balance does', () => {
    const series = monthEndBalances({
      accountId: 'acc-1',
      openingBalance: 0,
      txs: [tx({ date: '2026-04-01', amount: 5000, excludeFromTotals: true })],
      today: '2026-04-18',
      months: 1,
    });
    expect(series).toEqual([-5000]);
  });

  it('ignores rows dated after today', () => {
    const series = monthEndBalances({
      accountId: 'acc-1',
      openingBalance: 0,
      txs: [tx({ date: '2026-04-30', amount: 5000 })],
      today: '2026-04-18',
      months: 1,
    });
    expect(series).toEqual([0]);
  });
});

describe('openingBalanceForCurrent', () => {
  it('inverts the balance formula, so editing the current balance is exact', () => {
    const txs = [
      tx({ date: '2026-04-01', amount: 3000 }),
      tx({ date: '2026-04-02', amount: 1000, kind: 'income', categoryId: 'cat-salary' }),
    ];
    const opening = openingBalanceForCurrent({
      accountId: 'acc-1',
      currentBalance: 98000,
      txs,
      today: '2026-04-18',
    });
    expect(opening).toBe(100000);
  });
});

const base = {
  includeInSpendable: true,
  archivedAt: null,
  creditCloseDay: null,
  creditChargeDay: null,
  parentAccountId: null,
} as const;
/** A checking account with an open goal, a closed goal, a savings account and an archived cash account. */
const ACCOUNTS = [
  { ...base, id: 'main', type: 'checking' as const, openingBalance: 100000 },
  {
    ...base,
    id: 'goal',
    type: 'pocket' as const,
    openingBalance: 0,
    includeInSpendable: false,
    parentAccountId: 'main',
  },
  {
    ...base,
    id: 'closed',
    type: 'pocket' as const,
    openingBalance: 0,
    includeInSpendable: false,
    parentAccountId: 'main',
    archivedAt: '2026-03-15T10:00:00.000Z',
  },
  { ...base, id: 'save', type: 'savings' as const, openingBalance: 0, includeInSpendable: false },
  {
    ...base,
    id: 'old',
    type: 'cash' as const,
    openingBalance: 5000,
    archivedAt: '2026-02-01T10:00:00.000Z',
  },
];
const move = (date: string, amount: number, from: string, to: string) =>
  tx({ date, amount, kind: 'transfer', categoryId: null, accountId: from, toAccountId: to });

/** Feb: −20 000 and 10 000 into the goal that closes in March. Mar: 30 000 into the open goal. Apr: +50 000. */
const HISTORY = [
  tx({ date: '2026-02-10', amount: 20000, accountId: 'main' }),
  move('2026-02-20', 10000, 'main', 'closed'),
  move('2026-03-05', 30000, 'main', 'goal'),
  move('2026-03-15', 10000, 'closed', 'main'),
  tx({ date: '2026-04-01', amount: 50000, kind: 'income', accountId: 'main' }),
];

describe('netWorthSeries', () => {
  it('sums the live accounts and every goal they held, and ends on the net worth of today (3.6i, U1)', () => {
    const series = netWorthSeries({
      accounts: ACCOUNTS,
      txs: HISTORY,
      today: '2026-04-18',
      months: 3,
    });
    // Feb: main 70 000 + the goal that closes in March 10 000. The archived cash account «old» does not count.
    expect(series).toEqual([80000, 80000, 130000]);
    const today = netWorth(ACCOUNTS, accountBalances(ACCOUNTS, HISTORY, '2026-04-18'));
    expect(series[series.length - 1]).toBe(today);
  });
});

describe('bankBalanceSeries', () => {
  it('sums the account and every pocket it ever held, so a closed goal makes no dip', () => {
    const own = monthEndBalances({
      accountId: 'main',
      openingBalance: 100000,
      txs: HISTORY,
      today: '2026-04-18',
      months: 3,
    });
    expect(own).toEqual([70000, 50000, 100000]);
    expect(
      bankBalanceSeries({
        accounts: ACCOUNTS,
        accountId: 'main',
        txs: HISTORY,
        today: '2026-04-18',
        months: 3,
      }),
    ).toEqual([80000, 80000, 130000]);
  });
});

describe('accountPeriodFlows', () => {
  const APRIL = { start: '2026-03-27', end: '2026-04-26' };
  const rows = [
    tx({ date: '2026-03-20', amount: 1000, accountId: 'main' }),
    tx({ date: '2026-04-01', amount: 50000, kind: 'income', accountId: 'main' }),
    move('2026-04-02', 10000, 'main', 'goal'),
    tx({ date: '2026-04-05', amount: 3000, accountId: 'main' }),
    move('2026-04-06', 20000, 'main', 'save'),
    move('2026-04-07', 7000, 'save', 'main'),
    tx({ date: '2026-04-08', amount: 9000, accountId: 'main', excludeFromTotals: true }),
    tx({ date: '2026-04-09', amount: 2000, accountId: 'goal' }),
    tx({ date: '2026-04-20', amount: 4000, accountId: 'main' }),
  ];

  it('counts the income and the expenses of the account and its goals, and no transfer (3.6i, U2)', () => {
    // In: the salary 50 000. Out: 3 000 and the 2 000 spent from the goal. The transfers to and from savings, the
    // move into the goal, the excluded row, the row after today and the row before the period do not count.
    expect(
      accountPeriodFlows({
        accounts: ACCOUNTS,
        accountId: 'main',
        txs: rows,
        range: APRIL,
        today: '2026-04-18',
      }),
    ).toEqual({ income: 50000, expenses: 5000, net: 45000 });
  });

  it('gives a savings account that only transfers feed no flows (3.6i, U2)', () => {
    expect(
      accountPeriodFlows({
        accounts: ACCOUNTS,
        accountId: 'save',
        txs: rows,
        range: APRIL,
        today: '2026-04-18',
      }),
    ).toEqual({ income: 0, expenses: 0, net: 0 });
  });
});

describe('lastMovementDate', () => {
  it('is the latest row in or out of the account, up to today', () => {
    const rows = [
      tx({ date: '2026-01-20', amount: 1000, accountId: 'old' }),
      move('2026-01-25', 4000, 'old', 'main'),
      tx({ date: '2026-02-03', amount: 500, accountId: 'main' }),
      tx({ date: '2026-05-01', amount: 500, accountId: 'old' }),
    ];
    expect(lastMovementDate('old', rows, '2026-04-18')).toBe('2026-01-25');
    expect(lastMovementDate('save', rows, '2026-04-18')).toBeNull();
  });
});

describe('monthEndDates', () => {
  it('gives the month ends, the current month cut at today, across a year end', () => {
    expect(monthEndDates('2026-02-10', 3)).toEqual(['2025-12-31', '2026-01-31', '2026-02-10']);
  });
});
