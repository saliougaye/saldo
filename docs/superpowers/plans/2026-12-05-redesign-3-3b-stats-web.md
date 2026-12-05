# Redesign v2 — 3.3b Statistics on the web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move `/stats` of the web app to tRPC and to the redesign v2 layout (`docs/redesign.md` 3.3): the
figure cards in a sticky column on the left, the charts on the right, the category filter, and the expense list
that opens under a chart.

**Architecture:** The page server component draws the frame and starts one query for each section. One client
island, `StatsView`, holds the category filter, the open expense list and the mode of «Periodi». Each section
reads its own procedure of a new `stats` router inside its own `AsyncSection` (tRPC spec §04). The server
calculates with the rules of plan 3.3a; the island calculates no money.

**Tech Stack:** Next.js 16 App Router, tRPC 11 with TanStack Query, CSS modules with `@saldo/ui` tokens, the
phase 2 charts of `apps/web/src/ui/charts/`, Playwright, Vitest with PGlite.

**Branch:** `redesign/3-3-stats`. Plan 3.3a must be done first. Do not push.

**Runs in parallel with plan 3.3c (Expo), in the same checkout.** Change files in `apps/web/` and
`apps/site/src/components/Web*.astro` only. Do not change `packages/*`: if a rule or a string is missing, stop
and report it. Commit with a pathspec: `git commit -m "…" -- apps/web <your site files> <this plan>`. Never use
`git add -A` or `git commit -a`.

---

## Read first

1. `docs/superpowers/specs/2026-11-19-web-client-trpc.html` §04–§06.
2. The pages of 3.1 and 3.2 are the model of a page on tRPC: `apps/web/app/(app)/home/` and
   `apps/web/app/(app)/transactions/` (`page.tsx`, the `…View.tsx` island, its context, the `…Messages.ts`
   catalog slice, `useListFilters.ts` for a filter in the URL).
3. `packages/core/src/statsFigures.ts` and the «Decisions» and «Reused keys» of
   `docs/superpowers/plans/2026-12-05-redesign-3-3a-stats-core-strings.md`.
4. The mockup, if `docs/design/redesign-v2/statistiche.html` is on your machine. Use the `Confirmed` variant
   and its state switch (Pieno, Caricamento, Primo periodo, Vuoto). The JS is in «rounds»: a later round
   replaces a function with the same name. The functions to read: `kpiCards` 1505–1517, `catBar` 1404,
   `drillList` / `drillBody` 1485–1490, `periodsChart` 1406 and `periodsCard` 1432, `dailyCard` 1553 and
   `dailyBars` 1524, `flowAndWhere` 1609, `sankey` 1632, `pieMini` 1590, `diffCard` 1583, `tagCard` 1588,
   `forecastCard` 1209, `emptyCard` 1219, `scelte` 1600 (the desktop layout). CSS 534–789.
5. The page of today: `apps/web/app/(app)/stats/page.tsx` and the files beside it. You replace it.
6. The phase 2 charts in `apps/web/src/ui/charts/` and their preview `apps/web/app/dev/components/ChartsPreview.tsx`.

## Decisions made while writing this plan

- **The category filter is in the URL** as `?cat=<parent id>`, written with `history.replaceState`, as the
  filters of Transactions. It replaces the category panel `?c=`. A link with `?c=` opens the page with that
  category as the filter.
- **The open expense list is not in the URL.** It is a state of the island: a day or a category. Esc closes it.
  A change of period closes it.
- **`?direction=income` goes away.** The donut shows expenses; the income is in the money flow.
- **The category filter changes** «Periodi» (that category by period), «Giorno per giorno» (that category
  only) and the day list. It dims the other parts of the money flow, the donut and «Rispetto al solito». It does
  not change the figure cards or «Per tag» (mockup).
