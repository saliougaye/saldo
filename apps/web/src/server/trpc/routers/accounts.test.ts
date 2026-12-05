import { TRPCError } from '@trpc/server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../write/fixtures';
import { saveGoal } from '../../write/goals';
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

async function goalOf(userId: string, name: string, saved = ''): Promise<string> {
  const result = await saveGoal(
    harness.db,
    userId,
    {
      id: null,
      name,
      icon: 'plane',
      colorIndex: 3,
      buffer: '1000',
      deadline: null,
      parentAccountId: 'acc-main',
      savedBuffer: saved,
    },
    FIXTURE_NOW,
  );
  if (!result.ok) throw new Error(`goal: ${JSON.stringify(result)}`);
  return result.id;
}

function transfer(from: string, to: string, buffer: string) {
  return {
    id: null,
    kind: 'transfer' as const,
    buffer,
    date: '2026-09-28',
    accountId: from,
    toAccountId: to,
    categoryId: null,
    description: '',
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

describe('accounts router', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.accounts.overview()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(caller.accounts.archiveAccount({ id: 'acc-main' })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('keeps an archived account in the net worth (redesign 3.4)', async () => {
    const session = await onboarded();
    await (await callerFor(session.bearer)).transactions.save(
      transfer('acc-main', 'acc-savings', '200'),
    );
    await (await callerFor(session.bearer)).accounts.archiveAccount({ id: 'acc-savings' });
    const caller = await callerFor(session.bearer);
    const overview = await caller.accounts.overview();
    expect(overview).toMatchObject({ netWorth: 100000, spendable: 80000, archiveCount: 1 });
    expect(overview.savings).toEqual([]);
    const archive = await caller.accounts.archive();
    expect(archive.accounts).toEqual([
      expect.objectContaining({ id: 'acc-savings', balance: 20000 }),
    ]);
    expect(await caller.accounts.detail({ id: 'acc-savings' })).toMatchObject({ archived: true });
  });

  it('refuses to archive an account that holds an open goal', async () => {
    const session = await onboarded();
    await goalOf(session.userId, 'Viaggio');
    const caller = await callerFor(session.bearer);
    const refused = await caller.accounts
      .archiveAccount({ id: 'acc-main' })
      .catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(TRPCError);
    expect((refused as TRPCError).cause).toBeInstanceOf(WriteFailed);
    expect((refused as TRPCError).cause).toMatchObject({ reason: 'holdsGoals' });
    expect(await caller.accounts.detail({ id: 'acc-main' })).toMatchObject({
      canArchive: false,
      openGoals: 1,
    });
  });

  it('restores a closed goal, and «Annulla» closes it again on the same day', async () => {
    const session = await onboarded();
    const id = await goalOf(session.userId, 'Viaggio');
    await (await callerFor(session.bearer)).accounts.closeGoal({ id });
    const closed = (await (await callerFor(session.bearer)).accounts.archive()).goals;
    expect(closed.map((goal) => goal.id)).toEqual([id]);

    const restored = await (await callerFor(session.bearer)).accounts.restoreGoal({ id });
    expect(restored.before).toMatchObject({ archivedAt: FIXTURE_NOW.toISOString() });
    expect((await (await callerFor(session.bearer)).accounts.archive()).goals).toEqual([]);
    if (restored.before === null) throw new Error('no snapshot');

    await (await callerFor(session.bearer)).accounts.undoGoalRestore({
      id,
      snapshot: restored.before,
    });
    const again = (await (await callerFor(session.bearer)).accounts.archive()).goals;
    expect(again).toEqual([expect.objectContaining({ id, closedOn: closed[0]?.closedOn })]);
  });

  it('refuses «Annulla» of a goal restore once the goal holds money', async () => {
    const session = await onboarded();
    const id = await goalOf(session.userId, 'Viaggio');
    await (await callerFor(session.bearer)).accounts.closeGoal({ id });
    const restored = await (await callerFor(session.bearer)).accounts.restoreGoal({ id });
    if (restored.before === null) throw new Error('no snapshot');
    await (await callerFor(session.bearer)).transactions.save(transfer('acc-main', id, '10'));
    await expect(
      (await callerFor(session.bearer)).accounts.undoGoalRestore({
        id,
        snapshot: restored.before,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('never shows or restores the goal of another user', async () => {
    const a = await onboarded('A');
    const b = await onboarded('B');
    const id = await goalOf(a.userId, 'Viaggio');
    const caller = await callerFor(b.bearer);
    expect(await caller.accounts.goal({ id })).toBeNull();
    expect(await caller.accounts.detail({ id })).toBeNull();
    await expect(caller.accounts.restoreGoal({ id })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
