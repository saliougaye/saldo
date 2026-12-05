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
const template = {
  kind: 'expense',
  amount: 80000,
  accountId: 'acc-main',
  toAccountId: null,
  categoryId: 'seed-category-groceries',
  description: 'Affitto',
  tagIds: [],
  excludeFromTotals: false,
};

/** An onboarded user. With `rent`, «Affitto» monthly since July, with an upcoming row on 2026-10-27. */
async function member(name: string, rent: boolean) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  if (rent) {
    await writeChanges(
      harness.db,
      session.userId,
      [
        {
          entity: 'recurrence',
          id: 'rec-rent',
          data: {
            id: 'rec-rent',
            frequency: 'monthly',
            interval: 1,
            startDate: '2026-07-27',
            endDate: null,
            template,
            ...meta,
          },
        },
        {
          entity: 'transaction',
          id: 'rec-rent:2026-10-27',
          data: {
            id: 'rec-rent:2026-10-27',
            ...template,
            date: '2026-10-27',
            note: null,
            recurrenceId: 'rec-rent',
            ...meta,
          },
        },
      ],
      FIXTURE_NOW,
    );
  }
  return session;
}

const save = {
  id: 'rec-rent',
  buffer: '850',
  description: 'Affitto',
  frequency: 'monthly',
  interval: 1,
  endDate: null,
  scope: 'all',
} as const;

describe('profile.recurrences (redesign 3.6)', () => {
  it('stops with a signed token that only its owner can use', async () => {
    const ada = await member('Ada', true);
    const bob = await member('Bob', true);
    const stopped = await (await callerFor(ada.bearer)).profile.recurrences.stop({
      id: 'rec-rent',
    });
    await expect(
      (await callerFor(bob.bearer)).profile.recurrences.undoStop(stopped.undo),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(
      (await callerFor(ada.bearer)).profile.recurrences.undoStop(stopped.undo),
    ).resolves.toEqual({ ok: true });
  });

  it('refuses a token with any signed field changed, then the real token still works', async () => {
    const ada = await member('Ada', true);
    const caller = await callerFor(ada.bearer);
    const real = (await caller.profile.recurrences.stop({ id: 'rec-rent' })).undo;
    const changes: Partial<typeof real.undo>[] = [
      { recurrenceId: 'rec-other' },
      { stoppedAt: '2026-09-29T09:00:00.000Z' },
      { deleted: !real.undo.deleted },
      { endDateBefore: '2030-01-01' },
      { endDateAfter: '2026-09-30' },
      { tombstonedOccurrenceIds: [] },
    ];
    for (const change of changes) {
      await expect(
        caller.profile.recurrences.undoStop({ ...real, undo: { ...real.undo, ...change } }),
      ).rejects.toMatchObject({ code: 'CONFLICT' });
    }
    await expect(
      caller.profile.recurrences.undoStop({ ...real, signature: `${real.signature}x` }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(caller.profile.recurrences.undoStop(real)).resolves.toEqual({ ok: true });
  });

  it('answers NOT_FOUND for the series of another user, and lists only the own series', async () => {
    await member('Ada', true);
    const bob = await member('Bob', false);
    const caller = await callerFor(bob.bearer);
    await expect(caller.profile.recurrences.save(save)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(caller.profile.recurrences.stop({ id: 'rec-rent' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(caller.profile.recurrences.form({ id: 'rec-rent' })).resolves.toBeNull();
    const list = await caller.profile.recurrences.list();
    expect(list.groups).toEqual([]);
    expect(list.ended).toEqual([]);
  });

  it('answers CONFLICT for a stale version', async () => {
    const ada = await member('Ada', true);
    await expect(
      (await callerFor(ada.bearer)).profile.recurrences.save({
        ...save,
        expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('gives the form its next date and its upcoming count', async () => {
    const ada = await member('Ada', true);
    const form = await (await callerFor(ada.bearer)).profile.recurrences.form({ id: 'rec-rent' });
    expect(form).toMatchObject({ next: '2026-10-27', upcomingCount: 1, name: 'Affitto' });
  });
});
