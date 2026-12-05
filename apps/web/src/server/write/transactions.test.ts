import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { FIXTURE_NOW, seedOnboarded } from './fixtures';
import { saveGoal } from './goals';
import { deleteTransaction, restoreTransaction, saveTransaction } from './transactions';
import { writeChanges } from './writeChanges';

let harness: TestDatabase;
let userId: string;

const expense = {
  id: null,
  kind: 'expense',
  buffer: '48.2',
  date: '2026-09-28',
  accountId: 'acc-main',
  toAccountId: null,
  categoryId: 'seed-category-groceries',
  description: ' Esselunga ',
  tagIds: [],
  excludeFromTotals: false,
};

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

type Collection = 'accounts' | 'categories' | 'transactions';
const ENTITY = {
  accounts: 'account',
  categories: 'category',
  transactions: 'transaction',
} as const;

/** Changes a stored row as another device would: straight through the write path, no form rules. */
async function rewrite(collection: Collection, id: string, patch: Record<string, unknown>) {
  const rows: readonly { id: string; updatedAt: string }[] = (
    await readUserData(harness.db, userId)
  )[collection];
  const found = rows.find((row) => row.id === id);
  if (found === undefined) throw new Error(`no ${collection}/${id}`);
  const { updatedAt: _stamp, ...row } = found;
  await writeChanges(
    harness.db,
    userId,
    [{ entity: ENTITY[collection], id, data: { ...row, deletedAt: null, ...patch } }],
    FIXTURE_NOW,
  );
}

const ARCHIVED_AT = { archivedAt: FIXTURE_NOW.toISOString() };

/** The phone's «Chiudi obiettivo» expense (§5.14): the only non-transfer that sits on a pocket. */
async function closeGoalExpense(): Promise<string> {
  const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
  if (!created.ok) throw new Error('not created');
  await rewrite('transactions', created.id, { accountId: 'acc-goal' });
  return created.id;
}

describe('saveTransaction', () => {
  it('refuses an account or a category the user does not have', async () => {
    await onboarded();
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, accountId: 'someone-else' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, missing: 'account' });
    expect(
      await saveTransaction(harness.db, userId, { ...expense, categoryId: 'nope' }, FIXTURE_NOW),
    ).toEqual({ ok: false, missing: 'category' });
  });

  it('edits in place and keeps what the form does not show', async () => {
    await onboarded();
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    const before = (await readUserData(harness.db, userId)).transactions[0];
    const edited = await saveTransaction(
      harness.db,
      userId,
      { ...expense, id: created.id, buffer: '50' },
      FIXTURE_NOW,
    );
    expect(edited).toEqual({ ok: true, id: created.id, closeUndo: null });
    const [after] = (await readUserData(harness.db, userId)).transactions;
    expect(after).toMatchObject({ amount: 5000, createdAt: before?.createdAt, note: before?.note });
  });

  it('saves the note of a new transaction', async () => {
    await onboarded();
    const created = await saveTransaction(
      harness.db,
      userId,
      { ...expense, note: ' Regalo per Ada ' },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error('not created');
    const [row] = (await readUserData(harness.db, userId)).transactions;
    expect(row?.note).toBe('Regalo per Ada');
  });

  it('keeps the note of a row when an edit does not send one', async () => {
    await onboarded();
    const created = await saveTransaction(
      harness.db,
      userId,
      { ...expense, note: 'Regalo per Ada' },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error('not created');
    await saveTransaction(
      harness.db,
      userId,
      { ...expense, id: created.id, buffer: '50' },
      FIXTURE_NOW,
    );
    const [row] = (await readUserData(harness.db, userId)).transactions;
    expect(row).toMatchObject({ amount: 5000, note: 'Regalo per Ada' });
  });
});

/** A pocket account (§5.14) other tests archive to simulate a closed goal. */
function pocketAccount(archived: boolean) {
  return {
    entity: 'account' as const,
    id: 'acc-goal',
    data: {
      id: 'acc-goal',
      name: 'Sofa',
      type: 'pocket' as const,
      institution: null,
      openingBalance: 0,
      includeInSpendable: false,
      colorIndex: 0,
      icon: 'piggy-bank',
      creditCloseDay: null,
      creditChargeDay: null,
      creditPaymentAccountId: null,
      archivedAt: archived ? FIXTURE_NOW.toISOString() : null,
      sortOrder: 2,
      parentAccountId: 'acc-main',
      goalTarget: 10000,
      goalDeadline: null,
      goalStartDate: '2026-01-01',
      createdAt: FIXTURE_NOW.toISOString(),
      deletedAt: null,
    },
  };
}

