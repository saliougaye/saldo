# Redesign v2 — 3.1a Home: core rules and strings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the `@saldo/core` rules and the strings that the new Home needs on the web and on the phone
(`docs/redesign.md` 3.1, «Core» and the strings of «Web», «Expo» and «Both»).

**Architecture:** One new core file, `packages/core/src/home.ts`, holds five pure functions with an injected
`today`. `gettingStarted` moves from the web app to `packages/core/src/firstSteps.ts`, so the phone can call it.
The strings go in the `home` block of the seven catalogs. This plan changes no screen.

**Tech Stack:** TypeScript strict, Vitest, `@saldo/core`, `@saldo/i18n`.

**Branch:** `redesign/3-1-home`. Start it from the local `main`. Do not push: the maintainer pushes when the
whole redesign is done.

**Order:** This plan is first. The plans 3.1b (web) and 3.1c (Expo) build on its commits and can then run in
parallel.

**Source of the rules:** `docs/design/redesign-v2/home-registro.html`, `Confirmed` variant: the functions
`summary` (line 865), `calendar` (line 933), `agenda2` (line 1072), `checklist` (line 1110), `budEmpty`
(line 1115) and `prevNote` (line 1118).

**Decisions made while writing this plan:**

- **«Sul solito» uses the rule of 3.3 now.** The usual is, for each parent category, the median of the last 6
  used periods, summed up to the same day index. The total is the sum of the categories. Thus the gap of Home
  and the gaps of Statistics (3.3) are the same numbers. The old `homeTrend` (average of 3 periods) goes away
  with the old web Home in 3.1b.
- **The calendar heat uses `heatLevels` of `@saldo/ui`** (rank of the day), not the fixed thresholds of the
  mockup (10, 30, 80 euros). Fixed thresholds are wrong for other currencies.
- **A future day shows scheduled expenses only.** The mockup adds income to the same figure. A salary is not
  «in arrivo» to pay.
- **«Per iniziare» keeps the rule of today and gets «Nascondi».** It shows while one of the first three steps
  is open. The user can hide it when two or more steps are done. The hidden flag is device-local (3.1b and
  3.1c store it). The mockup says «it stays until you hide it»; with that rule every user of today would see
  the card again for the optional goal step.
- **No unit test for `gettingStarted` and `homeSummaryState`.** They are mappings (`AGENTS.md`, «Tests»).

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). If you do not have `rtk`, drop the prefix.
Use Node 22 (`eval "$(fnm env)" && fnm use 22`).

---

## File structure

| Path | Change |
| --- | --- |
| `packages/core/src/home.ts` | Create: `usualToDate`, `periodDays`, `budgetsAtRisk`, `previousPeriodClose`, `discretionaryPerDay`, `homeSummaryState`. |
| `packages/core/src/home.test.ts` | Create: the tests of the five rules. |
| `packages/core/src/firstSteps.ts` | Modify: add `gettingStarted` and its types. |
| `packages/core/src/index.ts` | Modify: export `./home`. |
| `apps/web/src/features/home/gettingStarted.ts` | Delete. |
| `apps/web/app/(app)/home/page.tsx` | Modify: import `gettingStarted` from `@saldo/core` (the page itself changes in 3.1b). |
| `packages/i18n/src/locales/{en,it,fr,de,es,pt,sv}.ts` | Modify: new keys in `home`. |

---

### Task 1: Core — the usual at the same day (TDD)

**Files:**
- Create: `packages/core/src/home.ts`
- Create: `packages/core/src/home.test.ts`
- Modify: `packages/core/src/index.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/core/src/home.test.ts
import { describe, expect, it } from 'vitest';
import { APRIL_CYCLE, CATEGORIES, TODAY, tx } from './__tests__/fixtures';
import { usualToDate } from './home';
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
```

