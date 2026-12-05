import { goalRestoreSnapshot } from '@saldo/core';
import { archiveAccount } from './adminService';
import {
  closeGoal,
  closeGoalWithExpense,
  createGoal,
  restoreGoal,
  undoCloseGoal,
  undoGoalRestore,
} from './goalService';
import { saveRecurrenceForm } from './recurrenceService';
import { createRepositories } from './repositories';
import { createTestDatabase } from './testing';

const NOW = '2026-09-24T10:00:00.000Z';
const TODAY = '2026-09-24';

function setup() {
  const db = createTestDatabase();
  const clock = { now: NOW };
  const repos = createRepositories(db, () => clock.now);
  const checking = repos.accounts.create({
    id: 'checking',
    name: 'Conto corrente',
    type: 'checking',
    institution: null,
    openingBalance: 700_000,
    includeInSpendable: true,
    colorIndex: 0,
    icon: 'landmark',
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
    archivedAt: null,
    sortOrder: 0,
  });
  return { db, repos, checking, clock };
}

type Repos = ReturnType<typeof setup>['repos'];
type Db = ReturnType<typeof setup>['db'];

const input = {
  name: 'Macchina',
  icon: 'car',
  colorIndex: 5,
  parentAccountId: 'checking',
  goalTarget: 1_200_000,
  goalDeadline: '2027-06-30',
  alreadySaved: 500_000,
  today: TODAY,
  sortOrder: 1,
};

describe('createGoal', () => {
  it('opens an empty, unspendable pocket and moves what is already aside into it', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    expect(pocket).toMatchObject({
      type: 'pocket',
      openingBalance: 0,
      includeInSpendable: false,
      parentAccountId: 'checking',
      goalTarget: 1_200_000,
      goalDeadline: '2027-06-30',
      goalStartDate: TODAY,
    });
    const [transfer] = repos.transactions.list();
    expect(transfer).toMatchObject({
      kind: 'transfer',
      amount: 500_000,
      date: TODAY,
      accountId: 'checking',
      toAccountId: pocket.id,
      description: 'Macchina',
    });
  });

  it('writes no transfer when nothing is aside yet', () => {
    const { db, repos } = setup();
    createGoal(db, repos, { ...input, alreadySaved: 0 });
    expect(repos.transactions.list()).toEqual([]);
  });
});

describe('closeGoal', () => {
  it('returns what is left to the parent, then archives the pocket at zero', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    closeGoal(db, repos, pocket.id, TODAY, NOW);
    const back = repos.transactions.list().find((row) => row.accountId === pocket.id);
    expect(back).toMatchObject({
      kind: 'transfer',
      amount: 500_000,
      toAccountId: 'checking',
    });
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBe(NOW);
  });

  it('only archives a pocket that is already empty', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, { ...input, alreadySaved: 0 });
    closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(repos.transactions.list()).toEqual([]);
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBe(NOW);
  });
});

describe('archiveAccount', () => {
  it('refuses a parent that still holds an open goal', () => {
    const { db, repos } = setup();
    createGoal(db, repos, input);
    expect(() => archiveAccount(repos, 'checking', NOW)).toThrow(/open goals/);
    expect(repos.accounts.byId('checking')?.archivedAt).toBeNull();
  });
});

const expense = (accountId: string, amount: number, date: string) => ({
  kind: 'expense' as const,
  amount,
  date,
  accountId,
  toAccountId: null,
  categoryId: 'cat-car',
  description: 'Auto',
  note: null,
  tagIds: [],
  excludeFromTotals: false,
  recurrenceId: null,
});

/** The expense of «Li ho spesi», as the sheet leaves it: a later date and another account, both forced. */
const expenseOf = (accountId: string) => expense(accountId, 450_000, '2026-12-01');

const balanceOf = (repos: Repos, id: string) =>
  repos.transactions
    .list()
    .reduce(
      (sum, tx) =>
        sum +
        (tx.accountId === id ? (tx.kind === 'income' ? tx.amount : -tx.amount) : 0) +
        (tx.kind === 'transfer' && tx.toAccountId === id ? tx.amount : 0),
      0,
    );

