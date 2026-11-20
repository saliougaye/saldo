# Redesign v2 — 2C-1 chart geometry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the geometry of every redesign v2 chart (docs/redesign.md 2.7) in `@saldo/ui/charts` as pure,
tested functions, so the web (SVG) and the phone (`react-native-svg`) draw the same shapes from the same numbers.

**Architecture:** One file per chart in `packages/ui/src/charts/`, as the existing `cashflow.ts`,
`polyline.ts`, `ring.ts`. Each function takes plain numbers and a size and returns coordinates and SVG path
strings. No colour, no text, no platform API. The renderers come in 2C-2 (web) and 2C-3 (Expo). The sparkline and
the 8-month line already exist (`sparklinePoints`, `trendGeometry`): this plan does not touch them.

**Tech Stack:** TypeScript, Vitest, `@saldo/core` date helpers.

**Branch:** `redesign/2-components`.

**Source of the shapes:** `docs/design/redesign-v2/statistiche.html`, `Confirmed` variant: «Periodi» (bars, green
income tick, dashed «il solito» line, dashed forecast box with a min–max whisker), «Giorno per giorno» (bars
stacked by category, the 689 € outlier cut with a break), the phone's calendar heat grid, the Sankey «Dove vanno
i soldi» (Entrate → Fisse / Variabili / Restano → categories), the donut «Dove sono andati».