- [ ] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/core test home`
Expected: FAIL, `Cannot find module './home'` (or `usualToDate is not a function`).

- [ ] **Step 3: Write the rule**

```ts
// packages/core/src/home.ts
import { type DateRange, elapsedDays } from './cycle';
import { addDays, type LocalDate } from './dates';
import { HISTORY_WINDOW, periodHistory } from './history';
import { type CategoryRef, type LedgerTx, rollupToParents, spendingByCategory } from './ledger';
import type { MinorUnits } from './money';
import type { PeriodDef } from './period';
import { median } from './stats';

export interface UsualToDate {
  /** Parent category id → the usual spend up to the same day index. A category with a usual of 0 is absent. */
  byCategory: Map<string, MinorUnits>;
  /** The sum of `byCategory`: the gaps of the categories add up to the total gap. */
  total: MinorUnits;
  /** How many used periods the medians read. 0 means that there is no usual yet. */
  periods: number;
}

/**
 * «Il solito» at the same day (docs/redesign.md 3.1 and 3.3). For each parent category: the median, over the
 * last `count` used periods, of the counted spend from the start of the period to the same day index. On a
 * closed period the day index is the whole length, so each period counts in full.
 */
export function usualToDate(input: {
  txs: readonly LedgerTx[];
  def: PeriodDef;
  period: DateRange;
  today: LocalDate;
  categories: readonly CategoryRef[];
  count?: number;
}): UsualToDate {
  const { txs, def, period, today, categories, count = HISTORY_WINDOW } = input;
  const days = elapsedDays(period, today);
  const history = periodHistory(txs, def, period, count);
  if (history.length === 0 || days === 0) {
    return { byCategory: new Map(), total: 0, periods: history.length };
  }
  const perPeriod = history.map((entry) => {
    const sameDay = addDays(entry.period.start, days - 1);
    const until: DateRange = {
      start: entry.period.start,
      // A short period (February) ends before the day index of a long one.
      end: sameDay < entry.period.end ? sameDay : entry.period.end,
    };
    return rollupToParents(spendingByCategory(entry.txs, until, today), categories);
  });
  const ids = new Set(perPeriod.flatMap((amounts) => [...amounts.keys()]));
  const byCategory = new Map<string, MinorUnits>();
  let total = 0;
  for (const id of ids) {
    const usual = Math.round(median(perPeriod.map((amounts) => amounts.get(id) ?? 0)) ?? 0);
    if (usual === 0) continue;
    byCategory.set(id, usual);
    total += usual;
  }
  return { byCategory, total, periods: history.length };
}
```

Add the export to `packages/core/src/index.ts`, in alphabetical order (after `./goalTargets`):

```ts
export * from './history';
export * from './home';
```

(`./history` is there already. Add only the `./home` line after it.)

- [ ] **Step 4: Run the test and make sure that it passes**

Run: `rtk proxy pnpm --filter @saldo/core test home`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/home.ts packages/core/src/home.test.ts packages/core/src/index.ts
git commit -m "feat(core): the usual spend at the same day of the period"
```

---

### Task 2: Core — the days of the period (TDD)

**Files:**
- Modify: `packages/core/src/home.ts`
- Modify: `packages/core/src/home.test.ts`

- [ ] **Step 1: Write the failing test**

Add to `home.test.ts` (extend the import to `import { periodDays, usualToDate } from './home';`):

```ts
describe('periodDays', () => {
  const days = periodDays(
    [
      tx({ date: '2026-03-27', amount: 1000, categoryId: 'cat-groceries' }),
      tx({ date: '2026-03-27', amount: 500, categoryId: 'cat-supermarket' }),
      tx({ date: '2026-03-27', amount: 78000, categoryId: 'cat-rent' }),
      tx({ date: '2026-03-27', amount: 231000, kind: 'income', categoryId: 'cat-salary' }),
      tx({ date: '2026-03-27', amount: 4000, categoryId: 'cat-health', excludeFromTotals: true }),
      tx({ date: '2026-03-27', amount: 9000, kind: 'transfer', categoryId: null, toAccountId: 'acc-savings' }),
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
```

