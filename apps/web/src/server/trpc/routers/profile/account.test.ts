import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string) {
  const headers = new Headers({ authorization: bearer });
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

describe('profile.account (redesign 3.6)', () => {
  it('renames the session user only', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    await (await callerFor(ada.bearer)).profile.account.rename({ name: 'Ada Lovelace' });
    expect((await (await callerFor(ada.bearer)).profile.account.get()).name).toBe('Ada Lovelace');
    expect((await (await callerFor(bob.bearer)).profile.account.get()).name).toBe('Bob');
  });

  it('refuses an empty name, with the reason the form shows', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    await expect(
      (await callerFor(ada.bearer)).profile.account.rename({ name: '   ' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'empty' });
  });

  it('refuses an invalid address before it sends anything', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    await expect(
      (await callerFor(ada.bearer)).profile.account.requestEmailChange({ email: 'not an address' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });
});
