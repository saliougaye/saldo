import { describe, expect, it } from 'vitest';
import { APRIL_CYCLE, CATEGORIES, TODAY, tx } from './__tests__/fixtures';
import { forecastPeriods } from './forecast';
import { UNCATEGORIZED } from './ledger';
import type { PeriodDef } from './period';
import {
  dailySeries,
  daySpike,
  expenseList,
  foldFlowCategories,
  gapNoise,
  moneyFlow,
  periodColumns,
  periodEnd,
  periodIsEmpty,
  usualGap,
} from './statsFigures';

const CYCLE_DEF: PeriodDef = { kind: 'cycle', startDay: 27 };

/** Three used cycles before April: 110 000, 90 000 and 100 000 of expenses, oldest first. */
function history() {
  return [
    // 27 Dec – 26 Jan
    tx({ date: '2025-12-27', amount: 80000, categoryId: 'cat-rent' }),
    tx({ date: '2025-12-30', amount: 30000, categoryId: 'cat-groceries' }),
    // 27 Jan – 26 Feb
    tx({ date: '2026-01-27', amount: 80000, categoryId: 'cat-rent' }),
    tx({ date: '2026-02-01', amount: 10000, categoryId: 'cat-groceries' }),
    // 27 Feb – 26 Mar
    tx({ date: '2026-02-27', amount: 80000, categoryId: 'cat-rent' }),
    tx({ date: '2026-03-03', amount: 20000, categoryId: 'cat-groceries' }),
  ];
}

/** April up to today: 128 000 of expenses (80 000 of them recurring), 200 000 of income, 7 800 after today. */
function april() {
  return [
    tx({
      date: '2026-03-27',
      amount: 200000,
      kind: 'income',
      categoryId: 'cat-salary',
      accountId: 'acc-checking',
    }),
    tx({ date: '2026-03-27', amount: 80000, categoryId: 'cat-rent', recurrenceId: 'rec-rent' }),
    tx({ date: '2026-04-02', amount: 45000, categoryId: 'cat-groceries' }),
    tx({ date: '2026-04-05', amount: 3000, categoryId: 'cat-health' }),
    tx({
      date: '2026-04-20',
      amount: 7800,
      categoryId: 'cat-transport',
      recurrenceId: 'rec-insurance',
    }),
  ];
}

const EUR_NOISE = gapNoise(2);

describe('usualGap', () => {
  const gap = () =>
    usualGap({
      txs: [...history(), ...april()],
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: TODAY,
      categories: CATEGORIES,
      noise: EUR_NOISE,
    });

  it('compares the spend to date with the usual to the same day', () => {
    // Usual to day 23: rent 80 000 in each cycle, groceries median of 30 000, 10 000, 20 000.
    expect(gap()).toMatchObject({ hasHistory: true, spent: 128000, usual: 100000, gap: 28000 });
  });

  it('gives each category its gap, and the gaps add up to the total gap', () => {
    const { rows, gap: total } = gap();
    expect(rows).toEqual([
      { categoryId: 'cat-groceries', spent: 45000, usual: 20000, gap: 25000, asUsual: false },
      // Never seen in the history: no usual, and all of its spend is a gap.
      { categoryId: 'cat-health', spent: 3000, usual: null, gap: 3000, asUsual: false },
      // Under the noise: «come al solito».
      { categoryId: 'cat-home', spent: 80000, usual: 80000, gap: 0, asUsual: true },
    ]);
    expect(rows.reduce((sum, row) => sum + row.gap, 0)).toBe(total);
  });

  it('keeps the notable gaps, and names the categories that explain the total', () => {
    const { notable, explains } = gap();
    expect(notable.map((row) => row.categoryId)).toEqual(['cat-groceries', 'cat-health']);
    expect(explains.map((row) => row.categoryId)).toEqual(['cat-groceries', 'cat-health']);
  });

  it('explains a total under the usual with the categories under it', () => {
    const under = usualGap({
      txs: [
        ...history(),
        tx({ date: '2026-03-27', amount: 80000, categoryId: 'cat-rent' }),
        tx({ date: '2026-04-01', amount: 9000, categoryId: 'cat-health' }),
      ],
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: TODAY,
      categories: CATEGORIES,
      noise: EUR_NOISE,
    });
    expect(under.gap).toBe(-11000);
    // Health is above its usual, groceries under it: only groceries explains a total under the usual.
    expect(under.explains.map((row) => row.categoryId)).toEqual(['cat-groceries']);
  });

  // Regression: a closed period cut each earlier period at its own length, so the rent of a longer month,
  // paid after that day, fell out of the usual («+1.000 €, soprattutto Affitto» on a closed February).
  describe('on a closed period, compares whole periods', () => {
    const MONTH: PeriodDef = { kind: 'month', startDay: 1 };
    const month = (ym: string, rentDay: string) => [
      tx({ date: `${ym}-${rentDay}`, amount: 100000, categoryId: 'cat-home' }),
      tx({ date: `${ym}-10`, amount: 20000, categoryId: 'cat-groceries' }),
    ];
    const closedGap = (txs: ReturnType<typeof tx>[], period: { start: string; end: string }) =>
      usualGap({
        txs,
        def: MONTH,
        period,
        today: '2026-10-15',
        categories: CATEGORIES,
        noise: EUR_NOISE,
      });

    it('a February after months of 31 days', () => {
      const txs = [...month('2025-12', '30'), ...month('2026-01', '30'), ...month('2026-02', '28')];
      const result = closedGap(txs, { start: '2026-02-01', end: '2026-02-28' });
      expect(result).toMatchObject({ usual: 120000, gap: 0, explains: [] });
    });

    it('a month of 30 days after months of 31 days', () => {
      const txs = [
        ...month('2026-05', '31'),
        ...month('2026-07', '31'),
        ...month('2026-08', '31'),
        ...month('2026-09', '30'),
      ];
      const result = closedGap(txs, { start: '2026-09-01', end: '2026-09-30' });
      expect(result).toMatchObject({ usual: 120000, gap: 0, explains: [] });
    });
  });

  it('has no usual before the first closed period', () => {
    expect(
      usualGap({
        txs: april(),
        def: CYCLE_DEF,
        period: APRIL_CYCLE,
        today: TODAY,
        categories: CATEGORIES,
        noise: EUR_NOISE,
      }),
    ).toEqual({
      hasHistory: false,
      spent: 128000,
      usual: null,
      gap: null,
      rows: [],
      notable: [],
      explains: [],
    });
  });
});

