import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
import { saveGoal } from '../../../write/goals';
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

describe('profile.goals.list (redesign 3.6)', () => {
  it('lists the goals of the session user only', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    await seedOnboarded(harness.db, ada.userId);
    await seedOnboarded(harness.db, bob.userId);
    const result = await saveGoal(
      harness.db,
      ada.userId,
      {
        id: null,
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
    if (!result.ok) throw new Error(`goal: ${JSON.stringify(result)}`);
    const adaList = await (await callerFor(ada.bearer)).profile.goals.list();
    expect(adaList.open.map((goal) => goal.name)).toContain('Giappone');
    const bobList = await (await callerFor(bob.bearer)).profile.goals.list();
    expect(bobList.open.map((goal) => goal.name)).not.toContain('Giappone');
  });
});
