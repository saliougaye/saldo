import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
import { writeChanges } from '../../../write/writeChanges';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string) {
  const headers = new Headers({ authorization: bearer });
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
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

const meta = { createdAt: FIXTURE_NOW.toISOString(), deletedAt: null };
const categoryRow = (id: string, name: string) => ({
  entity: 'category' as const,
  id,
  data: {
    id,
    name,
    direction: 'expense',
    parentId: null,
    icon: 'cart',
    colorIndex: 1,
    archivedAt: null,
    sortOrder: 50,
    ...meta,
  },
});

/** An onboarded user. With `sport`, «Sport» has one transaction, and «Salute» is free. */
async function member(name: string, sport: boolean) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  if (sport) {
    await writeChanges(
      harness.db,
      session.userId,
      [
        categoryRow('cat-sport', 'Sport'),
        categoryRow('cat-health', 'Salute'),
        {
          entity: 'transaction',
          id: 'tx-1',
          data: {
            id: 'tx-1',
            kind: 'expense',
            amount: 3000,
            date: '2026-09-28',
            accountId: 'acc-main',
            toAccountId: null,
            categoryId: 'cat-sport',
            description: 'Palestra',
            note: null,
            tagIds: [],
            excludeFromTotals: false,
            recurrenceId: null,
            ...meta,
          },
        },
      ],
      FIXTURE_NOW,
    );
  }
  return session;
}

describe('profile.categories (redesign 3.6)', () => {
  it('archives with a move, and the signed token undoes it', async () => {
    const ada = await member('Ada', true);
    const archived = await (await callerFor(ada.bearer)).profile.categories.archive({
      id: 'cat-sport',
      moveToId: 'cat-health',
    });
    expect(archived.moved).toBe(1);
    if (archived.undo === null) throw new Error('undo');

    await expect(
      (await callerFor(ada.bearer)).profile.categories.undoArchive(archived.undo),
    ).resolves.toEqual({ ok: true });
    const list = await (await callerFor(ada.bearer)).profile.categories.list();
    const sport = list.view.expense.find((row) => row.category.id === 'cat-sport');
    expect(sport?.uses).toBe(1);
  });

  it('refuses a token with any signed field changed, then the real token still works', async () => {
    const ada = await member('Ada', true);
    const caller = await callerFor(ada.bearer);
    const archived = await caller.profile.categories.archive({
      id: 'cat-sport',
      moveToId: 'cat-health',
    });
    if (archived.undo === null) throw new Error('undo');
    const real = archived.undo;
    const { undo } = real;
    const changes: Partial<typeof undo>[] = [
      { categoryId: 'cat-health' },
      { moveToId: null },
      { archivedAt: '2026-09-29T09:00:00.000Z' },
      { archivedCategoryIds: [] },
      { moves: [] },
      { moves: [{ fromId: 'cat-sport', transactionIds: [], recurrenceIds: ['rec-x'] }] },
      {
        budgets: [{ id: 'b', categoryIdsBefore: ['cat-sport'], categoryIdsAfter: ['cat-health'] }],
      },
    ];
    for (const change of changes) {
      await expect(
        caller.profile.categories.undoArchive({ ...real, undo: { ...undo, ...change } }),
      ).rejects.toMatchObject({ code: 'CONFLICT' });
    }
    await expect(
      caller.profile.categories.undoArchive({ ...real, signature: `${real.signature}x` }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(caller.profile.categories.undoArchive(real)).resolves.toEqual({ ok: true });
  });

  it('refuses the token of another user, for rows that the other user has too', async () => {
    const ada = await member('Ada', true);
    const bob = await member('Bob', true);
    const archived = await (await callerFor(ada.bearer)).profile.categories.archive({
      id: 'cat-sport',
      moveToId: 'cat-health',
    });
    if (archived.undo === null) throw new Error('undo');
    await expect(
      (await callerFor(bob.bearer)).profile.categories.undoArchive(archived.undo),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(
      (await callerFor(ada.bearer)).profile.categories.undoArchive(archived.undo),
    ).resolves.toEqual({ ok: true });
  });

  it('answers NOT_FOUND for a category of another user, and lists only the own rows', async () => {
    await member('Ada', true);
    const bob = await member('Bob', false);
    const caller = await callerFor(bob.bearer);
    await expect(
      caller.profile.categories.archive({ id: 'cat-sport', moveToId: null }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(caller.profile.categories.restore({ id: 'cat-sport' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(
      caller.profile.categories.save({
        id: 'cat-sport',
        name: 'Mia',
        direction: 'expense',
        parentId: null,
        icon: 'cart',
        colorIndex: 1,
        budgetBuffer: '',
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const list = await caller.profile.categories.list();
    expect(list.categories.map((row) => row.id)).not.toContain('cat-sport');
  });

  it('answers CONFLICT for a stale version', async () => {
    const ada = await member('Ada', true);
    await expect(
      (await callerFor(ada.bearer)).profile.categories.save({
        id: 'cat-sport',
        name: 'Sport e palestra',
        direction: 'expense',
        parentId: null,
        icon: 'cart',
        colorIndex: 1,
        budgetBuffer: '',
        expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('refuses to reorder a category of another user, and her order stays (review 3.6 R8)', async () => {
    const ada = await member('Ada', true);
    const bob = await member('Bob', false);
    const order = async () =>
      (await (await callerFor(ada.bearer)).profile.categories.list()).categories
        .filter((row) => row.parentId === null && row.direction === 'expense')
        .map((row) => [row.id, row.sortOrder]);
    const before = await order();
    await expect(
      (await callerFor(bob.bearer)).profile.categories.reorder({ id: 'cat-sport', direction: 1 }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await order()).toEqual(before);
  });
});
