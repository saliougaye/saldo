# Redesign v2 — 3.3a Statistics: core rules and strings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the `@saldo/core` rules and the strings that the new Statistics needs on the web and on the phone
(`docs/redesign.md` 3.3).

**Architecture:** One new core file, `packages/core/src/statsFigures.ts`, with six pure functions:
`usualGap`, `periodEnd`, `periodColumns`, `moneyFlow`, `expenseList` and `daySpike`. They reuse the rules that
exist (`usualToDate`, `periodHistory`, `projectEndOfCycle`, `forecastPeriods`, `committedSpend`). One field
goes on `ForecastPeriod`. The strings go in the `stats` block of the seven catalogs. This plan changes no
screen.

**Tech Stack:** TypeScript strict, Vitest, `@saldo/core`, `@saldo/i18n`.

**Branch:** `redesign/3-3-stats`. Start it from the local `main` after 3.2 is merged. Do not push.

**Order:** This plan is first. Plans 3.3b (web) and 3.3c (Expo) build on its commits and can then run in
parallel.

**Source of the rules:** `docs/design/redesign-v2/statistiche.html`, `Confirmed` variant. The functions
`gapToday` (line 1401), `catGaps` (1581), `proj` (1099), `kpiCards` (1505–1517), `colsList` (1097),
`periodsChart` (1406), `sankey` (1632), `drillList` (1485), `dayAvg` (1484). A later «round» of the mockup
replaces an earlier function with the same name: read the last one.

## Decisions made while writing this plan

- **One «usual» rule for a running and a closed period: `usualToDate`.** For each parent category, the median
  of the last 6 used periods up to the same day index, zeros included. On a closed period the day index is the
  whole period. The gaps of the categories then add up to the total gap, as `docs/redesign.md` 3.3 asks. The
  mockup uses another median for a closed period (non-zero values only), and its rows do not add up.
- **A category has no usual (`null`) when no period of the history has spent on it.** The apps show «nuova».
  A category that the history has seen, with a median of 0, has a usual of 0.
- **The noise threshold is 5 units of the currency** (5 € or 500 minor units for EUR; 5 ¥ for JPY): a smaller
  gap reads «come al solito». The mockup uses 5 €.
- **«A fine periodo» is one estimate, not a range.** The min–max range is on the forecast periods
  (`forecastPeriods`), as in the mockup. `docs/redesign.md` 3.3 asks for «an end-of-period estimate with a
  min–max range»: the range shows on the forecast columns of «Periodi».
- **The usual line of «Periodi» is the median of the used periods of the history** (`periodHistory`). The web
  of today uses the median of the six closed bars, empty periods included.
- **«Periodi» shows only the used closed periods** (up to 6), as the mockup does. A period without rows is not
  a column.
- **The money flow has three columns.** The mockup draws a fourth column for the sources of income when there
  are two or more. `sankeyLayout` of `@saldo/ui` has three columns. A category can take money from «Fisse» and
  from «Variabili».
- **«Senza fissi» is not built.** The `Confirmed` variant has no control for it.
- **A drill list is sorted by amount, the largest first** (mockup «Assunzioni»).

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22.

---

## File structure

| Path | Change |
| --- | --- |
| `packages/core/src/statsFigures.ts` | Create: the six rules. |
| `packages/core/src/statsFigures.test.ts` | Create. |
| `packages/core/src/forecast.ts` | Modify: `ForecastPeriod.scheduledExpenses`. |
| `packages/core/src/index.ts` | Modify: export `./statsFigures`. |
| `packages/i18n/src/locales/{en,it,fr,de,es,pt,sv}.ts` | Modify: new keys in `stats`. |

---

### Task 1: The scheduled part of a forecast

**Files:**
- Modify: `packages/core/src/forecast.ts`, its test file

«Spese fisse previste» shows the scheduled expenses of a forecast period as a share of its expenses.
`forecastPeriods` calculates them (`scheduled.expense`) and drops them.

- [x] **Step 1: Add the field and a test**

```ts
// packages/core/src/forecast.ts — in `ForecastPeriod`
  /** The scheduled part of `expenses`: recurring and already dated rows. The rest is the usual discretionary spend. */
  scheduledExpenses: MinorUnits;
```

```ts
// in the loop of `forecastPeriods`, in the object pushed
      scheduledExpenses: scheduled.expense,
```

Find the test file of `forecastPeriods` (`grep -rln forecastPeriods packages/core/src`). In a test that has a
recurring expense, assert that `scheduledExpenses` equals the sum of the scheduled rows of that period, and
that `expenses - scheduledExpenses` equals the usual discretionary spend. Use the numbers that the test
already asserts.