- [ ] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/core test home`
Expected: FAIL, `periodDays is not a function`.

- [ ] **Step 3: Write the rule**

Add to `home.ts`. Extend the imports: `isWithin` from `./cycle`; `countsInTotals`, `isUpcoming` and
`UNCATEGORIZED` from `./ledger`.

```ts
export interface PeriodDay {
  date: LocalDate;
  /** After today: the day shows what is scheduled, not what was spent. */
  future: boolean;
  /** The counted expenses of the day. 0 on a future day. */
  spent: MinorUnits;
  /** The counted expenses of the day by parent category, largest first: the stack under the amount. */
  byCategory: { categoryId: string; amount: MinorUnits }[];
  /** The scheduled expenses of a future day, without the excluded ones. */
  upcoming: MinorUnits;
  /** The parent categories of the scheduled expenses, largest first, two at most: the icons of the cell. */
  upcomingCategoryIds: string[];
}

/** How many category icons a future day shows (mockup `calendar`, `up.slice(0, 2)`). */
const UPCOMING_ICONS = 2;

function largestFirst(amounts: ReadonlyMap<string, MinorUnits>): { categoryId: string; amount: MinorUnits }[] {
  return [...amounts]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount || a.categoryId.localeCompare(b.categoryId));
}

/**
 * The calendar of Home (docs/redesign.md 3.1): one entry for each day of the period. A day up to today has its
 * counted expenses; a day after today has its scheduled expenses. Income and transfers are not in a day's
 * figure: the list under the calendar shows them.
 */
export function periodDays(
  txs: readonly LedgerTx[],
  range: DateRange,
  today: LocalDate,
  categories: readonly CategoryRef[],
): PeriodDay[] {
  const parentOf = new Map(categories.map((category) => [category.id, category.parentId]));
  const spentBy = new Map<LocalDate, Map<string, MinorUnits>>();
  const upcomingBy = new Map<LocalDate, Map<string, MinorUnits>>();
  for (const tx of txs) {
    if (tx.kind !== 'expense' || tx.excludeFromTotals || !isWithin(range, tx.date)) continue;
    const target = isUpcoming(tx, today) ? upcomingBy : countsInTotals(tx, today) ? spentBy : null;
    if (target === null) continue;
    const leaf = tx.categoryId ?? UNCATEGORIZED;
    const key = parentOf.get(leaf) ?? leaf;
    const ofDay = target.get(tx.date) ?? new Map<string, MinorUnits>();
    ofDay.set(key, (ofDay.get(key) ?? 0) + tx.amount);
    target.set(tx.date, ofDay);
  }
  const days: PeriodDay[] = [];
  for (let date = range.start; date <= range.end; date = addDays(date, 1)) {
    const byCategory = largestFirst(spentBy.get(date) ?? new Map());
    const scheduled = largestFirst(upcomingBy.get(date) ?? new Map());
    days.push({
      date,
      future: date > today,
      spent: byCategory.reduce((sum, entry) => sum + entry.amount, 0),
      byCategory,
      upcoming: scheduled.reduce((sum, entry) => sum + entry.amount, 0),
      upcomingCategoryIds: scheduled.slice(0, UPCOMING_ICONS).map((entry) => entry.categoryId),
    });
  }
  return days;
}
```

- [ ] **Step 4: Run the test and make sure that it passes**

Run: `rtk proxy pnpm --filter @saldo/core test home`
Expected: PASS, 8 tests.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/home.ts packages/core/src/home.test.ts
git commit -m "feat(core): the days of the period for the Home calendar"
```

---

### Task 3: Core — budgets at risk, the close of the previous period, the daily average (TDD)

**Files:**
- Modify: `packages/core/src/home.ts`
- Modify: `packages/core/src/home.test.ts`

- [ ] **Step 1: Write the failing tests**

Add to `home.test.ts`. Extend the import to
`import { budgetsAtRisk, discretionaryPerDay, periodDays, previousPeriodClose, usualToDate } from './home';`.

