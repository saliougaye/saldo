import { TRPCError } from '@trpc/server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { readUserData } from '../../userData/read';
import { saveAccount } from '../../write/accounts';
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

async function accountOf(userId: string, name: string): Promise<string> {
  const result = await saveAccount(
    harness.db,
    userId,
    {
      id: null,
      name,
      institution: '',
      type: 'checking',
      buffer: '0',
      includeInSpendable: true,
      colorIndex: 2,
      icon: 'bank',
      creditCloseDay: null,
      creditChargeDay: null,
      creditPaymentAccountId: null,
    },
    FIXTURE_NOW,
  );
  if (!result.ok) throw new Error(`account: ${JSON.stringify(result)}`);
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

  it('leaves an archived account out of the net worth (3.6i, U1)', async () => {
    const session = await onboarded();
    await (await callerFor(session.bearer)).transactions.save(
      transfer('acc-main', 'acc-savings', '200'),
    );
    await (await callerFor(session.bearer)).accounts.archiveAccount({ id: 'acc-savings' });
    const caller = await callerFor(session.bearer);
    const overview = await caller.accounts.overview();
    expect(overview).toMatchObject({ netWorth: 80000, spendable: 80000, archiveCount: 1 });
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
    expect(restored.undo?.snapshot).toMatchObject({ archivedAt: FIXTURE_NOW.toISOString() });
    expect((await (await callerFor(session.bearer)).accounts.archive()).goals).toEqual([]);
    if (restored.undo === null) throw new Error('no undo');

    await (await callerFor(session.bearer)).accounts.undoGoalRestore({ id, ...restored.undo });
    const again = (await (await callerFor(session.bearer)).accounts.archive()).goals;
    expect(again).toEqual([expect.objectContaining({ id, closedOn: closed[0]?.closedOn })]);
  });

  it('refuses «Annulla» of a goal restore once the goal holds money', async () => {
    const session = await onboarded();
    const id = await goalOf(session.userId, 'Viaggio');
    await (await callerFor(session.bearer)).accounts.closeGoal({ id });
    const restored = await (await callerFor(session.bearer)).accounts.restoreGoal({ id });
    if (restored.undo === null) throw new Error('no undo');
    await (await callerFor(session.bearer)).transactions.save(transfer('acc-main', id, '10'));
    await expect(
      (await callerFor(session.bearer)).accounts.undoGoalRestore({ id, ...restored.undo }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('refuses «Annulla» of a goal restore after a later edit of the goal (stale version)', async () => {
    const session = await onboarded();
    const id = await goalOf(session.userId, 'Viaggio');
    await (await callerFor(session.bearer)).accounts.closeGoal({ id });
    const restored = await (await callerFor(session.bearer)).accounts.restoreGoal({ id });
    if (restored.undo === null) throw new Error('no undo');
    const renamed = await saveGoal(
      harness.db,
      session.userId,
      {
        id,
        name: 'Giappone',
        icon: 'plane',
        colorIndex: 3,
        buffer: '1000',
        deadline: null,
        parentAccountId: 'acc-main',
        savedBuffer: '',
      },
      FIXTURE_NOW,
    );
    expect(renamed.ok).toBe(true);
    await expect(
      (await callerFor(session.bearer)).accounts.undoGoalRestore({ id, ...restored.undo }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(await (await callerFor(session.bearer)).accounts.goal({ id })).toMatchObject({
      name: 'Giappone',
    });
  });

  // Review 3.4, fix 1: the client sends the snapshot, so its `archivedAt` must fall in the goal's life before the
  // restore. A crafted call cannot close the goal at an instant before it existed, or after the restore.
  it('refuses an «Annulla» whose close instant is outside the life of the goal', async () => {
    const session = await onboarded();
    const id = await goalOf(session.userId, 'Viaggio');
    await (await callerFor(session.bearer)).accounts.closeGoal({ id });
    const restored = await (await callerFor(session.bearer)).accounts.restoreGoal({ id });
    if (restored.undo === null) throw new Error('no undo');
    const later = new Date(FIXTURE_NOW.getTime() + 86_400_000).toISOString();
    for (const archivedAt of ['2020-01-01T00:00:00.000Z', later]) {
      await expect(
        (await callerFor(session.bearer)).accounts.undoGoalRestore({
          id,
          expectedUpdatedAt: restored.undo.expectedUpdatedAt,
          snapshot: { ...restored.undo.snapshot, archivedAt },
        }),
      ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    }
    // Nothing moved: the goal is still open.
    expect(await (await callerFor(session.bearer)).accounts.goal({ id })).not.toBeNull();
  });

  it('refuses to archive an account at a stale version', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await expect(
      caller.accounts.archiveAccount({ id: 'acc-savings', expectedUpdatedAt: 'stale-version' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    expect((await caller.accounts.overview()).archiveCount).toBe(0);
  });

  // The rows of another user: an archived account, a closed goal, an open account and a restored goal of A.
  // Each write of B answers NOT_FOUND and leaves A's data as it was.
  it("never shows, archives, restores, closes or undoes another user's rows", async () => {
    const a = await onboarded('A');
    const b = await onboarded('B');
    const accountId = await accountOf(a.userId, 'Conto di A');
    const live = await accountOf(a.userId, 'Carta di A');
    await (await callerFor(a.bearer)).accounts.archiveAccount({ id: accountId });
    const closedGoal = await goalOf(a.userId, 'Viaggio');
    await (await callerFor(a.bearer)).accounts.closeGoal({ id: closedGoal });
    const openGoal = await goalOf(a.userId, 'Casa');
    const restoredGoal = await goalOf(a.userId, 'Bici');
    await (await callerFor(a.bearer)).accounts.closeGoal({ id: restoredGoal });
    const restored = await (await callerFor(a.bearer)).accounts.restoreGoal({ id: restoredGoal });
    if (restored.undo === null) throw new Error('no undo');
    const before = await (await callerFor(a.bearer)).accounts.archive();

    const caller = await callerFor(b.bearer);
    expect(await caller.accounts.goal({ id: openGoal })).toBeNull();
    expect(await caller.accounts.detail({ id: accountId })).toBeNull();
    const notFound = { code: 'NOT_FOUND' };
    await expect(caller.accounts.restoreAccount({ id: accountId })).rejects.toMatchObject(notFound);
    await expect(caller.accounts.restoreGoal({ id: closedGoal })).rejects.toMatchObject(notFound);
    await expect(caller.accounts.archiveAccount({ id: live })).rejects.toMatchObject(notFound);
    await expect(caller.accounts.closeGoal({ id: openGoal })).rejects.toMatchObject(notFound);
    await expect(
      caller.accounts.undoGoalRestore({ id: restoredGoal, ...restored.undo }),
    ).rejects.toMatchObject(notFound);

    const after = await callerFor(a.bearer);
    expect(await after.accounts.archive()).toEqual(before);
    expect(await after.accounts.detail({ id: live })).toMatchObject({ archived: false });
    expect(await after.accounts.goal({ id: openGoal })).not.toBeNull();
    expect(await after.accounts.goal({ id: restoredGoal })).not.toBeNull();
  });
});

describe('accounts router — the forms of 3.5', () => {
  it('creates and edits an account; an edit with a stale version is CONFLICT', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const { id } = await caller.accounts.save({
      id: null,
      name: 'Contanti',
      institution: '',
      type: 'cash',
      buffer: '50',
      includeInSpendable: true,
      colorIndex: 12,
      icon: 'coins',
      creditCloseDay: null,
      creditChargeDay: null,
      creditPaymentAccountId: null,
    });
    const form = await caller.accounts.form({ id });
    if (form === null) throw new Error('form');
    expect(form.initial).toMatchObject({ name: 'Contanti', type: 'cash', buffer: '50' });
    const edit = { ...form.initial, id, buffer: null, expectedUpdatedAt: 'stale' };
    await expect(caller.accounts.save(edit)).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('saves the days that the form shows for a card stored without days (review 3.5)', async () => {
    // Bug: the steppers showed 28 and 15 for a card with null days, and a rename saved null.
    const session = await onboarded();
    const created = await saveAccount(
      harness.db,
      session.userId,
      {
        id: null,
        name: 'Carta',
        institution: '',
        type: 'credit_card',
        buffer: '0',
        includeInSpendable: true,
        colorIndex: 1,
        icon: 'card',
        creditCloseDay: null,
        creditChargeDay: null,
        creditPaymentAccountId: null,
      },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error('card');
    const caller = await callerFor(session.bearer);
    const form = await caller.accounts.form({ id: created.id });
    if (form === null) throw new Error('form');
    expect(form.initial).toMatchObject({ creditCloseDay: 28, creditChargeDay: 15 });
    await caller.accounts.save({
      ...form.initial,
      id: created.id,
      name: 'Carta Visa',
      buffer: null,
      expectedUpdatedAt: form.updatedAt ?? '',
    });
    const stored = (await readUserData(harness.db, session.userId)).accounts.find(
      (row) => row.id === created.id,
    );
    expect(stored).toMatchObject({ name: 'Carta Visa', creditCloseDay: 28, creditChargeDay: 15 });
  });

  it('refuses to edit another user’s account that its owner can edit', async () => {
    const owner = await onboarded('Owner');
    const stranger = await onboarded('Stranger');
    const id = await accountOf(owner.userId, 'Cassetto');
    const form = await (await callerFor(owner.bearer)).accounts.form({ id });
    if (form === null) throw new Error('form');
    const input = {
      ...form.initial,
      id,
      name: 'Preso',
      buffer: null,
      expectedUpdatedAt: form.updatedAt ?? '',
    };
    await expect((await callerFor(stranger.bearer)).accounts.save(input)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await (await callerFor(stranger.bearer)).accounts.form({ id })).toBeNull();
    await expect((await callerFor(owner.bearer)).accounts.save(input)).resolves.toMatchObject({
      id,
    });
  });

  it('opens the goal form with a preset, and ignores a bad one', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const trip = await caller.accounts.goalForm({ id: null, preset: 'trip' });
    expect(trip?.initial).toMatchObject({ icon: 'plane', colorIndex: 10 });
    const bad = await caller.accounts.goalForm({ id: null, preset: 'x'.repeat(500) });
    expect(bad?.initial.icon).toBe('target');
  });

  it('closes a goal with a token, and «Annulla» opens it again', async () => {
    const session = await onboarded();
    const id = await goalOf(session.userId, 'Viaggio', '200');
    const caller = await callerFor(session.bearer);
    const goal = await caller.accounts.goal({ id });
    const closed = await caller.accounts.closeGoal({ id, expectedUpdatedAt: goal?.updatedAt });
    if (closed.undo === null) throw new Error('no undo');
    await caller.accounts.undoCloseGoal(closed.undo);
    expect(await (await callerFor(session.bearer)).accounts.goal({ id })).toMatchObject({
      saved: 20000,
    });
  });

  it('refuses another user’s close token that works for its owner', async () => {
    const owner = await onboarded('Owner');
    const stranger = await onboarded('Stranger');
    const id = await goalOf(owner.userId, 'Viaggio', '200');
    const closed = await (await callerFor(owner.bearer)).accounts.closeGoal({ id });
    if (closed.undo === null) throw new Error('no undo');
    await expect(
      (await callerFor(stranger.bearer)).accounts.undoCloseGoal(closed.undo),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(
      (await callerFor(owner.bearer)).accounts.undoCloseGoal(closed.undo),
    ).resolves.toEqual({ ok: true });
  });

  it('refuses a close token that the client changed, and keeps the genuine one', async () => {
    const session = await onboarded();
    const id = await goalOf(session.userId, 'Viaggio', '200');
    const caller = await callerFor(session.bearer);
    const closed = await caller.accounts.closeGoal({ id });
    if (closed.undo === null) throw new Error('no undo');
    const token = closed.undo;
    const edit = { id: 'rec-1', deleted: false, endDateBefore: '2026-03-31', endDateAfter: null };
    const tampered = [
      { ...token, undo: { ...token.undo, recurrences: [edit] } },
      { ...token, undo: { ...token.undo, recurrences: [{ ...edit, endDateBefore: null }] } },
      { ...token, undo: { ...token.undo, recurrences: [{ ...edit, deleted: true }] } },
      { ...token, undo: { ...token.undo, tombstonedTransactionIds: ['tx-gone'] } },
      { ...token, undo: { ...token.undo, createdTransactionIds: [] } },
      { ...token, expectedUpdatedAt: new Date(0).toISOString() },
      {
        ...token,
        signature: `${token.signature.slice(0, -1)}${token.signature.endsWith('A') ? 'B' : 'A'}`,
      },
      { ...token, signature: 'short' },
    ];
    for (const crafted of tampered) {
      await expect(caller.accounts.undoCloseGoal(crafted)).rejects.toMatchObject({
        code: 'CONFLICT',
      });
    }
    await expect(caller.accounts.undoCloseGoal(token)).resolves.toEqual({ ok: true });
  });

  it('refuses another user’s goal edit, and never moves a goal to another account (D4)', async () => {
    const owner = await onboarded('Owner');
    const stranger = await onboarded('Stranger');
    const id = await goalOf(owner.userId, 'Viaggio');
    const form = await (await callerFor(owner.bearer)).accounts.goalForm({ id });
    if (form === null) throw new Error('form');
    const input = {
      ...form.initial,
      id,
      parentAccountId: 'acc-savings',
      expectedUpdatedAt: form.updatedAt ?? '',
    };
    await expect((await callerFor(stranger.bearer)).accounts.saveGoal(input)).rejects.toMatchObject(
      { code: 'NOT_FOUND' },
    );
    await (await callerFor(owner.bearer)).accounts.saveGoal(input);
    const after = await (await callerFor(owner.bearer)).accounts.goalForm({ id });
    expect(after?.parent?.id).toBe('acc-main');
  });
});
