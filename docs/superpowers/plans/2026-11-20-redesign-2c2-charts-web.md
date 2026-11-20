# Redesign v2 — 2C-2 web charts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draw the redesign v2 charts on the web (docs/redesign.md 2.7) in SVG, from the geometry of 2C-1, with a
legend, a hover tooltip, keyboard focus and a table view.

**Architecture:** One client component per chart in `apps/web/src/ui/charts/`, plus three shared pieces
(`ChartTooltip`, `ChartLegend`, `ChartTable`) and one CSS module. Every chart takes numbers, a `format` function
for money, a colour per series (a CSS value, from the category's `colorIndex`: `var(--category-N)`), and the
strings. The SVG uses a fixed `viewBox` and `width: 100%`, so positions in viewBox units turn into percentages
for the tooltip. No chart reads data or knows a page.

**Tech Stack:** React 19 client components, SVG, CSS modules, `@saldo/ui/charts`.

**Branch:** `redesign/2-components`.

**Load the `dataviz` skill before Task 1** and follow its mark specs: thin marks, 4 px rounded data-ends on the
baseline-anchored bars, 2 px lines, a 2 px surface gap between fills, recessive grid and axes, text in text
tokens (never the series colour), a legend for two or more series, a crosshair or per-mark tooltip on hover, a
table view.

**Decisions made while writing this plan:**

- Colours: categories use `var(--category-N)`; the «Altre» series uses `var(--color-segment-other)` (check the
  real name of the palette's `segmentOther` variable). Ink bars use `var(--color-text)`. Income is
  `var(--color-positive)`. The mockup draws «above the usual» in orange, but Saldo's palette has no orange status
  colour and the redesign keeps the palette (§0.2): «above» uses `var(--color-accent)` (the strong neutral, as
  negative amounts today) and «below» uses `var(--color-positive)`.
- The 2C-1 validator note: the muted category palette does not separate adjacent hues by colour alone. Every
  chart here therefore names its series in text (legend, direct labels, tooltip, table); the 2 px gaps separate
  touching fills.
- Hit targets are larger than the marks: a full-height transparent rect per column, the whole ribbon, the whole
  slice. Each hit target is focusable (`tabIndex={0}`) and shows the same tooltip on focus.
- On a touch screen (the mobile browser) a tap shows the tooltip of that mark; a tap elsewhere hides it
  (docs/redesign.md §0.2: no tooltips on the phone, a tap opens what a tooltip shows).
- No unit tests: the geometry is tested in 2C-1, and these are components (AGENTS.md «Tests»). Task 9 checks them
  on the preview page.

---

## File structure

| Path | Responsibility |
| --- | --- |
| `apps/web/src/ui/charts/chartsV2.module.css` | Shared styles of the v2 charts. |
| `apps/web/src/ui/charts/ChartTooltip.tsx` | The tooltip, and `useChartHover`. |
| `apps/web/src/ui/charts/ChartLegend.tsx` | Swatch + label rows. |
| `apps/web/src/ui/charts/ChartTable.tsx` | The visually hidden table view. |
| `apps/web/src/ui/charts/PeriodsChart.tsx` | «Periodi». |
| `apps/web/src/ui/charts/DailyBarsChart.tsx` | «Giorno per giorno» (desktop). |
| `apps/web/src/ui/charts/HeatCalendar.tsx` | «Giorno per giorno» (mobile browser). |
| `apps/web/src/ui/charts/SankeyChart.tsx` | «Dove vanno i soldi». |
| `apps/web/src/ui/charts/DonutChart.tsx` | «Dove sono andati», donut + list. |
| `apps/web/src/ui/charts/DeltaBars.tsx` | «Rispetto al solito». |
| `apps/web/src/ui/charts/TagBars.tsx` | «Per tag». |
| `apps/web/app/dev/components/ChartsPreview.tsx` | Preview with sample data. |

---

### Task 1: Shared pieces

**Files:**
- Create: `apps/web/src/ui/charts/chartsV2.module.css`
- Create: `apps/web/src/ui/charts/ChartTooltip.tsx`
- Create: `apps/web/src/ui/charts/ChartLegend.tsx`
- Create: `apps/web/src/ui/charts/ChartTable.tsx`

- [x] **Step 1: Write the styles**

```css
/* apps/web/src/ui/charts/chartsV2.module.css — redesign v2 charts (docs/redesign.md 2.7), `statistiche.html`. */
.chart {
  position: relative;
}

.svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.axisText {
  fill: var(--color-text-faint);
  font-size: var(--font-size-caption);
  font-variant-numeric: tabular-nums;
}

.axisStrong {
  fill: var(--color-text);
  font-weight: var(--font-weight-semibold);
}

.grid {
  stroke: var(--color-border);
  stroke-width: 1;
}

.usual {
  stroke: var(--color-text-muted);
  stroke-width: 1.5;
  stroke-dasharray: 4 4;
}

.hit {
  fill: transparent;
  cursor: pointer;
  outline: none;
}

.hit:focus-visible {
  stroke: var(--color-text);
  stroke-width: 1.5;
}

.band {
  fill: var(--color-raised);
}

.label {
  fill: var(--color-text);
  font-size: var(--font-size-caption);
}

.labelMuted {
  fill: var(--color-text-muted);
  font-size: var(--font-size-caption);
}

/* ── Tooltip ───────────────────────────────────────────────────────────── */
.tooltip {
  position: absolute;
  z-index: 5;
  min-width: 140px;
  padding: 8px 10px;
  border-radius: var(--radius-icon-box);
  background: var(--color-text);
  color: var(--color-bg);
  font-size: var(--font-size-figure-note);
  pointer-events: none;
  translate: -50% calc(-100% - 10px);
  white-space: nowrap;
}

.tooltipTitle {
  margin-bottom: 4px;
  font-weight: var(--font-weight-semibold);
}

.tooltipRow {
  display: flex;
  align-items: center;
  gap: 8px;
  font-variant-numeric: tabular-nums;
}

.tooltipRow b {
  margin-left: auto;
  padding-left: 12px;
  font-weight: var(--font-weight-medium);
}

.swatch {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: var(--series-colour);
}

/* ── Legend ────────────────────────────────────────────────────────────── */
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: var(--font-size-figure-note);
  color: var(--color-text-muted);
}

.legendItem {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* ── Rows (donut list, deltas, tags) ───────────────────────────────────── */
.rows {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: grid;
  grid-template-columns: 8px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 27px;
  border-radius: var(--radius-icon-box);
  font-size: var(--font-size-choice);
  text-align: left;
}

button.row {
  padding: 0 4px;
}

@media (hover: hover) and (pointer: fine) {
  button.row:hover {
    background: var(--color-raised);
  }
}

.row[aria-pressed='true'] {
  background: var(--color-raised);
}

.rowMuted {
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.rowValue {
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
}

.above {
  color: var(--color-accent);
}

.below {
  color: var(--color-positive);
}

.track {
  height: 4px;
  border-radius: 2px;
  background: var(--color-raised);
}

.fill {
  height: 100%;
  border-radius: 2px;
  background: var(--color-text-muted);
}
```

Before you save: the CSS guard test in `apps/web/src/styles/` rejects raw radii like `2px` and `1px` (2B-2 hit
it). Replace each raw radius with the nearest radius token or a token you add to `packages/ui/src/tokens.ts`
(`radii.chartMark: 2` then `--radius-chart-mark`) — add the token in this task and note it. Check the names
`--color-raised`, `--color-accent`, `--color-positive`, `--color-text-faint`, `--font-size-caption`,
`--font-size-figure-note`, `--font-size-choice`. Run `rtk proxy pnpm --filter web exec vitest run src/ui src/styles`.

- [x] **Step 2: Write `ChartTooltip` and `useChartHover`**

```tsx
// apps/web/src/ui/charts/ChartTooltip.tsx
'use client';

import { type CSSProperties, type ReactNode, useCallback, useState } from 'react';
import styles from './chartsV2.module.css';

export interface TooltipRow {
  label: string;
  value: string;
  /** A swatch before the label: the series colour. Text stays in text tokens. */
  colour?: string;
}

export interface HoverTarget {
  key: string;
  /** Anchor in viewBox units. */
  x: number;
  y: number;
}

/**
 * The hover/focus/tap state of a chart: one mark at a time. `bind(target)` gives a hit element the handlers that
 * show the tooltip on hover, on focus, and on a tap (a touch screen has no hover).
 */
export function useChartHover() {
  const [active, setActive] = useState<HoverTarget | null>(null);
  const bind = useCallback(
    (target: HoverTarget) => ({
      onPointerEnter: () => setActive(target),
      onPointerLeave: (event: { pointerType: string }) => {
        if (event.pointerType === 'mouse') setActive(null);
      },
      onFocus: () => setActive(target),
      onBlur: () => setActive(null),
      onClick: () => setActive(target),
      tabIndex: 0,
    }),
    [],
  );
  return { active, bind, clear: () => setActive(null) };
}

/** The tooltip over a chart whose SVG has `viewBox="0 0 {width} {height}"` and fills its container's width. */
export function ChartTooltip({
  target,
  width,
  height,
  title,
  rows,
}: {
  target: HoverTarget | null;
  width: number;
  height: number;
  title: string;
  rows: readonly TooltipRow[];
}): ReactNode {
  if (target === null) return null;
  return (
    <div
      className={styles.tooltip}
      role="status"
      style={{ left: `${(target.x / width) * 100}%`, top: `${(target.y / height) * 100}%` }}
    >
      <div className={styles.tooltipTitle}>{title}</div>
      {rows.map((row) => (
        <div key={row.label} className={styles.tooltipRow}>
          {row.colour === undefined ? null : (
            <span className={styles.swatch} style={{ '--series-colour': row.colour } as CSSProperties} />
          )}
          {row.label}
          <b>{row.value}</b>
        </div>
      ))}
    </div>
  );
}
```

- [x] **Step 3: Write `ChartLegend` and `ChartTable`**

```tsx
// apps/web/src/ui/charts/ChartLegend.tsx
import type { CSSProperties, ReactNode } from 'react';
import styles from './chartsV2.module.css';

export interface LegendItem {
  key: string;
  label: string;
  colour: string;
  /** A different mark than the square swatch: the income tick, the dashed usual line, the forecast box. */
  mark?: ReactNode;
}

/** The legend of a chart with two or more series (`dataviz`): a swatch and the name, in text tokens. */
export function ChartLegend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className={styles.legend} aria-hidden="true">
      {items.map((item) => (
        <li key={item.key} className={styles.legendItem}>
          {item.mark ?? <span className={styles.swatch} style={{ '--series-colour': item.colour } as CSSProperties} />}
          {item.label}
        </li>
      ))}
    </ul>
  );
}
```

```tsx
// apps/web/src/ui/charts/ChartTable.tsx
import { VisuallyHidden } from '../VisuallyHidden';

/**
 * The table view of a chart (`dataviz`): the same numbers for a screen reader. It is hidden on screen; the chart's
 * SVG is `aria-hidden`, and its hit targets carry their own labels for keyboard users.
 */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
}) {
  return (
    <VisuallyHidden>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join('|')}>
              {row.map((cell, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the columns of one row are fixed
                <td key={index}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </VisuallyHidden>
  );
}
```

Before you save, check how `apps/web/src/ui/VisuallyHidden.tsx` is used (its props, whether it renders a `span`
that cannot hold a `table`). If it cannot hold a table, use its CSS module class on a `div` instead.

- [x] **Step 4: Typecheck, lint, test, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui src/styles`
Expected: clean.

```bash
git add apps/web/src/ui/charts packages/ui/src/tokens.ts
git commit -m "feat(web): tooltip, legend and table view of the redesign v2 charts"
```

---

> Note: added the token `radii.chartMark` (2 px, `--radius-chart-mark`); `ChartTable` uses a `div` with `.tableView` in `chartsV2.module.css` because `VisuallyHidden` renders a `span`, which cannot hold a table. Variable names checked: `--color-segment-other`, `--color-heatmap-N`, `--font-size-figure-note`, `--font-size-choice`, `--font-size-caption`, `--color-raised`, `--color-accent`, `--color-positive`, `--color-text-faint` all exist.


### Task 2: `PeriodsChart`

**Files:**
- Create: `apps/web/src/ui/charts/PeriodsChart.tsx`

- [x] **Step 1: Write the chart**

```tsx
// apps/web/src/ui/charts/PeriodsChart.tsx
'use client';

import { type PeriodBarInput, periodBarsGeometry } from '@saldo/ui';
import { ChartLegend } from './ChartLegend';
import { ChartTable } from './ChartTable';
import { ChartTooltip, useChartHover } from './ChartTooltip';
import styles from './chartsV2.module.css';

const W = 680;
const H = 150;
const PLOT_TOP = 20;
const PLOT_H = 110;
const LEFT = 44;

export interface PeriodsChartPeriod extends PeriodBarInput {
  label: string;
  current: boolean;
}

export interface PeriodsChartStrings {
  title: string;
  spent: string;
  income: string;
  usual: string;
  forecast: string;
  /** «2058 € a fine». */
  forecastLabel: (formatted: string) => string;
  range: string;
}

/**
 * «Periodi» (docs/redesign.md 2.7): ink bars of what each period spent (or what was left), the green income tick,
 * the dashed usual line, and for the current and future periods a dashed forecast box with its min–max whisker.
 * The current period sits on a light band. One scale for everything.
 */
export function PeriodsChart({
  periods,
  usual,
  format,
  strings,
}: {
  periods: readonly PeriodsChartPeriod[];
  usual: number | null;
  format: (minor: number) => string;
  strings: PeriodsChartStrings;
}) {
  const geometry = periodBarsGeometry({ periods, usual, width: W - LEFT, height: PLOT_H });
  const { active, bind } = useChartHover();
  const y = (value: number) => PLOT_TOP + value;
  const activePeriod = periods.find((period) => period.key === active?.key);
  const current = geometry.columns.find((_, index) => periods[index]?.current === true);

  return (
    <div className={styles.chart}>
      <ChartLegend
        items={[
          { key: 'spent', label: strings.spent, colour: 'var(--color-text)' },
          { key: 'income', label: strings.income, colour: 'var(--color-positive)' },
          { key: 'usual', label: strings.usual, colour: 'var(--color-text-muted)' },
          { key: 'forecast', label: strings.forecast, colour: 'var(--color-raised)' },
        ]}
      />
      <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <g transform={`translate(${LEFT} 0)`}>
          {current === undefined ? null : (
            <rect className={styles.band} x={current.center - current.width * 0.75} y={0} width={current.width * 1.5} height={H} rx={8} />
          )}
          <line className={styles.grid} x1={0} x2={W - LEFT} y1={y(geometry.tick.y)} y2={y(geometry.tick.y)} />
          <line className={styles.grid} x1={0} x2={W - LEFT} y1={y(PLOT_H)} y2={y(PLOT_H)} />
          {geometry.usualY === null ? null : (
            <line className={styles.usual} x1={0} x2={W - LEFT} y1={y(geometry.usualY)} y2={y(geometry.usualY)} />
          )}
          {geometry.columns.map((column, index) => {
            const period = periods[index];
            if (period === undefined) return null;
            return (
              <g key={column.key}>
                {column.forecast === null ? null : (
                  <>
                    <rect
                      x={column.x}
                      y={y(column.forecast.y)}
                      width={column.width}
                      height={column.forecast.height}
                      rx={4}
                      fill="var(--color-raised)"
                      stroke="var(--color-text-muted)"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={column.center}
                      x2={column.center}
                      y1={y(column.forecast.highY)}
                      y2={y(column.forecast.lowY)}
                      stroke="var(--color-text-muted)"
                      strokeWidth={1.5}
                    />
                  </>
                )}
                {column.bar === null || column.bar.height <= 0 ? null : (
                  <path
                    d={roundedTop(column.x, y(column.bar.y), column.width, column.bar.height, 4)}
                    fill="var(--color-text)"
                  />
                )}
                {column.tickY === null ? null : (
                  <line
                    x1={column.x - 4}
                    x2={column.x + column.width + 4}
                    y1={y(column.tickY)}
                    y2={y(column.tickY)}
                    stroke="var(--color-positive)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeDasharray={period.current || column.bar === null ? '4 3' : undefined}
                  />
                )}
                <text
                  className={`${styles.axisText} ${period.current ? styles.axisStrong : ''}`}
                  x={column.center}
                  y={H - 4}
                  textAnchor="middle"
                >
                  {period.label}
                </text>
                <rect
                  className={styles.hit}
                  x={column.center - (W - LEFT) / periods.length / 2}
                  y={0}
                  width={(W - LEFT) / periods.length}
                  height={H}
                  aria-label={period.label}
                  {...bind({ key: column.key, x: LEFT + column.center, y: y(column.bar?.y ?? column.forecast?.y ?? PLOT_H) })}
                />
              </g>
            );
          })}
        </g>
        <text className={styles.axisText} x={LEFT - 6} y={y(geometry.tick.y) + 4} textAnchor="end">
          {format(geometry.tick.value)}
        </text>
        <text className={styles.axisText} x={LEFT - 6} y={y(PLOT_H) + 4} textAnchor="end">
          {format(0)}
        </text>
      </svg>
      <ChartTooltip
        target={active}
        width={W}
        height={H}
        title={activePeriod?.label ?? ''}
        rows={
          activePeriod === undefined
            ? []
            : [
                ...(activePeriod.value === null ? [] : [{ label: strings.spent, value: format(activePeriod.value) }]),
                ...(activePeriod.tick === null ? [] : [{ label: strings.income, value: format(activePeriod.tick) }]),
                ...(activePeriod.forecast === null
                  ? []
                  : [
                      { label: strings.forecast, value: format(activePeriod.forecast.value) },
                      {
                        label: strings.range,
                        value: `${format(activePeriod.forecast.low)} – ${format(activePeriod.forecast.high)}`,
                      },
                    ]),
              ]
        }
      />
      <ChartTable
        caption={strings.title}
        columns={['', strings.spent, strings.income, strings.forecast]}
        rows={periods.map((period) => [
          period.label,
          period.value === null ? '' : format(period.value),
          period.tick === null ? '' : format(period.tick),
          period.forecast === null ? '' : format(period.forecast.value),
        ])}
      />
    </div>
  );
}

/** A bar with rounded top corners and a square base on the baseline (`dataviz`: rounded data-ends). */
export function roundedTop(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.min(radius, width / 2, height);
  return `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
}
```

Notes for this step:
- `periodBarsGeometry` returns `y` values inside a plot of height `PLOT_H` from 0; the chart shifts them down by
  `PLOT_TOP` with `y()`. Read the geometry's fields (`bar.y`, `tickY`, `forecast.y`, `lowY`, `highY`, `tick.y`,
  `usualY`) and make sure every one goes through `y()` exactly once.
- `forecastLabel` («2058 € a fine») is drawn above the current period's forecast box: add a `<text>` there with
  `strings.forecastLabel(format(forecast.value))`, class `labelStrong`-like (text tokens).
- The segmented control «Uscite / Restano» belongs to the page (it changes the data): it is not in the chart.

- [x] **Step 2: Typecheck, lint, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui src/styles`

```bash
git add apps/web/src/ui/charts/PeriodsChart.tsx
git commit -m "feat(web): the periods chart with income tick, usual line and forecast"
```

---

> Note: added the `forecastLabel` text above the current period's whisker and a `.labelStrong` class in `chartsV2.module.css`. Every geometry y goes through `y()` once.

> Note: the plan's SVG `aria-hidden` and `rect` hit targets failed Biome a11y rules (a focusable element inside `aria-hidden`; a static element with handlers). Now the SVG has a `<title>` (the chart title) and each hit target is a `HitRect` (in `ChartTooltip.tsx`: `role="button"`, `aria-label`, Enter/Space) with one `biome-ignore`. `PeriodsChart` was changed accordingly in the Task 3 commit.


### Task 3: `DailyBarsChart`

**Files:**
- Create: `apps/web/src/ui/charts/DailyBarsChart.tsx`

- [x] **Step 1: Write the chart**

Write a client component with these props:

```ts
export interface DailyBarsDay {
  key: string;            // the LocalDate
  label: string;          // «27 ott», «30», «oggi»: the page decides which days carry a label ('' for none)
  future: boolean;        // after today: no bar, the slot stays
  segments: readonly { key: string; value: number }[]; // bottom to top, legend order
}

export interface DailyBarsSeries { key: string; label: string; colour: string }

props: {
  days: readonly DailyBarsDay[];
  series: readonly DailyBarsSeries[];   // the folded categories, «Altre» last
  format: (minor: number) => string;
  onSelectDay?: (key: string) => void;  // «A tap or click on a day … opens the expenses under the chart» (3.3)
  selectedDay?: string | null;
  strings: { title: string; total: string; hint: string };  // hint: «Clicca un giorno per vedere le spese»
}
```

Draw it with `dailyStackGeometry` (viewBox 680 × 190, plot 140 high, 44 px left axis), following the same
structure as `PeriodsChart` (Task 2): grid line at `niceTick(scaleMax)` labelled with `format`, baseline at 0,
each segment as a rect of its series colour (round only the top segment's top corners with `roundedTop`), the
label under each day that has one (the today label bold), a full-height transparent hit rect per day with
`bind(...)`, and `onClick` that also calls `onSelectDay(day.key)`. A selected day gets the light band behind it.

The cut day (`column.cut`): draw its total above it («689 €», text tokens, bold), and a break across the bar at
70 % of its height: two parallel slanted lines in the surface colour (`var(--color-card)`), 2 px wide, 4 px
apart, so the bar reads as interrupted.

Tooltip: title = the day's label (or the key formatted by the page if empty — add a `title` field to
`DailyBarsDay` for this and use it), rows = each non-zero segment (swatch + series label + amount), then a
«total» row. Legend: the series. Table: one row per day with each series' amount and the total.

Import `dailyStackGeometry` and `niceTick` from `@saldo/ui` and `roundedTop` from `./PeriodsChart`.

- [x] **Step 2: Typecheck, lint, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui src/styles`

```bash
git add apps/web/src/ui/charts/DailyBarsChart.tsx
git commit -m "feat(web): daily bars stacked by category with the outlier cut"
```

---

> Note: added `title` (tooltip title) and `today` fields to `DailyBarsDay`; the `hint` string shows under the chart when `onSelectDay` is set; future days have no hit target.


### Task 4: `HeatCalendar` (mobile browser)

**Files:**
- Create: `apps/web/src/ui/charts/HeatCalendar.tsx`

- [x] **Step 1: Write the calendar**

Props:

```ts
{
  start: LocalDate; end: LocalDate; today: LocalDate;
  totals: Readonly<Record<LocalDate, number>>;           // minor units spent per day
  topCategory: Readonly<Record<LocalDate, string>>;      // the day's largest category colour (CSS value) for its underline
  format: (minor: number) => string;
  onSelectDay?: (date: LocalDate) => void;
  selectedDay?: LocalDate | null;
  strings: { title: string; less: string; more: string; weekdays: readonly string[]; hint: string; dayLabel: (date: LocalDate) => string };
}
```

Render with HTML, not SVG: a 7-column CSS grid of buttons, one per day of `periodWeeks(start, end, 'monday')`
(null slots are empty `span`s). Each day button shows the day number (and the month short name on the first day
of a month, as the mockup «27 ott», «1 nov»), and a 3 px underline in `topCategory` colour at its bottom. Its
background is the heat level from `heatLevels(...)` mapped to `var(--color-heatmap-N)` (check the variable names
of the palette's `heatmap` array). Today has an ink ring (`box-shadow: inset 0 0 0 1.5px var(--color-text)`); a
future day has no fill and a border; the selected day has a 2 px ink ring. Above the grid: the «meno □□□□ più»
scale (the five heat steps). The button's `aria-label` is `dayLabel(date)` + the formatted total. A click calls
`onSelectDay`. No tooltip: the phone has none; the tap selects the day and the page lists its expenses
(docs/redesign.md 3.3).

Add the styles to `chartsV2.module.css` (cell height 40 px, radius `--radius-input`, gap 5 px) and check them
with the CSS guard tests.

- [x] **Step 2: Typecheck, lint, commit**

```bash
git add apps/web/src/ui/charts/HeatCalendar.tsx apps/web/src/ui/charts/chartsV2.module.css
git commit -m "feat(web): the period's calendar heat grid for the mobile browser"
```

---

> Note: added `strings.monthShort(date)` (the month name under the day number) to the props; the grid has no `role="group"` (Biome) and the title is a visually hidden span.


### Task 5: `SankeyChart`

**Files:**
- Create: `apps/web/src/ui/charts/SankeyChart.tsx`

- [x] **Step 1: Write the chart**

Props:

```ts
{
  income: { label: string; value: number };                       // «Entrate»
  middle: readonly { key: 'fixed' | 'variable' | 'left'; label: string; value: number }[]; // Fisse, Variabili, Restano
  categories: readonly { key: string; label: string; value: number; colour: string; from: 'fixed' | 'variable' }[]; // folded, «Altre (n)» last
  format: (minor: number) => string;
  strings: { title: string; share: string }; // share: «46% fisse», computed by the page
}
```

Build `nodes` and `links` for `sankeyLayout` (viewBox 680 × 300, `nodeWidth` 6, `nodeGap` 8; leave 110 px on the
right for the category labels and 90 px on the left for «Entrate», by laying out in an inner width and
translating). Colours: the income node ink (`var(--color-text)`), Fisse and Variabili `var(--color-text-muted)`,
Restano `var(--color-positive)`, category nodes their colour. Ribbons: from income to the middle in
`var(--color-raised)` (Restano's ribbon in the positive colour at 30 % opacity), from the middle to a category in
the category colour at 30 % opacity (use `fillOpacity`, not a new colour). Labels (text tokens): «Entrate
2310 €» left of the first node, the middle labels inside the middle column next to their node, «Casa 650 €»
right of each category node. A hovered ribbon goes to 55 % opacity and shows a tooltip («Fisse → Casa»,
amount); each ribbon path is also a hit target with `bind`. Table: one row per link (from, to, amount).

- [x] **Step 2: Typecheck, lint, commit**

```bash
git add apps/web/src/ui/charts/SankeyChart.tsx
git commit -m "feat(web): the Sankey of where the money goes"
```

---

> Note: added `from`, `to`, `amount` to `strings` (table headers and the tooltip row); `share` shows as a caption under the chart. Refactored `HitRect` in `ChartTooltip.tsx` into `hitProps(handlers, label, onActivate)` so a ribbon `path` is a hit target too.


### Task 6: `DonutChart`

**Files:**
- Create: `apps/web/src/ui/charts/DonutChart.tsx`

- [x] **Step 1: Write the chart**

Props:

```ts
{
  items: readonly { key: string; label: string; value: number; colour: string; note?: string }[]; // folded, «Altre» last; note: «+7 €» under the label on the phone
  total: number;
  format: (minor: number) => string;
  selected: string | null;                 // the category filter of the page
  onSelect: (key: string) => void;         // «clicca per filtrare»
  strings: { title: string; centre: string }; // centre: «uscite»
}
```

A 160 × 160 SVG with `donutArcs(items, { cx: 80, cy: 80, outer: 64, inner: 42, gap: 2 })`, each arc a `path` with
`fillRule="evenodd"` in its colour; when `selected` is set, the other arcs go to 35 % opacity. The centre shows
`format(total)` (headline, semibold) and `strings.centre` (muted). Each arc is a hit target (`bind`) whose click
calls `onSelect`. Under the donut, the list (`.rows`): a `button.row` per item with the swatch, the label (and
`note` under it in small muted text when present), the share in % (rounded, muted) and the amount (bold),
`aria-pressed` when selected, click → `onSelect`. The list is the legend and the table at once: no separate
`ChartTable` here, but give the SVG `aria-hidden`.

- [x] **Step 2: Typecheck, lint, commit**

```bash
git add apps/web/src/ui/charts/DonutChart.tsx
git commit -m "feat(web): the donut with its list of categories"
```

---

> Note: the SVG has a `<title>` (not `aria-hidden`) because its slices are focusable; styles for the donut centre, wrapper and row label/note were added to `chartsV2.module.css`.


### Task 7: `DeltaBars` and `TagBars`

**Files:**
- Create: `apps/web/src/ui/charts/DeltaBars.tsx`
- Create: `apps/web/src/ui/charts/TagBars.tsx`

- [x] **Step 1: Write `DeltaBars` («Rispetto al solito»)**

Props:

```ts
{
  rows: readonly { key: string; label: string; colour: string; delta: number | null; usual: number | null; actual: number }[]; // delta null = «nuova»
  format: (minor: number) => string;     // signed for deltas: the page passes a formatter with a sign
  selected: string | null;
  onSelect: (key: string) => void;
  strings: { title: string; total: (formatted: string) => string; isNew: string; same: string; soFar: string; usualSoFar: string; gap: string };
}
```

A `.rows` list of `button.row`s, each: swatch, label, then a centred track (a 120 px wide flex area with a 1 px
centre line) where the bar grows right (above) in `var(--color-accent)` or left (below) in
`var(--color-positive)`, its length `|delta| / max|delta| × 50 %`, 8 px high with 2 px radius token; then the
signed amount in `.above` / `.below`. A delta under 3 € shows `strings.same` («=») with no bar; a `null` delta
shows `strings.isNew`. Under the list, `strings.total(format(sum))` («In tutto +190 €»). The row shows
its numbers in text, so it needs no tooltip. Give the row an `aria-label` that reads the label, then
`soFar`, `usualSoFar` and `gap` with their values. Click → `onSelect` (filters the charts on that category).

- [x] **Step 2: Write `TagBars` («Per tag»)**

Props: `{ rows: readonly { key: string; label: string; count: string; value: number }[]; format; foot: string }`
(count is «3 voci», foot «26 voci senza tag · 1318 €», both formatted by the page). Each row: `#tag` left, count
muted, amount bold right, and under it a full-width `.track` with a `.fill` of `value / max × 100 %`. Not
clickable.

- [x] **Step 3: Typecheck, lint, commit**

```bash
git add apps/web/src/ui/charts/DeltaBars.tsx apps/web/src/ui/charts/TagBars.tsx apps/web/src/ui/charts/chartsV2.module.css
git commit -m "feat(web): the gap to the usual and the per-tag bars"
```

---

> Note: the "same as usual" threshold is the constant `SAME_BELOW = 300` minor units in `DeltaBars` (3 EUR as the plan says); the row also hides the bar for a new category.


### Task 8: Preview

**Files:**
- Create: `apps/web/app/dev/components/ChartsPreview.tsx`
- Modify: `apps/web/app/dev/components/Preview.tsx`

- [x] **Step 1: Write the preview with the mockup's sample numbers**

Mount every chart with the numbers of `statistiche.html` (Confirmed):
- Periodi: mag 1700, giu 1650, lug 1500, ago 1580, set 1530, ott 1640 (each with income 2310), nov 1567 current
  (income 2310, forecast 2058, range 1900–2300), dic / gen / feb future (forecast ~1600, range ±150); usual 1617.
- Giorno per giorno: 31 days from 27 ott; 27 ott: Casa 650 + Trasporti 39 (the cut day); the other days 0–90 € in
  Spesa, Shopping, Trasporti, Ristoranti, Altre; days after 19 nov are future.
- Sankey: Entrate 2310 → Fisse 728 (Casa 650, Trasporti 78) / Variabili 839 (Spesa 309, Shopping 230, Ristoranti
  143, Tempo libero 18, Altre (2) 23 … adjust so the sums match) / Restano 743.
- Donut: Casa 650, Spesa 309, Shopping 230, Trasporti 166, Ristoranti 143, Utenze 28, Altre 41; total 1567.
- Rispetto al solito: Shopping +149, Ristoranti +47, Tempo libero −26, Salute +8, Spesa +7, Trasporti +6.
- Per tag: #auto 127 (3 voci), #amici 83 (2 voci), #lavoro 39 (1 voce).
- Heat calendar: the same days as «Giorno per giorno».

Amounts here are in minor units (× 100). Use `formatMoney` from `@saldo/i18n/format` with `EUR`, `it`, for
`format`; colours `var(--category-N)` with the N of each category in the default seed (look at
`packages/core/src/seed.ts` for the default categories' `colorIndex`, or use 0–6 if they are not there).
Strings: Italian sample text (a development tool). Mount `<ChartsPreview />` in `Preview.tsx` after the composer.

- [x] **Step 2: Typecheck, lint, commit**

```bash
git add apps/web/app/dev/components
git commit -m "chore(web): the redesign v2 charts on the development preview"
```

---

> Note: Altre in the Sankey is 139 EUR (to make the Variabili sum 839); category colour indexes follow `seed.ts` (Spesa 0, Casa 1, Trasporti 2, Utenze 3, Ristoranti 4, Salute 5, Shopping 7, Tempo libero 8).


### Task 9: Visual check and gates

- [x] **Step 1: Screenshots and checks**

Start the e2e PGlite server and `next dev` (see 2A Task 11 and 2B-2 Task 9). At 1280 light and dark, and 390 light
and dark, screenshot each chart. Compare with `docs/design/redesign-v2/statistiche.html` (open it with Playwright
the same way; the mockup is on disk). Check:

- Bars sit on the baseline with rounded tops; 2 px gaps between stacked segments and donut slices.
- The cut day shows its total and the break; the other days are readable.
- Hover a period, a day, a ribbon, a slice: the tooltip shows the right numbers and stays inside the card.
- Tab moves through the hit targets and shows the same tooltip; Escape is not needed.
- At 390, tapping a mark shows its tooltip; the heat calendar fits the width.
- Dark theme: text in text tokens is readable; the forecast box and the band are visible.
- No text overlaps another text (labels of the Sankey, axis labels).

Fix what is wrong. Put scripts and images in the scratchpad, never in the repository. Stop the servers and make
sure nothing listens on their ports.

> Note (Step 1): screenshots in the scratchpad `charts/` folder (`1280-light-N.png`, `390-dark-N.png`, hover `h-*.png`, tap `t-*.png`). Fixed after looking: ribbons and donut slices were invisible (the `.hit` class has `fill: transparent`, which beat the fill attribute; marks now use `.mark`); axis labels clipped (left margin 44 → 64); the tooltip was placed against the whole chart box, not the SVG (new `.plot` wrapper), and overflowed the card (it now flips below, or pins to the top, and slides in from the sides); the SVG shrank its text at 390 (new `useChartWidth`: the viewBox follows the container); the Sankey labels overlap under 560 px (it scrolls sideways there); the calendar's darkest cells had unreadable text (`data-hot` uses the background colour); tap highlight on touch; duplicate React key on the weekday header; the delta amount wrapped.

- [x] **Step 2: Gates**

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: clean except the known mobile `app/profile.tsx` error.

- [x] **Step 3: Docs and commit**

In `docs/redesign.md`, under 2.7, extend the note: «Web renderers done: `apps/web/src/ui/charts/` (`PeriodsChart`,
`DailyBarsChart`, `HeatCalendar`, `SankeyChart`, `DonutChart`, `DeltaBars`, `TagBars`). Expo: plan 2C-3.»

```bash
git add docs/redesign.md docs/superpowers/plans/2026-11-20-redesign-2c2-charts-web.md apps/web/src/ui/charts apps/web/app/dev
git commit -m "docs: the redesign v2 web charts are done"
```
