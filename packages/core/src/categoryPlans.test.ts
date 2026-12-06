import { describe, expect, it } from 'vitest';
import {
  archiveCategoryUndo,
  archiveMovedCount,
  canRestoreCategory,
  canUndoArchiveCategory,
  categoryBudgetPlan,
  categoryListView,
  categoryLook,
  childLookUpdates,
  planArchiveCategory,
} from './categoryPlans';
import type { Budget, Category, Recurrence, Transaction } from './entities';

const META = {
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '001775000000000-0000-dev',
  deletedAt: null,
};

function category(id: string, patch: Partial<Category> = {}): Category {
  return {
    ...META,
    id,
    name: id,
    direction: 'expense',
    parentId: null,
    icon: 'cart',
    colorIndex: 1,
    archivedAt: null,
    sortOrder: 0,
    ...patch,
  };
}

function transaction(
  id: string,
  categoryId: string,
  patch: Partial<Transaction> = {},
): Transaction {
  return {
    ...META,
    id,
    kind: 'expense',
    amount: 1000,
    date: '2025-03-01',
    accountId: 'acc',
    toAccountId: null,
    categoryId,
    description: '',
    note: null,
    tagIds: [],
    excludeFromTotals: false,
    recurrenceId: null,
    ...patch,
  };
}

function budget(id: string, categoryIds: string[], patch: Partial<Budget> = {}): Budget {
  return {
    ...META,
    id,
    name: id,
    categoryIds,
    amount: 30000,
    period: 'period',
    alertThreshold: 90,
    rollover: false,
    icon: 'cart',
    sortOrder: 0,
    ...patch,
  };
}

const recurrence = (id: string, categoryId: string): Recurrence => ({
  ...META,
  id,
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-05',
  endDate: null,
  template: {
    kind: 'expense',
    amount: 5000,
    accountId: 'acc',
    toAccountId: null,
    categoryId,
    description: id,
    tagIds: [],
    excludeFromTotals: false,
  },
});

const FOOD = category('food', { sortOrder: 0, icon: 'fork', colorIndex: 3 });
const BAR = category('bar', { parentId: 'food', sortOrder: 0 });
const HOME = category('home', { sortOrder: 1 });
const SALARY = category('salary', { direction: 'income' });
const OLD = category('old', { archivedAt: '2026-02-01T10:00:00.000Z' });
const CATEGORIES = [HOME, BAR, FOOD, SALARY, OLD];
const TRANSACTIONS = [
  transaction('t1', 'food'),
  transaction('t2', 'bar'),
  transaction('t3', 'food', { deletedAt: '2026-02-01T10:00:00.000Z' }),
];
const BUDGETS = [budget('b-food', ['food']), budget('b-mix', ['food', 'home'])];

describe('categoryListView (redesign 3.6)', () => {
  it('lists each direction with the children under their parent, the uses of every date, and the own budget', () => {
    const view = categoryListView({
      categories: CATEGORIES,
      transactions: TRANSACTIONS,
      recurrences: [recurrence('r-bar', 'bar')],
      budgets: BUDGETS,
    });
    expect(view.expense.map((row) => row.category.id)).toEqual(['food', 'home']);
    expect(view.expense[0]).toMatchObject({ uses: 2, budget: 30000 });
    expect(view.expense[0]?.children.map((row) => [row.category.id, row.uses, row.budget])).toEqual(
      [['bar', 1, null]],
    );
    expect(view.expense[1]?.budget).toBeNull();
    expect(view.income.map((row) => row.category.id)).toEqual(['salary']);
    expect(view.archivedCount).toBe(1);
  });

  it('counts what «Archivia» takes: transactions, templates and budgets of the category and its children (3.6i, U5)', () => {
    const view = categoryListView({
      categories: CATEGORIES,
      transactions: TRANSACTIONS,
      recurrences: [recurrence('r-bar', 'bar')],
      budgets: BUDGETS,
    });
    expect(view.expense[0]?.archive).toEqual({ transactions: 2, recurrences: 1, budgets: 2 });
    expect(view.expense[0]?.children[0]?.archive).toEqual({
      transactions: 1,
      recurrences: 1,
      budgets: 0,
    });
    // «home» has no transaction, but the shared budget holds it.
    expect(view.expense[1]?.archive).toEqual({ transactions: 0, recurrences: 0, budgets: 1 });
  });
});

describe('categoryLook (D5)', () => {
  it('gives a subcategory the look of its parent', () => {
    expect(categoryLook(BAR, CATEGORIES)).toEqual({ icon: 'fork', colorIndex: 3 });
    expect(categoryLook(HOME, CATEGORIES)).toEqual({ icon: 'cart', colorIndex: 1 });
  });
});

