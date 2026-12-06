import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { resetSetupLimiterForTests, SETUP_REQUESTS_PER_MINUTE } from '../../setup/rateLimit';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const NOW = new Date('2026-12-06T09:00:00.000Z');

/** A caller from one address. Better Auth's `getIP` reads `x-forwarded-for` before its test fallback. */
async function callerFrom(address: string, bearer: string | null = null) {
  const headers = new Headers({ 'x-forwarded-for': address });
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: NOW }));
}

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
  resetSetupLimiterForTests();
});
afterAll(async () => {
  await harness.close();
});

describe('setup.saveServer (redesign 3.7c, E14)', () => {
  it('saves the server step without a session while the instance has no account', async () => {
    const caller = await callerFrom('10.0.0.1');
    await expect(caller.setup.saveServer({ name: 'Casa Rossi', mode: 'invite' })).resolves.toEqual({
      ok: true,
    });
  });

  it('refuses every caller once an account exists, with a session or without', async () => {
    const ada = await createTestSession(harness.db, 'Ada', 'admin');
    for (const caller of [await callerFrom('10.0.0.2'), await callerFrom('10.0.0.3', ada.bearer)]) {
      await expect(caller.setup.saveServer({ name: 'Presa', mode: 'open' })).rejects.toMatchObject({
        code: 'BAD_REQUEST',
        message: 'alreadySetUp',
      });
    }
  });

  it('limits each address to SETUP_REQUESTS_PER_MINUTE calls a minute', async () => {
    await createTestSession(harness.db);
    const caller = await callerFrom('10.0.0.5');
    for (let call = 0; call < SETUP_REQUESTS_PER_MINUTE; call += 1) {
      await expect(caller.setup.saveServer({ name: '', mode: 'invite' })).rejects.toMatchObject({
        message: 'alreadySetUp',
      });
    }
    await expect(caller.setup.saveServer({ name: '', mode: 'invite' })).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
      message: 'rateLimited',
    });
    // Another address has a window of its own.
    const other = await callerFrom('10.0.0.6');
    await expect(other.setup.saveServer({ name: '', mode: 'invite' })).rejects.toMatchObject({
      message: 'alreadySetUp',
    });
  });
});