```ts
describe('budgetsAtRisk', () => {
  const view = (
    name: string,
    spent: number,
    limit: number,
    pace: number,
    open = true,
  ) => ({
    name,
    spent,
    limit,
    ratio: spent / limit,
    overLimit: spent > limit,
    overPace: spent / limit > pace,
    pace,
    open,
  });
  const views = [
    view('overPace', 8000, 10000, 0.5),
    view('overSmall', 10500, 10000, 0.5),
    view('fine', 2000, 10000, 0.5),
    view('overLarge', 12000, 10000, 0.5),
  ];

  it('puts the budgets over the limit first, the largest overrun first, two at most', () => {
    expect(budgetsAtRisk(views).map((entry) => entry.name)).toEqual(['overLarge', 'overSmall']);
  });

  it('puts a budget over the pace after the budgets over the limit', () => {
    expect(budgetsAtRisk(views, 3).map((entry) => entry.name)).toEqual([
      'overLarge',
      'overSmall',
      'overPace',
    ]);
  });

  it('ignores the pace of a closed range', () => {
    expect(budgetsAtRisk([view('closed', 8000, 10000, 0.5, false)])).toEqual([]);
  });
});

describe('previousPeriodClose', () => {
  const before = [
    tx({ date: '2026-03-01', amount: 200000, kind: 'income', categoryId: 'cat-salary' }),
    tx({ date: '2026-03-05', amount: 150000, categoryId: 'cat-rent' }),
  ];

  it('gives the close of the previous period on the first day of a period', () => {
    expect(previousPeriodClose(before, CYCLE_DEF, APRIL_CYCLE, APRIL_CYCLE.start)).toEqual({
      range: { start: '2026-02-27', end: '2026-03-26' },
      remaining: 50000,
    });
  });

  it('gives nothing after the first day', () => {
    expect(previousPeriodClose(before, CYCLE_DEF, APRIL_CYCLE, '2026-03-28')).toBeNull();
  });

  it('gives nothing when the previous period has no transaction', () => {
    expect(previousPeriodClose([], CYCLE_DEF, APRIL_CYCLE, APRIL_CYCLE.start)).toBeNull();
  });
});

describe('discretionaryPerDay', () => {
  it('divides the spend without the recurring expenses by the elapsed days', () => {
    const txs = [
      tx({ date: '2026-03-27', amount: 8000, categoryId: 'cat-rent', recurrenceId: 'rec-rent' }),
      tx({ date: '2026-04-01', amount: 23000, categoryId: 'cat-groceries' }),
    ];
    // Day 23 of the cycle: (31000 − 8000) / 23.
    expect(discretionaryPerDay(txs, APRIL_CYCLE, TODAY)).toBe(1000);
  });

  it('is 0 before the period starts', () => {
    expect(discretionaryPerDay([], APRIL_CYCLE, '2026-03-01')).toBe(0);
  });
});
```

- [ ] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test home`
Expected: FAIL, `budgetsAtRisk is not a function`.

- [ ] **Step 3: Write the rules**

Add to `home.ts`. Extend the imports: `type BudgetProgress` from `./budgets`; `rankBudget` from
`./budgetTargets`; `type PeriodSummary` and `summarizePeriod` from `./ledger`; `shiftPeriod` from `./period`;
`committedSpend` from `./stats`.

```ts
type RiskInput = Pick<BudgetProgress, 'spent' | 'limit' | 'ratio' | 'overPace' | 'overLimit'> & {
  /** elapsed / length of the budget's own range. */
  pace: number;
  /** True while the range still contains today. */
  open: boolean;
};

/**
 * The budgets that the left card of Home names (docs/redesign.md 3.1): over the limit first, then over the
 * pace, `max` at most. The order inside a group is the order of `rankBudget`, so Home and the budget pages
 * agree. A closed range has no pace: only its overrun counts.
 */