describe('periodEnd', () => {
  it('estimates the end of the period and the spend a day that keeps it out of the red', () => {
    const end = periodEnd({
      txs: [...history(), ...april()],
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: TODAY,
    });
    // 128 000 + (128 000 − 80 000) / 23 × 8 + 7 800 = 152 495.65…
    expect(end).toEqual({
      projected: 152496,
      balance: 200000 - 152496,
      daysLeft: 8,
      usual: 100000,
      overUsual: true,
      // Over the usual already: (200 000 − 128 000 − 7 800) / 8.
      perDay: { kind: 'even', amount: 8025 },
    });
  });

  it('gives the spend a day that keeps the period within the usual', () => {
    const quiet = [
      tx({ date: '2026-03-27', amount: 200000, kind: 'income', categoryId: 'cat-salary' }),
      tx({ date: '2026-03-27', amount: 80000, categoryId: 'cat-rent', recurrenceId: 'rec-rent' }),
    ];
    const end = periodEnd({
      txs: [...history(), ...quiet],
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: TODAY,
    });
    expect(end).toMatchObject({
      projected: 80000,
      overUsual: false,
      perDay: { kind: 'usual', amount: 2500 },
    });
  });

  it('says nothing the income can cover when the planned expenses take it all', () => {
    const broke = [
      tx({ date: '2026-03-27', amount: 100000, kind: 'income', categoryId: 'cat-salary' }),
      tx({ date: '2026-04-02', amount: 130000, categoryId: 'cat-groceries' }),
    ];
    const end = periodEnd({
      txs: [...history(), ...broke],
      def: CYCLE_DEF,
      period: APRIL_CYCLE,
      today: TODAY,
    });
    expect(end?.perDay).toBeNull();
  });

  it('gives no estimate with fewer than 3 days left, or without a history', () => {
    const txs = [...history(), ...april()];
    expect(periodEnd({ txs, def: CYCLE_DEF, period: APRIL_CYCLE, today: '2026-04-25' })).toBeNull();
    expect(
      periodEnd({ txs: april(), def: CYCLE_DEF, period: APRIL_CYCLE, today: TODAY }),
    ).toBeNull();
  });
});

