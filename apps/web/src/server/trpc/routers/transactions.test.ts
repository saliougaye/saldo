import { TRPCError } from '@trpc/server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../write/fixtures';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';
import { WriteFailed } from '../writeFailed';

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

/** The ids of the rows that `byPeriod` lists up to today. */
async function listed(caller: Awaited<ReturnType<typeof callerFor>>): Promise<string[]> {
  const view = await caller.transactions.byPeriod({});
  return view.days.flatMap((day) => day.rows.map((row) => row.id));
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

describe('transactions router', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.transactions.byPeriod({})).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    await expect(caller.transactions.save(expense)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('saves, lists, deletes and restores', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const saved = await caller.transactions.save({ ...expense, note: 'Regalo' });
    expect(saved).toEqual({ ok: true, id: expect.any(String) });
    expect(await listed(caller)).toEqual([saved.id]);
    await caller.transactions.delete({ id: saved.id });
    expect(await listed(await callerFor(session.bearer))).toEqual([]);
    await caller.transactions.restore({ id: saved.id });
    expect(await listed(await callerFor(session.bearer))).toEqual([saved.id]);
  });

  it('a refused write carries its reason', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const refused = await caller.transactions
      .save({ ...expense, id: 'not-there' })
      .catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(TRPCError);
    expect(refused).toMatchObject({ code: 'NOT_FOUND' });
    expect((refused as TRPCError).cause).toBeInstanceOf(WriteFailed);
    expect((refused as TRPCError).cause).toMatchObject({ reason: 'notFound' });
  });

  it('a form with a missing field is a refused write', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await expect(caller.transactions.save({ ...expense, buffer: '' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('user B cannot delete a row of user A', async () => {
    const a = await onboarded('Ada');
    const b = await onboarded('Bea');
    const asA = await callerFor(a.bearer);
    const saved = await asA.transactions.save(expense);
    await expect(
      (await callerFor(b.bearer)).transactions.delete({ id: saved.id }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await listed(await callerFor(a.bearer))).toEqual([saved.id]);
  });

  it('the composer data holds the live accounts with their balance', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.transactions.save(expense);
    const data = await (await callerFor(session.bearer)).transactions.composer();
    expect(data.accounts.map((account) => [account.id, account.balance])).toEqual([
      ['acc-main', 100000 - 4820],
      ['acc-savings', 0],
    ]);
    expect(data.defaultAccountId).toBe('acc-main');
    expect(data.recent.map((payee) => payee.description)).toEqual(['Esselunga']);
  });
});