export function budgetsAtRisk<T extends RiskInput>(views: readonly T[], max = 2): T[] {
  return views
    .filter((view) => view.overLimit || (view.open && view.overPace))
    .map((view, index) => ({
      view,
      index,
      rank: rankBudget({ id: String(index), progress: view, pace: view.pace }),
    }))
    .sort((a, b) => b.rank.tier - a.rank.tier || b.rank.score - a.rank.score || a.index - b.index)
    .slice(0, max)
    .map((entry) => entry.view);
}

export interface PeriodClose {
  range: DateRange;
  /** Income minus spend of the closed period. Negative when the period went over. */
  remaining: MinorUnits;
}

/**
 * The line on top of Home on the first day of a period: how the previous period closed. Null on every other
 * day, and null when the previous period has no transaction.
 */
export function previousPeriodClose(
  txs: readonly LedgerTx[],
  def: PeriodDef,
  period: DateRange,
  today: LocalDate,
): PeriodClose | null {
  if (today !== period.start) return null;
  const range = shiftPeriod(def, period, -1);
  if (!txs.some((tx) => isWithin(range, tx.date))) return null;
  return { range, remaining: summarizePeriod(txs, range, today).remaining };
}

/** «12,40 € al giorno, fissi esclusi»: the counted spend without the recurring expenses, for each elapsed day. */
export function discretionaryPerDay(
  txs: readonly LedgerTx[],
  range: DateRange,
  today: LocalDate,
): MinorUnits {
  const days = elapsedDays(range, today);
  if (days === 0) return 0;
  const spent = summarizePeriod(txs, range, today).spent;
  return Math.round((spent - committedSpend(txs, range, today)) / days);
}

/**
 * Which face the «Rimasto» figure shows: `empty` (no income and no expense: a faint zero), `noIncome`
 * (expenses only: «Speso nel periodo»), `full`.
 */
export type HomeSummaryState = 'empty' | 'noIncome' | 'full';

export function homeSummaryState(summary: Pick<PeriodSummary, 'income' | 'spent'>): HomeSummaryState {
  if (summary.income === 0 && summary.spent === 0) return 'empty';
  return summary.income === 0 ? 'noIncome' : 'full';
}
```

- [ ] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test home`
Expected: PASS, 16 tests.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/home.ts packages/core/src/home.test.ts
git commit -m "feat(core): budgets at risk, the previous period's close and the daily average"
```

---

### Task 4: Core — move `gettingStarted` from the web app

**Files:**
- Modify: `packages/core/src/firstSteps.ts`
- Delete: `apps/web/src/features/home/gettingStarted.ts`
- Modify: `apps/web/app/(app)/home/page.tsx`

- [ ] **Step 1: Add the rule to core**

Add at the end of `packages/core/src/firstSteps.ts`. Extend its imports: `type Account` from `./entities`,
`isPocket` from `./pockets`. Make sure that `isPocket` is exported from `./pockets`; if its file is different,
use the file that `apps/web/src/features/home/gettingStarted.ts` reaches through `@saldo/core`.

```ts
export type StartStepKey = 'account' | 'transaction' | 'budget' | 'goal';

export interface StartStep {
  key: StartStepKey;
  done: boolean;
}

export interface GettingStarted {
  steps: StartStep[];
  done: number;
  /** While an account, a transaction or a budget is missing, and the user did not hide the card. */
  show: boolean;
  /** «Nascondi» shows when two or more steps are done. */
  canHide: boolean;
  /** The account that the done «Aggiungi un conto» step names. */
  firstAccount: Account | null;
}

/**
 * «Per iniziare» (docs/redesign.md 3.1): the four first steps of a new user. The goal step is optional, so
 * the card goes away when the first three are done. `hidden` is the device-local choice of the user.
 */
