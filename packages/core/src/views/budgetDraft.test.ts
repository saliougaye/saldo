import { describe, expect, it } from 'vitest';
import type { LedgerTx } from '../ledger';
import {
  budgetDraftSpent,
  budgetDraftView,
  budgetLimitChoices,
  budgetSaveFields,
  budgetUsualChoices,
} from './budgetDraft';

const NOVEMBER = { start: '2026-11-01', end: '2026-11-30' };
const TODAY = '2026-11-19';
const CATEGORIES = [
  { id: 'food', parentId: null, name: 'Spesa', icon: 'cart' },
  { id: 'market', parentId: 'food', name: 'Mercato', icon: 'basket' },
  { id: 'fun', parentId: null, name: 'Svago', icon: 'ticket' },
];

const expense = (date: string, amount: number, categoryId: string): LedgerTx => ({
  id: `${date}-${categoryId}-${amount}`,
  kind: 'expense',
  amount,
  date,
  accountId: 'main',
  toAccountId: null,
  categoryId,
  tagIds: [],
  excludeFromTotals: false,
  recurrenceId: null,
  description: '',
});

describe('budgetDraftSpent', () => {
  it('sums the category and its children in the range, up to today', () => {
    const transactions = [
      expense('2026-11-02', 10000, 'food'),
      expense('2026-11-05', 2500, 'market'),
      expense('2026-11-06', 9999, 'fun'),
      expense('2026-11-25', 7000, 'food'),
      expense('2026-10-30', 4000, 'food'),
    ];
    expect(
      budgetDraftSpent({
        categoryIds: ['food'],
        categories: CATEGORIES,
        transactions,
        range: NOVEMBER,
        today: TODAY,
      }),
    ).toBe(12500);
  });
});

describe('budgetDraftView', () => {
  const view = (spent: number | null, limit: number) =>
    budgetDraftView({ spent, limit, range: NOVEMBER, today: TODAY });

  it('puts the mark on today: day 19 of 30', () => {
    expect(view(0, 48000)).toMatchObject({ day: 19, days: 30, state: 'inLine' });
  });

  it('is over the pace above the share of the period, with no tolerance (D19)', () => {
    // 19 / 30 = 0.633. 30 000 / 48 000 = 0.625; 31 000 / 48 000 = 0.646.
    expect(view(30000, 48000).state).toBe('inLine');
    expect(view(31000, 48000).state).toBe('overPace');
  });

  it('is over the limit above it, and waits for a category and a limit', () => {
    expect(view(50000, 48000).state).toBe('overLimit');
    expect(view(1000, 0).state).toBe('noLimit');
    expect(view(null, 48000).state).toBe('noCategory');
  });
});

describe('budgetLimitChoices (D20)', () => {
  it('rounds «Il solito» to whole units, and «Un po’ meno» is 90 % to tens', () => {
    expect(budgetLimitChoices(48037, 2)).toEqual({ usual: 48000, less: 43000 });
    expect(budgetLimitChoices(480, 0)).toEqual({ usual: 480, less: 430 });
  });

  it('drops «Un po’ meno» when it is not less, and both chips under one unit', () => {
    expect(budgetLimitChoices(4000, 2)).toEqual({ usual: 4000, less: null });
    expect(budgetLimitChoices(30, 2)).toBeNull();
    expect(budgetLimitChoices(null, 2)).toBeNull();
  });
});

describe('budgetSaveFields (D1)', () => {
  it('gives a new budget the name and icon of its category and the defaults', () => {
    expect(
      budgetSaveFields({
        existing: null,
        categoryIds: ['food'],
        limit: 48000,
        categories: CATEGORIES,
        conjunction: 'e',
      }),
    ).toEqual({
      name: 'Spesa',
      categoryIds: ['food'],
      amount: 48000,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
      icon: 'cart',
    });
  });

  it('keeps an edited budget’s own name, period, alert and rollover', () => {
    const existing = {
      name: 'Casa',
      categoryIds: ['food'],
      period: 'month' as const,
      alertThreshold: 75,
      rollover: false,
      icon: 'house',
    };
    expect(
      budgetSaveFields({
        existing,
        categoryIds: ['fun'],
        limit: 9000,
        categories: CATEGORIES,
        conjunction: 'e',
      }),
    ).toEqual({ ...existing, categoryIds: ['fun'], amount: 9000 });
  });

  it('renames a budget whose name and icon came from its category', () => {
    const existing = {
      name: 'Spesa',
      categoryIds: ['food'],
      period: 'period' as const,
      alertThreshold: 90,
      rollover: true,
      icon: 'cart',
    };
    expect(
      budgetSaveFields({
        existing,
        categoryIds: ['fun'],
        limit: 9000,
        categories: CATEGORIES,
        conjunction: 'e',
      }),
    ).toMatchObject({ name: 'Svago', icon: 'ticket', rollover: true });
  });
});

describe('budgetUsualChoices (review 3.5)', () => {
  // Three past periods. Spesa (with its child Mercato) spends 300, Svago 100.
  const history = [
    new Map([
      ['food', 25000],
      ['market', 5000],
      ['fun', 10000],
    ]),
    new Map([
      ['food', 30000],
      ['fun', 10000],
    ]),
    new Map([
      ['food', 30000],
      ['fun', 10000],
    ]),
  ];

  it('is the usual spend of the whole set, children included (regression: only the first category)', () => {
    expect(
      budgetUsualChoices({
        history,
        categoryIds: ['food', 'fun'],
        categories: CATEGORIES,
        minorDigits: 2,
      }),
    ).toEqual({ usual: 40000, less: 36000 });
  });

  it('is null with no category or no history', () => {
    const base = { history, categories: CATEGORIES, minorDigits: 2 as const };
    expect(budgetUsualChoices({ ...base, categoryIds: [] })).toBeNull();
    expect(budgetUsualChoices({ ...base, history: [], categoryIds: ['food'] })).toBeNull();
  });
});