- [x] **Step 2: Run the tests**

Run: `rtk proxy pnpm --filter @saldo/core test forecast`
Expected: PASS. A test that compares a whole `ForecastPeriod` with `toEqual` fails until you add the field to
its expected value: add it.

- [x] **Step 3: Commit**

```bash
git add packages/core/src/forecast.ts <the forecast test file>
git commit -m "feat(core): a forecast period says how much of it is scheduled"
```

---

### Task 2: The rules of Statistics (TDD)

**Files:**
- Create: `packages/core/src/statsFigures.ts`, `packages/core/src/statsFigures.test.ts`
- Modify: `packages/core/src/index.ts`

- [x] **Step 1: Write the failing test**

The fixture is the April cycle of `__tests__/fixtures.ts`: 27 Mar – 26 Apr 2026, today 18 Apr (day 23 of 31,
8 days left). Day 23 of the three cycles before it is 18 Jan, 18 Feb and 21 Mar.

```ts
// packages/core/src/statsFigures.test.ts
import { describe, expect, it } from 'vitest';
import { APRIL_CYCLE, CATEGORIES, TODAY, tx } from './__tests__/fixtures';
import type { PeriodDef } from './period';
import {
  daySpike,
  expenseList,
  gapNoise,
  moneyFlow,
  periodColumns,
  periodEnd,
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
    tx({ date: '2026-03-27', amount: 200000, kind: 'income', categoryId: 'cat-salary', accountId: 'acc-checking' }),
    tx({ date: '2026-03-27', amount: 80000, categoryId: 'cat-rent', recurrenceId: 'rec-rent' }),
    tx({ date: '2026-04-02', amount: 45000, categoryId: 'cat-groceries' }),
    tx({ date: '2026-04-05', amount: 3000, categoryId: 'cat-health' }),
    tx({ date: '2026-04-20', amount: 7800, categoryId: 'cat-transport', recurrenceId: 'rec-insurance' }),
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
      { categoryId: 'cat-groceries', spent: 45000, usual: 20000, gap: 25000 },
      // Never seen in the history: no usual, and all of its spend is a gap.
      { categoryId: 'cat-health', spent: 3000, usual: null, gap: 3000 },
      { categoryId: 'cat-home', spent: 80000, usual: 80000, gap: 0 },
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
      txs: [...history(), tx({ date: '2026-03-27', amount: 80000, categoryId: 'cat-rent' }), tx({ date: '2026-04-01', amount: 9000, categoryId: 'cat-health' })],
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
    ).toEqual({ hasHistory: false, spent: 128000, usual: null, gap: null, rows: [], notable: [], explains: [] });
  });
});

describe('periodEnd', () => {
  it('estimates the end of the period and the spend a day that keeps it out of the red', () => {
    const end = periodEnd({ txs: [...history(), ...april()], def: CYCLE_DEF, period: APRIL_CYCLE, today: TODAY });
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
    const end = periodEnd({ txs: [...history(), ...quiet], def: CYCLE_DEF, period: APRIL_CYCLE, today: TODAY });
    expect(end).toMatchObject({ projected: 80000, overUsual: false, perDay: { kind: 'usual', amount: 2500 } });
  });

  it('says nothing the income can cover when the planned expenses take it all', () => {
    const broke = [
      tx({ date: '2026-03-27', amount: 100000, kind: 'income', categoryId: 'cat-salary' }),
      tx({ date: '2026-04-02', amount: 130000, categoryId: 'cat-groceries' }),
    ];
    const end = periodEnd({ txs: [...history(), ...broke], def: CYCLE_DEF, period: APRIL_CYCLE, today: TODAY });
    expect(end?.perDay).toBeNull();
  });

  it('gives no estimate with fewer than 3 days left, or without a history', () => {
    const txs = [...history(), ...april()];
    expect(periodEnd({ txs, def: CYCLE_DEF, period: APRIL_CYCLE, today: '2026-04-25' })).toBeNull();
    expect(periodEnd({ txs: april(), def: CYCLE_DEF, period: APRIL_CYCLE, today: TODAY })).toBeNull();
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
      'closed', 'closed', 'closed', 'current', 'forecast', 'forecast', 'forecast',
    ]);
    expect(columns.slice(0, 3).map((column) => column.spent)).toEqual([110000, 90000, 100000]);
    expect(usual).toBe(100000);
    expect(columns[3]).toMatchObject({ spent: 128000, income: 200000, projected: 152496, remaining: 200000 - 152496 });
    // No recurrence and no row ahead: the usual discretionary spend, between the lightest and the heaviest period.
    expect(columns[4]).toMatchObject({ spent: 100000, spread: { min: 90000, max: 110000 } });
  });

  it('follows one category, with its usual among the periods that spent on it', () => {
    const { columns, usual } = periodColumns({ ...input, categoryId: 'cat-groceries' });
    expect(columns.map((column) => column.spent)).toEqual([30000, 10000, 20000, 45000, 20000, 20000, 20000]);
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
        tx({ date: '2026-03-28', amount: 5000, kind: 'income', categoryId: 'cat-salary', excludeFromTotals: true }),
        tx({ date: '2026-03-27', amount: 80000, categoryId: 'cat-rent', recurrenceId: 'rec-rent' }),
        tx({ date: '2026-04-02', amount: 45000, categoryId: 'cat-groceries' }),
        tx({ date: '2026-04-03', amount: 5000, categoryId: 'cat-supermarket' }),
        tx({ date: '2026-04-04', amount: 2000, categoryId: 'cat-groceries', recurrenceId: 'rec-box' }),
        tx({ date: '2026-04-05', amount: 30000, kind: 'transfer', categoryId: null, accountId: 'acc-checking', toAccountId: 'acc-savings' }),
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
    const day = expenseList({ txs: rows, range: { start: '2026-04-02', end: '2026-04-02' }, today: TODAY, categoryId: null, categories: CATEGORIES });
    expect(day.map((row) => row.amount)).toEqual([4500, 1200]);
  });

  it('lists the expenses of a category and its children, up to today', () => {
    const list = expenseList({ txs: rows, range: APRIL_CYCLE, today: TODAY, categoryId: 'cat-groceries', categories: CATEGORIES });
    expect(list.map((row) => row.amount)).toEqual([4500, 1200]);
  });
});

describe('daySpike', () => {
  it('compares a day with the average day of the period', () => {
    expect(daySpike({ dayTotal: 1500, spent: 23000, elapsed: 23 })).toEqual({ ratio: 1.5, average: 1000 });
  });

  it('says nothing for an ordinary day, or before the first day', () => {
    expect(daySpike({ dayTotal: 1400, spent: 23000, elapsed: 23 })).toBeNull();
    expect(daySpike({ dayTotal: 1500, spent: 0, elapsed: 0 })).toBeNull();
  });
});
```