/**
 * A monthly transfer into the goal from 2026-09-01, open-ended, with its occurrence of 2026-10-01 (after TODAY):
 * a close ends the series and tombstones that occurrence.
 */
function monthlyContribution(repos: Repos, pocketId: string) {
  const recurrence = repos.recurrences.create({
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-09-01',
    endDate: null,
    template: {
      kind: 'transfer',
      amount: 70_000,
      accountId: 'checking',
      toAccountId: pocketId,
      categoryId: null,
      description: 'Accantona',
      tagIds: [],
      excludeFromTotals: false,
    },
  });
  repos.transactions.create({
    kind: 'transfer',
    amount: 70_000,
    date: '2026-10-01',
    accountId: 'checking',
    toAccountId: pocketId,
    categoryId: null,
    description: 'Accantona',
    note: null,
    tagIds: [],
    excludeFromTotals: false,
    recurrenceId: recurrence.id,
  });
  return recurrence;
}

describe('closeGoal, whatever the pocket went through', () => {
  it('tops up a pocket that spent more than it held, from the parent, and leaves it at zero', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    repos.transactions.create(expense(pocket.id, 600_000, TODAY));
    closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(balanceOf(repos, pocket.id)).toBe(0);
    expect(
      repos.transactions
        .list()
        .find((row) => row.toAccountId === pocket.id && row.amount === 100_000),
    ).toMatchObject({ kind: 'transfer', accountId: 'checking' });
  });

  it('stops the recurring contributions and drops every row dated after today', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    const recurrence = monthlyContribution(repos, pocket.id);
    repos.transactions.create(expense(pocket.id, 10_000, '2026-11-15'));
    closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(repos.transactions.list().filter((row) => row.date > TODAY)).toEqual([]);
    const after = repos.recurrences.byId(recurrence.id);
    expect(after === null || after.endDate === TODAY || after.deletedAt !== null).toBe(true);
    expect(balanceOf(repos, pocket.id)).toBe(0);
  });

  it('refuses a goal that is already closed', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(() => closeGoal(db, repos, pocket.id, TODAY, NOW)).toThrow(/No open goal/);
  });
});

describe('a closed goal’s recurrence', () => {
  it('cannot be restarted: new transfers would land in an archived pocket', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    const recurrence = repos.recurrences.create({
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-09-01',
      endDate: null,
      template: {
        kind: 'transfer',
        amount: 70_000,
        accountId: 'checking',
        toAccountId: pocket.id,
        categoryId: null,
        description: 'Accantona',
        tagIds: [],
        excludeFromTotals: false,
      },
    });
    closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(
      saveRecurrenceForm(db, repos, {
        recurrenceId: recurrence.id,
        values: {
          amount: 70_000,
          description: 'Accantona',
          rule: { frequency: 'monthly', interval: 1, endDate: null },
          scope: 'following',
        },
        today: TODAY,
        def: { kind: 'month', startDay: 1 },
      }),
    ).toEqual({ ok: false, reason: 'closedGoal' });
  });
});

describe('closeGoalWithExpense', () => {
  it('records the expense from the pocket, today at the latest and never repeating, then closes', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    closeGoalWithExpense(db, repos, {
      goalId: pocket.id,
      expense: expenseOf('checking'),
      today: TODAY,
      nowIso: NOW,
    });
    const spent = repos.transactions.list().find((row) => row.kind === 'expense');
    expect(spent).toMatchObject({ accountId: pocket.id, date: TODAY, amount: 450_000 });
    expect(balanceOf(repos, pocket.id)).toBe(0);
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBe(NOW);
  });
});

