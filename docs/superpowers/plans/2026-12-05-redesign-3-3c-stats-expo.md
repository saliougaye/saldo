# Redesign v2 — 3.3c Statistics on the phone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Statistics tab of the phone the redesign v2 layout (`docs/redesign.md` 3.3): the figure cards
in a column, «Periodi» with scroll and ‹ ›, the calendar heat grid, the money flow, the donut with its list, the
category filter, and the expense list that opens under a chart.

**Architecture:** The screen reads the rows from SQLite, as today, and calls the rules of `@saldo/core`
(`usualGap`, `periodEnd`, `periodColumns`, `moneyFlow`, `expenseList`, `daySpike`, `periodDays`). It draws them
with the phase 2 phone charts of `apps/mobile/src/components/charts/`, which no screen uses yet. No money rule is
written in the app.

**Tech Stack:** Expo, expo-router, Reanimated, `@saldo/core`, `@saldo/i18n`, `@saldo/ui` tokens, Jest, Maestro,
Astro for the site screen.

**Branch:** `redesign/3-3-stats`. Plan 3.3a must be done first. Do not push.

**Runs in parallel with plan 3.3b (web), in the same checkout.** Change files in `apps/mobile/` and
`apps/site/src/components/phone/` only. Do not change `packages/*`: if a rule or a string is missing, stop and
report it. Commit with a pathspec: `git commit -m "…" -- apps/mobile apps/site/src/components/phone <this plan>`.
Never use `git add -A` or `git commit -a`.

---

## Read first

1. `apps/mobile/app/(tabs)/stats.tsx`: the screen of today. You rewrite it.
2. The Home and the Transactions of 3.1 and 3.2 are the model of a redesign v2 screen on the phone:
   `apps/mobile/app/(tabs)/index.tsx`, `apps/mobile/app/(tabs)/transactions.tsx`,
   `apps/mobile/src/features/home/`, `apps/mobile/src/features/transactions/FilterTokens.tsx`.
3. The phone charts: `apps/mobile/src/components/charts/` (`PeriodsChart`, `HeatCalendar`, `SankeyChart`,
   `DonutChart`, `chartText.ts`).
4. `packages/core/src/statsFigures.ts` and the «Decisions» and «Reused keys» of
   `docs/superpowers/plans/2026-12-05-redesign-3-3a-stats-core-strings.md`.
5. The mockup, if `docs/design/redesign-v2/statistiche.html` is on your machine: the phone frame of the
   `Confirmed` variant. The JS functions `_scelte10` / `scelte` (1472), `kpiCards` (1505–1517), `catBar` (1404),
   `periodsCard` (1432), `calHeat` (1544), `sankey` (1632), `whereCard` (1567), `drillBody` (1488). A later
   «round» replaces a function with the same name: read the last one.
6. The `animate-expo` skill, for the list that opens under a chart and the press feedback.

## Decisions made while writing this plan

- **The phone has no «Rispetto al solito» card and no «Per tag» card** (mockup). The gap of each category shows
  in the list under the donut. The tags stay reachable from Profile → Tag. The user confirms this decision.
- **No tooltip.** A tap opens what a tooltip says on the web.
- **The category filter is a state of the screen.** A tap on a donut row, a money-flow node or a calendar
  legend item sets it; the category bar under the cards clears it.
- **A row of an expense list opens `/transaction/[id]`**, as the other screens do until feature 3.5.
- **The excluded line and the forecast sheet of today go away.** A forecast period shows in «Periodi»; the
  period pill moves to it.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22
(`eval "$(fnm env)" && fnm use 22`). The package name of the app is `mobile`.

---

## File structure

| Path | Change |
| --- | --- |
| `apps/mobile/src/features/stats/useStatsData.ts` | Create: the rows and the core results for one period. |
| `apps/mobile/src/features/stats/FigureCards.tsx` | Create. |
| `apps/mobile/src/features/stats/CategoryBar.tsx` | Create. |
| `apps/mobile/src/features/stats/ExpenseList.tsx` | Create. |
| `apps/mobile/src/features/stats/{PeriodsCard,DailyCard,FlowCard,WhereCard,ForecastCard}.tsx` | Create. |
| `apps/mobile/src/components/charts/*` | Modify: the props that the screen needs (Task 3). |
| `apps/mobile/app/(tabs)/stats.tsx` | Rewrite. |
| `apps/mobile/src/features/stats/{CashflowChart,CategorySplitRows,ForecastSheet,TagSpendCard,StatsSkeleton}.tsx` | Delete or replace when nothing imports them (Task 5). `SpendHistoryChart` and `SplitBar` stay: the category and tag screens use them. |
| `apps/mobile/maestro/stats.yaml` | Create. |
| `apps/mobile/maestro/hidden-amounts.yaml` | Modify: the Statistics part. |
| `apps/site/src/components/phone/screens/Stats.astro` | Modify (AGENTS.md). |

