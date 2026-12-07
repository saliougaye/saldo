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

function expense(date: string, buffer: string) {
  return {
    id: null,
    kind: 'expense' as const,
    buffer,
    date,
    accountId: 'acc-main',
    toAccountId: null,
    categoryId: 'seed-category-groceries',
    description: 'Esselunga',
    tagIds: [],
    excludeFromTotals: false,
  };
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

describe('period router', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.period.picker({ year: 2026, month: 9 })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('gives the spending of each month, from the first transaction to the current month', async () => {
    const a = await createTestSession(harness.db, 'Ada');
    const b = await createTestSession(harness.db, 'Bea');
    await seedOnboarded(harness.db, a.userId);
    await seedOnboarded(harness.db, b.userId);
    const asA = await callerFor(a.bearer);
    await asA.transactions.save(expense('2026-07-10', '12.5'));
    await asA.transactions.save(expense('2026-09-28', '48.2'));

    const page = await asA.period.picker({ year: 2026, month: 9 });
    expect(page.earliest).toBe('2026-07-10');
    expect(page.periods.map((period) => period.spent)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      1250,
      0,
      4820,
      null,
      null,
      null,
    ]);
    expect(page.periods[8]).toMatchObject({ start: '2026-09-01', end: '2026-09-30' });

    const other = await (await callerFor(b.bearer)).period.picker({ year: 2026, month: 9 });
    expect(other.earliest).toBeNull();
    expect(other.periods.map((period) => period.spent)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      0,
      null,
      null,
      null,
    ]);
  });

  it('lists the years with data, each with the spending of its months', async () => {
    const a = await createTestSession(harness.db, 'Ada');
    await seedOnboarded(harness.db, a.userId);
    const asA = await callerFor(a.bearer);
    await asA.profile.preferences.save({ key: 'periodKind', value: 'year' });
    await asA.transactions.save(expense('2025-03-10', '10'));
    await asA.transactions.save(expense('2026-09-28', '48.2'));

    const page = await asA.period.picker({ year: 2026, month: 9 });
    expect(page.periods.map((period) => [period.start, period.spent])).toEqual([
      ['2025-01-01', 1000],
      ['2026-01-01', 4820],
    ]);
    expect(page.periods[0]?.months?.[2]).toBe(1000);
    expect(page.periods[1]?.months?.[8]).toBe(4820);
  });
});
