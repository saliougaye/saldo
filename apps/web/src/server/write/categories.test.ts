import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import {
  archiveCategory,
  archiveCategoryWithUndo,
  reorderCategory,
  restoreCategory,
  saveCategory,
  saveCategoryForm,
  undoArchiveCategory,
} from './categories';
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
  name: 'Ristoranti',
  direction: 'expense',
  parentId: null,
  icon: 'utensils',
  colorIndex: 3,
  budgetEnabled: false,
  budgetBuffer: '',
};
const GROCERIES = 'seed-category-groceries';
const later = new Date('2026-09-30T09:00:00.000Z');
const meta = { createdAt: FIXTURE_NOW.toISOString(), deletedAt: null };
const data = () => readUserData(harness.db, userId);
const find = async (id: string) => (await data()).categories.find((c) => c.id === id);

async function put(entity: string, id: string, fields: Record<string, unknown>) {
  await writeChanges(
    harness.db,
    userId,
    [{ entity, id, data: { id, ...fields, ...meta } }] as never,
    FIXTURE_NOW,
  );
}
const category = (id: string, patch: Record<string, unknown> = {}) =>
  put('category', id, {
    name: id,
    direction: 'expense',
    parentId: null,
    icon: 'cart',
    colorIndex: 1,
    archivedAt: null,
    sortOrder: 50,
    ...patch,
  });
const transaction = (id: string, categoryId: string) =>
  put('transaction', id, {
    kind: 'expense',
    amount: 1000,
    date: '2026-09-28',
    accountId: 'acc-main',
    toAccountId: null,
    categoryId,
    description: '',
    note: null,
    tagIds: [],
    excludeFromTotals: false,
    recurrenceId: null,
  });
const recurrence = (id: string, categoryId: string) =>
  put('recurrence', id, {
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-09-01',
    endDate: null,
    template: {
      kind: 'expense',
      amount: 500,
      accountId: 'acc-main',
      toAccountId: null,
      categoryId,
      description: '',
      tagIds: [],
      excludeFromTotals: false,
    },
  });
const budget = (id: string, categoryIds: string[]) =>
  put('budget', id, {
    name: id,
    categoryIds,
    amount: 10000,
    period: 'period',
    alertThreshold: 90,
    rollover: false,
    icon: 'cart',
    sortOrder: 0,
  });

describe('saveCategory', () => {
  it('edits name, icon, colour and parent, keeping the direction', async () => {
    await onboarded();
    await category('home');
    const created = await saveCategory(harness.db, userId, input, FIXTURE_NOW);
    if (!created.ok) throw new Error('not created');
    const edited = await saveCategory(
      harness.db,
      userId,
      {
        ...input,
        id: created.id,
        name: 'Cene',
        icon: 'pizza',
        colorIndex: 5,
        parentId: 'home',
        direction: 'income',
      },
      later,
    );
    expect(edited).toEqual({ ok: true, id: created.id });
    expect(await find(created.id)).toMatchObject({
      name: 'Cene',
      icon: 'pizza',
      colorIndex: 5,
      parentId: 'home',
      direction: 'expense',
    });
  });

  it('refuses a child of a child', async () => {
    await onboarded();
    await category('kid', { parentId: GROCERIES });
    expect(
      await saveCategory(harness.db, userId, { ...input, parentId: 'kid' }, FIXTURE_NOW),
    ).toEqual({ ok: false, error: 'parentInvalid' });
  });

  it('refuses a parent for a category that has children', async () => {
    await onboarded();
    await category('home');
    await category('kid', { parentId: GROCERIES });
    expect(
      await saveCategory(
        harness.db,
        userId,
        { ...input, id: GROCERIES, name: 'Spesa', parentId: 'home' },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, error: 'parentInvalid' });
  });

  describe('Budget mensile', () => {
    it('updates the amount of the budget the category already has', async () => {
      await onboarded();
      await budget('mine', [GROCERIES]);
      await saveCategory(
        harness.db,
        userId,
        { ...input, id: GROCERIES, name: 'Spesa', budgetEnabled: true, budgetBuffer: '250' },
        later,
      );
      const budgets = (await data()).budgets;
      expect(budgets).toHaveLength(1);
      expect(budgets[0]).toMatchObject({ id: 'mine', amount: 25000, name: 'mine' });
    });

    it('deletes that budget when the switch goes off, as the phone does', async () => {
      await onboarded();
      await budget('mine', [GROCERIES]);
      await saveCategory(
        harness.db,
        userId,
        { ...input, id: GROCERIES, name: 'Spesa', budgetEnabled: false },
        later,
      );
      expect((await data()).budgets).toHaveLength(0);
    });
  });
});