**Rules from the `dataviz` skill that the geometry owns:** a 2 px surface gap between stacked segments and between
donut slices; at most 6 categories plus «Altre» (fold, never a generated colour); bars anchored to a zero
baseline; one axis. Colour stays in the renderers and follows the entity (the category's `colorIndex`), never the
rank.

**Tests:** these are layout algorithms with edge cases (an outlier, a single slice, an empty period, rounding), so
they get unit tests (AGENTS.md «Tests», point 1). Write each test first and watch it fail.

---

### Task 1: `foldOthers` — at most six plus «Altre»

**Files:**
- Create: `packages/ui/src/charts/fold.test.ts`
- Create: `packages/ui/src/charts/fold.ts`

- [x] **Step 1: Write the failing test**

```ts
// packages/ui/src/charts/fold.test.ts
import { describe, expect, it } from 'vitest';
import { foldOthers } from './fold';

const item = (key: string, value: number) => ({ key, value });

describe('foldOthers', () => {
  it('keeps the six largest and folds the rest into one «other» entry', () => {
    const items = [9, 8, 7, 6, 5, 4, 3, 2].map((value, index) => item(`c${index}`, value));
    const folded = foldOthers(items, 6);
    expect(folded.kept.map((entry) => entry.key)).toEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5']);
    expect(folded.other).toEqual({ value: 5, count: 2, keys: ['c6', 'c7'] });
  });

  it('folds nothing when there are six or fewer', () => {
    const folded = foldOthers([item('a', 2), item('b', 1)], 6);
    expect(folded.kept).toHaveLength(2);
    expect(folded.other).toBeNull();
  });

  it('drops zero and negative values before ranking', () => {
    const folded = foldOthers([item('a', 0), item('b', -3), item('c', 4)], 6);
    expect(folded.kept.map((entry) => entry.key)).toEqual(['c']);
    expect(folded.other).toBeNull();
  });

  it('keeps the input order for equal values, so a category does not jump between renders', () => {
    const folded = foldOthers([item('a', 5), item('b', 5), item('c', 5)], 2);
    expect(folded.kept.map((entry) => entry.key)).toEqual(['a', 'b']);
    expect(folded.other?.keys).toEqual(['c']);
  });
});
```

- [x] **Step 2: Run it and see it fail**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/fold.test.ts`
Expected: FAIL — `Cannot find module './fold'`.

- [x] **Step 3: Write the function**

```ts
// packages/ui/src/charts/fold.ts

/** docs/redesign.md 2.7 and the `dataviz` rules: at most six categories get a colour, the rest is «Altre». */
export const MAX_CATEGORIES = 6;

export interface Folded<T extends { key: string; value: number }> {
  /** The largest entries, largest first. Equal values keep their input order. */
  kept: T[];
  /** Everything after `max`, summed; null when nothing was folded. */
  other: { value: number; count: number; keys: string[] } | null;
}

export function foldOthers<T extends { key: string; value: number }>(
  items: readonly T[],
  max: number = MAX_CATEGORIES,
): Folded<T> {
  // `sort` is stable, so equal values keep the order they came in.
  const ranked = items.filter((entry) => entry.value > 0).sort((a, b) => b.value - a.value);
  const kept = ranked.slice(0, max);
  const rest = ranked.slice(max);
  if (rest.length === 0) return { kept, other: null };
  return {
    kept,
    other: {
      value: rest.reduce((sum, entry) => sum + entry.value, 0),
      count: rest.length,
      keys: rest.map((entry) => entry.key),
    },
  };
}
```

- [x] **Step 4: Run it and see it pass, then commit**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/fold.test.ts`
Expected: PASS, 4 tests.

```bash
git add packages/ui/src/charts/fold.ts packages/ui/src/charts/fold.test.ts
git commit -m "feat(ui): fold chart categories into six plus «Altre»"
```

---

### Task 2: `niceTick` and `periodBarsGeometry`

**Files:**
- Create: `packages/ui/src/charts/periodBars.test.ts`
- Create: `packages/ui/src/charts/periodBars.ts`

- [x] **Step 1: Write the failing tests**

```ts
// packages/ui/src/charts/periodBars.test.ts
import { describe, expect, it } from 'vitest';
import { niceTick, periodBarsGeometry } from './periodBars';

describe('niceTick', () => {
  it('is the largest 1, 2 or 5 × 10^k that fits under the scale', () => {
    expect(niceTick(2500)).toBe(2000);
    expect(niceTick(1999)).toBe(1000);
    expect(niceTick(600)).toBe(500);
    expect(niceTick(0)).toBe(0);
  });
});

describe('periodBarsGeometry', () => {
  const base = { width: 600, height: 100, usual: 1600 };

  it('anchors every bar to the zero baseline at the bottom', () => {
    const geometry = periodBarsGeometry({
      ...base,
      periods: [
        { key: 'a', value: 1000, tick: 2000, forecast: null },
        { key: 'b', value: 500, tick: null, forecast: null },
      ],
    });
    for (const column of geometry.columns) {
      if (column.bar === null) continue;
      expect(column.bar.y + column.bar.height).toBeCloseTo(100);
    }
    expect(geometry.columns[0]?.bar?.height).toBeCloseTo(2 * (geometry.columns[1]?.bar?.height ?? 0));
  });

  it('keeps the income tick, the usual line and the forecast range inside the plot', () => {
    const geometry = periodBarsGeometry({
      ...base,
      periods: [
        { key: 'now', value: 1500, tick: 2310, forecast: { value: 2058, low: 1900, high: 2300 } },
        { key: 'next', value: null, tick: null, forecast: { value: 1600, low: 1500, high: 1750 } },
      ],
    });
    const [now, next] = geometry.columns;
    expect(now?.tickY).toBeGreaterThanOrEqual(0);
    expect(now?.forecast?.highY).toBeGreaterThanOrEqual(0);
    expect(now?.forecast?.lowY).toBeGreaterThan(now?.forecast?.highY ?? 0);
    expect(next?.bar).toBeNull();
    expect(next?.forecast?.height).toBeGreaterThan(0);
    expect(geometry.usualY).toBeGreaterThan(0);
    expect(geometry.tick.value).toBe(2000);
  });

  it('spreads the columns over the width with equal slots', () => {
    const geometry = periodBarsGeometry({
      ...base,
      usual: null,
      periods: ['a', 'b', 'c'].map((key) => ({ key, value: 100, tick: null, forecast: null })),
    });
    expect(geometry.columns.map((column) => column.center)).toEqual([100, 300, 500]);
    expect(geometry.usualY).toBeNull();
  });

  it('draws nothing tall for an empty history', () => {
    const geometry = periodBarsGeometry({
      ...base,
      usual: null,
      periods: [{ key: 'a', value: 0, tick: null, forecast: null }],
    });
    expect(geometry.columns[0]?.bar?.height).toBe(0);
  });
});
```

- [x] **Step 2: Run them and see them fail**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/periodBars.test.ts`
Expected: FAIL — module not found.

- [x] **Step 3: Write the geometry**

```ts
// packages/ui/src/charts/periodBars.ts

/** Room above the tallest mark, so a tick or a label never touches the top edge. */
const HEADROOM = 1.08;

/** The largest 1, 2 or 5 × 10^k at or under `max`: the one labelled gridline («2000 €»). */
export function niceTick(max: number): number {
  if (max <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  for (const step of [5, 2, 1]) {
    if (step * magnitude <= max) return step * magnitude;
  }
  return magnitude;
}

export interface PeriodBarInput {
  key: string;
  /** Spent in the period (or what is left, in «Restano»). Null for a future period: only its forecast shows. */
  value: number | null;
  /** The green income tick; null when the period had no income. */
  tick: number | null;
  /** The current or a future period: the estimate and its min–max range. */
  forecast: { value: number; low: number; high: number } | null;
}

export interface PeriodBarColumn {
  key: string;
  /** The slot's centre: where the label and the tooltip anchor. */
  center: number;
  x: number;
  width: number;
  bar: { y: number; height: number } | null;
  tickY: number | null;
  /** The dashed box from 0 to the estimate, and the whisker from low to high. */
  forecast: { y: number; height: number; lowY: number; highY: number } | null;
}

export interface PeriodBarsGeometry {
  scaleMax: number;
  tick: { value: number; y: number };
  usualY: number | null;
  columns: PeriodBarColumn[];
}

/**
 * «Periodi» (docs/redesign.md 2.7): one slot per period, the bar at `barRatio` of the slot, from the zero
 * baseline at `height`. Every mark shares one scale (one axis), so a tick, the usual line and a forecast are
 * comparable with the bars.
 */
export function periodBarsGeometry({
  periods,
  usual,
  width,
  height,
  barRatio = 0.6,
}: {
  periods: readonly PeriodBarInput[];
  usual: number | null;
  width: number;
  height: number;
  barRatio?: number;
}): PeriodBarsGeometry {
  const values = periods.flatMap((period) => [
    period.value ?? 0,
    period.tick ?? 0,
    period.forecast?.high ?? 0,
    period.forecast?.value ?? 0,
  ]);
  const top = Math.max(1, usual ?? 0, ...values) * HEADROOM;
  const y = (value: number) => height - (Math.max(0, value) / top) * height;
  const slot = periods.length === 0 ? width : width / periods.length;
  const barWidth = slot * barRatio;
  const columns = periods.map((period, index): PeriodBarColumn => {
    const center = slot * index + slot / 2;
    const forecast = period.forecast;
    return {
      key: period.key,
      center,
      x: center - barWidth / 2,
      width: barWidth,
      bar: period.value === null ? null : { y: y(period.value), height: height - y(period.value) },
      tickY: period.tick === null ? null : y(period.tick),
      forecast:
        forecast === null
          ? null
          : {
              y: y(forecast.value),
              height: height - y(forecast.value),
              lowY: y(forecast.low),
              highY: y(forecast.high),
            },
    };
  });
  const tickValue = niceTick(top);
  return {
    scaleMax: top,
    tick: { value: tickValue, y: y(tickValue) },
    usualY: usual === null ? null : y(usual),
    columns,
  };
}
```

- [x] **Step 4: Pass and commit**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/periodBars.test.ts`
Expected: PASS, 5 tests.

```bash
git add packages/ui/src/charts/periodBars.ts packages/ui/src/charts/periodBars.test.ts
git commit -m "feat(ui): geometry of the periods bars with income tick and forecast range"
```

---

### Task 3: `dailyStackGeometry` — stacked days with the outlier cut

**Files:**
- Create: `packages/ui/src/charts/dailyStack.test.ts`
- Create: `packages/ui/src/charts/dailyStack.ts`

- [x] **Step 1: Write the failing tests**

```ts
// packages/ui/src/charts/dailyStack.test.ts
import { describe, expect, it } from 'vitest';
import { dailyStackGeometry } from './dailyStack';

const day = (key: string, ...values: number[]) => ({
  key,
  segments: values.map((value, index) => ({ key: `c${index}`, value })),
});

describe('dailyStackGeometry', () => {
  it('stacks the segments from the baseline up, with a 2 px gap between them', () => {
    const geometry = dailyStackGeometry({ days: [day('d1', 60, 40)], width: 100, height: 100, segmentGap: 2 });
    const [column] = geometry.columns;
    const [bottom, top] = column?.segments ?? [];
    expect(bottom?.y).toBeCloseTo(100 - (bottom?.height ?? 0));
    expect((bottom?.y ?? 0) - ((top?.y ?? 0) + (top?.height ?? 0))).toBeCloseTo(2);
  });

  it('cuts a day far above the others and scales the rest to the second highest', () => {
    const geometry = dailyStackGeometry({
      days: [day('rent', 689), day('a', 60), day('b', 90), day('c', 20)],
      width: 400,
      height: 100,
    });
    expect(geometry.cut).toBe(true);
    expect(geometry.scaleMax).toBeCloseTo(90 * 1.25);
    const rent = geometry.columns[0];
    expect(rent?.cut).toBe(true);
    expect(rent?.total).toBe(689);
    // The cut bar fills the plot, the others keep their true proportions to each other.
    const height = (rent?.segments ?? []).reduce((sum, segment) => sum + segment.height, 0);
    expect(height).toBeCloseTo(100, 0);
    expect(geometry.columns[2]?.cut).toBe(false);
  });

  it('does not cut when the largest day is not far above the next', () => {
    const geometry = dailyStackGeometry({ days: [day('a', 100), day('b', 60)], width: 200, height: 100 });
    expect(geometry.cut).toBe(false);
    expect(geometry.columns.every((column) => !column.cut)).toBe(true);
  });

  it('keeps empty days as a slot without segments', () => {
    const geometry = dailyStackGeometry({ days: [day('a'), day('b', 10)], width: 200, height: 100 });
    expect(geometry.columns[0]?.segments).toEqual([]);
    expect(geometry.columns[1]?.x).toBeGreaterThan(geometry.columns[0]?.x ?? 0);
  });
});
```

- [x] **Step 2: Run them and see them fail**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/dailyStack.test.ts`
Expected: FAIL — module not found.

- [x] **Step 3: Write the geometry**

```ts
// packages/ui/src/charts/dailyStack.ts

/** A day this many times the second highest would flatten the month: it is cut (docs/redesign.md 2.7). */
export const CUT_RATIO = 2.5;
/** With a cut, the scale goes this far above the second highest day. */
const CUT_HEADROOM = 1.25;
const HEADROOM = 1.08;

export interface DailyStackInput {
  key: string;
  /** Bottom to top, in the order the legend lists the categories. */
  segments: readonly { key: string; value: number }[];
}

export interface DailyStackColumn {
  key: string;
  x: number;
  width: number;
  center: number;
  total: number;
  /** True when the day is above the scale: the renderer draws a break near its top. */
  cut: boolean;
  segments: { key: string; y: number; height: number }[];
}

/**
 * «Giorno per giorno» on the desktop: one slot per day of the period, its expenses stacked by category. When one
 * day (the rent) is far above every other, the scale follows the second highest day and that day is cut, so the
 * other days stay readable. A 2 px surface gap separates stacked segments (`dataviz`).
 */
export function dailyStackGeometry({
  days,
  width,
  height,
  barRatio = 0.6,
  segmentGap = 2,
}: {
  days: readonly DailyStackInput[];
  width: number;
  height: number;
  barRatio?: number;
  segmentGap?: number;
}): { scaleMax: number; cut: boolean; columns: DailyStackColumn[] } {
  const totals = days.map((entry) => entry.segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0));
  const sorted = [...totals].sort((a, b) => b - a);
  const highest = sorted[0] ?? 0;
  const second = sorted[1] ?? 0;
  const cut = second > 0 && highest > second * CUT_RATIO;
  const scaleMax = Math.max(1, cut ? second * CUT_HEADROOM : highest * HEADROOM);
  const slot = days.length === 0 ? width : width / days.length;
  const barWidth = slot * barRatio;

  const columns = days.map((entry, index): DailyStackColumn => {
    const total = totals[index] ?? 0;
    const isCut = total > scaleMax;
    // A cut day fills the plot: its segments keep their shares of it.
    const scale = isCut ? height / total : height / scaleMax;
    const live = entry.segments.filter((segment) => segment.value > 0);
    let bottom = height;
    const segments = live.map((segment, position) => {
      const gap = position === 0 ? 0 : segmentGap;
      const raw = segment.value * scale;
      const drawn = Math.max(0, raw - gap);
      const y = bottom - gap - drawn;
      bottom = y;
      return { key: segment.key, y, height: drawn };
    });
    const center = slot * index + slot / 2;
    return { key: entry.key, x: center - barWidth / 2, width: barWidth, center, total, cut: isCut, segments };
  });
  return { scaleMax, cut, columns };
}
```

Check: in the test «fills the plot», the segment heights plus the gaps add up to `height`. With one segment there
is no gap, so the sum is `height`.

- [x] **Step 4: Pass and commit**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/dailyStack.test.ts`
Expected: PASS, 4 tests.

```bash
git add packages/ui/src/charts/dailyStack.ts packages/ui/src/charts/dailyStack.test.ts
git commit -m "feat(ui): geometry of the daily stacked bars with the outlier cut"
```

---

### Task 4: `heatGrid` — the phone's calendar heat grid

**Files:**
- Create: `packages/ui/src/charts/heatGrid.test.ts`
- Create: `packages/ui/src/charts/heatGrid.ts`

- [x] **Step 1: Write the failing tests**

```ts
// packages/ui/src/charts/heatGrid.test.ts
import { describe, expect, it } from 'vitest';
import { heatLevels, periodWeeks } from './heatGrid';

describe('periodWeeks', () => {
  it('lays a period out in weeks, Monday first, starting on its first day', () => {
    // 27 ott 2026 is a Tuesday; the period ends on Thursday 26 nov.
    const weeks = periodWeeks('2026-10-27', '2026-11-26', 'monday');
    expect(weeks[0]?.[0]).toBeNull();
    expect(weeks[0]?.[1]).toBe('2026-10-27');
    expect(weeks.at(-1)?.[3]).toBe('2026-11-26');
    expect(weeks.at(-1)?.[4]).toBeNull();
    expect(weeks.flat().filter((date) => date !== null)).toHaveLength(31);
  });
});

describe('heatLevels', () => {
  it('gives 0 to a day without expenses and 1 to 4 to the rest by rank', () => {
    expect(heatLevels([0, 10, 20, 30, 40])).toEqual([0, 1, 2, 3, 4]);
  });

  it('gives equal values the same level', () => {
    expect(heatLevels([5, 5, 5, 0])).toEqual([4, 4, 4, 0]);
  });

  it('is all zero for an empty period', () => {
    expect(heatLevels([0, 0])).toEqual([0, 0]);
  });
});
```

- [x] **Step 2: Run them and see them fail**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/heatGrid.test.ts`
Expected: FAIL — module not found.

- [x] **Step 3: Write the functions**

```ts
// packages/ui/src/charts/heatGrid.ts
import { addDays, columnOf, compareLocalDate, type FirstWeekday, type LocalDate } from '@saldo/core';

/**
 * «Giorno per giorno» on the phone: the period as a calendar, in weeks. A slot outside the period is null.
 * A pay cycle (27 → 26) crosses two months, so this follows the period, not a month.
 */
export function periodWeeks(start: LocalDate, end: LocalDate, firstWeekday: FirstWeekday): (LocalDate | null)[][] {
  const weeks: (LocalDate | null)[][] = [];
  let week: (LocalDate | null)[] = Array.from({ length: columnOf(start, firstWeekday) }, () => null);
  for (let date = start; compareLocalDate(date, end) <= 0; date = addDays(date, 1)) {
    week.push(date);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) weeks.push([...week, ...Array.from({ length: 7 - week.length }, () => null)]);
  return weeks;
}

/**
 * The heat of each day (the `heatmap` palette has five steps, 0 to 4): 0 for no expenses, then 1 to 4 by the
 * rank of the day among the days with expenses. Ranks, not values: one rent day must not leave every other day
 * pale. Equal values share a level.
 */
export function heatLevels(values: readonly number[], levels = 4): number[] {
  const spent = [...new Set(values.filter((value) => value > 0))].sort((a, b) => a - b);
  if (spent.length === 0) return values.map(() => 0);
  return values.map((value) => {
    if (value <= 0) return 0;
    // One distinct amount is the period's whole spending pattern: it is the hottest level.
    if (spent.length === 1) return levels;
    const rank = spent.indexOf(value);
    return 1 + Math.round((rank * (levels - 1)) / (spent.length - 1));
  });
}
```

Before you save, check that `@saldo/core` exports `addDays`, `columnOf`, `compareLocalDate`, `FirstWeekday` and
`LocalDate` (they are in `dates.ts` and `calendar.ts`).

- [x] **Step 4: Pass and commit**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/heatGrid.test.ts`
Expected: PASS, 4 tests.

```bash
git add packages/ui/src/charts/heatGrid.ts packages/ui/src/charts/heatGrid.test.ts
git commit -m "feat(ui): the period's calendar heat grid"
```

---

### Task 5: `donutArcs`

**Files:**
- Create: `packages/ui/src/charts/donut.test.ts`
- Create: `packages/ui/src/charts/donut.ts`

- [x] **Step 1: Write the failing tests**

```ts
// packages/ui/src/charts/donut.test.ts
import { describe, expect, it } from 'vitest';
import { donutArcs } from './donut';

const size = { cx: 50, cy: 50, outer: 50, inner: 32 };

describe('donutArcs', () => {
  it('starts at the top and goes clockwise, in the input order', () => {
    const arcs = donutArcs([{ key: 'a', value: 1 }, { key: 'b', value: 3 }], { ...size, gap: 0 });
    expect(arcs[0]?.start).toBeCloseTo(0);
    expect(arcs[0]?.end).toBeCloseTo(Math.PI / 2);
    expect(arcs[1]?.end).toBeCloseTo(Math.PI * 2);
  });

  it('leaves a gap of `gap` pixels between slices, measured on the mid radius', () => {
    const arcs = donutArcs([{ key: 'a', value: 1 }, { key: 'b', value: 1 }], { ...size, gap: 2 });
    const mid = (size.outer + size.inner) / 2;
    const between = (arcs[1]?.start ?? 0) - (arcs[0]?.end ?? 0);
    expect(between * mid).toBeCloseTo(2);
  });

  it('draws one value as a full ring, with no gap', () => {
    const [arc] = donutArcs([{ key: 'a', value: 7 }], { ...size, gap: 2 });
    expect(arc?.start).toBe(0);
    expect(arc?.end).toBeCloseTo(Math.PI * 2);
    expect(arc?.path).toContain('A');
  });

  it('skips a slice too thin to see after the gap, but keeps the others in place', () => {
    const arcs = donutArcs(
      [{ key: 'big', value: 1000 }, { key: 'tiny', value: 0.001 }, { key: 'b', value: 1000 }],
      { ...size, gap: 2 },
    );
    expect(arcs.map((arc) => arc.key)).toEqual(['big', 'b']);
  });

  it('answers nothing for an empty total', () => {
    expect(donutArcs([{ key: 'a', value: 0 }], { ...size, gap: 2 })).toEqual([]);
  });
});
```

- [x] **Step 2: Run them and see them fail**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/donut.test.ts`
Expected: FAIL — module not found.

- [x] **Step 3: Write the geometry**

```ts
// packages/ui/src/charts/donut.ts

export interface DonutArc {
  key: string;
  /** Radians, 0 at the top, clockwise. */
  start: number;
  end: number;
  /** An SVG path of the annular sector; draw it with `fill-rule="evenodd"` (the full ring needs it). */
  path: string;
  /** Where a tooltip anchors: the middle of the arc, on the mid radius. */
  anchor: { x: number; y: number };
}

const TAU = Math.PI * 2;
const round = (value: number) => Math.round(value * 100) / 100;

function point(cx: number, cy: number, radius: number, angle: number): string {
  return `${round(cx + radius * Math.sin(angle))},${round(cy - radius * Math.cos(angle))}`;
}

function sector(cx: number, cy: number, outer: number, inner: number, start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0;
  return [
    `M${point(cx, cy, outer, start)}`,
    `A${outer},${outer} 0 ${large} 1 ${point(cx, cy, outer, end)}`,
    `L${point(cx, cy, inner, end)}`,
    `A${inner},${inner} 0 ${large} 0 ${point(cx, cy, inner, start)}`,
    'Z',
  ].join(' ');
}

function ring(cx: number, cy: number, outer: number, inner: number): string {
  const half = (radius: number, sweep: 0 | 1) =>
    `M${point(cx, cy, radius, 0)} A${radius},${radius} 0 1 ${sweep} ${point(cx, cy, radius, Math.PI)} A${radius},${radius} 0 1 ${sweep} ${point(cx, cy, radius, 0)} Z`;
  return `${half(outer, 1)} ${half(inner, 0)}`;
}

/**
 * «Dove sono andati» (docs/redesign.md 2.7): the slices in the order given (the caller passes the folded
 * categories, «Altre» last), from the top, clockwise, with a `gap`-pixel surface gap between slices on the mid
 * radius (`dataviz`: 2 px).
 */
export function donutArcs(
  items: readonly { key: string; value: number }[],
  { cx, cy, outer, inner, gap }: { cx: number; cy: number; outer: number; inner: number; gap: number },
): DonutArc[] {
  const live = items.filter((item) => item.value > 0);
  const total = live.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) return [];
  const mid = (outer + inner) / 2;
  const anchorAt = (angle: number) => {
    const [x = '0', y = '0'] = point(cx, cy, mid, angle).split(',');
    return { x: Number(x), y: Number(y) };
  };
  const first = live[0];
  if (live.length === 1 && first !== undefined) {
    return [{ key: first.key, start: 0, end: TAU, path: ring(cx, cy, outer, inner), anchor: anchorAt(Math.PI) }];
  }
  const half = gap / mid / 2;
  const arcs: DonutArc[] = [];
  let at = 0;
  for (const item of live) {
    const sweep = (item.value / total) * TAU;
    const start = at + half;
    const end = at + sweep - half;
    at += sweep;
    if (end <= start) continue;
    arcs.push({ key: item.key, start, end, path: sector(cx, cy, outer, inner, start, end), anchor: anchorAt((start + end) / 2) });
  }
  return arcs;
}
```

Check the first test against the gap: with `gap: 0`, `half` is 0 and the arcs touch. The second test expects the
space between two arcs to be `gap / mid`: `half` at the end of one plus `half` at the start of the next.

- [x] **Step 4: Pass and commit**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/donut.test.ts`
Expected: PASS, 5 tests.