describe('periodColumns', () => {
  const input = {
    txs: [...history(), ...april()],
    recurrences: [],
    def: CYCLE_DEF,
    current: APRIL_CYCLE,
    today: TODAY,
    balance: 500000,
    categories: CATEGORIES,
  };

  it('lists the used closed periods, the current one, and the forecast', () => {
    const { columns, usual } = periodColumns(input);
    expect(columns.map((column) => column.kind)).toEqual([
      'closed',
      'closed',
      'closed',
      'current',
      'forecast',
      'forecast',
      'forecast',
    ]);
    expect(columns.slice(0, 3).map((column) => column.spent)).toEqual([110000, 90000, 100000]);
    expect(usual).toBe(100000);
    expect(columns[3]).toMatchObject({
      spent: 128000,
      income: 200000,
      projected: 152496,
      remaining: 200000 - 152496,
    });
    // No recurrence and no row ahead: the usual discretionary spend, between the lightest and the heaviest period.
    expect(columns[4]).toMatchObject({ spent: 100000, spread: { min: 90000, max: 110000 } });
  });

  it('takes a forecast already computed, and draws the same columns', () => {
    const forecast = forecastPeriods({
      txs: input.txs,
      recurrences: input.recurrences,
      def: input.def,
      period: input.current,
      today: input.today,
      balance: input.balance,
    });
    expect(periodColumns({ ...input, forecast })).toEqual(periodColumns(input));
    // It reads the given periods, not a forecast of its own.
    const given = (forecast ?? []).map((period) => ({
      ...period,
      expenses: 1,
      expensesMin: 1,
      expensesMax: 1,
    }));
    const drawn = periodColumns({ ...input, forecast: given }).columns.filter(
      (column) => column.kind === 'forecast',
    );
    expect(drawn.map((column) => column.spent)).toEqual([1, 1, 1]);
    // No forecast yet (fewer than three used periods): no forecast column.
    expect(
      periodColumns({ ...input, forecast: null }).columns.some(
        (column) => column.kind === 'forecast',
      ),
    ).toBe(false);
  });

  it('follows one category, with its usual among the periods that spent on it', () => {
    const { columns, usual } = periodColumns({ ...input, categoryId: 'cat-groceries' });
    expect(columns.map((column) => column.spent)).toEqual([
      30000, 10000, 20000, 45000, 20000, 20000, 20000,
    ]);
    expect(usual).toBe(20000);
    expect(columns[3]).toMatchObject({ projected: null, remaining: null });
    expect(columns[4]).toMatchObject({ spread: null, remaining: null });
  });
});

describe('moneyFlow', () => {
  it('splits the spend of each category into fixed and variable', () => {
    const flow = moneyFlow({
      txs: [
        tx({ date: '2026-03-27', amount: 200000, kind: 'income', categoryId: 'cat-salary' }),
        tx({
          date: '2026-03-28',
          amount: 5000,
          kind: 'income',
          categoryId: 'cat-salary',
          excludeFromTotals: true,
        }),
        tx({ date: '2026-03-27', amount: 80000, categoryId: 'cat-rent', recurrenceId: 'rec-rent' }),
        tx({ date: '2026-04-02', amount: 45000, categoryId: 'cat-groceries' }),
        tx({ date: '2026-04-03', amount: 5000, categoryId: 'cat-supermarket' }),
        tx({
          date: '2026-04-04',
          amount: 2000,
          categoryId: 'cat-groceries',
          recurrenceId: 'rec-box',
        }),
        tx({
          date: '2026-04-05',
          amount: 30000,
          kind: 'transfer',
          categoryId: null,
          accountId: 'acc-checking',
          toAccountId: 'acc-savings',
        }),
      ],
      range: APRIL_CYCLE,
      today: TODAY,
      categories: CATEGORIES,
    });
    expect(flow).toEqual({
      income: 200000,
      spent: 132000,
      fixed: 82000,
      variable: 50000,
      left: 68000,
      fromSavings: 0,
      sources: [{ categoryId: 'cat-salary', amount: 200000 }],
      categories: [
        { categoryId: 'cat-home', amount: 80000, fixed: 80000, variable: 0 },
        { categoryId: 'cat-groceries', amount: 52000, fixed: 2000, variable: 50000 },
      ],
    });
  });

  it('takes from the savings what the income does not cover', () => {
    const flow = moneyFlow({
      txs: [
        tx({ date: '2026-03-27', amount: 50000, kind: 'income', categoryId: 'cat-salary' }),
        tx({ date: '2026-04-02', amount: 70000, categoryId: 'cat-groceries' }),
      ],
      range: APRIL_CYCLE,
      today: TODAY,
      categories: CATEGORIES,
    });
    expect(flow).toMatchObject({ left: 0, fromSavings: 20000 });
  });
});

describe('expenseList', () => {
  const rows = [
    tx({ date: '2026-04-02', amount: 1200, categoryId: 'cat-supermarket' }),
    tx({ date: '2026-04-02', amount: 4500, categoryId: 'cat-groceries' }),
    tx({ date: '2026-04-02', amount: 9000, categoryId: 'cat-health', excludeFromTotals: true }),
    tx({ date: '2026-04-02', amount: 50000, kind: 'income', categoryId: 'cat-salary' }),
    tx({ date: '2026-04-03', amount: 3000, categoryId: 'cat-transport' }),
    tx({ date: '2026-04-20', amount: 7800, categoryId: 'cat-groceries' }),
  ];

  it('lists the counted expenses of a day, the largest first', () => {
    const day = expenseList({
      txs: rows,
      range: { start: '2026-04-02', end: '2026-04-02' },
      today: TODAY,
      categoryId: null,
      categories: CATEGORIES,
    });
    expect(day.map((row) => row.amount)).toEqual([4500, 1200]);
  });

  it('lists the expenses of a category and its children, up to today', () => {
    const list = expenseList({
      txs: rows,
      range: APRIL_CYCLE,
      today: TODAY,
      categoryId: 'cat-groceries',
      categories: CATEGORIES,
    });
    expect(list.map((row) => row.amount)).toEqual([4500, 1200]);
  });
  it('lists the expenses without a category under UNCATEGORIZED', () => {
    const list = expenseList({
      txs: [...rows, tx({ date: '2026-04-04', amount: 2500, categoryId: null })],
      range: APRIL_CYCLE,
      today: TODAY,
      categoryId: UNCATEGORIZED,
      categories: CATEGORIES,
    });
    expect(list.map((row) => row.amount)).toEqual([2500]);
  });
});