Biome formats the long lines when you run `pnpm lint --write` or the formatter: do not wrap them by hand.

- [x] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/core test statsFigures`
Expected: FAIL, `Cannot find module './statsFigures'`.

- [x] **Step 3: Write the rules**

```ts
// packages/core/src/statsFigures.ts
import { type DateRange, cycleLength, elapsedDays, isWithin } from './cycle';
import type { LocalDate } from './dates';
import { type ForecastRecurrence, forecastPeriods } from './forecast';
import { categorySpendHistory, periodHistory, periodSpendHistory } from './history';
import { usualToDate } from './home';
import {
  type CategoryRef,
  countsInTotals,
  type LedgerTx,
  rollupToParents,
  spendingByCategory,
  summarizePeriod,
} from './ledger';
import type { MinorDigits, MinorUnits } from './money';
import type { PeriodDef } from './period';
import { committedSpend, median, projectEndOfCycle, upcomingExpenses } from './stats';

/** A gap smaller than 5 units of the currency reads «come al solito» (docs/redesign.md 3.3). */
export function gapNoise(minorDigits: MinorDigits): MinorUnits {
  return 5 * 10 ** minorDigits;
}

/** The end-of-period estimate needs this many days left: with fewer, the spend so far is the answer. */
export const PERIOD_END_MIN_DAYS = 3;

/** A day reads as a spike above this many times the average day of the period. */
export const SPIKE_RATIO = 1.4;

export interface CategoryGap {
  /** A parent category, or `UNCATEGORIZED`. */
  categoryId: string;
  spent: MinorUnits;
  /** The usual to the same day. Null when no period of the history spent on the category: «nuova». */
  usual: MinorUnits | null;
  /** `spent − usual`, with a usual of 0 for a new category. */
  gap: MinorUnits;
}

export interface UsualGap {
  /** False before the first used period: «Il solito arriva dopo il primo periodo chiuso». */
  hasHistory: boolean;
  spent: MinorUnits;
  usual: MinorUnits | null;
  gap: MinorUnits | null;
  /** Every category of this period or of the history, the largest gap first. The gaps add up to `gap`. */
  rows: CategoryGap[];
  /** The rows with a gap of `noise` or more: «Rispetto al solito». */
  notable: CategoryGap[];
  /** Up to two notable rows on the side of the total gap: «Soprattutto …». Empty when the total is noise. */
  explains: CategoryGap[];
}