- **The links out of the page:** «Apri in Transazioni» on a list goes to `/transactions` with the period and
  the category (`?category=<id>&p=<date>`); a row of a list opens `/transactions?p=<date>&t=<id>` (use
  `rowHref` of `apps/web/src/features/transactions/listParams.ts`). A tag row of «Per tag» goes to
  `/transactions?tag=<id>&p=<date>`.
- **A forecast period** (‹ › past the current period) shows the forecast figure cards, «Periodi» and «Ricorrenze
  attese» with «Come si calcola», as the mockup does. The table «Periodi previsti» of today goes away.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22. Run a web test file with
`pnpm --filter web test <path>` (no `--`).

---

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/features/stats/statsSections.ts` | Create: one view-model function for each section. |
| `apps/web/src/server/trpc/routers/stats.ts` | Create: the `stats` router. |
| `apps/web/src/server/trpc/routers/stats.test.ts` | Create. |
| `apps/web/src/server/trpc/router.ts` | Modify: add `stats`. |
| `apps/web/src/client/invalidate.ts` | Modify: add `stats`. |
| `apps/web/src/i18n/statsMessages.ts` | Create: the catalog slice. |
| `apps/web/app/(app)/stats/page.tsx` | Rewrite: frame + prefetch. |
| `apps/web/app/(app)/stats/StatsView.tsx`, `statsContext.ts` | Create: the island and its context. |
| `apps/web/app/(app)/stats/FigureCards.tsx` | Create: the four cards (running, closed and forecast periods). |
| `apps/web/app/(app)/stats/CategoryBar.tsx` | Create: «Grafici filtrati su». |
| `apps/web/app/(app)/stats/ExpenseList.tsx` | Create: the list under a chart. |
| `apps/web/app/(app)/stats/{PeriodsCard,DailyCard,FlowCard,WhereCard,GapCard,TagCard,ForecastCard,EmptyStats}.tsx` | Create. |
| `apps/web/src/ui/charts/{PeriodsChart,DailyBarsChart,SankeyChart,DeltaBars,DonutChart}.tsx` | Modify: the props that the page needs (Task 4). |
| `apps/web/app/(app)/stats/stats.module.css` | Rewrite. |
| Old files of the page and of `src/features/stats/` | Delete when nothing imports them (Task 8). |
| `apps/web/e2e/home-stats.spec.ts` (the «Statistiche» block), `e2e/empty-states.spec.ts` | Modify. |
| `apps/site/src/components/Web*.astro` that draws Statistics, if one exists | Modify (AGENTS.md). |

---

### Task 1: The view models of the sections

**Files:**
- Create: `apps/web/src/features/stats/statsSections.ts`

A function for each section takes a `StatsScope` (Task 2) and returns plain data. Names and amounts only: the
island formats. Each function calls the rules of `@saldo/core`; it adds no money rule.

```ts
// apps/web/src/features/stats/statsSections.ts — the contracts
export interface StatsCategory {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
}

/** The four cards of the left column. `kind` says which set of cards to draw. */
export type StatsFigures =
  | {
      kind: 'running' | 'closed';
      spent: number;
      /** `usualGap`: null gap before the first used period. */
      gap: number | null;
      /** «Soprattutto …»: up to two categories with their gap. */
      explains: { category: StatsCategory; gap: number }[];
      income: number;
      incomeExcluded: number;
      /** `periodEnd` on a running period; null on a closed one or when it has no estimate. */
      end: {
        balance: number;
        overUsual: boolean;
        daysLeft: number;
        net: number;
        perDay: { kind: 'usual' | 'even'; amount: number } | null;
        /** The last day of the period: «fino al {date}». */
        until: LocalDate;
      } | null;
      net: number;
      /** `committedSpend` and its share of `spent` (`sharePercent`). */
      fixed: { amount: number; variable: number; share: number };
    }
  | {
      kind: 'forecast';
      spent: number;
      spread: { min: number; max: number };
      income: number;
      net: number;
      fixed: { amount: number; variable: number; share: number };
    };

