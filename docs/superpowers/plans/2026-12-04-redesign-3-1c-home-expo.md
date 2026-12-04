# Redesign v2 — 3.1c Home on the phone (Expo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the phone Home with the layout of `docs/redesign.md` 3.1: the summary, the budget chips, the
week calendar that opens to the month, the list by day, and the add bar that becomes the floating button.

**Architecture:** `app/(tabs)/index.tsx` stays a screen that loads rows from SQLite, calls `@saldo/core` and
renders. The new pieces are components in `apps/mobile/src/features/home/`. The rules come from plan 3.1a
(`usualToDate`, `periodDays`, `budgetsAtRisk`, `previousPeriodClose`, `discretionaryPerDay`,
`homeSummaryState`, `gettingStarted`). The add bar and the add sheet exist (plan 2B-3); this plan mounts them.

**Tech Stack:** Expo Router, React Native, Reanimated, `react-native-svg`, `@saldo/core`, `@saldo/i18n`,
`@saldo/ui`, Jest, Maestro.

**Branch:** `redesign/3-1-home`, after the commits of plan 3.1a. Plan 3.1b (web) runs at the same time: do
not change files under `apps/web`. Do not push.

**Read first:**

1. `docs/redesign.md` §0.2 and §3.1.
2. `docs/design/redesign-v2/home-registro.html`, `Confirmed` variant, the phone frame. Open it in a browser and
   use the state switch. The lines to read:
   - JS: `home` (1001, the phone layout), `calendar` (933), `calCard` (954), `feed` (963), `checklist` (1110),
     `budEmpty` (1115), `prevNote` (1118).
   - CSS: 286–328 (calendar, day filter, add bar), 375–391 (the phone Home), 519–596 (empty states).
3. The screen of today, `apps/mobile/app/(tabs)/index.tsx`, and the pieces of phase 2:
   `src/components/AddBar.tsx` (`AddBar`, `useAddBarScroll`), `app/transaction/add.tsx`,
   `src/components/charts/HeatCalendar.tsx`, `src/components/FigureCard.tsx`.
4. The `animate-expo` skill, before you write a press state, a layout change or the calendar's open and close.

**How this plan is written:** The rules are in core, with tests (plan 3.1a). This plan gives the contract of
each component, the mockup lines and the components to reuse. Write the TSX from the mockup: it is the source
of the values. Use the theme (`useTheme()`), never a hard-coded colour, radius or font size. Every string comes
from `@saldo/i18n`.

**Decisions made while writing this plan:**

- **The «In arrivo» card and the goals card leave Home**, as in the mockup. A future day of the calendar shows
  what is scheduled, and a tap lists it. The goals stay in Accounts. `BudgetAlertsGate` and `GoalAlertsGate`
  stay: they are not cards.
- **The head stays `PeriodHeader showProfile`.** It has the period navigation, the sync state and the profile
  button already.
- **The calendar is a new component**, `HomeCalendar`, not a variant of `HeatCalendar`. Home shows the amount,
  the category stack and the scheduled icons in a cell, and folds to one week. `HeatCalendar` (Statistics, 3.3)
  shows a heat cell with an underline. Share the helpers (`periodWeeks`, `heatLevels`), not the component.
- **The «Per iniziare» hidden flag is device-local**, in the store that keeps the featured target
  (`src/features/targets/FeaturedTarget.tsx` shows which store that is).
- **No simulator may be booted while this plan runs.** Check with typecheck and Jest. If a simulator with the
  dev build is free, run the two Maestro flows (Task 6); if not, say so in the report.

**Gates:** `rtk proxy pnpm --filter mobile typecheck`; for a subset of Jest,
`cd apps/mobile && npx jest --selectProjects app --testPathPatterns "<pattern>"`. Use Node 22
(`eval "$(fnm env)" && fnm use 22`): the database suites fail on another Node version.

---

## File structure

