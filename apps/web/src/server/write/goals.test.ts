import { accountBalances } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { archiveAccount, saveAccount } from './accounts';
import { FIXTURE_NOW, seedOnboarded } from './fixtures';
import { closeGoal, restoreGoal, saveGoal, undoCloseGoal } from './goals';
import { saveTransaction } from './transactions';
import { writeChanges } from './writeChanges';

let harness: TestDatabase;
let userId: string;

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

async function onboarded() {
  userId = (await createTestSession(harness.db)).userId;
  await seedOnboarded(harness.db, userId);
}
const accounts = async () => (await readUserData(harness.db, userId)).accounts;
/** Every account's balance on the fixture's day, read from the stored rows. */
const balances = async () => {
  const data = await readUserData(harness.db, userId);
  return accountBalances(data.accounts, data.transactions, FIXTURE_NOW.toISOString().slice(0, 10));
};

const cardInput = {
  id: null,
  name: 'Carta',
  institution: '',
  type: 'credit_card',
  buffer: '0',
  includeInSpendable: true,
  colorIndex: 1,
  icon: 'card',
  creditCloseDay: null,
  creditChargeDay: null,
  creditPaymentAccountId: null,
};

const input = {
  id: null,
  name: ' Vacanza ',
  icon: 'target',
  colorIndex: 5,
  buffer: '1000',
  deadline: '2027-06-01',
  parentAccountId: 'acc-main',
  savedBuffer: '',
};

describe('saveGoal — new', () => {
  it('moves «Già da parte» by a transfer in the same write', async () => {
    await onboarded();
    const result = await saveGoal(
      harness.db,
      userId,
      { ...input, savedBuffer: '250' },
      FIXTURE_NOW,
    );
    if (!result.ok) throw new Error('not created');
    const data = await readUserData(harness.db, userId);
    expect(data.transactions).toHaveLength(1);
    expect(data.transactions[0]).toMatchObject({
      kind: 'transfer',
      amount: 25000,
      accountId: 'acc-main',
      toAccountId: result.id,
    });
  });

  it('refuses a parent that cannot hold a goal', async () => {
    await onboarded();
    // acc-savings is a savings account (allowed); a card and an unknown id are not.
    const card = await saveAccount(harness.db, userId, { ...cardInput }, FIXTURE_NOW);
    if (!card.ok) throw new Error('card not created');
    for (const parentAccountId of [card.id, 'nope']) {
      expect(
        await saveGoal(harness.db, userId, { ...input, parentAccountId }, FIXTURE_NOW),
      ).toEqual({
        ok: false,
        error: 'invalid',
      });
    }
  });
});