export interface StatsPeriods {
  columns: (PeriodColumn & { label: string; selected: boolean })[];
  usual: number | null;
  /** The category of `periodColumns`, when the filter is on. */
  category: StatsCategory | null;
}

export interface StatsDaily {
  days: {
    date: LocalDate;
    future: boolean;
    today: boolean;
    spent: number;
    /** The day's expenses by parent category (`periodDays`), the top 5 of the period then «Altre». */
    segments: { key: string; value: number }[];
  }[];
  /** The top 5 categories of the period, then «others» when it has more. */
  series: { key: string; category: StatsCategory | null }[];
}

export interface StatsFlow {
  flow: MoneyFlow;
  /** The names of `flow.sources` and `flow.categories`. */
  categories: StatsCategory[];
}

export interface StatsWhere {
  /** Expenses by parent category, the largest first (`moneyFlow().categories`). */
  rows: { category: StatsCategory; amount: number; share: number }[];
  total: number;
  /** `usualGap`. `notable` drives «Rispetto al solito». */
  gap: UsualGap;
}

export interface StatsTags {
  rows: { id: string; name: string; count: number; amount: number }[];
  untagged: { count: number; amount: number };
}

export interface StatsExpenses {
  rows: { id: string; date: LocalDate; title: string; subtitle: string; amount: number; recurring: boolean; category: StatsCategory | null }[];
  total: number;
  /** A day list: `daySpike`. A category list: the category's gap and usual. */
  note:
    | { kind: 'spike'; ratio: number; average: number }
    | { kind: 'usual'; gap: number; usual: number }
    | null;
}
```

Rules for the functions (`statsFigures`, `statsPeriods`, `statsDaily`, `statsFlow`, `statsWhere`, `statsTags`,
`statsExpenses`, `statsForecast`):

- Titles and subtitles of a row come from `transactionRow` of core, as `listView` builds them.
- `statsDaily` uses `periodDays`. With a category, the island keeps only that segment: the view model always
  sends all the segments of a day (tRPC spec §04: the client filters when the view model has the data).
- `statsExpenses` takes `{ day: LocalDate } | { categoryId: string }` and an optional `categoryId` filter for a
  day list. It calls `expenseList`; the note calls `daySpike` (with `summarizePeriod().spent` and
  `elapsedDays`) or reads the category row of `usualGap`.
- `statsForecast` reuses `forecastView` of today for «Ricorrenze attese».
- The `share` numbers use `sharePercent` of core.

Do not write unit tests for these functions with mocked data: Task 2 tests them through the router with a real
database.

- [x] **Step 1: Write the functions**
- [x] **Step 2: Typecheck and commit**

```bash
git commit -m "feat(web): the view models of the redesign v2 Statistics" -- apps/web
```

---

### Task 2: The `stats` router

**Files:**
- Create: `apps/web/src/server/trpc/routers/stats.ts`, `stats.test.ts`
- Modify: `apps/web/src/server/trpc/router.ts`, `apps/web/src/client/invalidate.ts`

- [x] **Step 1: The scope of a Statistics procedure**

`financeScope` cannot reach a forecast period. Write `statsScope(ctx, period)` in `stats.ts`: it calls
`financeScope(ctx, undefined)`, calculates `navigatorForecast` (or `forecastPeriods` with the net worth of
today), and then `periodFromParam(def, today, period, reach)` with `reach` = the number of forecast periods.
Return the scope with `period`, `forecast` and `categories` (`StatsCategory` for each category).

- [x] **Step 2: Write the failing tests**

Use the helpers of `transactions.test.ts` (`createTestDatabase`, `createTestSession`, `seedOnboarded`,
`callerFor`) and save rows with `caller.transactions.save`. The tests:

1. A request without a session is `UNAUTHORIZED` for each procedure.
2. `stats.figures` of a period with one expense and one income gives `spent`, `income` and `net`, and `gap:
   null` without a history.
3. `stats.expenses({ period, day })` lists the expenses of that day, the largest first, and not an excluded row.
4. User B asks `stats.expenses({ categoryId })` of a category of user A: the answer has no row of user A.
5. `stats.periods({ period, categoryId })` gives that category's spend in the current column.

- [x] **Step 3: Write the router**

```ts
// apps/web/src/server/trpc/routers/stats.ts — the procedures
const periodAndCategory = periodInput.extend({ categoryId: z.string().min(1).nullable().optional() });