```bash
git add packages/ui/src/charts/donut.ts packages/ui/src/charts/donut.test.ts
git commit -m "feat(ui): donut arcs with 2 px gaps"
```

---

### Task 6: `sankeyLayout`

**Files:**
- Create: `packages/ui/src/charts/sankey.test.ts`
- Create: `packages/ui/src/charts/sankey.ts`

- [x] **Step 1: Write the failing tests**

```ts
// packages/ui/src/charts/sankey.test.ts
import { describe, expect, it } from 'vitest';
import { sankeyLayout } from './sankey';

// Entrate 2310 → Fisse 728 / Variabili 839 / Restano 743 → Casa 650, Trasporti 78 (from Fisse), Spesa 839 (Variabili).
const nodes = [
  { id: 'in', column: 0 as const, value: 2310 },
  { id: 'fixed', column: 1 as const, value: 728 },
  { id: 'var', column: 1 as const, value: 839 },
  { id: 'left', column: 1 as const, value: 743 },
  { id: 'casa', column: 2 as const, value: 650 },
  { id: 'trasporti', column: 2 as const, value: 78 },
  { id: 'spesa', column: 2 as const, value: 839 },
];
const links = [
  { source: 'in', target: 'fixed', value: 728 },
  { source: 'in', target: 'var', value: 839 },
  { source: 'in', target: 'left', value: 743 },
  { source: 'fixed', target: 'casa', value: 650 },
  { source: 'fixed', target: 'trasporti', value: 78 },
  { source: 'var', target: 'spesa', value: 839 },
];

describe('sankeyLayout', () => {
  const layout = sankeyLayout({ nodes, links, width: 600, height: 300, nodeWidth: 6, nodeGap: 8 });
  const node = (id: string) => layout.nodes.find((entry) => entry.id === id);

  it('uses one scale for every column, so the same value has the same height', () => {
    expect(node('var')?.height).toBeCloseTo(node('spesa')?.height ?? -1);
    const middle = ['fixed', 'var', 'left'].reduce((sum, id) => sum + (node(id)?.height ?? 0), 0);
    expect(middle).toBeCloseTo(node('in')?.height ?? -1);
  });

  it('puts the three columns at the left edge, the middle and the right edge', () => {
    expect(node('in')?.x).toBe(0);
    expect(node('fixed')?.x).toBeCloseTo(297);
    expect(node('casa')?.x).toBe(594);
  });

  it('stacks the nodes of a column without overlap, with the gap between them', () => {
    const fixed = node('fixed');
    const variable = node('var');
    expect((variable?.y ?? 0) - ((fixed?.y ?? 0) + (fixed?.height ?? 0))).toBeCloseTo(8);
    for (const entry of layout.nodes) expect(entry.y + entry.height).toBeLessThanOrEqual(300.0001);
  });

  it('gives every ribbon the thickness of its value at both ends', () => {
    const ribbon = layout.links.find((link) => link.source === 'fixed' && link.target === 'casa');
    expect((ribbon?.sourceY1 ?? 0) - (ribbon?.sourceY0 ?? 0)).toBeCloseTo(node('casa')?.height ?? -1);
    expect(ribbon?.path.startsWith('M')).toBe(true);
  });

  it('drops a node or a link worth nothing', () => {
    const empty = sankeyLayout({
      nodes: [...nodes, { id: 'none', column: 2, value: 0 }],
      links: [...links, { source: 'var', target: 'none', value: 0 }],
      width: 600,
      height: 300,
      nodeWidth: 6,
      nodeGap: 8,
    });
    expect(empty.nodes.some((entry) => entry.id === 'none')).toBe(false);
    expect(empty.links.some((link) => link.target === 'none')).toBe(false);
  });
});
```