describe('saveGoal — edit', () => {
  it('changes name, look, target and deadline, and never the parent', async () => {
    await onboarded();
    const created = await saveGoal(harness.db, userId, input, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    const edited = await saveGoal(
      harness.db,
      userId,
      {
        ...input,
        id: created.id,
        name: 'Viaggio',
        buffer: '2000',
        deadline: null,
        parentAccountId: 'acc-savings',
      },
      FIXTURE_NOW,
    );
    expect(edited).toEqual({ ok: true, id: created.id });
    expect((await accounts()).find((a) => a.id === created.id)).toMatchObject({
      name: 'Viaggio',
      goalTarget: 200000,
      goalDeadline: null,
      parentAccountId: 'acc-main',
    });
  });

  it('lets an expired goal be renamed without a new deadline', async () => {
    await onboarded();
    const created = await saveGoal(harness.db, userId, input, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    // The deadline passes: today is now a year later.
    const later = new Date('2027-09-01T10:00:00.000Z');
    expect(
      await saveGoal(harness.db, userId, { ...input, id: created.id, name: 'Vacanza 2' }, later),
    ).toEqual({
      ok: true,
      id: created.id,
    });
  });
});

describe('closeGoal', () => {
  async function fundedGoal() {
    await onboarded();
    const created = await saveGoal(
      harness.db,
      userId,
      { ...input, savedBuffer: '250' },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error('not created');
    return created.id;
  }

  it('returns the money to the parent and archives the pocket', async () => {
    const id = await fundedGoal();
    expect(await closeGoal(harness.db, userId, id, FIXTURE_NOW)).toMatchObject({ ok: true });
    const data = await readUserData(harness.db, userId);
    expect(data.accounts.find((a) => a.id === id)?.archivedAt).toBe(FIXTURE_NOW.toISOString());
    const back = data.transactions.find((t) => t.accountId === id);
    expect(back).toMatchObject({ kind: 'transfer', amount: 25000, toAccountId: 'acc-main' });
  });

  it('drops a future contribution instead of draining the parent later', async () => {
    const id = await fundedGoal();
    const future = await saveTransaction(
      harness.db,
      userId,
      {
        id: null,
        kind: 'transfer',
        buffer: '10',
        date: '2026-10-15',
        accountId: 'acc-main',
        toAccountId: id,
        categoryId: null,
        description: '',
        tagIds: [],
        excludeFromTotals: false,
      },
      FIXTURE_NOW,
    );
    expect(future.ok).toBe(true);
    await closeGoal(harness.db, userId, id, FIXTURE_NOW);
    const data = await readUserData(harness.db, userId);
    expect(data.transactions.some((t) => t.date === '2026-10-15')).toBe(false);
  });
});

describe('restoreGoal', () => {
  it('reopens a closed goal empty, from today', async () => {
    await onboarded();
    const created = await saveGoal(harness.db, userId, input, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    await closeGoal(harness.db, userId, created.id, FIXTURE_NOW);
    expect(await restoreGoal(harness.db, userId, created.id, FIXTURE_NOW)).toEqual({ ok: true });
    expect((await accounts()).find((a) => a.id === created.id)).toMatchObject({
      archivedAt: null,
      goalStartDate: '2026-09-29',
    });
  });

  it('stays closed while its account is archived', async () => {
    await onboarded();
    const created = await saveGoal(harness.db, userId, input, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    await closeGoal(harness.db, userId, created.id, FIXTURE_NOW);
    await archiveAccount(harness.db, userId, 'acc-main', FIXTURE_NOW);
    expect(await restoreGoal(harness.db, userId, created.id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'parentArchived',
    });
  });
});

describe('closeGoal — parity with the phone’s closeGoalIn', () => {
  // saveTransaction refuses an expense on a pocket until «Registra la spesa» (Task 6), so the
  // expense the phone's scenario books is written straight to the store.
  async function bookExpense(accountId: string, amount: number) {
    await writeChanges(
      harness.db,
      userId,
      [
        {
          entity: 'transaction',
          id: 'expense-on-pocket',
          data: {
            kind: 'expense',
            amount,
            date: '2026-09-28',
            accountId,
            toAccountId: null,
            categoryId: 'seed-category-groceries',
            description: '',
            note: null,
            tagIds: [],
            excludeFromTotals: false,
            recurrenceId: null,
            createdAt: FIXTURE_NOW.toISOString(),
            deletedAt: null,
          },
        },
      ],
      FIXTURE_NOW,
    );
  }

  it('returns what is left after an expense: 250.00 aside, 30.00 spent, 220.00 back', async () => {
    await onboarded();
    const created = await saveGoal(
      harness.db,
      userId,
      { ...input, savedBuffer: '250' },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error('not created');
    await bookExpense(created.id, 3000);
    await closeGoal(harness.db, userId, created.id, FIXTURE_NOW);
    const data = await readUserData(harness.db, userId);
    const settlement = data.transactions.find(
      (t) => t.kind === 'transfer' && t.accountId === created.id,
    );
    expect(settlement).toMatchObject({ amount: 22000, toAccountId: 'acc-main' });
  });

  it('tops up a pocket that spent more than it held, from the parent', async () => {
    await onboarded();
    const created = await saveGoal(
      harness.db,
      userId,
      { ...input, savedBuffer: '500' },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error('not created');
    await bookExpense(created.id, 60000);
    await closeGoal(harness.db, userId, created.id, FIXTURE_NOW);
    const data = await readUserData(harness.db, userId);
    expect(
      data.transactions.find((t) => t.toAccountId === created.id && t.amount === 10000),
    ).toMatchObject({ kind: 'transfer', accountId: 'acc-main' });
  });
});

describe('undoCloseGoal (redesign 3.5, D7)', () => {
  async function closedGoal() {
    await onboarded();
    const saved = await saveGoal(
      harness.db,
      userId,
      {
        id: null,
        name: 'Viaggio',
        icon: 'plane',
        colorIndex: 3,
        buffer: '1000',
        deadline: null,
        parentAccountId: 'acc-main',
        savedBuffer: '200',
      },
      FIXTURE_NOW,
    );
    if (!saved.ok) throw new Error('goal');
    const before = await balances();
    const closed = await closeGoal(harness.db, userId, saved.id, FIXTURE_NOW);
    if (!closed.ok) throw new Error('close');
    const pocket = (await accounts()).find((row) => row.id === saved.id);
    if (pocket === undefined) throw new Error('pocket');
    return { id: saved.id, undo: closed.undo, version: pocket.updatedAt, before };
  }

  it('reverts the whole close: the goal opens with its money, the settlement goes', async () => {
    const { id, undo, version, before } = await closedGoal();
    expect(undo.createdTransactionIds).toHaveLength(1);
    expect((await balances()).get(id)).toBe(0);
    const later = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(await undoCloseGoal(harness.db, userId, undo, version, later)).toEqual({ ok: true });
    const data = await readUserData(harness.db, userId);
    expect(data.accounts.find((row) => row.id === id)?.archivedAt).toBeNull();
    expect(data.transactions.some((row) => undo.createdTransactionIds.includes(row.id))).toBe(
      false,
    );
    const after = await balances();
    expect(after.get(id)).toBe(20000);
    expect(after.get('acc-main')).toBe(before.get('acc-main'));
  });

  it('reverts «Li ho spesi» end to end: the expense and the rest go, the goal opens with its money', async () => {
    await onboarded();
    const saved = await saveGoal(
      harness.db,
      userId,
      { ...input, deadline: null, savedBuffer: '400' },
      FIXTURE_NOW,
    );
    if (!saved.ok) throw new Error('goal');
    const before = await balances();
    const spent = await saveTransaction(
      harness.db,
      userId,
      {
        id: null,
        kind: 'expense',
        buffer: '250',
        date: '2026-09-28',
        accountId: saved.id,
        toAccountId: null,
        categoryId: 'seed-category-groceries',
        description: 'Volo',
        tagIds: [],
        excludeFromTotals: false,
        closeGoalId: saved.id,
      },
      FIXTURE_NOW,
    );
    if (!spent.ok || spent.closeUndo === null) throw new Error('spent');
    const closedBalances = await balances();
    expect(closedBalances.get(saved.id)).toBe(0);
    expect(closedBalances.get('acc-main')).toBe((before.get('acc-main') ?? 0) + 15000);
    const pocket = (await accounts()).find((row) => row.id === saved.id);
    if (pocket === undefined) throw new Error('pocket');
    expect(pocket.archivedAt).not.toBeNull();

    const later = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(
      await undoCloseGoal(harness.db, userId, spent.closeUndo, pocket.updatedAt, later),
    ).toEqual({ ok: true });
    const data = await readUserData(harness.db, userId);
    expect(data.accounts.find((row) => row.id === saved.id)?.archivedAt).toBeNull();
    expect(data.transactions.some((row) => row.id === spent.id)).toBe(false);
    const after = await balances();
    expect(after.get(saved.id)).toBe(40000);
    expect(after.get('acc-main')).toBe(before.get('acc-main'));
  });

  it('refuses after 10 minutes, and after a later edit of the goal', async () => {
    const { undo, version } = await closedGoal();
    const late = new Date(FIXTURE_NOW.getTime() + 11 * 60_000);
    expect(await undoCloseGoal(harness.db, userId, undo, version, late)).toEqual({
      ok: false,
      error: 'conflict',
    });
    const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(await undoCloseGoal(harness.db, userId, undo, 'stale-version', soon)).toEqual({
      ok: false,
      error: 'conflict',
    });
  });

  it('refuses a token that names a row outside the goal', async () => {
    const { undo, version } = await closedGoal();
    const other = await saveTransaction(
      harness.db,
      userId,
      {
        id: null,
        kind: 'transfer',
        buffer: '5',
        date: '2026-09-28',
        accountId: 'acc-main',
        toAccountId: 'acc-savings',
        categoryId: null,
        description: '',
        tagIds: [],
        excludeFromTotals: false,
      },
      FIXTURE_NOW,
    );
    if (!other.ok) throw new Error('transfer');
    const crafted = { ...undo, createdTransactionIds: [other.id] };
    const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(await undoCloseGoal(harness.db, userId, crafted, version, soon)).toEqual({
      ok: false,
      error: 'conflict',
    });
    expect(
      (await readUserData(harness.db, userId)).transactions.some((row) => row.id === other.id),
    ).toBe(true);
  });

  it('refuses the token of another user, which works for its owner', async () => {
    const { undo, version } = await closedGoal();
    const owner = userId;
    const stranger = (await createTestSession(harness.db, 'Altro')).userId;
    await seedOnboarded(harness.db, stranger);
    const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(await undoCloseGoal(harness.db, stranger, undo, version, soon)).toEqual({
      ok: false,
      error: 'notFound',
    });
    expect(await undoCloseGoal(harness.db, owner, undo, version, soon)).toEqual({ ok: true });
  });
});