---

### Task 1: The data

**Files:**
- Create: `apps/mobile/src/features/stats/useStatsData.ts`

```ts
// apps/mobile/src/features/stats/useStatsData.ts — the contract
export interface StatsData {
  loaded: boolean;
  /** No row in the period: the empty state. */
  empty: boolean;
  kind: 'running' | 'closed' | 'forecast';
  gap: UsualGap;
  end: PeriodEnd | null;
  summary: PeriodSummary;
  incomeExcluded: number;
  fixed: { amount: number; variable: number; share: number };
  periods: { columns: PeriodColumn[]; usual: number | null };
  days: PeriodDay[];
  flow: MoneyFlow;
  /** The forecast period on screen, when `kind` is `forecast`. */
  forecast: ForecastPeriod | null;
  categories: Map<string, Category>;
  /** The rows of the period, for the expense lists. */
  rows: Transaction[];
}

export function useStatsData(categoryId: string | null): StatsData;
```

- Read the period from `usePeriod()`. Read the rows with `useTransactionsInRangeQuery` over the range that the
  screen of today reads (6 periods back to 3 periods ahead), the recurrences with `useRecurrencesQuery`, the
  accounts for the net worth of today (as the screen of today calls `forecastPeriods`), and the categories.
- Each result is a `useMemo` that calls one rule of core. `noise` is `gapNoise(getCurrency(currency).minorDigits)`.
- `periodColumns` runs with `categoryId` when the filter is on.
- Keep this hook free of JSX. Do not write a unit test with mocked data for it: the rules have their tests in
  core, and Maestro covers the screen.

- [x] **Step 1: Write the hook**
- [x] **Step 2: Typecheck and commit**

```bash
git commit -m "feat(mobile): the data of the redesign v2 Statistics" -- apps/mobile
```

---

### Task 2: The screen, the figure cards and the category bar

**Files:**
- Rewrite: `apps/mobile/app/(tabs)/stats.tsx`
- Create: `FigureCards.tsx`, `CategoryBar.tsx`, `ExpenseList.tsx`

- [x] **Step 1: The screen**

Top to bottom (mockup phone frame):

1. `PeriodHeader` (the title and the period pill), as on the other tabs.
2. `FigureCards` in one column.
3. `CategoryBar`, when a category is chosen and the period is not a forecast.
4. The category list (`ExpenseList`), when it is open.
5. `PeriodsCard`.
6. `DailyCard` (not on a forecast period).
7. `FlowCard` (not on a forecast period).
8. `WhereCard` (not on a forecast period).
9. `ForecastCard` (a forecast period only).

States: loading → skeleton cards in the real shapes (four cards, then two chart blocks); empty → `EmptyState`
with `stats.emptyPeriod`, `stats.emptyBodyFull`, the action `stats.recordExpense` (`/transaction/add`) and
`transactions.importCsv`. The screen keeps hidden mode (`useHiddenMoney`) for every amount, as today.

State of the screen: `categoryId: string | null`, `openList: { kind: 'day'; date } | { kind: 'category'; id } |
null`, the mode of «Periodi». A change of period closes the open list.

- [x] **Step 2: The figure cards** (mockup `kpiCards`)

The same four cards and the same strings as plan 3.3b Task 3 Step 3: «Uscite finora» / «Uscite» with the gap and
«Soprattutto …» (each category a tap target that opens the category list); «Entrate» with
`stats.incomeExcluded`; «A fine periodo» with `stats.leftTodayLine` and the advice line, or «Restano oggi» /
«Restano»; «Spese fisse». On a forecast period, the forecast cards. The first three cards use the large figure
(`FigureCard` of `src/components`). **«Spese fisse» is a compact row**: the label and the share on one line, the
bar and «Fisse … · Variabili …» under it.

- [x] **Step 3: The category bar and the expense list**

`CategoryBar`: `stats.filteredOn`, a chip with the icon, the name and a remove button
(`transactions.removeFilter`), `stats.amountItems`, and a button `stats.seeExpenses` that opens the category
list. Test id `stats-category-bar`, `stats-category-clear`, `stats-see-expenses`.

