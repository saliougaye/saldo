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

/** An onboarded user with «Famiglia» and «Vacanze», and one transaction that carries «Famiglia». */
async function member(name: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  await writeChanges(
    harness.db,
    session.userId,
    [
      { entity: 'tag', id: 'tag-family', data: { id: 'tag-family', name: 'Famiglia', ...meta } },
      { entity: 'tag', id: 'tag-trip', data: { id: 'tag-trip', name: 'Vacanze', ...meta } },
      {
        entity: 'transaction',
        id: 'tx-1',
        data: {
          id: 'tx-1',
          kind: 'expense',
          amount: 1000,
          date: '2026-09-28',
          accountId: 'acc-main',
          toAccountId: null,
          categoryId: 'seed-category-groceries',
          description: '',
          note: null,
          tagIds: ['tag-family'],
          excludeFromTotals: false,
          recurrenceId: null,
          ...meta,
        },
      },
    ],
    FIXTURE_NOW,
  );
  return session;
}

const otherRows = [{ id: 'tx-x', tagIdsBefore: ['tag-family'], tagIdsAfter: [] }];

describe('profile.tags (redesign 3.6)', () => {
  it('deletes with a signed token that only its owner can use', async () => {
    const ada = await member('Ada');
    const bob = await member('Bob');
    const deleted = await (await callerFor(ada.bearer)).profile.tags.delete({ id: 'tag-family' });
    await expect(
      (await callerFor(bob.bearer)).profile.tags.undoDelete(deleted.undo),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(
      (await callerFor(ada.bearer)).profile.tags.undoDelete(deleted.undo),
    ).resolves.toEqual({ ok: true });
  });

  it('refuses a delete token with any signed field changed, then the real one works', async () => {
    const ada = await member('Ada');
    const caller = await callerFor(ada.bearer);
    const real = (await caller.profile.tags.delete({ id: 'tag-family' })).undo;
    const changes: Partial<typeof real.undo>[] = [
      { tagId: 'tag-trip' },
      { deletedAt: '2026-09-29T09:00:00.000Z' },
      { transactions: [] },
      { recurrences: otherRows },
    ];
    for (const change of changes) {
      await expect(
        caller.profile.tags.undoDelete({ ...real, undo: { ...real.undo, ...change } }),
      ).rejects.toMatchObject({ code: 'CONFLICT' });
    }
    await expect(
      caller.profile.tags.undoDelete({ ...real, signature: `${real.signature}x` }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(caller.profile.tags.undoDelete(real)).resolves.toEqual({ ok: true });
  });

  it('refuses a merge token with any signed field changed, or of another user', async () => {
    const ada = await member('Ada');
    const bob = await member('Bob');
    const caller = await callerFor(ada.bearer);
    const real = (await caller.profile.tags.merge({ sourceId: 'tag-family', targetId: 'tag-trip' }))
      .undo;
    const changes: Partial<typeof real.undo>[] = [
      { sourceId: 'tag-trip' },
      { targetId: 'tag-family' },
      { mergedAt: '2026-09-29T09:00:00.000Z' },
      { transactions: [] },
      { recurrences: otherRows },
    ];
    for (const change of changes) {
      await expect(
        caller.profile.tags.undoMerge({ ...real, undo: { ...real.undo, ...change } }),
      ).rejects.toMatchObject({ code: 'CONFLICT' });
    }
    await expect((await callerFor(bob.bearer)).profile.tags.undoMerge(real)).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await expect(caller.profile.tags.undoMerge(real)).resolves.toEqual({ ok: true });
  });

  it('answers NOT_FOUND for the tag of another user', async () => {
    await member('Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    await seedOnboarded(harness.db, bob.userId);
    const caller = await callerFor(bob.bearer);
    await expect(
      caller.profile.tags.merge({ sourceId: 'tag-family', targetId: 'tag-trip' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(caller.profile.tags.delete({ id: 'tag-family' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(
      caller.profile.tags.rename({ id: 'tag-family', name: 'Casa' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect((await caller.profile.tags.list()).rows).toEqual([]);
  });

  it('answers CONFLICT for a stale version, and refuses a taken name', async () => {
    const ada = await member('Ada');
    const caller = await callerFor(ada.bearer);
    await expect(
      caller.profile.tags.rename({
        id: 'tag-family',
        name: 'Casa',
        expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(caller.profile.tags.create({ name: 'vacanze' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });
});
