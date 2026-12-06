import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { listPasskeysForUser } from '../../../auth/passkeys';
import { passkey } from '../../../db/schema';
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

async function member(name: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  return session;
}

async function addPasskey(userId: string, id: string) {
  await harness.db.insert(passkey).values({
    id,
    userId,
    name: null,
    publicKey: 'key',
    credentialID: `credential-${id}`,
    counter: 0,
    deviceType: 'singleDevice',
    backedUp: false,
    transports: 'internal',
    createdAt: new Date('2026-09-01T10:00:00.000Z'),
    aaguid: null,
  });
}

const ids = async (userId: string) =>
  (await listPasskeysForUser(harness.db, userId)).map((row) => row.id);

describe('profile.passkeys (review 3.6 R8)', () => {
  it('never deletes the last passkey', async () => {
    const ada = await member('Ada');
    await addPasskey(ada.userId, 'pk-ada');
    await expect(
      (await callerFor(ada.bearer)).profile.passkeys.delete({ id: 'pk-ada' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'last_one' });
    expect(await ids(ada.userId)).toEqual(['pk-ada']);
  });

  it('refuses the passkey of another user, and keeps it', async () => {
    const ada = await member('Ada');
    const bob = await member('Bob');
    await addPasskey(ada.userId, 'pk-ada-1');
    await addPasskey(ada.userId, 'pk-ada-2');
    await addPasskey(bob.userId, 'pk-bob');
    await expect(
      (await callerFor(ada.bearer)).profile.passkeys.delete({ id: 'pk-bob' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(await ids(bob.userId)).toEqual(['pk-bob']);
    expect((await ids(ada.userId)).sort()).toEqual(['pk-ada-1', 'pk-ada-2']);
  });
});
