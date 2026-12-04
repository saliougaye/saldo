import type { UserData } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { readUserData } from '../../userData/read';
import { FIXTURE_NOW, seedOnboarded } from '../../write/fixtures';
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

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

describe('home router', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.home.remaining({})).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('gives each user their own figures', async () => {
    const a = await createTestSession(harness.db, 'Ada');
    const b = await createTestSession(harness.db, 'Bea');
    await seedOnboarded(harness.db, a.userId);
    await seedOnboarded(harness.db, b.userId);
    const asA = await callerFor(a.bearer);
    await asA.transactions.save(expense);
    expect((await (await callerFor(a.bearer)).home.remaining({})).spent).toBe(4820);
    expect((await (await callerFor(b.bearer)).home.remaining({})).spent).toBe(0);
  });

  it('reads the projection one time for a batch', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    let reads = 0;
    const caller = createCaller(
      await createContext({
        headers: new Headers({ authorization: session.bearer }),
        db: harness.db,
        now: FIXTURE_NOW,
        load: (db, userId): Promise<UserData> => {
          reads += 1;
          return readUserData(db, userId);
        },
      }),
    );
    await Promise.all([
      caller.home.remaining({}),
      caller.home.calendar({}),
      caller.home.budgets({}),
    ]);
    expect(reads).toBe(1);
  });

  it('falls back to the current period for a date ahead', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    const caller = await callerFor(session.bearer);
    const current = await caller.home.remaining({});
    const ahead = await caller.home.remaining({ period: '2099-01-01' });
    expect(ahead.period).toEqual(current.period);
    expect(ahead.period.isCurrent).toBe(true);
    expect(ahead.period.start <= '2026-09-29' && '2026-09-29' <= ahead.period.end).toBe(true);
  });
});
