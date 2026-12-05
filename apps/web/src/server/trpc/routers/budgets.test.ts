import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { readUserData } from '../../userData/read';
import { FIXTURE_NOW, seedOnboarded } from '../../write/fixtures';
import { writeChanges } from '../../write/writeChanges';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
}

/** An onboarded user with two top-level expense categories: the seed's groceries, and «Svago». */
async function onboarded(name?: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  await writeChanges(
    harness.db,
    session.userId,
    [
      {
        entity: 'category',
        id: 'cat-fun',
        data: {
          id: 'cat-fun',
          name: 'Svago',
          direction: 'expense',
          parentId: null,
          icon: 'film',
          colorIndex: 8,
          archivedAt: null,
          sortOrder: 90,
          createdAt: FIXTURE_NOW.toISOString(),
          deletedAt: null,
        },
      },
    ],
    FIXTURE_NOW,
  );
  const categories = (await readUserData(harness.db, session.userId)).categories.filter(
    (row) => row.direction === 'expense' && row.parentId === null,
  );
  const [food, fun] = categories;
  if (food === undefined || fun === undefined) throw new Error('categories');
  return { ...session, food, fun };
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

describe('budgets router', () => {
  it('refuses a request without a session', async () => {
    await expect((await callerFor(null)).budgets.list()).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('creates, deletes and restores a budget', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const { id } = await caller.budgets.save({
      id: null,
      categoryIds: [session.food.id],
      buffer: '480',
    });
    // A context reads `UserData` once: each read after a write takes a new caller, as a new request does.
    const fresh = async () => callerFor(session.bearer);
    expect((await (await fresh()).budgets.list()).items.map((item) => item.budget.id)).toEqual([
      id,
    ]);
    const form = await (await fresh()).budgets.form({ id });
    await caller.budgets.delete({ id, expectedUpdatedAt: form?.updatedAt ?? '' });
    expect((await (await fresh()).budgets.list()).items).toEqual([]);
    await caller.budgets.restore({ id });
    expect((await (await fresh()).budgets.list()).items).toHaveLength(1);
  });

  it('marks a taken category, and refuses it', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.budgets.save({ id: null, categoryIds: [session.food.id], buffer: '100' });
    const form = await (await callerFor(session.bearer)).budgets.form({ id: null });
    expect(form?.tiles.find((tile) => tile.id === session.food.id)?.taken).toBe(true);
    await expect(
      caller.budgets.save({ id: null, categoryIds: [session.food.id], buffer: '50' }),
    ).rejects.toMatchObject({ message: 'taken' });
  });

  it('offers «Il solito» of the whole set for a budget of several categories (review 3.5)', async () => {
    // Bug: an edit of «Spesa e Svago» offered the usual of Spesa alone.
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    for (const month of ['06', '07', '08']) {
      for (const [categoryId, buffer] of [
        [session.food.id, '300'],
        [session.fun.id, '100'],
      ] as const) {
        await caller.transactions.save({
          id: null,
          kind: 'expense',
          buffer,
          date: `2026-${month}-15`,
          accountId: 'acc-main',
          toAccountId: null,
          categoryId,
          description: '',
          tagIds: [],
          excludeFromTotals: false,
        });
      }
    }
    const { id } = await caller.budgets.save({
      id: null,
      categoryIds: [session.food.id, session.fun.id],
      buffer: '500',
    });
    const form = await (await callerFor(session.bearer)).budgets.form({ id });
    expect(form?.heldLimits?.usual).toBe(40000);
    // One tile chosen: its own choices.
    expect(form?.tiles.find((tile) => tile.id === session.food.id)?.limits?.usual).toBe(30000);
    expect(form?.tiles.find((tile) => tile.id === session.fun.id)?.limits?.usual).toBe(10000);
    expect((await (await callerFor(session.bearer)).budgets.form({ id: null }))?.heldLimits).toBe(
      null,
    );
  });

  it('ignores a bad prefill of a link', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const form = await caller.budgets.form({ id: null, category: 'nope', amount: '-3' });
    expect(form).toMatchObject({ categoryIds: [], buffer: '' });
    const long = await caller.budgets.form({ id: null, category: 'x'.repeat(500) });
    expect(long?.categoryIds).toEqual([]);
  });

  it('refuses to touch another user’s budget that works for its owner', async () => {
    const owner = await onboarded('Owner');
    const stranger = await onboarded('Stranger');
    const mine = await callerFor(owner.bearer);
    const { id } = await mine.budgets.save({
      id: null,
      categoryIds: [owner.food.id],
      buffer: '100',
    });
    const form = await (await callerFor(owner.bearer)).budgets.form({ id });
    const theirs = await callerFor(stranger.bearer);
    expect(await theirs.budgets.form({ id })).toBeNull();
    await expect(
      theirs.budgets.save({
        id,
        categoryIds: [stranger.fun.id],
        buffer: '1',
        expectedUpdatedAt: form?.updatedAt ?? undefined,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      theirs.budgets.delete({ id, expectedUpdatedAt: form?.updatedAt ?? '' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await mine.budgets.delete({ id, expectedUpdatedAt: form?.updatedAt ?? '' });
    await expect(theirs.budgets.restore({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(mine.budgets.restore({ id })).resolves.toEqual({ ok: true });
  });

  it('refuses a stale version on edit and delete (CONFLICT)', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const { id } = await caller.budgets.save({
      id: null,
      categoryIds: [session.food.id],
      buffer: '100',
    });
    await expect(
      caller.budgets.save({
        id,
        categoryIds: [session.food.id],
        buffer: '2',
        expectedUpdatedAt: 'stale',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(caller.budgets.delete({ id, expectedUpdatedAt: 'stale' })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
  });
});