export function gettingStarted(input: {
  accounts: readonly Account[];
  hasTransactions: boolean;
  hasBudgets: boolean;
  hidden: boolean;
}): GettingStarted {
  const live = input.accounts.filter((account) => account.archivedAt === null);
  const steps: StartStep[] = [
    { key: 'account', done: live.some((account) => !isPocket(account)) },
    { key: 'transaction', done: input.hasTransactions },
    { key: 'budget', done: input.hasBudgets },
    { key: 'goal', done: live.some(isPocket) },
  ];
  const done = steps.filter((step) => step.done).length;
  return {
    steps,
    done,
    show: !input.hidden && steps.slice(0, 3).some((step) => !step.done),
    canHide: done >= 2,
    firstAccount: live.find((account) => !isPocket(account)) ?? null,
  };
}
```

- [ ] **Step 2: Point the old web Home at core**

Delete `apps/web/src/features/home/gettingStarted.ts`. In `apps/web/app/(app)/home/page.tsx`:

1. Remove the import of `../../../src/features/home/gettingStarted`.
2. Add `gettingStarted` to the `@saldo/core` import.
3. Replace `const start = gettingStarted(page.data);` with:

```ts
  const noTransactions = page.data.transactions.length === 0;
  const start = gettingStarted({
    accounts: page.data.accounts,
    hasTransactions: !noTransactions,
    hasBudgets: page.data.budgets.length > 0,
    hidden: false,
  });
```

4. Replace each `start.noTransactions` with `noTransactions` (three places).

The page keeps its behaviour. Plan 3.1b replaces it.

- [ ] **Step 3: Run the gates of the two packages**

Run: `rtk proxy pnpm --filter @saldo/core test` and `rtk proxy pnpm --filter web typecheck`
Expected: PASS, and no TypeScript error.

- [ ] **Step 4: Commit**

```bash
git add packages/core/src/firstSteps.ts apps/web/src/features/home apps/web/app/\(app\)/home/page.tsx
git commit -m "refactor(core): gettingStarted moves to core, with the hide rule"
```

---

### Task 5: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{en,it,fr,de,es,pt,sv}.ts`

- [ ] **Step 1: Add the keys to the `home` block**

Add these keys at the end of the `home` block of `it.ts`. Keep the keys that exist: the old web Home and the
old phone Home read them until 3.1b and 3.1c replace them.

```ts
    remainingShort: 'Rimasto',
    spentInPeriod: 'Speso nel periodo',
    noIncomeNote: 'Registra un’entrata, per esempio lo stipendio, per vedere quanto ti resta.',
    noMovementNote: 'Ancora nessuna entrata o uscita. Il conto parte dalla prima.',
    vsUsualShort: '{{amount}} sul solito',
    calendar: 'Calendario',
    perDay: '{{amount}} al giorno',
    perDayNoFixed: '{{amount}} al giorno, fissi esclusi',
    calendarHint: 'Tocca un giorno per filtrare le transazioni',
    calendarWeek: 'Settimana',
    calendarMonth: 'Mese',
    daySpent: '{{date}} · {{amount}}',
    dayNoExpense: '{{date}} · nessuna uscita',
    dayUpcoming: '{{date}} · in arrivo {{amount}}',
    onlyDay: 'Solo <b>{{day}}</b>',
    allDays: 'Tutti i giorni',
    upcomingTag: 'in arrivo',
    emptyDay: 'Nessuna spesa <b>{{day}}</b>.',
    emptyFutureDay: 'Niente in arrivo per <b>{{day}}</b>.',
    addForDay: 'Aggiungi per questo giorno',
    barForDay: 'Aggiungi una spesa per {{day}}…',
    upcomingFold_one: '{{count}} voce fino al {{date}}',
    upcomingFold_other: '{{count}} voci fino al {{date}}',
    budgetsFine: 'Budget nei limiti',
    budgetOver: '{{amount}} oltre',
    budgetLeftOverPace: '{{amount}} rimasti · sopra il ritmo',
    noBudgetTitle: 'Nessun budget',
    noBudgetBody:
      'Un budget fissa un tetto per categoria e ti avvisa quando sei in anticipo sul ritmo del periodo.',
    usually: 'di solito {{amount}}',
    setBudget: 'Imposta',
    setABudget: 'Imposta un budget',
    previousClosedLeft: 'Il periodo {{range}} si è chiuso con <b>{{amount}} avanzati</b>.',
    previousClosedOver: 'Il periodo {{range}} si è chiuso con <b>{{amount}} di sforamento</b>.',
    review: 'Rivedi',
    startHide: 'Nascondi',
    stepAccountDone: 'Fatto all’inizio: {{name}}.',
    stepTransactionAction: 'Registra',
    stepBudgetAction: 'Imposta',
    stepGoalAction: 'Crea',
    addedToPeriod: 'Aggiunta al periodo {{range}}',
```