describe('closeGoalWithExpense keeps the sheet’s id', () => {
  it('so a receipt attached in the sheet belongs to the expense', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    closeGoalWithExpense(db, repos, {
      goalId: pocket.id,
      expense: { id: 'tx-sheet', ...expense(pocket.id, 500_000, TODAY) },
      today: TODAY,
      nowIso: NOW,
    });
    expect(repos.transactions.byId('tx-sheet')?.kind).toBe('expense');
  });
});

describe('restoreGoal', () => {
  it('reopens a closed goal from today, dropping a deadline that has passed', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, { ...input, goalDeadline: '2026-10-15' });
    closeGoal(db, repos, pocket.id, TODAY, NOW);
    restoreGoal(repos, pocket.id, '2026-11-01');
    expect(repos.accounts.byId(pocket.id)).toMatchObject({
      archivedAt: null,
      goalStartDate: '2026-11-01',
      goalDeadline: null,
    });
  });

  it('refuses when the parent account is archived', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, { ...input, alreadySaved: 0 });
    closeGoal(db, repos, pocket.id, TODAY, NOW);
    repos.accounts.update('checking', { archivedAt: NOW });
    expect(() => restoreGoal(repos, pocket.id, TODAY)).toThrow(/parent/);
  });
});

describe('undoGoalRestore', () => {
  it('closes a restored goal again with its old dates, while it is empty (redesign 3.4)', () => {
    const { db, repos } = setup();
    const goal = createGoal(db, repos, { ...input, alreadySaved: 0 });
    closeGoal(db, repos, goal.id, TODAY, NOW);
    const closed = repos.accounts.byId(goal.id);
    if (closed === null) throw new Error('goal missing');
    const before = goalRestoreSnapshot(closed);

    restoreGoal(repos, goal.id, '2026-11-01');
    undoGoalRestore(repos, goal.id, before, '2026-11-01');

    const after = repos.accounts.byId(goal.id);
    expect(after?.archivedAt).toBe(before.archivedAt);
    expect(after?.goalStartDate ?? null).toBe(before.goalStartDate);
    expect(after?.goalDeadline ?? null).toBe(before.goalDeadline);
  });

  it('refuses once money is in the restored goal', () => {
    const { db, repos } = setup();
    const goal = createGoal(db, repos, { ...input, alreadySaved: 0 });
    closeGoal(db, repos, goal.id, TODAY, NOW);
    const closed = repos.accounts.byId(goal.id);
    if (closed === null) throw new Error('goal missing');
    const before = goalRestoreSnapshot(closed);
    restoreGoal(repos, goal.id, TODAY);
    repos.transactions.create({
      kind: 'transfer',
      amount: 1000,
      date: TODAY,
      accountId: 'checking',
      toAccountId: goal.id,
      categoryId: null,
      description: '',
      note: null,
      tagIds: [],
      excludeFromTotals: false,
      recurrenceId: null,
    });
    expect(() => undoGoalRestore(repos, goal.id, before, TODAY)).toThrow();
    expect(repos.accounts.byId(goal.id)?.archivedAt).toBeNull();
  });
});

