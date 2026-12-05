import { deleteBudget, restoreBudget, saveBudgetForm } from './budgetService';
import { createRepositories } from './repositories';
import { createTestDatabase } from './testing';

const NOW = '2026-11-19T10:00:00.000Z';

function setup() {
  const db = createTestDatabase();
  const clock = { now: NOW };
  const repos = createRepositories(db, () => clock.now);
  const category = (id: string, name: string, icon: string) =>
    repos.categories.create({
      id,
      name,
      icon,
      colorIndex: 1,
      direction: 'expense',
      parentId: null,
      archivedAt: null,
      sortOrder: 0,
    });
  const food = category('food', 'Spesa', 'cart');
  const fun = category('fun', 'Svago', 'ticket');
  return { db, repos, clock, food, fun };
}

describe('saveBudgetForm (D1)', () => {
  it('gives a new budget its category name and icon, and the defaults', () => {
    const { db, repos, food } = setup();
    const budget = saveBudgetForm(db, repos, {
      id: null,
      categoryIds: [food.id],
      limit: 48000,
      conjunction: 'e',
    });
    expect(budget).toMatchObject({
      name: 'Spesa',
      icon: 'cart',
      amount: 48000,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
    });
  });

  it('keeps an edited budget’s period and alert, and refuses a taken category', () => {
    const { db, repos, food, fun } = setup();
    const first = saveBudgetForm(db, repos, {
      id: null,
      categoryIds: [food.id],
      limit: 100,
      conjunction: 'e',
    });
    repos.budgets.update(first.id, { period: 'month', alertThreshold: 75 });
    const edited = saveBudgetForm(db, repos, {
      id: first.id,
      categoryIds: [fun.id],
      limit: 90,
      conjunction: 'e',
    });
    expect(edited).toMatchObject({
      period: 'month',
      alertThreshold: 75,
      amount: 90,
      name: 'Svago',
    });
    expect(() =>
      saveBudgetForm(db, repos, { id: null, categoryIds: [fun.id], limit: 50, conjunction: 'e' }),
    ).toThrow();
  });
});

describe('restoreBudget (D8)', () => {
  it('brings back a deleted budget while its category is free and the delete is recent', () => {
    const { db, repos, food } = setup();
    const budget = saveBudgetForm(db, repos, {
      id: null,
      categoryIds: [food.id],
      limit: 100,
      conjunction: 'e',
    });
    deleteBudget(repos, budget.id);
    expect(restoreBudget(repos, budget.id, Date.parse(NOW) + 60_000)).toEqual({ ok: true });
    expect(repos.budgets.list().map((row) => row.id)).toEqual([budget.id]);

    deleteBudget(repos, budget.id);
    saveBudgetForm(db, repos, { id: null, categoryIds: [food.id], limit: 50, conjunction: 'e' });
    expect(restoreBudget(repos, budget.id, Date.parse(NOW) + 60_000)).toEqual({
      ok: false,
      reason: 'taken',
    });

    expect(restoreBudget(repos, 'missing', Date.parse(NOW))).toEqual({
      ok: false,
      reason: 'notDeleted',
    });
  });

  it('refuses after 10 minutes', () => {
    const { db, repos, food } = setup();
    const budget = saveBudgetForm(db, repos, {
      id: null,
      categoryIds: [food.id],
      limit: 100,
      conjunction: 'e',
    });
    deleteBudget(repos, budget.id);
    expect(restoreBudget(repos, budget.id, Date.parse(NOW) + 11 * 60_000)).toEqual({
      ok: false,
      reason: 'expired',
    });
  });
});
