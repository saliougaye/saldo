import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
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

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

describe('search.query', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.search.query({ query: 'conto' })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('finds the rows of the session user only', async () => {
    const a = await createTestSession(harness.db, 'Ada');
    const b = await createTestSession(harness.db, 'Bea');
    await seedOnboarded(harness.db, a.userId);
    const asA = await callerFor(a.bearer);
    const asB = await callerFor(b.bearer);
    const hitsOf = (result: Awaited<ReturnType<typeof asA.search.query>>) =>
      result.groups.flatMap((group) => group.hits.map((hit) => hit.id));
    expect(hitsOf(await asA.search.query({ query: 'Risparmi' }))).toContain('acc-savings');
    expect(hitsOf(await asB.search.query({ query: 'Risparmi' }))).toEqual([]);
  });

  it('refuses a query longer than the palette allows', async () => {
    const a = await createTestSession(harness.db);
    const caller = await callerFor(a.bearer);
    await expect(caller.search.query({ query: 'x'.repeat(10_000) })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });
});
