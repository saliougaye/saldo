# Redesign v2 — 2C-3 Expo charts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draw the phone's redesign v2 charts (docs/redesign.md 2.7 and 3.3 Expo) with `react-native-svg`, from the
geometry of 2C-1: «Periodi» with horizontal scroll and ‹ ›, the calendar heat grid, the Sankey, and the donut
with its list.

**Architecture:** One component per chart in `apps/mobile/src/components/charts/`. Each takes numbers, a colour
per series (`theme.categoryColor(colorIndex)`), and the strings; formats money with `formatMajor` (whole units, as
the mockup) and the app locale. No tooltips on the phone (docs/redesign.md §0.2): a tap selects a mark, and the
chart shows that mark's numbers in a line under it (or calls `onSelect` so the page lists the expenses).

**Hidden mode** (the phone's «nascondi importi»): every amount reads `MASK`, and the shapes stop telling the
amounts — the geometry receives the value 1 for every item, so bars, slices and ribbons have equal sizes. This is
the rule `cashflowColumns` and `spendHistoryColumns` follow today (`hidden` → a stub).

**Tech Stack:** React Native, `react-native-svg` 15, `@saldo/ui` charts, `@saldo/i18n`.

**Branch:** `redesign/2-components`.

**Out of scope:** «Rispetto al solito» and «Per tag» stay as the phone has them today (`TagSpendCard`,
`CategorySplitRows`); docs/redesign.md 3.3 lists only these four charts for Expo. The sparkline and the 8-month
line exist.

**Verification:** no simulator on this machine. Typecheck, Jest and Biome. Phase 3.3 mounts the charts on the
Statistiche tab and checks them on a device with its Maestro flow.

**Load the `dataviz` and `animate-expo` skills before Task 1.** From `dataviz`: rounded data-ends on bars, 2 px
gaps, text in text tokens, a legend for two or more series, «Altre» never a generated colour, a tap target bigger
than the mark. From `animate-expo`: a selection change is instant (no animation needed); the ‹ › scroll uses
`scrollTo({ animated: true })`, which respects reduced motion through the platform.

---

### Task 1: `PeriodsChart`

**Files:**
- Create: `apps/mobile/src/components/charts/PeriodsChart.tsx`

- [x] **Step 1: Write the chart**

> Note: `roundedTop` moved into `@saldo/ui` (`periodBars.ts`); the web imports it from there. Shared helper `chartText.ts` holds `chartMoney` (whole units plus symbol, mask when hidden) and the SVG font names. `PhonePeriod` extends `PeriodBarInput`.

Props:

```ts
export interface PhonePeriod {
  key: string;
  label: string;                 // «nov»
  current: boolean;
  value: number | null;          // minor units; null for a future period
  tick: number | null;           // income
  forecast: { value: number; low: number; high: number } | null;
}

props: {
  periods: readonly PhonePeriod[];   // oldest first; the current one is shown on open
  usual: number | null;
  currency: CurrencyCode;
  strings: {
    spent: string; income: string; usual: string; forecast: string;
    forecastLabel: (formatted: string) => string;   // «2058 € a fine»
    previous: string; next: string;                  // the ‹ › accessibility labels
    hint: string;                                    // «La tacca verde segna le entrate: …»
  };
}
```

Draw it like the web `PeriodsChart` (`apps/web/src/ui/charts/PeriodsChart.tsx`, read it first): the same marks
(ink bars with rounded tops, the green 2 px income tick — dashed for the current and future periods —, the dashed
usual line, the dashed forecast box with its whisker, the light band behind the current period, the «a fine»
label), the same legend row above (with the tick, dashed-line and dashed-box marks, not squares), and the axis
labels «2000 €» / «0 €» at the left outside the scroll.

Differences on the phone:

- The plot scrolls horizontally inside a `ScrollView horizontal` with fixed slots of 56 px; compute the geometry
  with `width = 56 × periods.length`. On mount, scroll so the current period is in view (`onLayout` +
  `scrollTo({ x, animated: false })`).
- Two round ‹ › buttons (28 px, `theme.radii.pill`, border) on the right of the legend row scroll one screen
  width back or forward (`animated: true`); each is disabled at its end. They have `accessibilityLabel` from the
  strings.
- A tap on a period (a transparent `Pressable` the slot's full height, absolutely positioned over the `Svg`)
  selects it; under the chart a line shows the selected period's label and its numbers («nov · Uscite 1567 € ·
  Entrate 2310 € · Stima 2058 €»). The current period is selected on open. Tapping it again keeps it selected.
- Hidden mode: the geometry gets `value: 1`, `tick: null`, `forecast: null` and `usual: null` for every period
  (equal stubs), the axis labels and the line under read `MASK`.

Use `periodBarsGeometry` and `niceTick` from `@saldo/ui`, `formatMajor` from `@saldo/i18n`,
`useAppLocale`, `useHiddenAmounts`, `MASK`, `useTheme`, `Text`. Build the rounded-top bar path with a local
helper (the same formula as the web `roundedTop`, or import it from `@saldo/ui` if you move it there — moving it
is allowed: put it in `packages/ui/src/charts/periodBars.ts`, export it, and make the web import it too).

- [x] **Step 2: Typecheck, lint, commit**

Run: `rtk proxy pnpm --filter mobile typecheck && rtk proxy pnpm exec biome check apps/mobile/src/components/charts`
Expected: only the known `app/profile.tsx` error; Biome clean.

```bash
git add apps/mobile/src/components/charts
git commit -m "feat(mobile): the periods chart with horizontal scroll and ‹ ›"
```

---

### Task 2: `HeatCalendar`

**Files:**
- Create: `apps/mobile/src/components/charts/HeatCalendar.tsx`

- [x] **Step 1: Write the calendar**

Props:

```ts
{
  start: LocalDate; end: LocalDate; today: LocalDate;
  totals: Readonly<Record<LocalDate, number>>;
  topCategory: Readonly<Record<LocalDate, string>>;    // the day's largest category colour, for the underline
  currency: CurrencyCode;
  selectedDay: LocalDate | null;
  onSelectDay: (date: LocalDate) => void;
  strings: { less: string; more: string; weekdays: readonly string[]; hint: string; monthShort: (date: LocalDate) => string; dayLabel: (date: LocalDate) => string };
}
```

The phone version of the web `HeatCalendar` (read `apps/web/src/ui/charts/HeatCalendar.tsx`): a 7-column grid of
`Pressable` cells from `periodWeeks(start, end, firstWeekday)` (use the app's first weekday, as `Calendar.tsx`
does with `firstWeekdayFor(locale)`), cell height 40, gap 5, radius `theme.radii.input`. The fill is
`theme.palette.heatmap[level]` from `heatLevels`; a 3 px underline in `topCategory`; the day number (with
`monthShort` on the first day of a month); today ringed in ink; a future day without fill and with a border; the
selected day with a 2 px ink ring. Text on the two darkest levels uses the light text colour so it stays
readable (as the web fix did with `data-hot`). Above: «meno □□□□□ più». Under: the hint. Each cell has
`accessibilityRole="button"`, `accessibilityLabel` = `dayLabel(date)` + the formatted total, and
`accessibilityState={{ selected }}`. Hidden mode: every non-zero day takes the middle level, the label's amount
reads `MASK`.

- [x] **Step 2: Typecheck, lint, commit**

```bash
git add apps/mobile/src/components/charts/HeatCalendar.tsx
git commit -m "feat(mobile): the period's calendar heat grid"
```

---

### Task 3: `SankeyChart`

**Files:**
- Create: `apps/mobile/src/components/charts/SankeyChart.tsx`

- [x] **Step 1: Write the chart**

> Note: `strings` is `{ title, share }` only (the web's `from`/`to`/`amount` feed its table view, which the phone has not). The category labels are `Pressable` overlays, not SVG text, so they truncate and tap.

Props: the same as the web `SankeyChart` (read `apps/web/src/ui/charts/SankeyChart.tsx`), with `currency` instead
of `format`, and `onSelectCategory?: (key: string) => void`.

The phone layout (mockup phone frame): the whole card width (measure it with `onLayout`), height 220. The
«Entrate 2310 €» label runs vertically along the left node (a `Text` rotated −90° with
`transform: [{ rotate: '-90deg' }]`, or an SVG `Text` with `rotation`), the middle labels (Fisse / Variabili /
Restano with their amounts, two lines, small) sit just left of the middle nodes, inside the space of the ribbons
from the left, and the category labels sit right of the right nodes in a 96 px column reserved on the right. The
ribbons and nodes use the same colours and opacities as the web. A tap on a category node or its label selects the
category: its ribbons go to 55 % opacity, the others to 15 %, a line under the chart shows «Fisse → Casa · 650 €»,
and `onSelectCategory` is called. Hidden mode: every category and middle value is 1 in the layout, every
amount reads `MASK`.

- [x] **Step 2: Typecheck, lint, commit**

```bash
git add apps/mobile/src/components/charts/SankeyChart.tsx
git commit -m "feat(mobile): the Sankey of where the money goes"
```

---

### Task 4: `DonutChart`

**Files:**
- Create: `apps/mobile/src/components/charts/DonutChart.tsx`
- Create: `apps/mobile/src/components/charts/index.ts`

- [ ] **Step 1: Write the chart**

Props: the same as the web `DonutChart` (read `apps/web/src/ui/charts/DonutChart.tsx`), with `currency` instead of
`format`. The phone version (mockup): a 180 px donut centred (`donutArcs` with outer 88, inner 56, gap 2), the
total and «uscite» in the hole, then the list: per item a `Pressable` row with the 8 px swatch (radius
`theme.radii.chartMark` if 2C-2 added it, else 2), the label and under it the `note` («+7 €», «come al solito»)
in small muted text, the share in % and the amount on the right. A tap on a slice (use the `Path`'s `onPress`) or
on a row calls `onSelect`; the other slices go to 35 % opacity when one is selected. Hidden mode: equal slices,
`MASK` for the total and every amount (the shares stay hidden too: show `MASK`).

- [ ] **Step 2: The index**

```ts
// apps/mobile/src/components/charts/index.ts
export { DonutChart } from './DonutChart';
export { HeatCalendar } from './HeatCalendar';
export { PeriodsChart } from './PeriodsChart';
export { SankeyChart } from './SankeyChart';
```

Export the props types too if the files export them.

- [ ] **Step 3: Typecheck, lint, commit**

```bash
git add apps/mobile/src/components/charts
git commit -m "feat(mobile): the donut with its list of categories"
```

---

### Task 5: Gates and docs

- [ ] **Step 1: Run every gate and read the output**

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` lines; typecheck clean except the known mobile `app/profile.tsx` error; no failed tests (read
the mobile Jest count).

- [ ] **Step 2: Tick 2.7 and commit**

In `docs/redesign.md`, tick 2.7 and extend its note: «Expo: `apps/mobile/src/components/charts/` (`PeriodsChart`,
`HeatCalendar`, `SankeyChart`, `DonutChart`); «Rispetto al solito» and «Per tag» keep today's phone components
until 3.3.»

```bash
git add docs/redesign.md docs/superpowers/plans/2026-11-20-redesign-2c3-charts-expo.md
git commit -m "docs: the redesign v2 charts are done on both platforms"
```
