import { describe, expect, it } from 'vitest';
import { type Account, accountSchema } from '../entities';
import type { ClosedGoalTx } from '../goalPlans';
import { accountDetailView, accountsOverview, archiveList } from './accountViews';

const STAMPS = {
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
};

const account = (patch: Record<string, unknown>): Account =>
  accountSchema.parse({
    ...STAMPS,
    name: 'Conto',
    type: 'checking',
    institution: null,
    openingBalance: 0,
    includeInSpendable: true,
    colorIndex: 0,
    icon: 'landmark',
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
    archivedAt: null,
    sortOrder: 0,
    ...patch,
  });

const goal = (id: string, parent: string, patch: Record<string, unknown> = {}): Account =>
  account({
    id,
    name: id,
    type: 'pocket',
    includeInSpendable: false,
    parentAccountId: parent,
    goalTarget: 100000,
    goalStartDate: '2026-04-01',
    ...patch,
  });

const ACCOUNTS: Account[] = [
  account({ id: 'main', name: 'Conto principale', openingBalance: 100000 }),
  account({
    id: 'old',
    name: 'Contanti',
    type: 'cash',
    openingBalance: 30000,
    archivedAt: '2026-08-01T10:00:00.000Z',
  }),
  goal('house', 'main', { goalStartDate: '2026-10-01' }),
  goal('trip', 'main', { archivedAt: '2026-09-30T08:00:00.000Z' }),
  goal('car', 'old', { goalTarget: 50000, archivedAt: '2026-07-01T09:00:00.000Z' }),
];

const row = (
  over: Partial<ClosedGoalTx> & Pick<ClosedGoalTx, 'date' | 'amount' | 'accountId'>,
): ClosedGoalTx => ({
  id: `${over.date}-${over.amount}-${over.accountId}`,
  kind: 'expense',
  toAccountId: null,
  categoryId: 'c1',
  tagIds: [],
  excludeFromTotals: false,
  recurrenceId: null,
  description: '',
  createdAt: `${over.date}T07:00:00.000Z`,
  ...over,
});
const move = (date: string, amount: number, from: string, to: string, createdAt?: string) =>
  row({
    date,
    amount,
    kind: 'transfer',
    categoryId: null,
    accountId: from,
    toAccountId: to,
    ...(createdAt === undefined ? {} : { createdAt }),
  });

const TXS: ClosedGoalTx[] = [
  move('2026-05-01', 60000, 'main', 'trip'),
  move('2026-06-01', 20000, 'old', 'car'),
  row({ date: '2026-07-01', amount: 20000, accountId: 'car' }),
  row({ date: '2026-07-15', amount: 1000, accountId: 'old' }),
  // The close of «trip», written with its `archivedAt`.
  move('2026-09-30', 60000, 'trip', 'main', '2026-09-30T08:00:00.000Z'),
  move('2026-10-01', 10000, 'main', 'house'),
  row({ date: '2026-10-02', amount: 5000, kind: 'income', accountId: 'main' }),
];
const TODAY = '2026-10-05';
const dayOf = (iso: string) => iso.slice(0, 10);

describe('archiveList', () => {
  it('lists the archived accounts and the closed goals, newest first, with how each goal ended', () => {
    const list = archiveList({ accounts: ACCOUNTS, txs: TXS, today: TODAY, dayOf });
    expect(list.count).toBe(3);
    expect(
      list.accounts.map((item) => [
        item.account.id,
        item.archivedOn,
        item.balance,
        item.lastMovement,
      ]),
    ).toEqual([['old', '2026-08-01', 9000, '2026-07-15']]);
    expect(
      list.goals.map((item) => [
        item.account.id,
        item.closedOn,
        item.summary,
        item.ratio,
        item.canRestore,
      ]),
    ).toEqual([
      [
        'trip',
        '2026-09-30',
        {
          saved: 60000,
          spent: 0,
          returned: 60000,
          outcome: 'returned',
          lead: { kind: 'returned', amount: 60000 },
        },
        0.6,
        true,
      ],
      // Its account is archived: «Ripristina» waits until the account is back.
      [
        'car',
        '2026-07-01',
        {
          saved: 20000,
          spent: 20000,
          returned: 0,
          outcome: 'spent',
          lead: { kind: 'spent', amount: 20000 },
        },
        0.4,
        false,
      ],
    ]);
  });
});

describe('accountsOverview', () => {
  it('builds Conti: totals without the archived account, the groups, the goals and the archive count', () => {
    const overview = accountsOverview({
      accounts: ACCOUNTS,
      txs: TXS,
      today: TODAY,
      def: { kind: 'month', startDay: 1 },
    });
    // main 95 000 + house 10 000. The archived «old» (9 000) does not count (3.6i, U1).
    expect(overview.netWorth).toBe(105000);
    expect(overview.spendable).toBe(95000);
    expect(overview.trend.points[overview.trend.points.length - 1]).toBe(105000);
    expect(
      overview.spending.map((item) => [
        item.account.id,
        item.balance,
        item.free,
        item.goalCount,
        item.periodNet,
      ]),
    ).toEqual([
      // The bank balance holds the open goal; the move into it is not a flow; the October salary is.
      ['main', 105000, 95000, 1, 5000],
    ]);
    expect(overview.savings).toEqual([]);
    expect(overview.goals.map((view) => view.account.id)).toEqual(['house']);
    expect(overview.archiveCount).toBe(3);
  });
});

describe('accountDetailView', () => {
  it('gives the goals split its total, so no app sums the goals', () => {
    const detail = accountDetailView({
      accounts: ACCOUNTS,
      txs: TXS,
      accountId: 'main',
      today: TODAY,
      def: { kind: 'month', startDay: 1 },
    });
    expect(detail).toMatchObject({ balance: 105000, free: 95000, inGoals: 10000 });
  });
});