/**
 * The spend of a period against the usual to the same day (docs/redesign.md 3.3), in total and for each parent
 * category. On a closed period the same day is the last day, so it compares whole periods.
 */
export function usualGap(input: {
  txs: readonly LedgerTx[];
  def: PeriodDef;
  period: DateRange;
  today: LocalDate;
  categories: readonly CategoryRef[];
  noise: MinorUnits;
}): UsualGap {
  const { txs, def, period, today, categories, noise } = input;
  const spentBy = rollupToParents(spendingByCategory(txs, period, today), categories);
  const spent = [...spentBy.values()].reduce((sum, amount) => sum + amount, 0);
  const usual = usualToDate({ txs, def, period, today, categories });
  if (usual.periods === 0) {
    return { hasHistory: false, spent, usual: null, gap: null, rows: [], notable: [], explains: [] };
  }
  const seen = new Set(
    categorySpendHistory(periodHistory(txs, def, period), categories, today).flatMap((amounts) => [
      ...amounts.keys(),
    ]),
  );
  const ids = new Set([...spentBy.keys(), ...usual.byCategory.keys(), ...seen]);
  const rows = [...ids]
    .map((categoryId): CategoryGap => {
      const categorySpent = spentBy.get(categoryId) ?? 0;
      const categoryUsual = usual.byCategory.get(categoryId) ?? (seen.has(categoryId) ? 0 : null);
      return {
        categoryId,
        spent: categorySpent,
        usual: categoryUsual,
        gap: categorySpent - (categoryUsual ?? 0),
      };
    })
    .filter((row) => row.spent !== 0 || row.usual !== 0)
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap) || a.categoryId.localeCompare(b.categoryId));
  const gap = spent - usual.total;
  const notable = rows.filter((row) => Math.abs(row.gap) >= noise);
  const explains =
    Math.abs(gap) < noise ? [] : notable.filter((row) => Math.sign(row.gap) === Math.sign(gap)).slice(0, 2);
  return { hasHistory: true, spent, usual: usual.total, gap, rows, notable, explains };
}

export interface PeriodEnd {
  /** The spend at the end of the period at this pace (`projectEndOfCycle`). */
  projected: MinorUnits;
  /** Income so far minus `projected`: «A fine periodo ≈ …». */
  balance: MinorUnits;
  /** The days after today. */
  daysLeft: number;
  /** The usual spend of a whole period: the median of the used periods of the history. */
  usual: MinorUnits;
  overUsual: boolean;
  /**
   * What to spend a day until the end. `usual`: to stay within the usual. `even`: to stay out of the red.
   * Null when the income does not cover the expenses already planned.
   */
  perDay: { kind: 'usual' | 'even'; amount: MinorUnits } | null;
}

/**
 * «A fine periodo» (docs/redesign.md 3.3). Null when `today` is not in the period, when fewer than
 * `PERIOD_END_MIN_DAYS` days are left, or before the first used period.
 */
export function periodEnd(input: {
  txs: readonly LedgerTx[];
  def: PeriodDef;
  period: DateRange;
  today: LocalDate;
}): PeriodEnd | null {
  const { txs, def, period, today } = input;
  if (!isWithin(period, today)) return null;
  const elapsed = elapsedDays(period, today);
  const daysLeft = cycleLength(period) - elapsed;
  if (daysLeft < PERIOD_END_MIN_DAYS) return null;
  const history = periodHistory(txs, def, period);
  const usualSpend = median(periodSpendHistory(history, today));
  if (usualSpend === null) return null;
  const usual = Math.round(usualSpend);
  const { income, spent } = summarizePeriod(txs, period, today);
  const upcoming = upcomingExpenses(txs, period, today);
  const projected = projectEndOfCycle({
    spent,
    committed: committedSpend(txs, period, today),
    elapsed,
    length: cycleLength(period),
    upcoming,
  });
  const withinUsual = Math.floor((usual - spent - upcoming) / daysLeft);
  const even = Math.floor((income - spent - upcoming) / daysLeft);
  const perDay =
    withinUsual > 0
      ? { kind: 'usual' as const, amount: withinUsual }
      : even > 0
        ? { kind: 'even' as const, amount: even }
        : null;
  return { projected, balance: income - projected, daysLeft, usual, overUsual: projected > usual, perDay };
}

export interface PeriodColumn {
  range: DateRange;
  kind: 'closed' | 'current' | 'forecast';
  /** Counted expenses (of the category, with `categoryId`). A forecast column holds its estimate. */
  spent: MinorUnits;
  income: MinorUnits;
  /** The end-of-period estimate of the current column. Null on the other columns and with a category. */
  projected: MinorUnits | null;
  /** «Restano»: income − spent, or income − projected on the current column. Null with a category. */
  remaining: MinorUnits | null;
  /** The lightest and the heaviest spend of a forecast column. Null on the other columns and with a category. */
  spread: { min: MinorUnits; max: MinorUnits } | null;
}