describe('closed goals (§5.14) are read-only', () => {
  it('refuses to edit or delete a transaction that touches a closed goal', async () => {
    await onboarded();
    await writeChanges(harness.db, userId, [pocketAccount(false)], FIXTURE_NOW);
    const id = await closeGoalExpense();
    await writeChanges(harness.db, userId, [pocketAccount(true)], FIXTURE_NOW);
    expect(await saveTransaction(harness.db, userId, { ...expense, id }, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'closedGoal',
    });
    expect(await deleteTransaction(harness.db, userId, id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'closedGoal',
    });
  });
});

describe('pockets (§5.14): money enters or leaves a goal by transfer only', () => {
  it('refuses an expense or an income on a pocket', async () => {
    await onboarded();
    await writeChanges(harness.db, userId, [pocketAccount(false)], FIXTURE_NOW);
    expect(
      await saveTransaction(harness.db, userId, { ...expense, accountId: 'acc-goal' }, FIXTURE_NOW),
    ).toEqual({ ok: false, missing: 'account' });
  });

  it('refuses moving an existing expense onto a pocket', async () => {
    await onboarded();
    await writeChanges(harness.db, userId, [pocketAccount(false)], FIXTURE_NOW);
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, id: created.id, accountId: 'acc-goal' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, missing: 'account' });
  });

  it('still edits the phone’s close-goal expense, which sits on the pocket', async () => {
    await onboarded();
    await writeChanges(harness.db, userId, [pocketAccount(false)], FIXTURE_NOW);
    const id = await closeGoalExpense();
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, id, accountId: 'acc-goal', description: 'Divano' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: true, id, closeUndo: null });
  });
});

describe('editing a row whose account or category was archived since (§5.4)', () => {
  it('keeps the archived account the row already uses', async () => {
    await onboarded();
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    await rewrite('accounts', 'acc-main', ARCHIVED_AT);
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, id: created.id, buffer: '50' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: true, id: created.id, closeUndo: null });
  });

  it('refuses an archived account or category the row did not use', async () => {
    await onboarded();
    await rewrite('accounts', 'acc-savings', ARCHIVED_AT);
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, id: created.id, accountId: 'acc-savings' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, missing: 'account' });
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, accountId: 'acc-savings' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, missing: 'account' });
  });
});

describe('amounts the keypad cannot type', () => {
  it('still edits a stored amount larger than the keypad types, left as it was', async () => {
    await onboarded();
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    await rewrite('transactions', created.id, { amount: 123456789 });
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, id: created.id, buffer: '1234567.89', description: 'Casa' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: true, id: created.id, closeUndo: null });
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, id: created.id, buffer: '1234568' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, error: 'invalid' });
  });
});

describe('rows that belong to someone else', () => {
  it('answers notFound for a real transaction id that is not the caller’s', async () => {
    await onboarded();
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    const other = (await createTestSession(harness.db, 'Bea')).userId;
    await seedOnboarded(harness.db, other);
    expect(
      await saveTransaction(harness.db, other, { ...expense, id: created.id }, FIXTURE_NOW),
    ).toEqual({ ok: false, error: 'notFound' });
    expect(await deleteTransaction(harness.db, other, created.id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'notFound',
    });
    expect(await restoreTransaction(harness.db, other, created.id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'notFound',
    });
  });
});

