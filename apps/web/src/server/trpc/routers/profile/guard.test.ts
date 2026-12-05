import { TRPCError } from '@trpc/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterAll(async () => {
  await harness.close();
});

describe('profile router (redesign 3.6)', () => {
  it('refuses a call without a session', async () => {
    const caller = createCaller(
      await createContext({ headers: new Headers(), db: harness.db, now: FIXTURE_NOW }),
    );
    await expect(caller.profile.menu()).rejects.toThrow(TRPCError);
    await expect(caller.profile.menu()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('gives the request headers to the procedures', async () => {
    const headers = new Headers({ 'accept-language': 'en' });
    const ctx = await createContext({ headers, db: harness.db, now: FIXTURE_NOW });
    expect(ctx.headers.get('accept-language')).toBe('en');
  });
});