- [x] **Step 2: Run them and see them fail**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/sankey.test.ts`
Expected: FAIL — module not found.

- [x] **Step 3: Write the layout**

```ts
// packages/ui/src/charts/sankey.ts

export interface SankeyNodeInput {
  id: string;
  column: 0 | 1 | 2;
  value: number;
}

export interface SankeyLinkInput {
  source: string;
  target: string;
  value: number;
}

export interface SankeyNode extends SankeyNodeInput {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SankeyLink extends SankeyLinkInput {
  /** The ribbon's ends on its source and on its target: the label and tooltip read them. */
  sourceY0: number;
  sourceY1: number;
  targetY0: number;
  targetY1: number;
  /** A filled ribbon: two cubic curves and the two node edges. */
  path: string;
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * «Dove vanno i soldi» (docs/redesign.md 2.7): three columns — Entrate, then Fisse / Variabili / Restano, then
 * the categories. Every column uses the same scale (the tallest column, gaps included, fills `height`), nodes
 * stack in the order given with `nodeGap` between them, and each link is a filled ribbon as thick as its value.
 * The ribbons leave a source in the order of their targets and reach a target in the order of their sources,
 * so they never cross at a node.
 */
export function sankeyLayout({
  nodes,
  links,
  width,
  height,
  nodeWidth = 6,
  nodeGap = 8,
}: {
  nodes: readonly SankeyNodeInput[];
  links: readonly SankeyLinkInput[];
  width: number;
  height: number;
  nodeWidth?: number;
  nodeGap?: number;
}): { nodes: SankeyNode[]; links: SankeyLink[] } {
  const live = nodes.filter((node) => node.value > 0);
  const ids = new Set(live.map((node) => node.id));
  const liveLinks = links.filter((link) => link.value > 0 && ids.has(link.source) && ids.has(link.target));

  const columns = [0, 1, 2].map((column) => live.filter((node) => node.column === column));
  const scale = Math.min(
    ...columns
      .filter((column) => column.length > 0)
      .map((column) => {
        const total = column.reduce((sum, node) => sum + node.value, 0);
        return (height - nodeGap * (column.length - 1)) / total;
      }),
  );
  const xOf = [0, (width - nodeWidth) / 2, width - nodeWidth];

  const placed = new Map<string, SankeyNode>();
  for (const column of columns) {
    let y = 0;
    for (const node of column) {
      const h = node.value * scale;
      placed.set(node.id, { ...node, x: xOf[node.column] ?? 0, y, width: nodeWidth, height: h });
      y += h + nodeGap;
    }
  }

  const position = (id: string) => placed.get(id)?.y ?? 0;
  const outOffset = new Map<string, number>();
  const inOffset = new Map<string, number>();
  const ordered = [...liveLinks].sort(
    (a, b) => position(a.source) - position(b.source) || position(a.target) - position(b.target),
  );
  const result: SankeyLink[] = [];
  for (const link of ordered) {
    const source = placed.get(link.source);
    const target = placed.get(link.target);
    if (source === undefined || target === undefined) continue;
    const thickness = link.value * scale;
    const sourceY0 = source.y + (outOffset.get(source.id) ?? 0);
    const targetY0 = target.y + (inOffset.get(target.id) ?? 0);
    outOffset.set(source.id, (outOffset.get(source.id) ?? 0) + thickness);
    inOffset.set(target.id, (inOffset.get(target.id) ?? 0) + thickness);
    const x0 = source.x + source.width;
    const x1 = target.x;
    const mx = (x0 + x1) / 2;
    const sourceY1 = sourceY0 + thickness;
    const targetY1 = targetY0 + thickness;
    const path = [
      `M${round(x0)},${round(sourceY0)}`,
      `C${round(mx)},${round(sourceY0)} ${round(mx)},${round(targetY0)} ${round(x1)},${round(targetY0)}`,
      `L${round(x1)},${round(targetY1)}`,
      `C${round(mx)},${round(targetY1)} ${round(mx)},${round(sourceY1)} ${round(x0)},${round(sourceY1)}`,
      'Z',
    ].join(' ');
    result.push({ ...link, sourceY0, sourceY1, targetY0, targetY1, path });
  }
  return { nodes: [...placed.values()], links: result };
}
```

The incoming offsets of a target follow the order of `ordered`, which sorts by the source's position first: the
ribbons reach a target in the order of their sources, as the doc comment says.

- [x] **Step 4: Pass and commit**

Run: `rtk proxy pnpm --filter @saldo/ui exec vitest run src/charts/sankey.test.ts`
Expected: PASS, 5 tests.

```bash
git add packages/ui/src/charts/sankey.ts packages/ui/src/charts/sankey.test.ts
git commit -m "feat(ui): three-column Sankey layout with filled ribbons"
```

---

### Task 7: Export, palette check, gates

**Files:**
- Modify: `packages/ui/src/charts/index.ts`
- Modify: `docs/redesign.md`

- [x] **Step 1: Export the new files**

Add to `packages/ui/src/charts/index.ts`:

```ts
export * from './dailyStack';
export * from './donut';
export * from './fold';
export * from './heatGrid';
export * from './periodBars';
export * from './sankey';
```

Make sure `packages/ui/src/index.ts` already re-exports `./charts` (it does for the existing charts). If a name
clashes with an existing export (for example `MAX_CATEGORIES`), rename the new one and note it here.

- [x] **Step 2: Check the category palette with the `dataviz` validator**

The redesign keeps the colours (docs/redesign.md §0.2), so this step checks and records; it changes nothing.
Read `categoryColors` in `packages/ui/src/tokens.ts` (light and dark values) and the chart surfaces (`card` of each
palette). Find the validator of the `dataviz` skill (`scripts/validate_palette.js` in the skill's base directory;
load the skill to see the path) and run it for the first six category colours in the order the default
categories use them, `--mode light` with the light `card` and `--mode dark` with the dark `card`. Write the result
(pass, or which pairs fail which check) as a short note in this plan under this step. Phase 3.3 uses it: a pair
that fails the CVD check needs a direct label or the texture there.

> **Result (run 2026-11-20).** `categoryColors` has one list for both themes. The first six are `#C57B4E`,
> `#B4894A`, `#8F9152`, `#63926F`, `#4F8D8B`, `#5A82A6` (the default categories use `colorIndex` 0 to 5). Surfaces:
> light `card` `#FFFFFF`, dark `card` `#121212`. Light and dark give the same result:
> - Lightness band: PASS.
> - Contrast against the surface: PASS (all six at 3:1 or more).
> - Chroma floor: FAIL for `#B4894A` (0.096), `#8F9152` (0.085), `#63926F` (0.074), `#4F8D8B` (0.064) and
>   `#5A82A6` (0.071). The floor is 0.10.
> - CVD separation: FAIL. Worst adjacent pair `#B4894A` and `#C57B4E`: ΔE 0.6 (deutan), tritan 1.9.
> - Normal-vision floor: FAIL. The same pair: ΔE 4.6, the floor is 15.
>
> No colour changed (docs/redesign.md §0.2). Phase 3.3: the muted palette does not separate by colour alone.
> Use a direct label, the legend and the 2 px gaps on every chart. Orange and gold (indexes 0 and 1) need a
> label or the texture.

- [x] **Step 3: Run every gate and read the output**

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` lines; typecheck clean except the known mobile `app/profile.tsx` error; no failed tests.

- [x] **Step 4: Note the progress of 2.7 and commit**

In `docs/redesign.md`, leave 2.7 unticked and add under it: «(Geometry done: `packages/ui/src/charts/` —
`periodBars`, `dailyStack`, `heatGrid`, `sankey`, `donut`, `fold`; sparkline and line exist. Renderers: plans 2C-2
web, 2C-3 Expo.)»

```bash
git add packages/ui/src/charts/index.ts docs/redesign.md docs/superpowers/plans/2026-11-20-redesign-2c1-chart-geometry.md
git commit -m "docs: the chart geometry of redesign v2 is done"
```