/**
 * The columns of «Periodi» (docs/redesign.md 3.3): the used closed periods of the history (up to 6, oldest
 * first), the current period, and up to 3 forecast periods. With `categoryId`, the spend of that parent
 * category; a forecast column then holds the median of the periods that spent on it.
 */
export function periodColumns(input: {
  txs: readonly LedgerTx[];
  recurrences: readonly ForecastRecurrence[];
  def: PeriodDef;
  /** The period that holds `today`. */
  current: DateRange;
  today: LocalDate;
  /** Net worth today: where the balance chain of the forecast starts. */
  balance: MinorUnits;
  categories: readonly CategoryRef[];
  categoryId?: string | null;
}): { columns: PeriodColumn[]; usual: MinorUnits | null } {
  const { txs, recurrences, def, current, today, balance, categories } = input;
  const categoryId = input.categoryId ?? null;
  const history = periodHistory(txs, def, current).reverse();
  const spentOf = (rows: readonly LedgerTx[], range: DateRange): MinorUnits =>
    categoryId === null
      ? summarizePeriod(rows, range, today).spent
      : (rollupToParents(spendingByCategory(rows, range, today), categories).get(categoryId) ?? 0);

  const closed = history.map((entry): PeriodColumn => {
    const { income } = summarizePeriod(entry.txs, entry.period, today);
    const spent = spentOf(entry.txs, entry.period);
    return {
      range: entry.period,
      kind: 'closed',
      spent,
      income,
      projected: null,
      remaining: categoryId === null ? income - spent : null,
      spread: null,
    };
  });

  const { income } = summarizePeriod(txs, current, today);
  const end = categoryId === null ? periodEnd({ txs, def, period: current, today }) : null;
  const currentSpent = spentOf(txs, current);
  const running: PeriodColumn = {
    range: current,
    kind: 'current',
    spent: currentSpent,
    income,
    projected: end?.projected ?? null,
    remaining: categoryId === null ? income - (end?.projected ?? currentSpent) : null,
    spread: null,
  };

  const pastValues = closed.map((column) => column.spent);
  const categoryUsual = median(pastValues.filter((value) => value > 0));
  const usualValue = categoryId === null ? median(pastValues) : categoryUsual;
  const usual = usualValue === null ? null : Math.round(usualValue);

  const forecast = forecastPeriods({ txs, recurrences, def, period: current, today, balance }) ?? [];
  const ahead = forecast.map(
    (period): PeriodColumn =>
      categoryId === null
        ? {
            range: period.range,
            kind: 'forecast',
            spent: period.expenses,
            income: period.income,
            projected: null,
            remaining: period.income - period.expenses,
            spread: { min: period.expensesMin, max: period.expensesMax },
          }
        : {
            range: period.range,
            kind: 'forecast',
            spent: categoryUsual === null ? 0 : Math.round(categoryUsual),
            income: period.income,
            projected: null,
            remaining: null,
            spread: null,
          },
  );
  return { columns: [...closed, running, ...ahead], usual };
}

export interface MoneyFlow {
  income: MinorUnits;
  spent: MinorUnits;
  /** Expenses of recurring rows. */
  fixed: MinorUnits;
  variable: MinorUnits;
  /** «Restano»: what the income leaves. 0 when the expenses are larger. */
  left: MinorUnits;
  /** «Dai risparmi»: what the income does not cover. 0 when the income is larger. */
  fromSavings: MinorUnits;
  /** Income by parent category, the largest first. */
  sources: { categoryId: string; amount: MinorUnits }[];
  /** Expenses by parent category, the largest first, each split into fixed and variable. */
  categories: { categoryId: string; amount: MinorUnits; fixed: MinorUnits; variable: MinorUnits }[];
}