`ExpenseList` (mockup `drillBody`): a head with the icon, the title (the day name with a capital letter, or the
category name), `stats.amountItems` and a close button (`common.close`); the note (`stats.daySpike`, or
`stats.vsUsual` and `stats.usualIs`); the rows (`expenseList` of core, the largest first), each with its icon,
title, ↻ for a recurring row, the subtitle («Categoria · Conto» for a day list, «gio 4 dic · Conto» for a
category list) and the amount. A row opens `/transaction/[id]`. `stats.noExpenses` when empty. The list enters
and leaves with the motion of `src/theme/motion`. Test ids `stats-list`, `stats-list-close`,
`stats-list-row-<id>`.

- [x] **Step 4: Typecheck and commit**

```bash
git commit -m "feat(mobile): the figure cards and the expense list of Statistics" -- apps/mobile
```

---

### Task 3: The charts

**Files:**
- Create: `PeriodsCard.tsx`, `DailyCard.tsx`, `FlowCard.tsx`, `WhereCard.tsx`, `ForecastCard.tsx`
- Modify: the charts of `apps/mobile/src/components/charts/` as the table says

Change a phase 2 chart only by adding a prop with a default.

| Card | Chart | What to add |
| --- | --- | --- |
| **Periodi** (mockup `periodsCard`, phone) | `PeriodsChart` | Take the period of the screen as the selected column, and an `onSelect` that moves the screen to that period (the setter of `usePeriod`); a `mode: 'spent' \| 'left'`; a category colour; the estimate outline of the current column. More than 5 columns scroll sideways with ‹ › (`stats.previousPeriods`, `stats.nextPeriods`) and open with the current column near the right edge. Title `stats.periods` or `stats.categoryByPeriod`; without a category, `Segmented` «Uscite / Restano» (`stats.showWhat`). With fewer than 2 columns: `stats.periodsLater`. |
| **Giorno per giorno** (mockup `calHeat`) | `HeatCalendar` | With a category, the totals of that category only (from `periodDays().byCategory`). A tap on a past day with expenses opens the day list inside the card; a second tap closes it. The hint `stats.dayHintTap` shows when no list is open. The legend uses `home.heatLess` / `home.heatMore`. |
| **Dove vanno i soldi** (mockup `sankey`, phone) | `SankeyChart` | A category with two links (`fixed`, `variable`); «Dai risparmi» and «Entrate + risparmi» when `fromSavings > 0`; «Restano» when `left > 0`; the top 5 categories then «Altre (n)», ordered by fixed amount then amount; `selected` + dimming. The key figure is `stats.fixedShare`. |
| **Dove sono andati** (mockup `whereCard`, phone) | `DonutChart` | The full list under the donut. Each row: colour, name, %, amount, and the gap line from `usualGap().rows`: `stats.newLabel` when `usual` is null, `stats.asUsual` when the gap is under the noise, else the signed gap. A row toggles the filter. The head has `stats.tapToFilter` and «Tutte» (`stats.allShort`) when a category is chosen. |
| **Ricorrenze attese** (forecast period) | — | The recurrences of the forecast period, as the forecast sheet of today lists them, and `stats.forecastHowTitle` with `stats.forecastHow`. |

Accessibility: each tap target has a role, a label («{name}, {amount}») and its selected state. Test ids:
`stats-periods`, `stats-period-<start>`, `stats-mode-left`, `stats-day-<date>`, `stats-flow-<categoryId>`,
`stats-where-<categoryId>`.

- [x] **Step 1: Write the cards and the chart changes**
- [x] **Step 2: Check on a simulator if one is booted** (2026-12-05: no simulator was booted, so nothing was checked on a device.)

Run `xcrun simctl list devices booted`. If a device is booted and Metro can start, check the four states, a
closed period, a forecast period, the filter from each chart, a day list, a category list, hidden mode and the
dark theme. If no device is booted, say so in your report: do not boot one.

- [x] **Step 3: Tests and commit**

Run: `rtk proxy pnpm --filter mobile typecheck` and `rtk proxy pnpm --filter mobile test`
Expected: no error; every suite passes.

```bash
git commit -m "feat(mobile): the charts of the redesign v2 Statistics" -- apps/mobile
```

---

### Task 4: Maestro and the site

- [x] **Step 1: A new flow `apps/mobile/maestro/stats.yaml`**

Copy the head of `transfer-and-settlement.yaml` (the comment block, `appId`, the intro and the wait for the
tabs). Run with `--seed`. The steps: tap `tab-stats`; wait for «Spent so far»; tap the first `stats-day-.*` that
is enabled; make sure that `stats-list` shows; tap `stats-list-close`; tap the first `stats-where-.*`; make sure
that `stats-category-bar` shows; tap `stats-see-expenses` and make sure that `stats-list` shows; tap
`stats-category-clear`; make sure that `stats-category-bar` is gone. Write the comment block in STE.

