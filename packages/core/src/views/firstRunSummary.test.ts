import { describe, expect, it } from 'vitest';
import type { AccountType } from '../entities';
import { PICKABLE_SEED_CATEGORIES } from '../seed';
import { type FirstRunSummaryInput, firstRunSummary } from './firstRunSummary';

const NAMES: Record<AccountType, string> = {
  checking: 'Conto principale',
  debit_card: 'Bancomat',
  credit_card: 'Carta di credito',
  cash: 'Contanti',
  savings: 'Conto deposito',
  investment: 'Fondo pensione',
  pocket: 'Obiettivo',
};

const BASE: FirstRunSummaryInput = {
  periodKind: 'month',
  cycleStartDay: 27,
  today: '2026-11-19',
  accountName: '',
  accountType: 'checking',
  openingBalance: 123_450,
  selectedCategoryKeys: ['salary', 'groceries', 'home'],
  defaultName: (type) => NAMES[type],
};

describe('firstRunSummary', () => {
  it('shows the current month, the account and the selected categories in seed order', () => {
    expect(firstRunSummary(BASE)).toEqual({
      range: { start: '2026-11-01', end: '2026-11-30' },
      elapsed: 19,
      length: 30,
      account: { name: 'Conto principale', type: 'checking', balance: 123_450 },
      categories: [
        { key: 'groceries', icon: 'cart', colorIndex: 0 },
        { key: 'home', icon: 'house', colorIndex: 1 },
        { key: 'salary', icon: 'landmark', colorIndex: 5 },
      ],
      moreCategories: 0,
      categoryCount: 3,
    });
  });

  it('counts the pay cycle from its start day', () => {
    const summary = firstRunSummary({ ...BASE, periodKind: 'cycle', cycleStartDay: 27 });
    expect(summary.range).toEqual({ start: '2026-10-27', end: '2026-11-26' });
    expect(summary.elapsed).toBe(24);
    expect(summary.length).toBe(31);
  });

  it('keeps a typed name, trimmed, and a negative balance', () => {
    const summary = firstRunSummary({
      ...BASE,
      accountName: ' Fineco ',
      accountType: 'debit_card',
      openingBalance: -2_000,
    });
    expect(summary.account).toEqual({ name: 'Fineco', type: 'debit_card', balance: -2_000 });
  });

  it('shows at most eight icons and counts the rest', () => {
    const summary = firstRunSummary({
      ...BASE,
      selectedCategoryKeys: PICKABLE_SEED_CATEGORIES.map((category) => category.nameKey),
    });
    expect(summary.categories.map((category) => category.key)).toEqual([
      'groceries',
      'home',
      'transport',
      'utilities',
      'restaurants',
      'health',
      'sport',
      'shopping',
    ]);
    expect(summary.moreCategories).toBe(4);
    expect(summary.categoryCount).toBe(12);
  });

  it('counts only the tiles of the grid: a hidden seed row or an unknown key is not a choice', () => {
    const summary = firstRunSummary({
      ...BASE,
      selectedCategoryKeys: ['groceries', 'refunds', 'nope'],
    });
    expect(summary.categoryCount).toBe(1);
  });
});