export const statsRouter = router({
  figures: userProcedure.input(periodInput).query(…statsFigures…),
  periods: userProcedure.input(periodAndCategory).query(…statsPeriods…),
  daily: userProcedure.input(periodInput).query(…statsDaily…),
  flow: userProcedure.input(periodInput).query(…statsFlow…),
  where: userProcedure.input(periodInput).query(…statsWhere…),
  tags: userProcedure.input(periodInput).query(…statsTags…),
  forecast: userProcedure.input(periodInput).query(…statsForecast…),
  expenses: userProcedure
    .input(
      periodInput.extend({
        day: z.string().refine(isLocalDate).optional(),
        categoryId: z.string().min(1).nullable().optional(),
      }),
    )
    .query(…statsExpenses…),
});
```

A `day` outside the period, or a `categoryId` that the user does not have, gives an empty list, not an error.
Add `stats: statsRouter` to `router.ts`. Add `trpc.stats.pathFilter()` to `useFinanceInvalidation` and change
its comment («Plan 3.4 adds `accounts`»).

- [x] **Step 4: Run the tests and commit**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/stats.test.ts`
Expected: PASS.

```bash
git commit -m "feat(web): tRPC reads for the redesign v2 Statistics" -- apps/web
```

---

### Task 3: The page, the island and the figure cards

**Files:**
- Rewrite: `apps/web/app/(app)/stats/page.tsx`
- Create: `StatsView.tsx`, `statsContext.ts`, `FigureCards.tsx`, `CategoryBar.tsx`, `EmptyStats.tsx`,
  `apps/web/src/i18n/statsMessages.ts`

- [x] **Step 1: The page**

Follow `home/page.tsx`. `readFrame`, then the period with the reach of the forecast (the same calculation as
`statsScope`), then `prefetch` of each procedure of the period: `figures`, `periods` (with the `cat` of the URL),
`daily`, `flow`, `where`, `tags`; on a forecast period `figures`, `periods` and `forecast` only. Render
`<HydrateClient><StatsView key={period.range.start} … /></HydrateClient>` with the frame values, the messages,
`initialCategory` (`?cat=`, or `?c=` of an old link), the ‹ › steps and the neighbour starts for the intent
prefetch.

- [x] **Step 2: The island**

`StatsView` owns the category filter (URL, `replaceState`), the open list (`{ kind: 'day'; date } | { kind:
'category'; id } | null`), the mode of «Periodi» (`'spent' | 'left'`), the title bar (`PageTitleBar`,
`PeriodPill` with the status «periodo chiuso» / «giorno X di Y» / «previsione», `SaveStatus`) and the layout:

| Width | Layout |
| --- | --- |
| 1200 px and more | Left column 284 px, sticky (`top` under the top bar); right column with the charts. |
| 960–1199 px | Left column 260 px. |
| 760–959 px | One column. The four cards in a 2 × 2 grid on top, not sticky. |
| Below 760 px | One column, the cards one under the other, «Spese fisse» as a compact row. |

These limits are the limits of `SplitLayout kind="figures"`, which phase 2 made for this page. Do not add
other limits for the same layout.

The DOM order is the order on screen at each width: cards, then the category bar, then the charts.

- [x] **Step 3: The figure cards** (mockup `kpiCards`)

Running or closed period:

