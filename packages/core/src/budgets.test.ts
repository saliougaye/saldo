import { describe, expect, it } from 'vitest';
import { CATEGORIES } from './__tests__/fixtures';
import { canRestoreBudget, suggestBudgetAmount, unbudgetedSpend } from './budgets';

describe('suggestBudgetAmount', () => {
  it('returns the median of past cycle totals', () => {
    const history = [
      new Map([
        ['cat-groceries', 40000],
        ['cat-supermarket', 1000],
      ]),
      new Map([['cat-groceries', 38000]]),
      new Map([['cat-supermarket', 45000]]),
    ];
    expect(suggestBudgetAmount(history, ['cat-groceries'], CATEGORIES)).toBe(41000);
  });

  it('returns null without history or categories', () => {
    expect(suggestBudgetAmount([], ['cat-groceries'], CATEGORIES)).toBeNull();
    expect(suggestBudgetAmount([new Map()], [], CATEGORIES)).toBeNull();
  });
});

describe('unbudgetedSpend', () => {
  const spending = new Map([
    ['cat-groceries', 1000],
    // A child of a budgeted parent is budgeted too.
    ['cat-supermarket', 500],
    ['cat-rent', 2000],
    ['cat-transport', 300],
  ]);

  it('adds up the spend in categories that no budget covers', () => {
    const budgets = [{ id: 'b1', categoryIds: ['cat-groceries'] }];
    expect(unbudgetedSpend(budgets, spending, CATEGORIES)).toBe(2300);
  });

  it('is all the spend with no budget', () => {
    expect(unbudgetedSpend([], spending, CATEGORIES)).toBe(3800);
  });

  it('is zero when budgets cover every category spent in', () => {
    const budgets = [
      { id: 'b1', categoryIds: ['cat-groceries', 'cat-home'] },
      { id: 'b2', categoryIds: ['cat-transport'] },
    ];
    expect(unbudgetedSpend(budgets, spending, CATEGORIES)).toBe(0);
  });
});

describe('canRestoreBudget (D8)', () => {
  const categories = [
    { id: 'food', parentId: null },
    { id: 'market', parentId: 'food' },
    { id: 'fun', parentId: null },
  ];
  const DELETED_AT = '2026-11-19T10:00:00.000Z';
  const NOW = Date.parse(DELETED_AT) + 60_000;
  const deleted = { id: 'b1', categoryIds: ['food'], deletedAt: DELETED_AT };

  it('brings back a deleted budget while its categories are free', () => {
    expect(
      canRestoreBudget({
        budget: deleted,
        budgets: [{ id: 'b2', categoryIds: ['fun'] }],
        categories,
        nowMs: NOW,
      }),
    ).toEqual({ ok: true });
  });

  it('refuses when another budget took a category since, a child included', () => {
    expect(
      canRestoreBudget({
        budget: deleted,
        budgets: [{ id: 'b3', categoryIds: ['market'] }],
        categories,
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'taken' });
  });

  it('refuses a live budget, and a delete older than 10 minutes', () => {
    expect(
      canRestoreBudget({
        budget: { ...deleted, deletedAt: null },
        budgets: [],
        categories,
        nowMs: NOW,
      }),
    ).toEqual({ ok: false, reason: 'notDeleted' });
    expect(
      canRestoreBudget({ budget: deleted, budgets: [], categories, nowMs: NOW + 11 * 60_000 }),
    ).toEqual({ ok: false, reason: 'expired' });
  });
});