Add the same keys to `en.ts`:

```ts
    remainingShort: 'Left',
    spentInPeriod: 'Spent in the period',
    noIncomeNote: 'Record an income, for example your salary, to see how much you have left.',
    noMovementNote: 'No income or expense yet. The count starts from the first one.',
    vsUsualShort: '{{amount}} vs. usual',
    calendar: 'Calendar',
    perDay: '{{amount}} a day',
    perDayNoFixed: '{{amount}} a day, without fixed expenses',
    calendarHint: 'Tap a day to filter the transactions',
    calendarWeek: 'Week',
    calendarMonth: 'Month',
    daySpent: '{{date}} · {{amount}}',
    dayNoExpense: '{{date}} · no expenses',
    dayUpcoming: '{{date}} · upcoming {{amount}}',
    onlyDay: 'Only <b>{{day}}</b>',
    allDays: 'All days',
    upcomingTag: 'upcoming',
    emptyDay: 'No expenses on <b>{{day}}</b>.',
    emptyFutureDay: 'Nothing upcoming on <b>{{day}}</b>.',
    addForDay: 'Add for this day',
    barForDay: 'Add an expense for {{day}}…',
    upcomingFold_one: '{{count}} item until {{date}}',
    upcomingFold_other: '{{count}} items until {{date}}',
    budgetsFine: 'Budgets within limits',
    budgetOver: '{{amount}} over',
    budgetLeftOverPace: '{{amount}} left · above the pace',
    noBudgetTitle: 'No budget',
    noBudgetBody:
      'A budget sets a limit for a category and warns you when you are ahead of the pace of the period.',
    usually: 'usually {{amount}}',
    setBudget: 'Set',
    setABudget: 'Set a budget',
    previousClosedLeft: 'The period {{range}} closed with <b>{{amount}} left</b>.',
    previousClosedOver: 'The period {{range}} closed <b>{{amount}} over</b>.',
    review: 'Review',
    startHide: 'Hide',
    stepAccountDone: 'Done at the start: {{name}}.',
    stepTransactionAction: 'Record',
    stepBudgetAction: 'Set',
    stepGoalAction: 'Create',
    addedToPeriod: 'Added to the period {{range}}',
```

Translate the same keys in `fr`, `de`, `es`, `pt` and `sv`, in the tone of the `home` block of each file. Keep
`{{…}}` and `<b>…</b>` unchanged. A language with more plural forms than two needs its own `upcomingFold_*`
keys: follow the `upcomingCount_*` keys of the same file.

- [ ] **Step 2: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test finds the same keys in every catalog).

```bash
git add packages/i18n/src/locales
git commit -m "feat(i18n): strings of the redesign v2 Home"
```

---

### Task 6: Gates

- [ ] **Step 1: Run the three gates**

Run each command without a filter and read the output (`AGENTS.md`, «Reading the results»):

```bash
rtk proxy pnpm lint
fnm exec --using=22 rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` line and no `× Some errors were emitted`; no TypeScript error; every test passes. A
failure that `main` also has is not from this plan: name it in your report and continue.

- [ ] **Step 2: Report**

Report the commits, the gate output and the failures that `main` already has. Plans 3.1b and 3.1c start from
this commit.
