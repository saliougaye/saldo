import { CYCLE_START_DAY_MAX } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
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

describe('profile.preferences (redesign 3.6)', () => {
  it('saves one preference and reads it back', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    const caller = await callerFor(session.bearer);
    await caller.profile.preferences.save({ key: 'periodKind', value: 'cycle' });
    await caller.profile.preferences.save({ key: 'cycleStartDay', value: 15 });
    const read = await (await callerFor(session.bearer)).profile.preferences.get();
    expect(read.settings).toMatchObject({ periodKind: 'cycle', cycleStartDay: 15 });
  });

  it('refuses a day above CYCLE_START_DAY_MAX and an unknown zone', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    const caller = await callerFor(session.bearer);
    await expect(
      caller.profile.preferences.save({ key: 'cycleStartDay', value: CYCLE_START_DAY_MAX + 1 }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(
      caller.profile.preferences.save({ key: 'timeZone', value: 'Mars/Base' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('writes only the settings of the session user', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    await seedOnboarded(harness.db, ada.userId);
    await seedOnboarded(harness.db, bob.userId);
    const before = (await (await callerFor(bob.bearer)).profile.preferences.get()).settings
      .currency;
    const other = before === 'USD' ? 'GBP' : 'USD';
    await (await callerFor(ada.bearer)).profile.preferences.save({ key: 'currency', value: other });
    const bobRead = await (await callerFor(bob.bearer)).profile.preferences.get();
    expect(bobRead.settings.currency).toBe(before);
  });

  it('refuses an account that never onboarded', async () => {
    const session = await createTestSession(harness.db);
    await expect(
      (await callerFor(session.bearer)).profile.preferences.save({ key: 'theme', value: 'dark' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