describe('archiveCategory', () => {
  it('archives the category and its children', async () => {
    await onboarded();
    await category('kid', { parentId: GROCERIES });
    await category('other');
    expect(
      await archiveCategory(harness.db, userId, { id: GROCERIES, moveToId: null }, later),
    ).toEqual({ ok: true });
    expect((await find(GROCERIES))?.archivedAt).toBe(later.toISOString());
    expect((await find('kid'))?.archivedAt).toBe(later.toISOString());
    expect((await find('other'))?.archivedAt).toBeNull();
  });

  it('moves transactions, recurrence templates and budgets in one batch', async () => {
    await onboarded();
    await category('target');
    await transaction('t1', GROCERIES);
    await transaction('t2', GROCERIES);
    await transaction('t3', 'target');
    await recurrence('r1', GROCERIES);
    await budget('b1', [GROCERIES, 'target', 'third']);
    await budget('b2', ['third']);
    const b2Stamp = (await data()).budgets.find((b) => b.id === 'b2')?.updatedAt;
    const result = await archiveCategory(
      harness.db,
      userId,
      { id: GROCERIES, moveToId: 'target' },
      later,
    );
    expect(result).toEqual({ ok: true });
    const d = await data();
    expect(d.transactions.map((t) => t.categoryId)).toEqual(['target', 'target', 'target']);
    expect(d.recurrences[0]?.template.categoryId).toBe('target');
    expect(d.budgets.find((b) => b.id === 'b1')?.categoryIds).toEqual(['target', 'third']);
    expect(d.budgets.find((b) => b.id === 'b2')?.updatedAt).toBe(b2Stamp);
    expect((await find(GROCERIES))?.archivedAt).toBe(later.toISOString());
  });

  it('refuses a move target that is invalid', async () => {
    await onboarded();
    await category('kid', { parentId: GROCERIES });
    await category('pay', { direction: 'income' });
    await category('old', { archivedAt: FIXTURE_NOW.toISOString() });
    await transaction('t1', GROCERIES);
    for (const moveToId of [GROCERIES, 'kid', 'pay', 'old', 'nope']) {
      expect(await archiveCategory(harness.db, userId, { id: GROCERIES, moveToId }, later)).toEqual(
        {
          ok: false,
          error: 'moveInvalid',
        },
      );
    }
    expect((await find(GROCERIES))?.archivedAt).toBeNull();
    expect((await data()).transactions[0]?.categoryId).toBe(GROCERIES);
  });
});

describe('restoreCategory', () => {
  it('refuses a child whose parent is still archived', async () => {
    await onboarded();
    await category('kid', { parentId: GROCERIES });
    await archiveCategory(harness.db, userId, { id: GROCERIES, moveToId: null }, later);
    expect(await restoreCategory(harness.db, userId, 'kid', later)).toEqual({
      ok: false,
      error: 'parentInvalid',
    });
    expect((await find('kid'))?.archivedAt).not.toBeNull();
  });
});

describe('reorderCategory', () => {
  async function order(parentId: string | null) {
    return (await data()).categories
      .filter((c) => c.parentId === parentId && c.direction === 'expense')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => c.id);
  }

  it('moves a category one place inside its sibling group and renumbers it', async () => {
    await onboarded();
    await category('a', { sortOrder: 1 });
    await category('b', { sortOrder: 1 });
    await category('c', { sortOrder: 1 });
    const start = await order(null);
    expect(start).toHaveLength(4);
    const first = start[0] ?? '';
    const second = start[1] ?? '';
    expect(await reorderCategory(harness.db, userId, { id: first, direction: 1 }, later)).toEqual({
      ok: true,
    });
    const now = await order(null);
    expect(now[0]).toBe(second);
    expect(now[1]).toBe(first);
  });
});

const soon = new Date(FIXTURE_NOW.getTime() + 30_000);
const tooLate = new Date(FIXTURE_NOW.getTime() + 2 * 60_000);
const formInput = {
  id: null,
  name: 'Ristoranti',
  direction: 'expense',
  parentId: null,
  icon: 'utensils',
  colorIndex: 3,
  budgetBuffer: '',
};