describe('childLookUpdates (review 3.6 R3)', () => {
  it('gives the new look of a main category to each child that differs, archived ones too (bug: the web left them on the old look)', () => {
    const kid = category('kid', {
      parentId: 'food',
      icon: 'old',
      colorIndex: 2,
      archivedAt: '2026-02-01T10:00:00.000Z',
    });
    const same = category('same', { parentId: 'food', icon: 'key', colorIndex: 5 });
    const gone = category('gone', { parentId: 'food', deletedAt: '2026-02-01T10:00:00.000Z' });
    expect(
      childLookUpdates([FOOD, kid, same, gone, HOME], {
        id: 'food',
        parentId: null,
        icon: 'key',
        colorIndex: 5,
      }),
    ).toEqual([{ id: 'kid', icon: 'key', colorIndex: 5 }]);
    expect(
      childLookUpdates(CATEGORIES, { id: 'bar', parentId: 'food', icon: 'x', colorIndex: 1 }),
    ).toEqual([]);
  });
});

describe('categoryBudgetPlan', () => {
  const base = {
    categoryId: 'home',
    parentId: null,
    direction: 'expense' as const,
    name: 'Casa',
    icon: 'house',
    amount: 50000,
    budgets: BUDGETS,
    newId: 'b-new',
  };

  it('creates the own budget of a top-level expense category with the defaults of §5.8', () => {
    expect(categoryBudgetPlan(base)).toEqual({
      kind: 'create',
      budget: {
        id: 'b-new',
        name: 'Casa',
        categoryIds: ['home'],
        amount: 50000,
        period: 'period',
        alertThreshold: 90,
        rollover: false,
        icon: 'house',
        sortOrder: 2,
      },
    });
  });

  it('updates, keeps or removes an own budget, and never touches income or a subcategory', () => {
    const food = { ...base, categoryId: 'food' };
    expect(categoryBudgetPlan({ ...food, amount: 40000 })).toEqual({
      kind: 'update',
      id: 'b-food',
      amount: 40000,
    });
    expect(categoryBudgetPlan({ ...food, amount: 30000 })).toEqual({ kind: 'none' });
    expect(categoryBudgetPlan({ ...food, amount: null })).toEqual({ kind: 'delete', id: 'b-food' });
    expect(categoryBudgetPlan({ ...base, amount: null })).toEqual({ kind: 'none' });
    expect(categoryBudgetPlan({ ...base, direction: 'income' })).toEqual({ kind: 'none' });
    expect(categoryBudgetPlan({ ...base, parentId: 'food' })).toEqual({ kind: 'none' });
  });
});

describe('canRestoreCategory', () => {
  it('refuses a subcategory whose parent is archived', () => {
    const child = category('child', { parentId: 'old', archivedAt: '2026-02-01T10:00:00.000Z' });
    expect(canRestoreCategory(child, CATEGORIES)).toBe(false);
    expect(canRestoreCategory(OLD, CATEGORIES)).toBe(true);
  });
});

describe('planArchiveCategory', () => {
  const input = {
    categoryId: 'food',
    moveToId: 'home',
    categories: CATEGORIES,
    transactions: TRANSACTIONS,
    recurrences: [recurrence('r-food', 'food'), recurrence('r-home', 'home')],
    budgets: BUDGETS,
  };

  it('archives the children with the category and moves their rows too, budgets without duplicates (3.6i, U5)', () => {
    const result = planArchiveCategory(input);
    expect(result).toEqual({
      ok: true,
      plan: {
        archiveCategoryIds: ['bar', 'food'],
        moves: [
          { fromId: 'bar', transactionIds: ['t2'], recurrenceIds: [] },
          { fromId: 'food', transactionIds: ['t1'], recurrenceIds: ['r-food'] },
        ],
        budgetEdits: [
          { id: 'b-food', categoryIds: ['home'], previousCategoryIds: ['food'] },
          { id: 'b-mix', categoryIds: ['home'], previousCategoryIds: ['food', 'home'] },
        ],
      },
    });
    // The confirm says what moves: the toast count is the same number.
    expect(result.ok && result.plan !== null && archiveMovedCount(result.plan.moves)).toBe(2);
  });

  it('leaves a child that was archived before with its own rows', () => {
    const retro = category('retro', { parentId: 'food', archivedAt: '2026-02-01T10:00:00.000Z' });
    const result = planArchiveCategory({
      ...input,
      categories: [...CATEGORIES, retro],
      transactions: [...TRANSACTIONS, transaction('t-retro', 'retro')],
    });
    if (!result.ok || result.plan === null) throw new Error('no plan');
    expect(result.plan.archiveCategoryIds).toEqual(['bar', 'food']);
    expect(result.plan.moves.flatMap((move) => move.transactionIds)).not.toContain('t-retro');
  });

  it('refuses an archive without a target while a template or a budget uses the category (bug 3.6i: a category with 0 transactions archived and left them behind)', () => {
    const lone = category('lone', { sortOrder: 2 });
    const base = {
      categoryId: 'lone',
      moveToId: null,
      categories: [...CATEGORIES, lone],
      transactions: [],
      recurrences: [],
      budgets: [],
    };
    expect(planArchiveCategory({ ...base, recurrences: [recurrence('r-lone', 'lone')] })).toEqual({
      ok: false,
      reason: 'moveRequired',
    });
    expect(planArchiveCategory({ ...base, budgets: [budget('b-lone', ['lone'])] })).toEqual({
      ok: false,
      reason: 'moveRequired',
    });
    // A template on a live child counts for its parent.
    expect(planArchiveCategory({ ...input, moveToId: null, budgets: [] })).toEqual({
      ok: false,
      reason: 'moveRequired',
    });
    // Nothing uses it, or only transactions: the archive goes on, and the rows keep the category.
    expect(planArchiveCategory(base)).toEqual({
      ok: true,
      plan: { archiveCategoryIds: ['lone'], moves: [], budgetEdits: [] },
    });
    expect(
      planArchiveCategory({ ...base, transactions: [transaction('t-lone', 'lone')] }),
    ).toMatchObject({ ok: true });
  });

  it('refuses a child, the other direction or an unknown id as the target', () => {
    expect(planArchiveCategory({ ...input, moveToId: 'bar' })).toEqual({
      ok: false,
      reason: 'moveInvalid',
    });
    expect(planArchiveCategory({ ...input, moveToId: 'salary' })).toEqual({
      ok: false,
      reason: 'moveInvalid',
    });
    expect(planArchiveCategory({ ...input, categoryId: 'nope' })).toEqual({
      ok: false,
      reason: 'notFound',
    });
    expect(planArchiveCategory({ ...input, categoryId: 'old' })).toEqual({ ok: true, plan: null });
  });
});