| Path | Change |
| --- | --- |
| `apps/mobile/app/(tabs)/index.tsx` | Rewrite. |
| `apps/mobile/src/features/home/HomeSummary.tsx` | Create: «Rimasto», the pace bar, the caption, the empty faces. |
| `apps/mobile/src/features/home/BudgetChips.tsx` | Create: the chips, and «Nessun budget». |
| `apps/mobile/src/features/home/HomeCalendar.tsx` | Create: week and month. |
| `apps/mobile/src/features/home/DayFeed.tsx` | Create: the list by day, the day filter, the empty day. |
| `apps/mobile/src/features/home/StartCard.tsx` | Create: «Per iniziare». |
| `apps/mobile/src/features/home/PreviousCloseNote.tsx` | Create: the line of the first day. |
| `apps/mobile/src/features/home/useHomeData.ts` | Create: the queries and the core calls of the screen. |
| `apps/mobile/src/features/home/HomeSkeleton.tsx` | Modify: the new shapes. |
| `apps/mobile/src/features/home/CycleTrendChart.tsx`, `src/features/budgets/HomeBudgetCard.tsx`, `src/features/goals/HomeGoalsCard.tsx` | Delete, if nothing else imports them. |
| `apps/mobile/app/transaction/add.tsx` | Modify: a `date` parameter. |
| `apps/mobile/maestro/onboarding-and-first-expense.yaml`, `period-navigation.yaml` | Modify. |
| `apps/site/src/components/phone/screens/Home.astro`, `apps/site/src/lib/sample.ts` | Modify: the site's phone screen. |
| `docs/redesign.md` | Modify: tick the Expo lines of 3.1. |

---

### Task 1: The data of the screen

**Files:**
- Create: `apps/mobile/src/features/home/useHomeData.ts`

- [x] **Step 1: Write the hook**

Move the loading of `index.tsx` into `useHomeData()`. It returns `loaded` and one object for each block. Keep
the range of today's query (the period and the six periods before it: `usualToDate` needs them).

| Field | From |
| --- | --- |
| `summary`, `state` | `summarizePeriod(rows, period.range, today)`, `homeSummaryState(summary)` |
| `usualGap` | `usualToDate({ txs: rows, def, period: period.range, today, categories })`; `null` when `periods === 0`, else `summary.spent − total` |
| `previousClose` | `previousPeriodClose(rows, def, period.range, today)`, only when `period.isCurrent` |
| `days` | `periodDays(rows, period.range, today, categories)` |
| `perDay` | `discretionaryPerDay(rows, period.range, today)` |
| `budgets` | `budgetViews({ budgets, categories, transactions: rows, period: period.range, def, today })` (as today) |
| `suggestions` | when there is no budget: `budgetSuggestions({ txs: rows, categories, budgets, def, period: period.range, today, count: 2 })` |
| `byDay` | the rows of the period, grouped with `groupByDay` of `@saldo/core` (read `filters.ts`), settled and upcoming apart (`splitUpcoming`) |
| `start` | `gettingStarted({ accounts, hasTransactions, hasBudgets, hidden })` |

`hasTransactions` must be true when the database has one transaction in any period. Look in `src/db/hooks`
for a query that answers it; if there is none, add `useHasTransactions()` beside the other hooks, as a
`SELECT 1 … LIMIT 1` live query in the style of that file. `hidden` comes from the device-local store (see
«Decisions»), with a setter that the card calls.