describe('daySpike', () => {
  it('compares a day with the average day of the period', () => {
    expect(daySpike({ dayTotal: 1500, spent: 23000, elapsed: 23 })).toEqual({
      ratio: 1.5,
      average: 1000,
    });
  });

  it('says nothing for an ordinary day, or before the first day', () => {
    expect(daySpike({ dayTotal: 1400, spent: 23000, elapsed: 23 })).toBeNull();
    expect(daySpike({ dayTotal: 1500, spent: 0, elapsed: 0 })).toBeNull();
  });
});

describe('periodIsEmpty', () => {
  it('is empty until the first row on or before today', () => {
    // Only a scheduled rent after today: the statistics start from the first row (mockup `emptyCard`).
    const scheduled = [tx({ date: '2026-04-20', amount: 80000, categoryId: 'cat-rent' })];
    expect(periodIsEmpty({ txs: scheduled, range: APRIL_CYCLE, today: TODAY })).toBe(true);
    expect(periodIsEmpty({ txs: [], range: APRIL_CYCLE, today: TODAY })).toBe(true);
  });

  it('is not empty with a row of the period on or before today, whatever its kind', () => {
    const rows = [
      tx({ date: '2026-03-20', amount: 1000 }),
      tx({ date: '2026-04-18', amount: 500, kind: 'transfer', categoryId: null }),
    ];
    expect(periodIsEmpty({ txs: rows, range: APRIL_CYCLE, today: TODAY })).toBe(false);
    expect(periodIsEmpty({ txs: rows.slice(0, 1), range: APRIL_CYCLE, today: TODAY })).toBe(true);
  });
});

describe('foldFlowCategories', () => {
  const entry = (categoryId: string, fixed: number, variable: number) => ({
    categoryId,
    amount: fixed + variable,
    fixed,
    variable,
  });

  it('keeps the largest categories, the most fixed first, and folds the rest into «Altre»', () => {
    const folded = foldFlowCategories(
      [
        entry('cat-groceries', 0, 40000),
        entry('cat-home', 80000, 0),
        entry('cat-transport', 7800, 3000),
        entry('cat-health', 1000, 2000),
        entry('cat-fun', 0, 1500),
        entry('cat-none', 0, 0),
      ],
      3,
    );
    expect(folded.kept.map((row) => row.categoryId)).toEqual([
      'cat-home',
      'cat-transport',
      'cat-groceries',
    ]);
    expect(folded.others).toEqual({
      count: 2,
      amount: 4500,
      fixed: 1000,
      variable: 3500,
      categoryIds: ['cat-health', 'cat-fun'],
    });
  });

  it('folds nothing when the categories fit', () => {
    const folded = foldFlowCategories([entry('cat-home', 80000, 0)], 3);
    expect(folded).toEqual({ kept: [entry('cat-home', 80000, 0)], others: null });
  });
});

describe('dailySeries', () => {
  it('names the largest parent categories of the period, and says when «Altre» has the rest', () => {
    const rows = [
      tx({ date: '2026-04-02', amount: 4500, categoryId: 'cat-supermarket' }),
      tx({ date: '2026-04-03', amount: 3000, categoryId: 'cat-groceries' }),
      tx({ date: '2026-04-04', amount: 9000, categoryId: 'cat-home' }),
      tx({ date: '2026-04-05', amount: 2000, categoryId: 'cat-transport' }),
      // After today: not in the series.
      tx({ date: '2026-04-20', amount: 99000, categoryId: 'cat-health' }),
    ];
    const input = { txs: rows, range: APRIL_CYCLE, today: TODAY, categories: CATEGORIES };
    expect(dailySeries({ ...input, max: 2 })).toEqual({
      categoryIds: ['cat-home', 'cat-groceries'],
      hasOthers: true,
    });
    expect(dailySeries(input)).toEqual({
      categoryIds: ['cat-home', 'cat-groceries', 'cat-transport'],
      hasOthers: false,
    });
  });
});