- [x] **Step 2: Update `hidden-amounts.yaml`**

Its Statistics part waits for «Cashflow» and opens the forecast sheet. Change it to wait for «Spent so far»,
check that the figure of the first card is hidden, and leave the screen.

Run the flows only when a simulator is booted with a Release build (`apps/mobile/maestro/run.sh`). If not, say in
your report that the flows are written and not run. (2026-12-05: no simulator was booted. The flows are written and
not run.)

- [x] **Step 3: The site screen**

`apps/site/src/components/phone/screens/Stats.astro` draws the tab for the marketing site. Draw the new screen:
the four cards (Spese fisse compact) and «Periodi» with sample data; keep the strings on `appText` / `appCount`.
Run `fnm exec --using=22.23.3 rtk proxy pnpm --filter site typecheck` and the site build.

- [x] **Step 4: Commit**

```bash
git commit -m "test(mobile): Maestro flows and the site screen for the redesign v2 Statistics" -- apps/mobile apps/site/src/components/phone
```

---

### Task 5: Cleanup and gates

- [x] **Step 1: Delete what nothing imports**

Candidates: `CashflowChart.tsx`, `CategorySplitRows.tsx`, `ForecastSheet.tsx`, `TagSpendCard.tsx`,
`StatsSkeleton.tsx` in `apps/mobile/src/features/stats/`, and `CycleTrendChart.tsx` in
`apps/mobile/src/features/home/` (the old Statistics was its last user). Search `apps/mobile` for each one
before you delete it. Do not delete an i18n key: list in your report the keys that the phone no longer reads.

- [x] **Step 2: Gates**

```bash
rtk proxy pnpm lint
rtk proxy pnpm --filter mobile typecheck
rtk proxy pnpm --filter mobile test
fnm exec --using=22.23.3 rtk proxy pnpm --filter site typecheck
```

Expected: no `lint/…` line and no `× Some errors were emitted`; no TypeScript error; every suite passes. A failure
in `apps/web` (plan 3.3b, same checkout) is not yours: name it and continue.

- [x] **Step 3: Commit and report**

```bash
git commit -m "chore(mobile): remove the old Statistics pieces" -- apps/mobile docs/superpowers/plans/2026-12-05-redesign-3-3c-stats-expo.md
```

Tick the steps of this plan. Report: the commits, the output of each gate, what you checked on a device or that
you checked nothing on a device, which Maestro flows you changed and whether any was run, each place where you
did not follow this plan and why, the i18n keys that the phone no longer reads, and each decision that the user
must confirm.

---

## Decisions made while implementing this plan

- **A forecast period goes back to the current period when the user leaves Statistics.** The period is shared by
  the tabs (`PeriodProvider`). Home and Transactions do not show a period ahead. The period header reads
  «previsione» on a forecast period. The header › still stops at the current period: a column of «Periodi» is
  the only way to a forecast period.
- **`StatsSkeleton.tsx` is replaced, not deleted.** It draws the four figure cards and two chart blocks.
- **«Giorno per giorno» on the phone has no category legend.** The phone frame of the mockup (`calHeat`) has a
  heat legend only. The category filter comes from the donut and the money flow.
- **«Dai risparmi» is a line under the money flow, not a node.** The phone draws three columns
  (`sankeyLayout`). The first node reads «Entrate + risparmi» when the expenses are larger than the income.
- **A row of «Ricorrenze attese» is one occurrence with its date** (mockup `forecastCard`). The forecast sheet of
  the old screen listed the periods, not the recurrences.
- **The day and category subtitles use the day names of Home** («ieri 4 dic», «giovedì 4 dic»), not a
  three-letter weekday.
- **The site screen shows no gap line on «Uscite finora» and «Restano oggi» in place of «A fine periodo».** The
  sample content of the site has no usual and no projection. Its content files are outside the path of this
  plan.
- **`EmptyState` takes an optional second action**, for «Importa da CSV» (`/profile/import`).
- **The phase 2 charts take new props with defaults**: `PeriodsChart` (`selectedKey`, `onSelect`, `mode`,
  `colour`, `legend`, `openAt`, `columnTestID`, `strings.left`), `HeatCalendar` (`disableEmpty`, `dayTestID`),
  `SankeyChart` (`split`, `selectable`, `selected`, `height`, `nodeTestID`), `DonutChart` (`noteTone`,
  `selectable`, `centreValue`, `rowTestID`). `PeriodsChart` hides ‹ › when the columns fit, and the label over a
  column follows the selected column.

