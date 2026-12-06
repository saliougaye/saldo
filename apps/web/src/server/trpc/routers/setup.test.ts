import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { serverSettings } from '../../db/schema';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const NOW = new Date('2026-12-06T09:00:00.000Z');

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: NOW }));
}

async function stored(key: string) {
  const [row] = await harness.db
    .select({ value: serverSettings.value, updatedBy: serverSettings.updatedBy })
    .from(serverSettings)
    .where(eq(serverSettings.key, key));
  return row;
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

describe('setup.saveServer (redesign 3.7c E14, review 3.7 finding 4)', () => {
  it('refuses a caller without a session, even while the instance has no account', async () => {
    const anonymous = await callerFor(null);
    await expect(
      anonymous.setup.saveServer({ name: 'Casa Rossi', mode: 'invite' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(await stored('instanceName')).toBeUndefined();
  });

  it('refuses a member: a racer who did not become the admin cannot write the server step', async () => {
    await createTestSession(harness.db, 'Ada', 'admin');
    const grace = await createTestSession(harness.db, 'Grace', 'user');
    const asGrace = await callerFor(grace.bearer);
    await expect(
      asGrace.setup.saveServer({ name: 'Casa Bianchi', mode: 'open' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await stored('instanceName')).toBeUndefined();
  });

  it('saves the server step for the admin, as that admin', async () => {
    const ada = await createTestSession(harness.db, 'Ada', 'admin');
    const asAda = await callerFor(ada.bearer);
    await expect(asAda.setup.saveServer({ name: 'Casa Rossi', mode: 'invite' })).resolves.toEqual({
      ok: true,
    });
    expect(await stored('instanceName')).toEqual({ value: 'Casa Rossi', updatedBy: ada.userId });
    // The test environment sets REGISTRATION, so the mode is locked and skipped, not refused.
    expect(await stored('registration')).toBeUndefined();
  });
});