describe('canUndoArchiveCategory (D4)', () => {
  const AT = '2026-09-15T18:00:00.000Z';
  const NOW = Date.parse(AT) + 30_000;
  const result = planArchiveCategory({
    categoryId: 'food',
    moveToId: 'home',
    categories: CATEGORIES,
    transactions: TRANSACTIONS,
    recurrences: [recurrence('r-food', 'food')],
    budgets: BUDGETS,
  });
  if (!result.ok || result.plan === null) throw new Error('no plan');
  const undo = archiveCategoryUndo({
    categoryId: 'food',
    moveToId: 'home',
    plan: result.plan,
    archivedAt: AT,
  });
  const state = {
    categories: [{ ...FOOD, archivedAt: AT }, { ...BAR, archivedAt: AT }, HOME],
    transactions: [
      { id: 't1', categoryId: 'home', deletedAt: null },
      { id: 't2', categoryId: 'home', deletedAt: null },
    ],
    recurrences: [recurrence('r-home-now', 'home'), { ...recurrence('r-food', 'home') }],
    budgets: [
      { id: 'b-food', categoryIds: ['home'], deletedAt: null },
      { id: 'b-mix', categoryIds: ['home'], deletedAt: null },
    ],
  };

  it('allows a full revert right after the archive', () => {
    expect(canUndoArchiveCategory(undo, state, NOW)).toBe(true);
  });

  it('refuses after 60 seconds, and when a row changed since', () => {
    expect(canUndoArchiveCategory(undo, state, NOW + 60_000)).toBe(false);
    const recategorised = {
      ...state,
      transactions: [
        { id: 't1', categoryId: 'bar', deletedAt: null },
        { id: 't2', categoryId: 'home', deletedAt: null },
      ],
    };
    expect(canUndoArchiveCategory(undo, recategorised, NOW)).toBe(false);
    const restored = {
      ...state,
      categories: [{ ...FOOD, archivedAt: null }, { ...BAR, archivedAt: AT }, HOME],
    };
    expect(canUndoArchiveCategory(undo, restored, NOW)).toBe(false);
  });

  it('refuses a crafted token: a row that is not a child, or a budget change that is not the move', () => {
    const foreign = { ...undo, archivedCategoryIds: ['food', 'home'] };
    const homeArchived = {
      ...state,
      categories: [...state.categories.slice(0, 2), { ...HOME, archivedAt: AT }],
    };
    expect(canUndoArchiveCategory(foreign, homeArchived, NOW)).toBe(false);
    const crafted = {
      ...undo,
      budgets: [
        { id: 'b-food', categoryIdsBefore: ['food', 'salary'], categoryIdsAfter: ['home'] },
      ],
    };
    expect(canUndoArchiveCategory(crafted, state, NOW)).toBe(false);
    const strayMove = {
      ...undo,
      moves: [{ fromId: 'home', transactionIds: ['t1'], recurrenceIds: [] }],
    };
    expect(canUndoArchiveCategory(strayMove, state, NOW)).toBe(false);
    expect(canUndoArchiveCategory({ ...undo, moveToId: 'bar' }, state, NOW)).toBe(false);
  });
});
