import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { deleteBudget, restoreBudget, saveBudget, saveBudgetForm } from './budgets';
import { FIXTURE_NOW, seedOnboarded } from './fixtures';
import { writeChanges } from './writeChanges';

let harness: TestDatabase;
let userId: string;

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

async function onboarded() {
  userId = (await createTestSession(harness.db)).userId;
  await seedOnboarded(harness.db, userId);
}

const input = {
  id: null,
  name: 'Spesa',
  categoryIds: ['seed-category-groceries'],
  buffer: '300',
  period: 'period',
  alertThreshold: 90,
  rollover: true,
  icon: 'cart',
};
const budgets = async () => (await readUserData(harness.db, userId)).budgets;

/** Another device's category, written straight through the write path. */
async function addCategory(id: string, patch: Record<string, unknown>) {
  await writeChanges(
    harness.db,
    userId,
    [
      {
        entity: 'category',
        id,
        data: {
          id,
          name: id,
          direction: 'expense',
          parentId: null,
          icon: 'cart',
          colorIndex: 1,
          archivedAt: null,
          sortOrder: 90,
          createdAt: FIXTURE_NOW.toISOString(),
          deletedAt: null,
          ...patch,
        },
      },
    ],
    FIXTURE_NOW,
  );
}

describe('saveBudget', () => {
  it('refuses a category another budget already covers (§5.8)', async () => {
    await onboarded();
    await saveBudget(harness.db, userId, input, FIXTURE_NOW);
    expect(await saveBudget(harness.db, userId, { ...input, name: 'Altro' }, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'taken',
    });
  });

  it('lets a budget keep its own categories when it is edited', async () => {
    await onboarded();
    const created = await saveBudget(harness.db, userId, input, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    expect(
      await saveBudget(
        harness.db,
        userId,
        { ...input, id: created.id, buffer: '350' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: true, id: created.id });
    expect((await budgets())[0]?.amount).toBe(35000);
  });

  it('lets a budget keep a category archived since, but not take another archived one', async () => {
    await onboarded();
    await addCategory('cat-old', {});
    await addCategory('cat-other', { archivedAt: FIXTURE_NOW.toISOString() });
    const created = await saveBudget(
      harness.db,
      userId,
      { ...input, categoryIds: ['cat-old'] },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error('not created');
    await addCategory('cat-old', { archivedAt: FIXTURE_NOW.toISOString() });
    expect(
      await saveBudget(
        harness.db,
        userId,
        { ...input, id: created.id, categoryIds: ['cat-old'], buffer: '350' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: true, id: created.id });
    expect((await budgets())[0]?.amount).toBe(35000);
    expect(
      await saveBudget(
        harness.db,
        userId,
        { ...input, id: created.id, categoryIds: ['cat-old', 'cat-other'] },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, error: 'invalid' });
  });
});

/** Two top-level expense categories: the seed's groceries and one more (the fixture seeds one only). */
async function setup() {
  await onboarded();
  await addCategory('cat-fun', { name: 'Svago', icon: 'film' });
  const categories = (await readUserData(harness.db, userId)).categories.filter(
    (row) => row.direction === 'expense' && row.parentId === null,
  );
  const food = categories.find((row) => row.id === 'seed-category-groceries');
  const fun = categories.find((row) => row.id === 'cat-fun');
  if (food === undefined || fun === undefined) throw new Error('categories');
  return { food, fun };
}

describe('saveBudgetForm (D1)', () => {
  it('gives a new budget its category name and icon, and the defaults', async () => {
    const { food } = await setup();
    const result = await saveBudgetForm(
      harness.db,
      userId,
      { id: null, categoryIds: [food.id], buffer: '480' },
      'e',
      FIXTURE_NOW,
    );
    if (!result.ok || !('id' in result)) throw new Error('save');
    const budget = (await readUserData(harness.db, userId)).budgets.find(
      (row) => row.id === result.id,
    );
    expect(budget).toMatchObject({
      name: food.name,
      icon: food.icon,
      amount: 48000,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
    });
  });

  it('keeps an edited budget’s period, alert and rollover', async () => {
    const { food, fun } = await setup();
    const created = await saveBudget(
      harness.db,
      userId,
      {
        id: null,
        name: 'Casa',
        categoryIds: [food.id],
        buffer: '100',
        period: 'month',
        alertThreshold: 75,
        rollover: false,
        icon: 'house',
      },
      FIXTURE_NOW,
    );
    if (!created.ok || !('id' in created)) throw new Error('save');
    const stored = (await readUserData(harness.db, userId)).budgets.find(
      (row) => row.id === created.id,
    );
    const edited = await saveBudgetForm(
      harness.db,
      userId,
      { id: created.id, categoryIds: [fun.id], buffer: '90', expectedUpdatedAt: stored?.updatedAt },
      'e',
      FIXTURE_NOW,
    );
    expect(edited.ok).toBe(true);
    const after = (await readUserData(harness.db, userId)).budgets.find(
      (row) => row.id === created.id,
    );
    expect(after).toMatchObject({
      name: 'Casa',
      period: 'month',
      alertThreshold: 75,
      amount: 9000,
    });
  });
});

describe('restoreBudget (D8)', () => {
  it('brings back a deleted budget, and refuses when its category was taken since', async () => {
    const { food } = await setup();
    const first = await saveBudgetForm(
      harness.db,
      userId,
      { id: null, categoryIds: [food.id], buffer: '100' },
      'e',
      FIXTURE_NOW,
    );
    if (!first.ok || !('id' in first)) throw new Error('save');
    await deleteBudget(harness.db, userId, first.id, FIXTURE_NOW);
    expect(await restoreBudget(harness.db, userId, first.id, FIXTURE_NOW)).toEqual({ ok: true });

    await deleteBudget(harness.db, userId, first.id, FIXTURE_NOW);
    await saveBudgetForm(
      harness.db,
      userId,
      { id: null, categoryIds: [food.id], buffer: '50' },
      'e',
      FIXTURE_NOW,
    );
    expect(await restoreBudget(harness.db, userId, first.id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'taken',
    });
  });

  it('refuses after 10 minutes, and for another user', async () => {
    const { food } = await setup();
    const first = await saveBudgetForm(
      harness.db,
      userId,
      { id: null, categoryIds: [food.id], buffer: '100' },
      'e',
      FIXTURE_NOW,
    );
    if (!first.ok || !('id' in first)) throw new Error('save');
    await deleteBudget(harness.db, userId, first.id, FIXTURE_NOW);
    const stranger = (await createTestSession(harness.db, 'Altro')).userId;
    expect(await restoreBudget(harness.db, stranger, first.id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'notFound',
    });
    const late = new Date(FIXTURE_NOW.getTime() + 11 * 60_000);
    expect(await restoreBudget(harness.db, userId, first.id, late)).toEqual({
      ok: false,
      error: 'notFound',
    });
    expect(await restoreBudget(harness.db, userId, first.id, FIXTURE_NOW)).toEqual({ ok: true });
  });
});
