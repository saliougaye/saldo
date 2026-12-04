import { describe, expect, it } from 'vitest';
import { APRIL_CYCLE, CATEGORIES, TODAY, tx } from './__tests__/fixtures';
import { periodDays, usualToDate } from './home';
import type { PeriodDef } from './period';

const CYCLE_DEF: PeriodDef = { kind: 'cycle', startDay: 27 };

/**
 * `TODAY` is day 23 of the April cycle. Day 23 of the three cycles before it is 21 Mar, 18 Feb and 18 Jan.
 */
function threeCycles() {
  return [
    // 27 Feb – 26 Mar
    tx({ date: '2026-02-27', amount: 80000, categoryId: 'cat-rent' }),
    tx({ date: '2026-03-01', amount: 10000, categoryId: 'cat-groceries' }),
    tx({ date: '2026-03-10', amount: 5000, categoryId: 'cat-supermarket' }),
    tx({ date: '2026-03-25', amount: 99999, categoryId: 'cat-groceries' }),
    // 27 Jan – 26 Feb
    tx({ date: '2026-01-27', amount: 80000, categoryId: 'cat-rent' }),
    tx({ date: '2026-02-01', amount: 20000, categoryId: 'cat-groceries' }),
    // 27 Dec – 26 Jan
    tx({ date: '2025-12-27', amount: 70000, categoryId: 'cat-rent' }),
    tx({ date: '2026-01-05', amount: 3000, categoryId: 'cat-transport' }),
  ];
}

describe('usualToDate', () => {
  it('takes the median of each parent category up to the same day index', () => {
    const usual = usualToDate({
      txs: threeCycles(),
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: TODAY,
      categories: CATEGORIES,
    });
    // Groceries: 15000, 20000, 0. Home: 80000, 80000, 70000. Transport: 0, 0, 3000 (median 0: left out).
    expect([...usual.byCategory]).toEqual(
      expect.arrayContaining([
        ['cat-groceries', 15000],
        ['cat-home', 80000],
      ]),
    );
    expect(usual.byCategory.has('cat-transport')).toBe(false);
    expect(usual.total).toBe(95000);
    expect(usual.periods).toBe(3);
  });

  it('counts the whole of each period for a closed period', () => {
    const usual = usualToDate({
      txs: threeCycles(),
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: '2026-05-10',
      categories: CATEGORIES,
    });
    // Groceries: 114999 (the 25 Mar expense counts now), 20000, 0.
    expect(usual.byCategory.get('cat-groceries')).toBe(20000);
  });

  it('rounds a median that falls between two amounts', () => {
    const usual = usualToDate({
      txs: [
        tx({ date: '2026-03-01', amount: 1001, categoryId: 'cat-health' }),
        tx({ date: '2026-02-01', amount: 1002, categoryId: 'cat-health' }),
      ],
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: TODAY,
      categories: CATEGORIES,
    });
    expect(usual.total).toBe(1002);
  });

  it('has no usual without a used period before', () => {
    const usual = usualToDate({
      txs: [tx({ date: TODAY, amount: 500 })],
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: TODAY,
      categories: CATEGORIES,
    });
    expect(usual).toEqual({ byCategory: new Map(), total: 0, periods: 0 });
  });
});

describe('periodDays', () => {
  const days = periodDays(
    [
      tx({ date: '2026-03-27', amount: 1000, categoryId: 'cat-groceries' }),
      tx({ date: '2026-03-27', amount: 500, categoryId: 'cat-supermarket' }),
      tx({ date: '2026-03-27', amount: 78000, categoryId: 'cat-rent' }),
      tx({ date: '2026-03-27', amount: 231000, kind: 'income', categoryId: 'cat-salary' }),
      tx({ date: '2026-03-27', amount: 4000, categoryId: 'cat-health', excludeFromTotals: true }),
      tx({
        date: '2026-03-27',
        amount: 9000,
        kind: 'transfer',
        categoryId: null,
        toAccountId: 'acc-savings',
      }),
      tx({ date: '2026-04-20', amount: 78000, categoryId: 'cat-rent' }),
      tx({ date: '2026-04-20', amount: 2000, categoryId: 'cat-transport' }),
      tx({ date: '2026-04-20', amount: 6000, categoryId: 'cat-health', excludeFromTotals: true }),
      tx({ date: '2026-04-20', amount: 231000, kind: 'income', categoryId: 'cat-salary' }),
    ],
    APRIL_CYCLE,
    TODAY,
    CATEGORIES,
  );
  const day = (date: string) => days.find((entry) => entry.date === date);

  it('has one entry for each day of the period', () => {
    expect(days).toHaveLength(31);
    expect(days[0]?.date).toBe('2026-03-27');
    expect(days.at(-1)?.date).toBe('2026-04-26');
  });

  it('adds the counted expenses of a day by parent category, largest first', () => {
    expect(day('2026-03-27')).toEqual({
      date: '2026-03-27',
      future: false,
      spent: 79500,
      byCategory: [
        { categoryId: 'cat-home', amount: 78000 },
        { categoryId: 'cat-groceries', amount: 1500 },
      ],
      upcoming: 0,
      upcomingCategoryIds: [],
    });
  });

  it('shows the scheduled expenses of a future day, and no spend', () => {
    expect(day('2026-04-20')).toEqual({
      date: '2026-04-20',
      future: true,
      spent: 0,
      byCategory: [],
      upcoming: 80000,
      upcomingCategoryIds: ['cat-home', 'cat-transport'],
    });
  });

  it('marks today as not future', () => {
    expect(day(TODAY)?.future).toBe(false);
    expect(day('2026-04-19')?.future).toBe(true);
  });
});