/** «Dove vanno i soldi» (docs/redesign.md 3.3): the counted rows of the period up to `today`. */
export function moneyFlow(input: {
  txs: readonly LedgerTx[];
  range: DateRange;
  today: LocalDate;
  categories: readonly CategoryRef[];
}): MoneyFlow {
  const { txs, range, today, categories } = input;
  const parentOf = new Map(categories.map((category) => [category.id, category.parentId]));
  const parent = (id: string | null): string => {
    if (id === null) return 'uncategorized';
    return parentOf.get(id) ?? id;
  };
  let income = 0;
  let spent = 0;
  let fixed = 0;
  const sources = new Map<string, MinorUnits>();
  const byCategory = new Map<string, { amount: MinorUnits; fixed: MinorUnits; variable: MinorUnits }>();
  for (const tx of txs) {
    if (!isWithin(range, tx.date) || !countsInTotals(tx, today)) continue;
    const id = parent(tx.categoryId);
    if (tx.kind === 'income') {
      income += tx.amount;
      sources.set(id, (sources.get(id) ?? 0) + tx.amount);
      continue;
    }
    spent += tx.amount;
    const entry = byCategory.get(id) ?? { amount: 0, fixed: 0, variable: 0 };
    entry.amount += tx.amount;
    if (tx.recurrenceId === null) entry.variable += tx.amount;
    else {
      entry.fixed += tx.amount;
      fixed += tx.amount;
    }
    byCategory.set(id, entry);
  }
  const largestFirst = <T extends { amount: MinorUnits; categoryId: string }>(a: T, b: T) =>
    b.amount - a.amount || a.categoryId.localeCompare(b.categoryId);
  return {
    income,
    spent,
    fixed,
    variable: spent - fixed,
    left: Math.max(0, income - spent),
    fromSavings: Math.max(0, spent - income),
    sources: [...sources].map(([categoryId, amount]) => ({ categoryId, amount })).sort(largestFirst),
    categories: [...byCategory].map(([categoryId, entry]) => ({ categoryId, ...entry })).sort(largestFirst),
  };
}

/**
 * The expense list under a chart (docs/redesign.md 3.3): the counted expenses of `range` up to `today`, of a
 * parent category and its children when `categoryId` is set, the largest first.
 */