describe('saveCategoryForm (redesign 3.6, D5, D6)', () => {
  it('gives a subcategory the icon and the colour of its parent', async () => {
    await onboarded();
    const result = await saveCategoryForm(
      harness.db,
      userId,
      { ...formInput, parentId: GROCERIES, icon: 'film', colorIndex: 9 },
      FIXTURE_NOW,
    );
    if (!result.ok) throw new Error(result.error);
    const parent = await find(GROCERIES);
    expect(await find(result.id)).toMatchObject({
      parentId: GROCERIES,
      icon: parent?.icon,
      colorIndex: parent?.colorIndex,
    });
  });

  it('creates the budget of a top-level expense category, and an empty field removes it', async () => {
    await onboarded();
    const created = await saveCategoryForm(
      harness.db,
      userId,
      { ...formInput, budgetBuffer: '50' },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error(created.error);
    const own = async () =>
      (await data()).budgets.filter(
        (row) => row.categoryIds.length === 1 && row.categoryIds[0] === created.id,
      );
    expect((await own()).map((row) => row.amount)).toEqual([5000]);

    const row = await find(created.id);
    const cleared = await saveCategoryForm(
      harness.db,
      userId,
      { ...formInput, id: created.id, expectedUpdatedAt: row?.updatedAt },
      later,
    );
    expect(cleared).toEqual({ ok: true, id: created.id });
    expect(await own()).toEqual([]);
  });

  it('gives the new look of a main category to its children (bug: review 3.6 R3, the web left them on the old look)', async () => {
    await onboarded();
    await category('cat-home', { icon: 'house', colorIndex: 2 });
    await category('cat-rent', { parentId: 'cat-home', icon: 'house', colorIndex: 2 });
    await category('cat-old', {
      parentId: 'cat-home',
      icon: 'house',
      colorIndex: 2,
      archivedAt: FIXTURE_NOW.toISOString(),
    });
    const home = await find('cat-home');
    const result = await saveCategoryForm(
      harness.db,
      userId,
      {
        ...formInput,
        id: 'cat-home',
        name: 'Casa',
        icon: 'key',
        colorIndex: 5,
        expectedUpdatedAt: home?.updatedAt,
      },
      later,
    );
    expect(result).toEqual({ ok: true, id: 'cat-home' });
    expect(await find('cat-rent')).toMatchObject({ icon: 'key', colorIndex: 5 });
    expect(await find('cat-old')).toMatchObject({ icon: 'key', colorIndex: 5 });
  });
});

describe('archiveCategoryWithUndo and undoArchiveCategory (redesign 3.6, D4)', () => {
  /** «Sport» with a child, a transaction, a recurrence and a shared budget, archived into «Salute». */
  async function archivedSport() {
    await onboarded();
    await category('cat-sport');
    await category('cat-health');
    await category('cat-gym', { parentId: 'cat-sport' });
    await transaction('tx-1', 'cat-sport');
    await transaction('tx-gym', 'cat-gym');
    await recurrence('rec-1', 'cat-sport');
    await budget('bud-1', ['cat-sport', 'cat-health']);
    const result = await archiveCategoryWithUndo(
      harness.db,
      userId,
      { id: 'cat-sport', moveToId: 'cat-health' },
      FIXTURE_NOW,
    );
    if (!result.ok || result.undo === null) throw new Error('archive');
    expect(result.moved).toBe(2);
    return result.undo;
  }

  it('puts every row back as it was', async () => {
    const undo = await archivedSport();
    expect((await data()).budgets.find((row) => row.id === 'bud-1')?.categoryIds).toEqual([
      'cat-health',
    ]);
    expect((await data()).transactions.find((row) => row.id === 'tx-gym')?.categoryId).toBe(
      'cat-health',
    );

    expect(await undoArchiveCategory(harness.db, userId, undo, soon)).toEqual({ ok: true });

    const after = await data();
    expect(after.categories.find((row) => row.id === 'cat-sport')?.archivedAt).toBeNull();
    expect(after.categories.find((row) => row.id === 'cat-gym')?.archivedAt).toBeNull();
    expect(after.transactions.find((row) => row.id === 'tx-1')?.categoryId).toBe('cat-sport');
    // The row of the child goes back to the child, not to the parent (3.6i, I8).
    expect(after.transactions.find((row) => row.id === 'tx-gym')?.categoryId).toBe('cat-gym');
    expect(after.recurrences.find((row) => row.id === 'rec-1')?.template.categoryId).toBe(
      'cat-sport',
    );
    expect(after.budgets.find((row) => row.id === 'bud-1')?.categoryIds).toEqual([
      'cat-sport',
      'cat-health',
    ]);
  });

  it('refuses when a moved row changed since', async () => {
    const undo = await archivedSport();
    await transaction('tx-1', GROCERIES);
    expect(await undoArchiveCategory(harness.db, userId, undo, soon)).toEqual({
      ok: false,
      error: 'conflict',
    });
  });

  it('refuses after the 60 seconds of the undo window', async () => {
    const undo = await archivedSport();
    expect(await undoArchiveCategory(harness.db, userId, undo, tooLate)).toEqual({
      ok: false,
      error: 'conflict',
    });
  });

  it('refuses an archive without a target while a template uses the category (bug 3.6i: it archived with 0 transactions and left the template behind)', async () => {
    await onboarded();
    await category('cat-sport');
    await recurrence('rec-1', 'cat-sport');
    expect(
      await archiveCategoryWithUndo(
        harness.db,
        userId,
        { id: 'cat-sport', moveToId: null },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, error: 'moveRequired' });
    expect((await find('cat-sport'))?.archivedAt).toBeNull();
  });

  it('keeps the old result for the MCP tools', async () => {
    await onboarded();
    await category('cat-sport');
    expect(
      await archiveCategory(harness.db, userId, { id: 'cat-sport', moveToId: null }, FIXTURE_NOW),
    ).toEqual({ ok: true });
  });
});