describe('deleteTransaction and restoreTransaction', () => {
  it('tombstones, then brings back the same row', async () => {
    await onboarded();
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    expect(await deleteTransaction(harness.db, userId, created.id, FIXTURE_NOW)).toEqual({
      ok: true,
    });
    expect((await readUserData(harness.db, userId)).transactions).toEqual([]);
    expect(await restoreTransaction(harness.db, userId, created.id, FIXTURE_NOW)).toEqual({
      ok: true,
    });
    expect((await readUserData(harness.db, userId)).transactions[0]).toMatchObject({
      id: created.id,
      amount: 4820,
    });
  });

  it('refuses to restore a tombstone older than the undo window', async () => {
    await onboarded();
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    await deleteTransaction(harness.db, userId, created.id, FIXTURE_NOW);
    const later = new Date(FIXTURE_NOW.getTime() + 11 * 60 * 1000);
    expect(await restoreTransaction(harness.db, userId, created.id, later)).toEqual({
      ok: false,
      error: 'notFound',
    });
  });

  it('refuses to restore a tombstone that now touches a closed goal', async () => {
    await onboarded();
    await writeChanges(harness.db, userId, [pocketAccount(false)], FIXTURE_NOW);
    const id = await closeGoalExpense();
    await deleteTransaction(harness.db, userId, id, FIXTURE_NOW);
    await writeChanges(harness.db, userId, [pocketAccount(true)], FIXTURE_NOW);
    expect(await restoreTransaction(harness.db, userId, id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'closedGoal',
    });
  });

  it('refuses to restore a tombstone whose account is no longer live', async () => {
    await onboarded();
    const created = await saveTransaction(harness.db, userId, expense, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    await deleteTransaction(harness.db, userId, created.id, FIXTURE_NOW);
    const data = await readUserData(harness.db, userId);
    const account = data.accounts.find((row) => row.id === 'acc-main');
    if (account === undefined) throw new Error('account missing');
    const { updatedAt: _stamp, ...row } = account;
    await writeChanges(
      harness.db,
      userId,
      [
        {
          entity: 'account',
          id: account.id,
          data: { ...row, archivedAt: FIXTURE_NOW.toISOString() },
        },
      ],
      FIXTURE_NOW,
    );
    expect(await restoreTransaction(harness.db, userId, created.id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'invalid',
    });
  });
});

describe('saveTransaction — closeGoalId (§6.38)', () => {
  async function fundedGoal() {
    await onboarded();
    const goal = await saveGoal(
      harness.db,
      userId,
      {
        id: null,
        name: 'Vacanza',
        icon: 'target',
        colorIndex: 5,
        buffer: '1000',
        deadline: null,
        parentAccountId: 'acc-main',
        savedBuffer: '250',
      },
      FIXTURE_NOW,
    );
    if (!goal.ok) throw new Error('goal not created');
    return goal.id;
  }

  it('books the expense on the pocket and closes it in one write', async () => {
    const goalId = await fundedGoal();
    const result = await saveTransaction(
      harness.db,
      userId,
      { ...expense, accountId: goalId, buffer: '250', closeGoalId: goalId },
      FIXTURE_NOW,
    );
    expect(result.ok).toBe(true);
    const data = await readUserData(harness.db, userId);
    expect(data.accounts.find((a) => a.id === goalId)?.archivedAt).toBe(FIXTURE_NOW.toISOString());
    // The pocket is spent to zero: no settlement transfer.
    expect(
      data.transactions.filter((t) => t.kind === 'transfer' && t.accountId === goalId),
    ).toHaveLength(0);
  });

  it('settles the remainder back to the parent when the expense is partial', async () => {
    const goalId = await fundedGoal();
    const result = await saveTransaction(
      harness.db,
      userId,
      { ...expense, accountId: goalId, buffer: '100', closeGoalId: goalId },
      FIXTURE_NOW,
    );
    expect(result.ok).toBe(true);
    const data = await readUserData(harness.db, userId);
    const settlement = data.transactions.filter(
      (t) => t.kind === 'transfer' && t.accountId === goalId,
    );
    expect(settlement).toHaveLength(1);
    expect(settlement[0]).toMatchObject({ amount: 15000, toAccountId: 'acc-main' });
  });

  it('books an expense dated after today on today', async () => {
    const goalId = await fundedGoal();
    const result = await saveTransaction(
      harness.db,
      userId,
      { ...expense, accountId: goalId, buffer: '250', date: '2099-01-01', closeGoalId: goalId },
      FIXTURE_NOW,
    );
    expect(result.ok).toBe(true);
    const data = await readUserData(harness.db, userId);
    const booked = data.transactions.find((t) => t.kind === 'expense' && t.accountId === goalId);
    expect((booked?.date ?? '9999') < '2099-01-01').toBe(true);
  });

  it('returns the close token with the expense in it («Li ho spesi», D7)', async () => {
    const goalId = await fundedGoal();
    const expenseThatCloses = { ...expense, accountId: goalId, buffer: '250', closeGoalId: goalId };
    const result = await saveTransaction(harness.db, userId, expenseThatCloses, FIXTURE_NOW);
    if (!result.ok || !('id' in result)) throw new Error('save');
    expect(result.closeUndo?.createdTransactionIds).toContain(result.id);
  });

  it('refuses a goal that is not open, and writes nothing', async () => {
    await onboarded();
    const before = (await readUserData(harness.db, userId)).transactions.length;
    expect(
      await saveTransaction(
        harness.db,
        userId,
        { ...expense, closeGoalId: 'acc-main' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, error: 'invalid' });
    expect((await readUserData(harness.db, userId)).transactions).toHaveLength(before);
  });
});