export function expenseList<T extends LedgerTx>(input: {
  txs: readonly T[];
  range: DateRange;
  today: LocalDate;
  categoryId: string | null;
  categories: readonly CategoryRef[];
}): T[] {
  const { txs, range, today, categoryId, categories } = input;
  const parentOf = new Map(categories.map((category) => [category.id, category.parentId]));
  return txs
    .filter(
      (tx) =>
        tx.kind === 'expense' &&
        isWithin(range, tx.date) &&
        countsInTotals(tx, today) &&
        (categoryId === null ||
          tx.categoryId === categoryId ||
          (tx.categoryId !== null && parentOf.get(tx.categoryId) === categoryId)),
    )
    .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

/**
 * «2,3 volte la media del periodo»: a day against the average day of the period so far. Null for an ordinary
 * day. `ratio` has one decimal.
 */
export function daySpike(input: {
  dayTotal: MinorUnits;
  spent: MinorUnits;
  elapsed: number;
}): { ratio: number; average: MinorUnits } | null {
  const { dayTotal, spent, elapsed } = input;
  if (elapsed <= 0 || spent <= 0) return null;
  const average = spent / elapsed;
  const ratio = dayTotal / average;
  if (ratio <= SPIKE_RATIO) return null;
  return { ratio: Math.round(ratio * 10) / 10, average: Math.round(average) };
}
```

Notes for the implementer:

- `rollupToParents` and `spendingByCategory` name a row without a category `UNCATEGORIZED`
  (`'uncategorized'`, `ledger.ts`). `moneyFlow` uses the same id. Import the constant instead of the literal
  if `ledger.ts` exports it.
- If a type of the code above does not fit (for example `MinorDigits` lives in another file), follow the real
  code and keep the rule.
- If `cycle.ts` or `history.ts` exports a helper that does what a line above does, use it.

Add the export to `packages/core/src/index.ts`, in alphabetical order (after `./stats`):

```ts
export * from './statsFigures';
```

- [x] **Step 4: Run the test and make sure that it passes**

Run: `rtk proxy pnpm --filter @saldo/core test statsFigures`
Expected: PASS, 17 tests. If an expected value differs, work out from the rule in the doc comment which side is
wrong before you change either. Write the reason in the commit message.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/statsFigures.ts packages/core/src/statsFigures.test.ts packages/core/src/index.ts
git commit -m "feat(core): the rules of the redesign v2 Statistics"
```

---

### Task 3: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{en,it,fr,de,es,pt,sv}.ts`

- [x] **Step 1: Know the keys that exist**

Do not add a key for a text that the catalogs already have. Plans 3.3b and 3.3c use these existing keys:

| Use | Existing key |
| --- | --- |
| «Uscite», «Entrate» | `stats.expenses`, `stats.income` |
| «Uscite circa», «Entrate circa» | `stats.expensesAbout`, `stats.incomeAbout` |
| «{{delta}} sul solito», «nuova», «Tutte» | `stats.vsUsual`, `stats.newLabel`, `stats.allShort` |
| Tags | `stats.tagsEmpty`, `stats.tagsUntagged` |
| Forecast | `stats.forecastRecurrences`, `stats.forecastHowTitle`, `stats.forecastHow`, `stats.forecastNoRecurrences`, `period.forecast` |
| Empty period | `stats.emptyPeriod`, `stats.goToPeriod`, `transactions.importCsv` |
| Period head | `period.closed`, `period.dayOf`, `period.running`, `period.previous`, `period.next` |
| Calendar | `home.heatLess`, `home.heatMore` |
| Filter chip | `transactions.removeFilter`, `common.close` |
| Amount label | `txForm.amount` |

Search `packages/i18n/src/locales/it.ts` for a `charts` block or for the strings that the phase 2 chart
components take (`apps/web/src/ui/charts/*`, `apps/mobile/src/components/charts/*`). Reuse those keys too.

- [x] **Step 2: Add the new keys to the `stats` block**

Before you add a key, search `it.ts` for its Italian text. If another key has the same text and the same
meaning, reuse it, do not add the new key, and write the pair in the «Reused keys» list at the end of this file.

| Key | it | en |
| --- | --- | --- |
| `spentSoFar` | Uscite finora | Spent so far |
| `gapToday` | {{amount}} rispetto al solito a oggi | {{amount}} against the usual to date |
| `gapEnd` | {{amount}} rispetto al solito | {{amount}} against the usual |
| `usualLater` | Il solito arriva dopo il primo periodo chiuso. | The usual comes after the first closed period. |
| `mostly` | Soprattutto | Mostly |
| `incomeExcluded_one` | {{count}} entrata esclusa dai totali | {{count}} income item out of the totals |
| `incomeExcluded_other` | {{count}} entrate escluse dai totali | {{count}} income items out of the totals |
| `atPeriodEnd` | A fine periodo | At the end of the period |
| `leftToday` | Restano oggi | Left today |
| `left` | Restano | Left |
| `leftAbout` | Restano circa | Left, about |
| `leftTodayLine_one` | Oggi restano {{amount}}, manca {{count}} giorno | {{amount}} left today, {{count}} day to go |
| `leftTodayLine_other` | Oggi restano {{amount}}, mancano {{count}} giorni | {{amount}} left today, {{count}} days to go |
| `perDayUsual` | Puoi spendere <b>{{amount}} al giorno</b> fino al {{date}} per restare nel solito | You can spend <b>{{amount}} a day</b> until {{date}} to stay within the usual |
| `perDayEven` | Puoi spendere <b>{{amount}} al giorno</b> fino al {{date}} per non andare in rosso | You can spend <b>{{amount}} a day</b> until {{date}} to stay out of the red |
| `perDayNone` | Le entrate non coprono le uscite già previste. | The income does not cover the expenses already planned. |
| `shareOfIncome` | Il {{pct}}% delle entrate | {{pct}}% of the income |
| `ofIncome` | Su {{amount}} di entrate | Out of {{amount}} of income |
| `usuallyBetween` | Di solito tra {{min}} e {{max}} | Usually between {{min}} and {{max}} |
| `fromRecurrencesSet` | Dalle ricorrenze impostate | From the recurring items you set |
| `fixedCosts` | Spese fisse | Fixed costs |
| `fixedCostsForecast` | Spese fisse previste | Expected fixed costs |
| `ofSpending` | delle uscite | of spending |
| `fixed` | Fisse | Fixed |
| `variable` | Variabili | Variable |
| `fixedAmount` | Fisse {{amount}} | Fixed {{amount}} |
| `variableAmount` | Variabili {{amount}} | Variable {{amount}} |
| `filteredOn` | Grafici filtrati su | Charts filtered on |
| `amountItems_one` | {{amount}} · {{count}} voce | {{amount}} · {{count}} item |
| `amountItems_other` | {{amount}} · {{count}} voci | {{amount}} · {{count}} items |
| `items_one` | {{count}} voce | {{count}} item |
| `items_other` | {{count}} voci | {{count}} items |
| `seeExpenses` | Vedi le spese | See the expenses |
| `openInTransactions` | Apri in Transazioni | Open in Transactions |
| `dayHintClick` | Clicca un giorno per vedere le spese | Click a day to see its expenses |
| `dayHintTap` | Tocca un giorno per vedere le spese | Tap a day to see its expenses |
| `daySpike` | {{ratio}} volte la media del periodo ({{amount}} al giorno) | {{ratio}} times the period average ({{amount}} a day) |
| `noExpenses` | Nessuna spesa | No expenses |
| `usualIs` | il solito {{amount}} | usual {{amount}} |
| `periods` | Periodi | Periods |
| `categoryByPeriod` | {{name}} per periodo | {{name}} by period |
| `showWhat` | Cosa mostrare | What to show |
| `legendLeft` | restano | left |
| `legendShort` | mancano | short |
| `legendEstimate` | stima | estimate |
| `incomeTickHint` | La tacca verde segna le entrate: lo spazio tra la barra nera e la tacca è quanto ti resta. | The green mark is the income: the space between the black bar and the mark is what you have left. |
| `periodsLater` | Il confronto tra periodi arriva dopo il primo periodo chiuso. | The comparison between periods comes after the first closed period. |
| `previousPeriods` | Periodi precedenti | Earlier periods |
| `nextPeriods` | Periodi successivi | Later periods |
| `spendRange` | Fascia uscite | Spending range |
| `daily` | Giorno per giorno | Day by day |
| `others` | Altre | Others |
| `othersCount` | Altre ({{count}}) | Others ({{count}}) |
| `notYet` | Non ancora | Not yet |
| `total` | Totale | Total |
| `flowTitle` | Dove vanno i soldi | Where the money goes |
| `fixedShare` | {{pct}}% fisse | {{pct}}% fixed |
| `fromSavings` | Dai risparmi | From savings |
| `incomePlusSavings` | Entrate + risparmi | Income + savings |
| `ofTotalShort` | Sul totale | Of the total |
| `includes` | Comprende | Includes |
| `whereTitle` | Dove sono andati | Where it went |
| `clickToFilter` | clicca per filtrare | click to filter |
| `tapToFilter` | tocca per filtrare | tap to filter |
| `asUsual` | come al solito | as usual |
| `vsUsualTitle` | Rispetto al solito | Against the usual |
| `toDate` | a oggi | to date |
| `atEnd` | a fine periodo | at the end of the period |
| `allAsUsual` | Tutte le categorie sono come al solito. | Every category is as usual. |
| `comparisonLater` | Il confronto arriva dopo il primo periodo chiuso. | The comparison comes after the first closed period. |
| `moreCategories_one` | e altra {{count}} categoria | and {{count}} more category |
| `moreCategories_other` | e altre {{count}} categorie | and {{count}} more categories |
| `inAll` | In tutto <b>{{amount}}</b> | In all <b>{{amount}}</b> |
| `tipSoFar` | Finora | So far |
| `tipUsualToDate` | Il solito a oggi | Usual to date |
| `tipGap` | Scarto | Gap |
| `byTag` | Per tag | By tag |
| `emptyBodyFull` | Le statistiche di questo periodo partono dalla prima spesa: periodi, giorno per giorno e ripartizione si riempiono da soli. | The statistics of this period start from the first expense: periods, day by day and the split fill in by themselves. |
| `recordExpense` | Registra una spesa | Record an expense |

Translate the keys that you add in `fr`, `de`, `es`, `pt` and `sv`, in the tone of the `stats` block of each
file. Keep `{{…}}` and `<b>…</b>` unchanged. Follow the plural suffixes that each file already uses, and the
quote style of each file.

- [x] **Step 3: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test).