1. **«Uscite finora»** (closed: «Uscite»). The amount large. Under it, with a history, `stats.gapToday`
   (closed: `stats.gapEnd`) with the signed gap in the `over` colour above 0 and the `positive` colour under 0;
   without a history, `stats.usualLater`. Then, when `explains` is not empty, `stats.mostly` and each category
   as a button with its signed gap: the button opens the category list.
2. **«Entrate»**, and `stats.incomeExcluded` when it is not 0.
3. **«A fine periodo»** when `end` is set: «≈ {balance}» in `over` when below 0, neutral when `overUsual`,
   `positive` otherwise; `stats.leftTodayLine`; then `stats.perDayUsual`, `stats.perDayEven` or
   `stats.perDayNone`. Without `end`: **«Restano oggi»** (closed: «Restano») with the net, and
   `stats.shareOfIncome` when the income is not 0.
4. **«Spese fisse»**: the share in %, `stats.ofSpending`, a bar of two parts, `stats.fixedAmount` and
   `stats.variableAmount`.

Forecast period: `stats.expensesAbout` with `stats.usuallyBetween`; `stats.incomeAbout` with
`stats.fromRecurrencesSet`; `stats.leftAbout` with `stats.ofIncome`; `stats.fixedCostsForecast` with the
scheduled share (`scheduledExpenses / expenses`).

Use `FigureCard` of `src/ui` if it fits; extend it, do not copy it.

- [x] **Step 4: The category bar and the empty state**

`CategoryBar` (mockup `catBar`) shows only with a filter on a period that is not a forecast: `stats.filteredOn`,
a chip with the icon, the name and a remove button (`transactions.removeFilter`), `stats.amountItems`, and
«Vedi le spese ›» that opens the category list. It is sticky at the top of the right column.

