import { TRPCError } from '@trpc/server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { FIXTURE_NOW } from '../write/fixtures';
import { createContext } from './context';
import { adminProcedure, createCallerFactory, router, userProcedure } from './init';
import { unwrapWrite } from './writeFailed';

let harness: TestDatabase;

const testRouter = router({
  whoAmI: userProcedure.query(({ ctx }) => ctx.user.id),
  adminOnly: adminProcedure.query(() => 'secret'),
  refused: userProcedure.mutation(() => unwrapWrite({ ok: false, error: 'conflict' } as const)),
  accepted: userProcedure.mutation(() => unwrapWrite({ ok: true, id: 'tx-1' } as const)),
});
const createCaller = createCallerFactory(testRouter);

async function callerFor(authorization: string | null) {
  const headers = new Headers();
  if (authorization !== null) headers.set('authorization', authorization);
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

describe('base procedures', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.whoAmI()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('refuses a revoked account, as authenticate does everywhere else', async () => {
    const session = await createTestSession(harness.db);
    const { user } = await import('../db/schema');
    const { eq } = await import('drizzle-orm');
    await harness.db.update(user).set({ banned: true }).where(eq(user.id, session.userId));
    const caller = await callerFor(session.bearer);
    await expect(caller.whoAmI()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('gives the signed-in user', async () => {
    const session = await createTestSession(harness.db);
    const caller = await callerFor(session.bearer);
    expect(await caller.whoAmI()).toBe(session.userId);
  });

  it('refuses a member on an admin procedure', async () => {
    const session = await createTestSession(harness.db, 'Ada', 'user');
    const caller = await callerFor(session.bearer);
    await expect(caller.adminOnly()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('lets an admin through', async () => {
    const session = await createTestSession(harness.db, 'Ada', 'admin');
    const caller = await callerFor(session.bearer);
    expect(await caller.adminOnly()).toBe('secret');
  });

  it('turns a refused write into an error that carries its reason', async () => {
    const session = await createTestSession(harness.db);
    const caller = await callerFor(session.bearer);
    const error = await caller.refused().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(TRPCError);
    expect(error).toMatchObject({ code: 'CONFLICT', message: 'conflict' });
    expect(await caller.accepted()).toEqual({ ok: true, id: 'tx-1' });
  });
});