```bash
git add packages/i18n/src/locales docs/superpowers/plans/2026-12-05-redesign-3-3a-stats-core-strings.md
git commit -m "feat(i18n): strings of the redesign v2 Statistics"
```

---

### Task 4: Gates

- [ ] **Step 1: Run the three gates**

```bash
rtk proxy pnpm lint
fnm exec --using=22.23.3 rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` line and no `× Some errors were emitted`; no TypeScript error; every test passes. A
failure that `main` also has is not from this plan: name it in your report and continue.

- [ ] **Step 2: Report**

Report the commits, the gate output, the keys that you reused in place of a new key, and each place where you
did not follow this plan.

---

## Reused keys

The agent of this plan writes here each key of the table of Task 3 that it did not add, with the existing key
that has its text. Plans 3.3b and 3.3c read this list.

| Key of Task 3 | Existing key | Text (it / en) |
| --- | --- | --- |
| `stats.items_one` | `categories.uses_one` | {{count}} voce / {{count}} entry |
| `stats.items_other` | `categories.uses_other` | {{count}} voci / {{count}} entries |
| `stats.previousPeriods` | `budgets.previousPeriods` | Periodi precedenti / Previous periods |

`home.upcomingCount_one` and `home.upcomingCount_other` have the same Italian text as `categories.uses_*`.
Use `categories.uses_*`: they count the transactions of a category, as the drill list does.

`stats.tipSoFar` («Finora») is a new key. `stats.soFar` («finora») starts with a lowercase letter.

`stats.nextPeriods` is a new key. Its `en` text is «Later periods», and the `en` text of
`budgets.previousPeriods` is «Previous periods».
