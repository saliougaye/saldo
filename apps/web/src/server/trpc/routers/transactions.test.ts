import { TRPCError } from '@trpc/server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../write/fixtures';
import { saveGoal } from '../../write/goals';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';
import { WriteFailed } from '../writeFailed';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
}

async function onboarded(name?: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  return session;
}

const expense = {
  id: null,
  kind: 'expense' as const,
  buffer: '48.2',
  date: '2026-09-28',
  accountId: 'acc-main',
  toAccountId: null,
  categoryId: 'seed-category-groceries',
  description: 'Esselunga',
  tagIds: [],
  excludeFromTotals: false,
};

/** The ids of the rows that `byPeriod` lists up to today. */
async function listed(caller: Awaited<ReturnType<typeof callerFor>>): Promise<string[]> {
  const view = await caller.transactions.byPeriod({});
  return view.days.flatMap((day) => day.rows.map((row) => row.id));
}

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

describe('transactions router', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.transactions.byPeriod({})).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    await expect(caller.transactions.save(expense)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('saves, lists, deletes and restores', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const saved = await caller.transactions.save({ ...expense, note: 'Regalo' });
    expect(saved).toEqual({ ok: true, id: expect.any(String), closeUndo: null });
    expect(await listed(caller)).toEqual([saved.id]);
    await caller.transactions.delete({ id: saved.id });
    expect(await listed(await callerFor(session.bearer))).toEqual([]);
    await caller.transactions.restore({ id: saved.id });
    expect(await listed(await callerFor(session.bearer))).toEqual([saved.id]);
  });

  it('a refused write carries its reason', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const refused = await caller.transactions
      .save({ ...expense, id: 'not-there' })
      .catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(TRPCError);
    expect(refused).toMatchObject({ code: 'NOT_FOUND' });
    expect((refused as TRPCError).cause).toBeInstanceOf(WriteFailed);
    expect((refused as TRPCError).cause).toMatchObject({ reason: 'notFound' });
  });

  it('a form with a missing field is a refused write', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await expect(caller.transactions.save({ ...expense, buffer: '' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('user B cannot delete a row of user A', async () => {
    const a = await onboarded('Ada');
    const b = await onboarded('Bea');
    const asA = await callerFor(a.bearer);
    const saved = await asA.transactions.save(expense);
    await expect(
      (await callerFor(b.bearer)).transactions.delete({ id: saved.id }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await listed(await callerFor(a.bearer))).toEqual([saved.id]);
  });

  it('the composer data holds the live accounts with their balance', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.transactions.save(expense);
    const data = await (await callerFor(session.bearer)).transactions.composer();
    expect(data.accounts.map((account) => [account.id, account.balance])).toEqual([
      ['acc-main', 100000 - 4820],
      ['acc-savings', 0],
    ]);
    expect(data.defaultAccountId).toBe('acc-main');
    expect(data.recent.map((payee) => payee.description)).toEqual(['Esselunga']);
  });

  // Bug (visual review §5): a goal top-up or a transfer out of savings is the newest row, so the composer
  // picked the savings account for a new expense. The default skips transfers.
  it('the composer default account skips a newer transfer', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const transfer = {
      ...expense,
      kind: 'transfer' as const,
      buffer: '10',
      categoryId: null,
      description: '',
    };
    // Fund the savings account first, so the newest transfer does not overdraw it.
    await caller.transactions.save({
      ...transfer,
      date: '2026-09-20',
      accountId: 'acc-main',
      toAccountId: 'acc-savings',
    });
    await caller.transactions.save(expense);
    await caller.transactions.save({
      ...transfer,
      date: '2026-09-29',
      accountId: 'acc-savings',
      toAccountId: 'acc-main',
    });
    const data = await (await callerFor(session.bearer)).transactions.composer();
    expect(data.defaultAccountId).toBe('acc-main');
  });

  it('the facets name the accounts, the tags and the categories of the user', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const { tag } = await caller.transactions.createTag({ name: 'viaggio' });
    const options = await (await callerFor(session.bearer)).transactions.facets();
    expect(options.accounts.map((account) => account.id)).toEqual(['acc-main', 'acc-savings']);
    expect(options.tags).toEqual([{ id: tag.id, name: 'viaggio' }]);
    expect(
      options.categories.find((category) => category.id === 'seed-category-groceries'),
    ).toMatchObject({
      name: expect.any(String),
      icon: expect.any(String),
      parentId: null,
    });
  });

  it('the form of a row goes to its owner only', async () => {
    const a = await onboarded('Ada');
    const b = await onboarded('Bea');
    const asA = await callerFor(a.bearer);
    const saved = await asA.transactions.save({ ...expense, note: 'Scontrino' });
    const form = await (await callerFor(a.bearer)).transactions.form({ id: saved.id });
    expect(form).toMatchObject({ mode: 'edit', id: saved.id, note: 'Scontrino' });
    expect(form?.initial.description).toBe('Esselunga');
    expect(await (await callerFor(b.bearer)).transactions.form({ id: saved.id })).toBeNull();
  });

  // Review 3.4, fix 2: a link's prefill is URL text. A bad value is dropped, and the form still opens.
  it('a link with a bad date, kind or amount still opens the new form, without them', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const form = await caller.transactions.form({
      id: null,
      prefill: {
        from: 'acc-main',
        to: 'acc-savings',
        date: '2026-10-05T10:00',
        kind: 'x'.repeat(40),
        amount: '1e5',
        description: 'd'.repeat(500),
      },
    });
    expect(form?.initial).toMatchObject({
      kind: 'transfer',
      accountId: 'acc-main',
      toAccountId: 'acc-savings',
      buffer: '',
      description: '',
    });
    expect(form?.initial.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('otherPeriods finds the search in the periods that are not on screen', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    // `expense` is dated 2026-09-28. Ask from a period that does not hold it.
    await caller.transactions.save(expense);
    const filters = {
      query: 'esselunga',
      accountId: null,
      categoryId: null,
      direction: 'all' as const,
      tagIds: [],
      onlyExcluded: false,
    };
    const fresh = await callerFor(session.bearer);
    const elsewhere = await fresh.transactions.otherPeriods({ period: '2026-06-15', filters });
    expect(elsewhere).toHaveLength(1);
    expect(elsewhere[0]?.rows.map((row) => row.title)).toEqual(['Esselunga']);
    // The period on screen is not «another period».
    expect(await fresh.transactions.otherPeriods({ period: '2026-09-28', filters })).toEqual([]);
  });
});

describe('transactions router — «Li ho spesi» (redesign 3.5, D7)', () => {
  it('returns the close token of the expense that closes a goal', async () => {
    const session = await onboarded();
    const goal = await saveGoal(
      harness.db,
      session.userId,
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
    if (!goal.ok) throw new Error('goal');
    const caller = await callerFor(session.bearer);
    const result = await caller.transactions.save({
      ...expense,
      accountId: goal.id,
      buffer: '250',
      closeGoalId: goal.id,
    });
    expect(typeof result.closeUndo?.expectedUpdatedAt).toBe('string');
    expect(result.closeUndo?.undo.createdTransactionIds).toContain(result.id);
  });
});
