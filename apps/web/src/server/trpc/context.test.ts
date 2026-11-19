import type { UserData } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { FIXTURE_NOW, seedOnboarded } from '../write/fixtures';
import { createContext } from './context';

let harness: TestDatabase;

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

describe('createContext', () => {
  it('has no user without a session', async () => {
    const ctx = await createContext({ headers: new Headers(), db: harness.db, now: FIXTURE_NOW });
    expect(ctx.user).toBeNull();
    await expect(ctx.userData()).rejects.toThrow('no user');
  });

  it('reads the projection one time, however many procedures ask', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    let reads = 0;
    const ctx = await createContext({
      headers: new Headers({ authorization: session.bearer }),
      db: harness.db,
      now: FIXTURE_NOW,
      load: (db, userId): Promise<UserData> => {
        reads += 1;
        return readUserData(db, userId);
      },
    });
    const [a, b, c] = await Promise.all([ctx.userData(), ctx.userData(), ctx.userData()]);
    expect(reads).toBe(1);
    expect(a).toBe(b);
    expect(b).toBe(c);
    expect(a.accounts.map((account) => account.id).sort()).toEqual(['acc-main', 'acc-savings']);
  });

  it('gives today in the user time zone', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    // 23:30 UTC on 2026-09-29 is already 2026-09-30 in Europe/Rome.
    const ctx = await createContext({
      headers: new Headers({ authorization: session.bearer }),
      db: harness.db,
      now: new Date('2026-09-29T23:30:00.000Z'),
    });
    expect(await ctx.today()).toEqual({ today: '2026-09-30', timeZone: 'Europe/Rome' });
  });
});
