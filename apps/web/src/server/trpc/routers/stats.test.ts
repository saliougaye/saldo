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

async function onboarded(name?: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  return session;
}

const GROCERIES = 'seed-category-groceries';

/** A row of September 2026, the period that holds `FIXTURE_NOW`. */
function row(input: {
  kind?: 'expense' | 'income';
  buffer: string;
  date: string;
  description: string;
  categoryId?: string | null;
  excludeFromTotals?: boolean;
}) {
  return {
    id: null,
    kind: input.kind ?? ('expense' as const),
    buffer: input.buffer,
    date: input.date,
    accountId: 'acc-main',
    toAccountId: null,
    categoryId: input.categoryId === undefined ? GROCERIES : input.categoryId,
    description: input.description,
    tagIds: [],
    excludeFromTotals: input.excludeFromTotals ?? false,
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

describe('stats router', () => {
  it('refuses a request without a session, for each procedure', async () => {
    const caller = await callerFor(null);
    const calls = [
      () => caller.stats.figures({}),
      () => caller.stats.periods({}),
      () => caller.stats.daily({}),
      () => caller.stats.flow({}),
      () => caller.stats.where({}),
      () => caller.stats.tags({}),
      () => caller.stats.forecast({}),
      () => caller.stats.expenses({ day: '2026-09-28' }),
    ];
    for (const call of calls) {
      await expect(call()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    }
  });

  it('gives the figures of a period, with no gap before a history', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.transactions.save(
      row({ buffer: '48.2', date: '2026-09-28', description: 'Esselunga' }),
    );
    await caller.transactions.save(
      row({
        kind: 'income',
        buffer: '1500',
        date: '2026-09-01',
        description: 'Stipendio',
        categoryId: 'seed-category-gifts',
      }),
    );
    const figures = await caller.stats.figures({});
    expect(figures.kind).toBe('running');
    if (figures.kind === 'forecast') return;
    expect(figures.spent).toBe(4820);
    expect(figures.income).toBe(150000);
    expect(figures.net).toBe(150000 - 4820);
    expect(figures.gap).toBeNull();
    expect(figures.empty).toBeNull();
  });

  it('shows the empty card while the period has only a row after today (periodIsEmpty)', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.transactions.save(
      row({ buffer: '750', date: '2026-09-30', description: 'Affitto' }),
    );
    const scheduled = await caller.stats.figures({});
    expect(scheduled.kind).toBe('running');
    if (scheduled.kind === 'forecast') return;
    expect(scheduled.empty).not.toBeNull();
    await caller.transactions.save(row({ buffer: '12', date: '2026-09-29', description: 'Bar' }));
    // A context reads `UserData` once: a new one sees the new row.
    const started = await (await callerFor(session.bearer)).stats.figures({});
    if (started.kind === 'forecast') return;
    expect(started.empty).toBeNull();
  });

  it('counts the rows of each category of «Dove sono andati» as its list shows them', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.transactions.save(row({ buffer: '20', date: '2026-09-27', description: 'Bar' }));
    await caller.transactions.save(
      row({ buffer: '48.2', date: '2026-09-28', description: 'Esselunga' }),
    );
    const reader = await callerFor(session.bearer);
    const where = await reader.stats.where({});
    const list = await reader.stats.expenses({ categoryId: GROCERIES });
    expect(where.rows.find((entry) => entry.category.id === GROCERIES)?.count).toBe(2);
    expect(list.rows).toHaveLength(2);
  });

  it('lists the expenses of a day, the largest first, without an excluded row', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.transactions.save(row({ buffer: '12', date: '2026-09-28', description: 'Bar' }));
    await caller.transactions.save(
      row({ buffer: '48.2', date: '2026-09-28', description: 'Esselunga' }),
    );
    await caller.transactions.save(
      row({ buffer: '90', date: '2026-09-28', description: 'Escluso', excludeFromTotals: true }),
    );
    await caller.transactions.save(row({ buffer: '30', date: '2026-09-27', description: 'Ieri' }));
    const list = await caller.stats.expenses({ day: '2026-09-28' });
    expect(list.rows.map((entry) => entry.title)).toEqual(['Esselunga', 'Bar']);
    expect(list.total).toBe(4820 + 1200);
    // A day outside the period lists nothing.
    expect((await caller.stats.expenses({ day: '2026-08-28' })).rows).toEqual([]);
  });

  it('never lists the rows of another user', async () => {
    const a = await onboarded('Ada');
    const b = await onboarded('Bea');
    const asA = await callerFor(a.bearer);
    await asA.transactions.save(row({ buffer: '48.2', date: '2026-09-28', description: 'Di Ada' }));
    const asB = await callerFor(b.bearer);
    expect((await asB.stats.expenses({ categoryId: GROCERIES })).rows).toEqual([]);
    expect((await asB.stats.expenses({ categoryId: 'not-a-category' })).rows).toEqual([]);
    expect((await asA.stats.expenses({ categoryId: GROCERIES })).rows).toHaveLength(1);
  });

  it('gives the spend of a category in the current column', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.transactions.save(
      row({ buffer: '48.2', date: '2026-09-28', description: 'Esselunga' }),
    );
    const periods = await caller.stats.periods({ categoryId: GROCERIES });
    expect(periods.category?.id).toBe(GROCERIES);
    const current = periods.columns.find((column) => column.kind === 'current');
    expect(current?.spent).toBe(4820);
    expect(current?.selected).toBe(true);
    // An id that is not a parent category of the user is no filter.
    const unknown = await caller.stats.periods({ categoryId: 'not-a-category' });
    expect(unknown.category).toBeNull();
    expect(unknown.columns.find((column) => column.kind === 'current')?.remaining).not.toBeNull();
  });
});