`EmptyStats` (a period without rows, mockup `emptyCard`): `stats.emptyPeriod`, `stats.emptyBodyFull`, the
buttons `stats.recordExpense` (`NEW_TRANSACTION_HREF`) and `transactions.importCsv` (`/profile/data`), and
`stats.goToPeriod` when `nearestPeriodWithData` finds a period.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(web): the frame and the figure cards of the redesign v2 Statistics" -- apps/web
```

---

### Task 4: The charts

**Files:**
- Create: `PeriodsCard.tsx`, `DailyCard.tsx`, `FlowCard.tsx`, `WhereCard.tsx`, `GapCard.tsx`, `TagCard.tsx`,
  `ForecastCard.tsx`, `ExpenseList.tsx`
- Modify: the charts of `apps/web/src/ui/charts/` as the table says

Each card is a section in its own `AsyncSection`, with a skeleton of its real size. Change a phase 2 chart only
by adding a prop with a default, so that `ChartsPreview.tsx` still renders; update the preview to show the new
prop.

| Card | Chart | What to add to the chart |
| --- | --- | --- |
| **Periodi** (mockup `periodsCard`) | `PeriodsChart` | `selectedKey` + `onSelect` (a column is a button that moves the page to that period, with intent prefetch); a `mode: 'spent' \| 'left'` (bars around 0 for «Restano», the current column at `remaining`, a dashed outline of today's net); a `colour` for a category; the estimate outline of the current column (`projected` above `spent`). With fewer than 2 columns the card shows `stats.periodsLater`. The title is `stats.periods` or `stats.categoryByPeriod`. Without a category: `Segmented` «Uscite / Restano» (`stats.showWhat`) and, in the «Uscite» mode, `stats.incomeTickHint`. |
| **Giorno per giorno** (mockup `dailyCard`) | `DailyBarsChart` | A legend whose items are buttons that toggle the category filter. Keep the cut rule of `dailyStackGeometry`. A click on a past day with expenses opens the day list under the chart; a second click closes it. The hint `stats.dayHintClick` shows when no list is open. |
| **Dove vanno i soldi** (mockup `sankey`) | `SankeyChart` | A category with two links (from «Fisse» and from «Variabili»: `fixed`, `variable`); «Dai risparmi» and «Entrate + risparmi» when `fromSavings > 0`; «Restano» when `left > 0`; the top 7 categories then «Altre (n)» (`foldOthers` of `@saldo/ui`), ordered by fixed amount then amount; `selected` + `onSelect` on a category node; the other nodes and links dim. The key figure is `stats.fixedShare`. |
| **Dove sono andati** (mockup `pieMini`) | `DonutChart` | The centre shows the chosen category and its amount. 6 rows; «Tutte» clears the filter. |
| **Rispetto al solito** (mockup `diffCard`) | `DeltaBars` | Take `noise` and the total gap from `usualGap` instead of its own threshold and sum. 6 rows of `notable`; `stats.moreCategories`; `stats.inAll`; the meta `stats.toDate` or `stats.atEnd`; the empty texts `stats.allAsUsual` and `stats.comparisonLater`. A row toggles the filter. |
| **Per tag** (mockup `tagCard`) | `TagBars` | A row is a link to `/transactions?tag=…&p=…`. Foot: `stats.tagsUntagged`. |
| **Ricorrenze attese** (forecast period) | — | The rows of `forecastView`, and «Come si calcola». |

Below 1024 px, «Dove sono andati» and «Rispetto al solito» go one under the other.

`ExpenseList` (mockup `drillBody`): a head with the calendar icon or the category icon, the title (the day name
with a capital letter, or the category name), `stats.amountItems`, and a close button (`common.close`). The note
(`stats.daySpike`, or `stats.vsUsual` with `stats.usualIs`). Rows: icon, title, ↻ for a recurring row, the
subtitle, a bar in proportion to the largest row, the amount; a row is a link to the row in Transactions.
`stats.noExpenses` when empty. Foot: «Apri in Transazioni ›». At most 320 px high, then it scrolls. The day list
opens inside «Giorno per giorno»; the category list opens as a card under the category bar.

- [x] **Step 1: Write the cards and the chart changes**
- [x] **Step 2: Check in the browser**

Start the app as the memory of the machine says (a Postgres, `pnpm --filter web dev`) and look at it through
Playwright screenshots (there is no WebAuthn authenticator for a manual sign-in). Check at 1440, 1024, 834 and
390 px, light and dark: the four states (full, first period, empty, loading), a closed period, a forecast
period, the category filter from each chart, a day list and a category list, Esc. The console has no error.
Delete the temporary spec.

- [x] **Step 3: Commit**

```bash
git commit -m "feat(web): the charts of the redesign v2 Statistics" -- apps/web
```

---

### Task 5: Keyboard and accessibility

- ← and → move the period (`PeriodKeys` stays).
- Esc closes the open list and gives the focus back to the control that opened it.
- Each bar, slice, node and row that filters or opens is a real `button` with an accessible name («{name},
  {amount}») and `aria-pressed` when it toggles the filter. A chart has its hidden `ChartTable`.
- A donut slice is only a pointer shortcut. Its row in the list under the ring is the button, so each category has
  one tab stop.
- The tooltip shows on hover and on focus, on a wide screen only.

- [x] **Step 1: Implement and check with the keyboard only**
- [x] **Step 2: Commit**

```bash
git commit -m "feat(web): keyboard and names for the Statistics charts" -- apps/web
```

---

### Task 6: Playwright

**Files:**
- Modify: the «Statistiche» block of `apps/web/e2e/home-stats.spec.ts`, `apps/web/e2e/empty-states.spec.ts`

Wait for a figure card before you press a key: the page hydrates after the first paint. The tests:

1. **A closed month** (use `monthOf('2026-09-01')` of the seed, as the tag test does): the cards show «Uscite»,
   «Entrate» and «Restano», and «Per tag» adds up to the rows of the month.
2. **The category filter.** A click on a row of «Dove sono andati» shows the category bar; «Periodi» has the
   category title; the URL has `cat=`; a reload keeps it; the remove button clears it.
3. **A day.** A click on a day of «Giorno per giorno» opens the list under the chart, the largest expense first;
   Esc closes it.
4. **«Vedi le spese»** opens the category list; «Apri in Transazioni» opens Transactions with that category.
5. **Periods.** A column of «Periodi» moves the page to its period; ← → move it too.
6. **A forecast period** (when the seed has 3 used periods): the forecast cards and «Ricorrenze attese».
7. **Empty** (`empty-states.spec.ts`): the empty card with its two buttons and «Vai a …».

An open expense list is a region named by its title (the day, or the category), so a test finds it by role. The
old helpers `statFigure`, `sectionOf` and `rowOf` of `e2e/support/txPage.ts` lose their last user: delete them.

- [x] **Step 1: Write and run the tests**

Run: `rtk proxy pnpm --filter web e2e home-stats.spec.ts empty-states.spec.ts`, then the whole suite.
Expected: PASS. A test of another page that fails on `main` too is not yours: name it in your report.

- [x] **Step 2: Commit**

```bash
git commit -m "test(web): the redesign v2 Statistics end to end" -- apps/web
```

---

### Task 7: The site

Search `apps/site/src/components/` for a web screen of Statistics (`Web*.astro`). If one exists, draw the new
layout there with `appText` / `appCount` and sample data, and run
`fnm exec --using=22.23.3 rtk proxy pnpm --filter site typecheck` and the site build. If none exists, say so in
your report.

---

### Task 8: Remove the server-rendered Statistics

- [x] **Step 1: Delete what nothing imports**

Candidates: `CashflowChart.tsx`, `CategorySplitRows.tsx`, `ForecastSheet.tsx`, `SpendHistoryChart.tsx`,
`SplitBar.tsx`, `StatsSkeleton.tsx`, `TagSpendCard.tsx` and `loading.tsx` in `app/(app)/stats/`;
`statsView.ts`, `navigatorView.ts` (keep `navigatorForecast` if `statsScope` uses it: move it), `expensesChart.ts`
and their tests; `ExpensesChart`, `HistoryBars` in `src/ui/charts/`; the CSS of the old page. Search the whole of
`apps/web` (the MCP tools and the dev preview too) before you delete a file. `PanelSwitch`, `NavPending`,
`readPage` and `refreshAfterWrite` stay while another page uses them.

What the branch found: the old components of `app/(app)/stats/` were already gone with Task 3. Delete
`loading.tsx` too: Home and Transactions, the other tRPC pages, have none. `src/features/assistant/parity.test.ts`
read `statsView` and `navigatorForecast`: rewrite it against `statsSections` first. The redesign v2 page shows no
income split, so the parity test of `spending_by_category` checks the expenses only. The slice
`src/i18n/statsMessages.ts` drops `budgets.previousPeriods`, which only the old page read.

List in your report the i18n keys that the web no longer reads. Do not delete them: plan 3.3c also reads the
`stats` block, and the last plan of the feature deletes them.

- [x] **Step 2: Gates**

```bash
rtk proxy pnpm lint
fnm exec --using=22.23.3 rtk proxy pnpm typecheck
rtk proxy pnpm --filter web test
rtk proxy pnpm --filter web e2e
```

Expected: no `lint/…` line and no `× Some errors were emitted`; no TypeScript error; every test passes. A failure
in `apps/mobile` (plan 3.3c, same checkout) is not yours: name it and continue.

- [x] **Step 3: Commit and report**

```bash
git commit -m "chore(web): remove the server-rendered Statistics" -- apps/web docs/superpowers/plans/2026-12-05-redesign-3-3b-stats-web.md
```

Tick the steps of this plan. Report: the commits, the output of each gate, what you checked in the browser and
at which widths, each place where you did not follow this plan and why, the i18n keys that the web no longer
reads, and each decision that the user must confirm.