Wrap each derived value in `useMemo`, as the screen of today does.

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`

```bash
git add apps/mobile/src/features/home/useHomeData.ts apps/mobile/src/db
git commit -m "feat(mobile): the data of the redesign v2 Home"
```

---

### Task 2: The summary, the first-day line and the budget chips

**Files:**
- Create: `apps/mobile/src/features/home/HomeSummary.tsx`, `PreviousCloseNote.tsx`, `BudgetChips.tsx`

- [x] **Step 1: `HomeSummary`**

Mockup `.r-big` (line 1006). No card around it. Use `AnimatedAmount` for the figure, as today, and the hidden
amounts (`useHiddenMoney`) for every amount in a text.

| `state` | Label | Figure | Under the figure |
| --- | --- | --- | --- |
| `full` | `home.remaining`, or `home.leftover` on a closed period | `remaining` (over colour when it is negative) | `ProgressBar` with `ratio`, the `pace` tick on a current period, `overPace`. Caption: `home.expenses` + `spent` on the left; `home.vsUsualShort` with the signed gap on the right (attention colour above 0, positive colour at or below 0); no right part when the gap is null. |
| `noIncome` | `home.spentInPeriod` | `spent` | `home.noIncomeNote` |
| `empty` | `home.remaining` | a faint zero | `home.noMovementNote` |

The compact «Rimasto» of the mockup's sticky head (`.r-mini`, `home.remainingShort`) shows when the big figure
scrolls out of view. Drive it with the scroll position on the UI thread (the scroll handler of Task 5 already
has it). If `PeriodHeader` has no slot for it, add an optional `trailing` prop to `PeriodHeader`.

> **Done differently:** `PeriodHeader` scrolls with the content, so a slot in it leaves the screen together with
> the big figure. The compact «Rimasto» is `HomeMiniRemaining` (in `HomeSummary.tsx`): a bar drawn over the
> scroll view through the new `overlay` prop of `Screen`. It shows only on the `full` face.
> The `SmallButton` primitive (`src/components/Button.tsx`) is the 30 pt `.btn` of the mockup.

- [x] **Step 2: `PreviousCloseNote`**

Mockup `prevNote` (1118), CSS `.e-prev`. A check icon, `home.previousClosedLeft` or `home.previousClosedOver`
(the `<b>` part through `Trans`, as the screen's other rich strings), and «Rivedi» (`home.review`), which goes
to the previous period (`usePeriod()` has the step function that `PeriodHeader` calls).

- [x] **Step 3: `BudgetChips`**

Mockup `.bchips` and `.bchip` (line 1010), `budEmpty` (1115).

- With budgets: a horizontal `ScrollView` of chips, in the user's order. A chip: the category icon and the
  budget name; `left` formatted, or `home.budgetOver` in the over colour; a bar with the fill `ratio` and the
  pace tick (no tick when the budget is over its limit or its range is closed). A tap opens the budget, as a
  row of `HomeBudgetCard` does today (read it for the route and the sheet).
- No budget: a card with `home.noBudgetTitle` and `home.noBudgetBody`; then one row for each suggestion (icon,
  name, `home.usually`, the button `home.setBudget`, which opens the new-budget form with that category if the
  form takes a preset; read `src/features/budgets/BudgetForm.tsx` and its route). No suggestion: one button,
  `home.setABudget`.
  **Done:** the form took no preset, so `app/budget/new.tsx` now reads `?category=`.

- [x] **Step 4: Typecheck and commit**

```bash
git add apps/mobile/src/features/home apps/mobile/src/features/period
git commit -m "feat(mobile): the Home summary, the first-day line and the budget chips"
```

---

### Task 3: The calendar

**Files:**
- Create: `apps/mobile/src/features/home/HomeCalendar.tsx`

- [x] **Step 1: Write the component**

Mockup `calCard` (954) and `calendar` (933), CSS 286–306. Props:

```ts
export interface HomeCalendarProps {
  days: readonly PeriodDay[];
  today: LocalDate;
  /** The period on screen is the current one: only then is there a «today» ring. */
  current: boolean;
  perDay: number;
  currency: CurrencyCode;
  selectedDay: LocalDate | null;
  onSelectDay: (date: LocalDate | null) => void;
  /** Category id → colour and icon, for the stack and the scheduled icons. */
  category: (id: string) => { colour: string; icon: IconName } | undefined;
}
```

Rules:

- A card. Head: `home.calendar`; `home.perDay` with `perDay`; a button that switches `home.calendarMonth` /
  `home.calendarWeek`, with `accessibilityState={{ expanded }}`.
- The grid follows the period: `periodWeeks(start, end, firstWeekdayFor(locale))`. Weekday initials on top.
- Closed (the default), it shows one week: the week of the chosen day, or of today, or the first week of a
  closed period. Open, it shows every week. Animate the height change with the layout transition that the
  codebase uses (`src/theme/motion`), and respect reduced motion.
- A cell is a `Pressable` with `accessibilityRole="button"`, `accessibilityState={{ selected }}` and a label
  from `home.daySpent`, `home.dayNoExpense` or `home.dayUpcoming`. It shows the day number, the spend in whole
  units without the symbol, and the stack of `byCategory` (a row of `flex` parts, 2 px high). Its background
  is the heat step of `heatLevels(days.map((day) => day.spent))`, with the palette and the text flip that
  `HeatCalendar` uses.
- A future day has no heat: it shows the icons of `upcomingCategoryIds` and the `upcoming` amount.
- In hidden-amounts mode, follow `HeatCalendar`: every day with expenses takes the middle step and the amount
  reads the mask.
- A tap on a day chooses it; a tap on the chosen day clears it. Give each cell the test id
  `home-day-<date>`.

> **Done:** the phone mockup hides the amount of a cell (`.is-phone .cell .da`); this plan keeps it, as the rules
> above say. A cell has two lines: the day number (with the scheduled icons on its right, on a future day), then
> the whole amount. The month toggle has the test id `home-calendar-toggle`.

- [x] **Step 2: Typecheck and commit**

```bash
git add apps/mobile/src/features/home/HomeCalendar.tsx
git commit -m "feat(mobile): the Home calendar, a week that opens to the month"
```

---

### Task 4: The list by day and «Per iniziare»

**Files:**
- Create: `apps/mobile/src/features/home/DayFeed.tsx`, `StartCard.tsx`
- Modify: `apps/mobile/app/transaction/add.tsx`

- [x] **Step 1: `DayFeed`**

Mockup `feed` (963), CSS 307–312 and 586–596. Rows as today: `ListRow` with `IconBox` (the ↻ badge for a
recurring row), `AmountText`, and a press that opens `/transaction/[id]`. Keep the `reflowing`, `appearing` and
`leaving` layout animations of today's recent list.

- One group for each day, newest first. Head: «Oggi» (`txForm.today`), «Ieri» (`txForm.yesterday`) or the
  weekday with a capital letter; the date; `home.upcomingTag` for a day after today; the signed net of the day
  (income minus expenses of the rows that count in totals).
- No chosen day: the first six days with rows, then a ghost button `home.allTransactions` to the Transactions
  tab.
- A chosen day: a filter bar on top with `home.onlyDay` and the button `home.allDays`; then only that day's
  rows. A day after today lists its scheduled rows.
- An empty chosen day: `home.emptyDay`; a day after today: `home.emptyFutureDay`.
- The period has no row and «Per iniziare» does not show: the empty text of today (`transactions.empty`).

- [x] **Step 2: `StartCard`**

Mockup `checklist` (1110), CSS 535–555. Head: `home.startTitle`, `home.startProgress`, and `home.startHide`
when `canHide`. A progress bar. Four steps (`home.stepAccount`, `home.stepTransaction`, `home.stepBudget`,
`home.stepGoal`, with their bodies; the done account step says `home.stepAccountDone`). The first open step has
the filled button, the others the ghost button (`home.step*Action`). Actions: `transaction` opens
`/transaction/add`; `budget` opens the new-budget form; `goal` opens the new-goal form; `account` opens the
new-account form (find each route under `app/`).

> **Done:** the catalogs have no `home.stepAccountAction`, so the account step's button reuses
> `home.stepGoalAction` («Crea»). The routes are `/account/new`, `/transaction/add`, `/budget/new` and
> `/goal/new`. Test ids: `home-start`, `home-start-hide`, `home-step-<key>`, `home-step-<key>-action`; in the
> list, `home-day-filter`, `home-all-days`, `home-group-<date>`, `home-row-<id>` and `home-all-transactions`.

- [x] **Step 3: The add sheet takes a date**

`app/transaction/add.tsx` reads the parameter `where`. Add `date`: when it is a `LocalDate` inside
`composerDateRange(def, today)` and not after today, the form starts on it. Ignore any other value.

- [x] **Step 4: Typecheck and commit**

```bash
git add apps/mobile/src/features/home apps/mobile/app/transaction/add.tsx
git commit -m "feat(mobile): the Home list by day and the first steps"
```

---

### Task 5: The screen

**Files:**
- Rewrite: `apps/mobile/app/(tabs)/index.tsx`
- Modify: `apps/mobile/src/features/home/HomeSkeleton.tsx`

- [x] **Step 1: Compose the screen**

The order, from top to bottom (mockup `home`, 1001):

1. `PeriodHeader showProfile`.
2. `PreviousCloseNote`, when there is a close.
3. `HomeSummary`.
4. `BudgetChips`.
5. `HomeCalendar`.
6. `StartCard`, when `start.show`.
7. `DayFeed`.
8. `DevTools`, and the two alert gates, as today.

The screen owns `selectedDay`. Clear it when the period changes.

The add bar: mount `AddBar` over the scroll view with `useAddBarScroll` (read `AddBar.tsx`: it documents how
to give `onScroll` to the scroll view and `collapsed` to the bar). `Screen` owns the scroll view of today:
read `src/components/Screen.tsx` and give it the animated scroll handler in the way it allows (add a prop if
it has none). A press opens `/transaction/add`; with a chosen past day, pass `date`. A press on a recent chip
passes `where`. A closed period has no add bar. Keep the bottom padding of the list as high as the bar, so the
last row is not under it.

Keep `entering(n)` on the blocks, in the new order, and `refreshable`.

> **Done:** `Screen` has two new props: `onScroll` (a Reanimated handler; the scroll view becomes an animated
> one) and `overlay` (drawn over the scroll view). Home composes `useAddBarScroll().onScroll` with its own
> handler (`useComposedEventHandler`), which drives `HomeMiniRemaining`. The chosen day is stored with the
> start of its period, so another period reads no chosen day without an effect.

- [x] **Step 2: The skeleton**

Change `HomeSkeleton` to the new shapes (mockup `home`, the `S.loading` branch, line 1003): a label, the hero
line, a thin bar, a short line; three chips; a card with one row of seven cells; four rows.

- [x] **Step 3: Remove what the screen no longer uses**

Search for importers, then delete `CycleTrendChart.tsx`, `HomeBudgetCard.tsx` and `HomeGoalsCard.tsx` when the
search finds none (`BudgetAlertsGate` and `GoalAlertsGate` stay):

```bash
rtk proxy grep -rn "CycleTrendChart\|HomeBudgetCard\|HomeGoalsCard" apps/mobile --include="*.tsx" --include="*.ts"
```

> **Done:** `CycleTrendChart` stays: `app/(tabs)/stats.tsx` imports it. `HomeBudgetCard` and `HomeGoalsCard` are
> deleted, and `src/features/targets/SeeAllRow.tsx` too, because only those two cards imported it.

Do not remove strings from the catalogs: the coordinator removes the unused keys after 3.1b and 3.1c merge.

- [x] **Step 4: Gates**

```bash
rtk proxy pnpm --filter mobile typecheck
cd apps/mobile && npx jest --selectProjects app
```

Expected: no TypeScript error; every suite passes, except the ones that fail on `main` too
(`NewTagSheet.test.tsx` failed on `main` on 2026-09-22; check `main` before you blame the branch).

- [x] **Step 5: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): the redesign v2 Home"
```

