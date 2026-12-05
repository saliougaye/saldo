import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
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

describe('profile.menu (redesign 3.6)', () => {
  it('gives a member the counts of the seed and no Admin group', async () => {
    const member = await createTestSession(harness.db, 'Ada');
    await seedOnboarded(harness.db, member.userId);
    const menu = await (await callerFor(member.bearer)).profile.menu();
    expect(menu.who).toMatchObject({ name: 'Ada', email: null, admin: false });
    expect(menu.counts.categories).toBeGreaterThan(0);
    expect(menu.counts.recurrences).toBe(0);
    expect(menu.admin).toBeNull();
  });

  it('gives an admin the Admin group, read from the database on each call', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    await seedOnboarded(harness.db, admin.userId);
    const menu = await (await callerFor(admin.bearer)).profile.menu();
    expect(menu.who.admin).toBe(true);
    expect(menu.admin).not.toBeNull();
    expect(menu.admin?.accounts).toBe(1);
  });

  it('works for an admin who never onboarded (no settings row)', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    const menu = await (await callerFor(admin.bearer)).profile.menu();
    expect(menu.counts).toEqual({ categories: 0, tags: 0, budgets: 0, recurrences: 0, goals: 0 });
    expect(menu.admin).not.toBeNull();
  });
});
