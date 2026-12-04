import {
  budgetSchema,
  categorySchema,
  type LocalDate,
  readSettings,
  type Transaction,
  type UserData,
} from '@saldo/core';
import { catalogs, makeTranslator } from '@saldo/i18n';
import { describe, expect, it } from 'vitest';
import type { FinanceScope } from '../../server/trpc/scope';
import { periodFromParam } from '../period/periodParams';
import { dataWith as baseData, CATEGORY, CATEGORY_2, tx } from '../test/fixtures';
import { homeBudgets, homeCalendar, homeRemaining, homeUpcoming } from './homeSections';

const TODAY = '2026-09-15';

/** What `financeScope` gives a procedure, for a calendar month and «today» in the middle of September. */
function scopeOf(data: UserData, period?: LocalDate): FinanceScope {
  const def = { kind: 'month', startDay: 1 } as const;
  return {
    data,
    settings: readSettings(data.settings),
    today: TODAY,
    def,
    currency: 'EUR',
    locale: 'en',
    t: makeTranslator(catalogs.en),
    period: periodFromParam(def, TODAY, period),
  };
}

function budget(id: string, categoryId: string, amount: number) {
  return budgetSchema.parse({
    id,
    name: id,
    categoryIds: [categoryId],
    amount,
    period: 'period',
    alertThreshold: null,
    rollover: false,
    icon: 'cart',
    sortOrder: 0,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z-0000-web',
    deletedAt: null,
  });
}

const SALARY_CATEGORY = categorySchema.parse({ ...CATEGORY, id: 'c-in', direction: 'income' });

/** The fixtures' data, with an income category for the salary. */
function dataWith(transactions: Transaction[], over: Partial<UserData> = {}): UserData {
  return baseData(transactions, {
    categories: [CATEGORY, CATEGORY_2, SALARY_CATEGORY],
    ...over,
  });
}

const salary = tx({
  id: 'salary',
  kind: 'income',
  amount: 300000,
  date: '2026-09-01',
  categoryId: SALARY_CATEGORY.id,
});

describe('homeRemaining', () => {
  it('gives what is left, the ratio and the pace of the period', () => {
    const view = homeRemaining(
      scopeOf(
        dataWith([
          salary,
          tx({ id: 'a', amount: 1000, date: '2026-09-05' }),
          tx({ id: 'b', amount: 2000, date: '2026-09-10' }),
        ]),
      ),
    );
    expect(view).toMatchObject({ state: 'full', remaining: 297000, spent: 3000, ratio: 0.01 });
    expect(view.pace).toBe(0.5);
  });

  it('has no pace on a closed period', () => {
    const view = homeRemaining(
      scopeOf(dataWith([tx({ id: 'a', amount: 1000, date: '2026-08-05' })]), '2026-08-01'),
    );
    expect(view.period.isCurrent).toBe(false);
    expect(view.pace).toBeNull();
  });

  it('compares the spend with the usual only when a period before was used', () => {
    const now = [salary, tx({ id: 'a', amount: 3000, date: '2026-09-05' })];
    expect(homeRemaining(scopeOf(dataWith(now))).usualGap).toBeNull();
    const withAugust = dataWith([...now, tx({ id: 'aug', amount: 500, date: '2026-08-03' })]);
    expect(homeRemaining(scopeOf(withAugust)).usualGap).toBe(2500);
  });
});

describe('homeCalendar', () => {
  it('colours the stack of a day by its category, and heats only the days with expenses', () => {
    const view = homeCalendar(
      scopeOf(dataWith([tx({ id: 'a', amount: 1000, date: '2026-09-05' })])),
    );
    const fifth = view.days.find((day) => day.date === '2026-09-05');
    const sixth = view.days.find((day) => day.date === '2026-09-06');
    expect(fifth?.segments).toEqual([{ colorIndex: CATEGORY.colorIndex, amount: 1000 }]);
    expect(fifth?.level).toBe(4);
    expect(sixth?.level).toBe(0);
  });
});

describe('homeBudgets', () => {
  it('suggests two categories at most while there is no budget', () => {
    const history = ['2026-06-10', '2026-07-10', '2026-08-10'].flatMap((date, index) => [
      tx({ id: `c1-${index}`, amount: 5000, date }),
      tx({ id: `c2-${index}`, amount: 3000, date, categoryId: CATEGORY_2.id }),
    ]);
    const view = homeBudgets(scopeOf(dataWith(history)));
    expect(view.items).toEqual([]);
    expect(view.suggestions.map((item) => item.categoryId)).toEqual([CATEGORY.id, CATEGORY_2.id]);
  });

  it('names the budgets at risk and suggests nothing while there is one', () => {
    const view = homeBudgets(
      scopeOf(
        dataWith(
          [
            tx({ id: 'a', amount: 6000, date: '2026-09-05' }),
            tx({ id: 'b', amount: 100, date: '2026-09-05', categoryId: CATEGORY_2.id }),
          ],
          { budgets: [budget('over', CATEGORY.id, 5000), budget('fine', CATEGORY_2.id, 5000)] },
        ),
      ),
    );
    expect(view.items.map((item) => [item.id, item.left])).toEqual([
      ['over', -1000],
      ['fine', 4900],
    ]);
    expect(view.atRiskIds).toEqual(['over']);
    expect(view.suggestions).toEqual([]);
  });
});

describe('homeUpcoming', () => {
  it('lists the rows after today, nearest first, and adds up only the counted expenses', () => {
    const data = dataWith([
      tx({ id: 'far', amount: 1000, date: '2026-09-28' }),
      tx({ id: 'near', amount: 2000, date: '2026-09-17' }),
      tx({ id: 'excluded', amount: 4000, date: '2026-09-20', excludeFromTotals: true }),
      tx({
        id: 'pay',
        amount: 9000,
        date: '2026-09-25',
        kind: 'income',
        categoryId: SALARY_CATEGORY.id,
      }),
    ]);
    const view = homeUpcoming(scopeOf(data));
    expect(view.count).toBe(4);
    expect(view.expense).toBe(3000);
    expect(view.rows.map((row) => row.id)).toEqual(['near', 'excluded', 'pay', 'far']);
  });

  it('is empty on a closed period', () => {
    const data = dataWith([tx({ id: 'a', amount: 1000, date: '2026-08-28' })]);
    expect(homeUpcoming(scopeOf(data, '2026-08-01'))).toEqual({ count: 0, expense: 0, rows: [] });
  });
});