describe('undoCloseGoal (redesign 3.5, D7)', () => {
  const LATER = '2026-09-24T10:01:00.000Z';

  it('reverts the whole close: the goal opens with its money, the settlement goes', () => {
    const { db, repos, clock } = setup();
    const pocket = createGoal(db, repos, input);
    const undo = closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(undo.createdTransactionIds).toHaveLength(1);
    clock.now = LATER;
    undoCloseGoal(db, repos, undo, Date.parse(LATER));
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBeNull();
    const settlement = repos.transactions.byId(undo.createdTransactionIds[0] ?? '');
    expect(settlement?.deletedAt).not.toBeNull();
    expect(balanceOf(repos, pocket.id)).toBe(500_000);
  });

  it('brings back the contribution that the close stopped, with its old end date', () => {
    const { db, repos, clock } = setup();
    const pocket = createGoal(db, repos, input);
    const recurrence = monthlyContribution(repos, pocket.id);
    const undo = closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(repos.recurrences.byId(recurrence.id)?.endDate).toBe(TODAY);
    expect(undo.tombstonedTransactionIds).toHaveLength(1);
    clock.now = LATER;
    undoCloseGoal(db, repos, undo, Date.parse(LATER));
    expect(repos.recurrences.byId(recurrence.id)?.endDate).toBe(recurrence.endDate);
    for (const id of undo.tombstonedTransactionIds) {
      expect(repos.transactions.byId(id)?.deletedAt).toBeNull();
    }
  });

  it('refuses after 10 minutes, and after a change to the goal since', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    const undo = closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(() => undoCloseGoal(db, repos, undo, Date.parse(NOW) + 11 * 60_000)).toThrow();
    repos.transactions.remove(undo.createdTransactionIds[0] ?? '');
    expect(() => undoCloseGoal(db, repos, undo, Date.parse(NOW) + 60_000)).toThrow();
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBe(NOW);
  });

  it('returns the token of «Registra la spesa» with the expense in it', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    const undo = closeGoalWithExpense(db, repos, {
      goalId: pocket.id,
      expense: expenseOf(pocket.id),
      today: TODAY,
      nowIso: NOW,
    });
    // The expense of 4 500 and the 500 back to the parent: the pocket held 5 000.
    expect(undo.createdTransactionIds).toHaveLength(2);
    undoCloseGoal(db, repos, undo, Date.parse(NOW) + 60_000);
    expect(balanceOf(repos, pocket.id)).toBe(500_000);
  });
});

describe('undoCloseGoal with the app’s clocks', () => {
  /**
   * The app passes no fixed stamp: each repository stamps `createdAt` and `deletedAt` when it writes, after the
   * `nowIso` that the screen reads and the close writes as `archivedAt`. `canUndoCloseGoal` needs every stamp at
   * or after `archivedAt`: this order keeps it true.
   */
  function appSetup(): { db: Db; repos: Repos } {
    const db = createTestDatabase();
    const repos = createRepositories(db);
    repos.accounts.create({
      id: 'checking',
      name: 'Conto corrente',
      type: 'checking',
      institution: null,
      openingBalance: 700_000,
      includeInSpendable: true,
      colorIndex: 0,
      icon: 'landmark',
      creditCloseDay: null,
      creditChargeDay: null,
      creditPaymentAccountId: null,
      archivedAt: null,
      sortOrder: 0,
    });
    return { db, repos };
  }

  it('undoes a close with a contribution and a settlement', () => {
    const { db, repos } = appSetup();
    const pocket = createGoal(db, repos, input);
    monthlyContribution(repos, pocket.id);
    const undo = closeGoal(db, repos, pocket.id, TODAY, new Date().toISOString());
    undoCloseGoal(db, repos, undo, Date.now());
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBeNull();
    expect(balanceOf(repos, pocket.id)).toBe(500_000 + 70_000);
  });

  it('undoes «Li ho spesi»: the expense goes too', () => {
    const { db, repos } = appSetup();
    const pocket = createGoal(db, repos, input);
    const undo = closeGoalWithExpense(db, repos, {
      goalId: pocket.id,
      expense: expenseOf(pocket.id),
      today: TODAY,
      nowIso: new Date().toISOString(),
    });
    undoCloseGoal(db, repos, undo, Date.now());
    expect(repos.transactions.list().some((row) => row.kind === 'expense')).toBe(false);
    expect(balanceOf(repos, pocket.id)).toBe(500_000);
  });

  it('refuses once a later write changed what the close left', () => {
    const { db, repos } = appSetup();
    const pocket = createGoal(db, repos, input);
    const recurrence = monthlyContribution(repos, pocket.id);
    const undo = closeGoal(db, repos, pocket.id, TODAY, new Date().toISOString());
    repos.recurrences.update(recurrence.id, { endDate: '2026-09-30' });
    expect(() => undoCloseGoal(db, repos, undo, Date.now())).toThrow(/Cannot undo/);
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBe(undo.closedAt);
    expect(repos.recurrences.byId(recurrence.id)?.endDate).toBe('2026-09-30');
  });
});