---

### Task 6: Maestro

**Files:**
- Modify: `apps/mobile/maestro/onboarding-and-first-expense.yaml`, `period-navigation.yaml`

- [x] **Step 1: Update the two flows**

Read both flows and `maestro/run.sh`. Change the steps that the new Home breaks:

- `onboarding-and-first-expense.yaml`: after the onboarding, Home shows «Per iniziare». Add the first expense
  from the add bar («Add an expense…») through the add sheet, then expect the row under «Today» and the
  «Left to spend» figure.
- `period-navigation.yaml`: go to the previous period; expect the closed label, no add bar, and the list by
  day; tap a calendar day (`home-day-<date>`) and expect the filter bar («Only …»), then «All days».

Use test ids for the taps, not row titles (text taps do not resolve on `ListRow` titles on iOS).

> **Done differently:** with one expense and no income, `homeSummaryState` is `noIncome`, so after the first
> expense the flow expects «Spent in the period», not «Left to spend» (it reads «Left to spend» before). New
> test ids: `home-add-bar`, `home-add-bar-recent-<n>` on the add bar; `quickadd-amount`, `quickadd-where` and
> `quickadd-category-<n>` on the add sheet. `hidden-amounts.yaml` read «Income …» on Home, which the new Home
> does not show: it now reads «Expenses …» under the pace bar.

- [x] **Step 2: Run them, if a simulator is free**

`apps/mobile/maestro/run.sh <udid> <flow.yaml>` needs a Release build. If no build or no simulator is ready,
do not build one for this task: say in the report that the flows were updated and not run.

> **Result (2026-12-04):** no simulator was booted, and the Release build in DerivedData predates this plan.
> The flows are updated and not run.

- [x] **Step 3: Commit**

```bash
git add apps/mobile/maestro
git commit -m "test(mobile): Maestro flows for the redesign v2 Home"
```

---

### Task 7: The site's phone screen, docs

**Files:**
- Modify: `apps/site/src/components/phone/screens/Home.astro`, and `apps/site/src/lib/sample.ts` if the
  screen needs new sample figures
- Modify: `docs/redesign.md`

- [x] **Step 1: Change the site's Home screen**

`AGENTS.md`: a screen that the site shows changes in the same feature. Make `Home.astro` match the new phone
Home: the summary with the caption, three budget chips, the week row of the calendar, two day groups. Use
`appText` for the app strings (the keys of plan 3.1a) and the sample data of `sample.ts`. Read spec 0.8a §04
(`docs/superpowers/specs/2026-10-18-marketing-site.html`) for the rules of the phone screens.

Run: `fnm exec --using=22.23.3 rtk proxy pnpm --filter site build`, then
`fnm exec --using=22.23.3 rtk proxy pnpm --filter site typecheck`.
Expected: both pass. The build does not run `astro check`; the `typecheck` script does, and it stops a misspelt
key.

> **Done:** the sample has no «usual» figure for the period, so the caption shows only «Expenses …». The site
> computes the week (`homeWeek`) and «… a day» (`perDayWithoutFixed`) in `src/lib/sample.ts`. The chips are the
> first three budgets of the sample, in its order.

- [x] **Step 2: Docs** (this plan only)

In `docs/redesign.md` §3.1, tick «Expo» and add one line with the places: `apps/mobile/src/features/home/`.
Tick the checkboxes of this plan.

> **Left to the coordinator:** the web plan (3.1b) ran in the same checkout at the same time, so this plan did
> not edit `docs/redesign.md`. The checkboxes of this plan are ticked.

- [x] **Step 3: Commit and report**

```bash
git add apps/site docs
git commit -m "feat(site): the phone Home of redesign v2, and tick 3.1 Expo"
```

Report: the commits, the gate output, whether the Maestro flows ran, and every place where you did not follow
this plan, with the reason.
