# Redesign v2 — 3.1b Home on the web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the web Home with «Agenda v2» of `docs/redesign.md` 3.1, on tRPC: a sticky card on the left, a
list box with the composer on the right, and the phone layout below 760 px.

**Architecture:** The server component `app/(app)/home/page.tsx` draws the frame (title, period pill, strings)
and starts one prefetch for each section. Client islands read the sections with `useSuspenseQuery`, each one in
its own `AsyncSection`. Two new routers, `home` and `transactions`, return view models made with `@saldo/core`.
An add from the composer is an optimistic mutation (tRPC spec §05). This plan moves the first page to tRPC, so it
also makes the pieces that the next pages reuse: `readFrame`, `financeScope`, `useAddTransaction`,
`useFinanceInvalidation`.

**Tech Stack:** Next.js 16 (App Router), tRPC 11 with `@trpc/tanstack-react-query`, TanStack Query 5, CSS
modules with `@saldo/ui` tokens, Vitest on PGlite, Playwright.

**Branch:** `redesign/3-1-home`, after the commits of plan 3.1a. Do not push.

**Read first:**

1. `docs/superpowers/specs/2026-11-19-web-client-trpc.html`, §03 to §08. It wins over this plan on tRPC rules.
2. `docs/redesign.md` §0.2 and §3.1.
3. `docs/design/redesign-v2/home-registro.html`, `Confirmed` variant. Open it in a browser: it has a width switch
   (1280, 1024, 834) and a state switch. The lines to read:
   - CSS: 286–328 (calendar, day filter, phone add bar), 474–517 (Agenda v2), 519–596 (empty states), 657–666
     (narrow widths).
   - JS: `calendar` (933), `feed` (963), `home` (1001, the phone), `agenda2` (1072), `checklist` (1110),
     `budEmpty` (1115), `prevNote` (1118).
4. The pieces of phase 2: `apps/web/src/ui/composer/` (`types.ts` first), `SplitLayout`, `PageTitleBar`,
   `PeriodPill`, `AsyncSection`, `SaveStatus`, `ToastProvider`, `useIntentPrefetch`, and
   `apps/web/app/dev/components/ComposerPreview.tsx` (how a page feeds the composer).

**How this plan is written:** It gives complete code for the server pieces: the frame, the scope, the routers,
the write change and the tests. For the islands it gives the contract, the rules, the mockup lines and the
components to reuse. Write the TSX and the CSS from the mockup: it is on this machine and it is the source of
the values. Translate each mockup value to a `@saldo/ui` token; add no colour, radius or font size by hand.

**Decisions made while writing this plan:**

- **The frame reads the user's data on the server.** `readFrame` gives the period, the locale and the
  translator, and no rows. The layout already waits for the same cached load (`userI18n`), so the shell does
  not wait longer. The tRPC server context shares that load: one render reads `sync_rows` one time.
- **A procedure always gets an explicit period** (`{ period: <start date> }`). The key of the cache is then the
  same before and after midnight, and an optimistic add knows which list to change.
- **`home.budgets`, not `home.budgetsAtRisk`.** The phone layout shows every budget as a chip, so one
  procedure returns the items and the ids at risk (the spec lets a plan join procedures).
- **`transactions.composer`** gives the composer its accounts, categories, tags and payees. Transactions (3.2)
  reuses it.
- **A row of the Home list links to `/transactions?t=<id>`**, as today. The hover actions of the mockup
  (edit, duplicate) come with the inline edit of 3.2.
- **«Annulla» after an add deletes the new row.** `docs/redesign.md` 2.5 puts «Annulla» on the toast after a
  save.
- **The «Per iniziare» hidden flag is in `localStorage`** (`saldo.home.startHidden`). It is a choice for one
  browser, and the page works without it.
- **The goals block leaves Home.** The mockup has no goals on Home; Accounts shows them (3.4).

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Run one web test file with
`rtk proxy pnpm --filter web test <path>` (no `--`: with `--` Vitest runs the whole suite). Use Node 22.

---

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/server/page/frame.ts` | Create: `readFrame`. |
| `apps/web/src/server/trpc/server.tsx` | Modify: the context shares `loadUserData`. |
| `apps/web/src/server/trpc/scope.ts` | Create: `periodInput`, `financeScope`. |
| `apps/web/src/server/write/transactions.ts` | Modify: the input takes `note`. |
| `apps/web/src/features/home/homeSections.ts` | Create: the view models of the Home sections. |
| `apps/web/src/features/home/homeSections.test.ts` | Create. |
| `apps/web/src/features/transactions/listView.ts` | Modify: `DayView.net`. |
| `apps/web/src/features/transactions/composerData.ts` | Create: the composer's data. |
| `apps/web/src/server/trpc/routers/home.ts` | Create. |
| `apps/web/src/server/trpc/routers/transactions.ts` | Create. |
| `apps/web/src/server/trpc/routers/home.test.ts`, `transactions.test.ts` | Create. |
| `apps/web/src/server/trpc/router.ts` | Modify: add the two routers. |
| `apps/web/src/client/invalidate.ts` | Create: `useFinanceInvalidation`. |
| `apps/web/src/features/transactions/useAddTransaction.ts` | Create: the optimistic add. |
| `apps/web/app/(app)/home/page.tsx` | Rewrite: frame and prefetches. |
| `apps/web/app/(app)/home/HomeView.tsx` and `Home*.tsx` islands | Create. |
| `apps/web/app/(app)/home/home.module.css` | Rewrite. |
| `apps/web/app/(app)/home/loading.tsx`, `loading.module.css` | Delete. |
| `apps/web/src/features/home/homeView.ts`, `homeView.test.ts`, `trend.ts`, `trend.test.ts` | Delete. |
| `apps/web/src/ui/PeriodPill.tsx` | Modify: optional intent handlers. |
| `apps/web/e2e/home-stats.spec.ts`, `empty-states.spec.ts` | Modify: the Home tests. |
| `docs/redesign.md` | Modify: tick the web lines of 3.1. |

---

### Task 1: The frame and one load for each render

**Files:**
- Create: `apps/web/src/server/page/frame.ts`
- Modify: `apps/web/src/server/trpc/server.tsx`

- [x] **Step 1: Write `readFrame`**

```ts
// apps/web/src/server/page/frame.ts
import { redirect } from 'next/navigation';
import { userI18n, type WebI18n } from '../../i18n/server';
import { requireWebUser } from '../auth/currentUser';
import { env } from '../env';
import { loadUserData } from '../userData/load';
import { narrowParams, type PageState, pageState } from './context';

export interface PageFrame extends PageState, WebI18n {
  /** The query narrowed once, for the parameters that a page reads itself. */
  params: Record<string, string | undefined>;
}

/**
 * The beginning of a page on tRPC (tRPC spec §07): what the frame needs and nothing else. It gives the period,
 * «today», the currency and the translator. It gives no rows: the islands read them through tRPC.
 *
 * An account without a `settings` row has never onboarded: it goes to `/onboarding`, as `readPage` sends it.
 * `loadUserData` is the `cache()`d load that the layout and the tRPC server context share.
 */
export async function readFrame(
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<PageFrame> {
  const [user, rawParams] = await Promise.all([requireWebUser(), searchParams]);
  const [data, i18n] = await Promise.all([loadUserData(user.id), userI18n(user.id)]);
  if (data.settings === null) redirect('/onboarding');
  const params = narrowParams(rawParams);
  return {
    ...pageState({ data, now: new Date(), fallbackTimeZone: env().defaultTimeZone, params }),
    ...i18n,
    params,
  };
}
```

- [x] **Step 2: Make the tRPC server context share the load**

In `apps/web/src/server/trpc/server.tsx`, import `loadUserData` from `../userData/load` and replace `getContext`:

```ts
// The prefetches of a render read the user's data through the same `cache()`d load as the layout and
// `readFrame`: one render, one read of `sync_rows`.
const getContext = cache(async () =>
  createContext({ headers: await headers(), load: (_db, userId) => loadUserData(userId) }),
);
```

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no error.

```bash
git add apps/web/src/server/page/frame.ts apps/web/src/server/trpc/server.tsx
git commit -m "feat(web): readFrame, and one load of the user's data for each render"
```

---

### Task 2: The finance scope of a procedure

**Files:**
- Create: `apps/web/src/server/trpc/scope.ts`

- [x] **Step 1: Write the scope**

```ts
// apps/web/src/server/trpc/scope.ts
import { isLocalDate, type PeriodDef, readSettings } from '@saldo/core';
import { catalogs, makeTranslator } from '@saldo/i18n';
import { z } from 'zod';
import { periodFromParam } from '../../features/period/periodParams';
import { webLocale } from '../../i18n/locale';
import type { TrpcContext } from './context';

/** tRPC spec §04: any date in the period. Without it, the server uses the current period. */
export const periodInput = z.object({
  period: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date').optional(),
});

/**
 * What every finance procedure starts from: the user's data, «today» in the user's time zone, the period that
 * the input names, and the translator of the user's language. A date ahead of the current period falls back to
 * the current period, as a `?p=` in the URL does.
 */
export async function financeScope(ctx: TrpcContext, period: string | undefined) {
  const data = await ctx.userData();
  const settings = readSettings(data.settings);
  const { today } = await ctx.today();
  const def: PeriodDef = { kind: settings.periodKind, startDay: settings.cycleStartDay };
  const locale = webLocale(settings.language, ctx.acceptLanguage);
  return {
    data,
    settings,
    today,
    def,
    currency: settings.currency,
    locale,
    t: makeTranslator(catalogs[locale]),
    period: periodFromParam(def, today, period),
  };
}

export type FinanceScope = Awaited<ReturnType<typeof financeScope>>;
```

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`

```bash
git add apps/web/src/server/trpc/scope.ts
git commit -m "feat(web): the finance scope of a tRPC procedure"
```

---

### Task 3: The write takes the note (TDD)

The composer has a «Nota» chip. `transactionInputSchema` has no `note`, and `saveTransaction` writes `null` on a
new row.

**Files:**
- Modify: `apps/web/src/server/write/transactions.ts`
- Modify: `apps/web/src/server/write/transactions.test.ts`

- [x] **Step 1: Write the failing tests**

Add two tests to `transactions.test.ts`, in the style of the tests of `saveTransaction` in that file (same
harness, same fixture helpers):

1. «saves the note of a new transaction»: save with `note: 'Regalo per Ada'`, read the row, expect
   `note` to be `'Regalo per Ada'`.
2. «keeps the note of a row when an edit does not send one»: save with a note, save again with the same `id`
   and no `note` key, expect the stored note unchanged.

- [x] **Step 2: Run and make sure that the first test fails**

Run: `rtk proxy pnpm --filter web test src/server/write/transactions.test.ts`
Expected: FAIL on the first new test (`note` is `null`).

- [x] **Step 3: Change the schema and the write**

In `transactionInputSchema`, after `excludeFromTotals`:

```ts
  /**
   * The composer's «Nota». Absent from the full form of today (§17.1.9): an edit without it keeps the note
   * that the row has. An empty string clears the note.
   */
  note: z.string().max(1000).optional(),
```

In `saveTransaction`, where the row is built: a new row takes `input.note` (trimmed; empty becomes `null`); an
edit takes `input.note` when it is defined and keeps `existing.note` when it is not. Update the comment at the
line «The note and the recurrence are not on the web's form».

- [x] **Step 4: Run, then commit**

Run: `rtk proxy pnpm --filter web test src/server/write/transactions.test.ts`
Expected: PASS.

```bash
git add apps/web/src/server/write/transactions.ts apps/web/src/server/write/transactions.test.ts
git commit -m "feat(web): a transaction write takes the note"
```

---

### Task 4: The view models of the Home sections (TDD)

**Files:**
- Create: `apps/web/src/features/home/homeSections.ts`
- Create: `apps/web/src/features/home/homeSections.test.ts`
- Modify: `apps/web/src/features/transactions/listView.ts` (and its test)

- [x] **Step 1: Write the types**

```ts
// apps/web/src/features/home/homeSections.ts
import type { HomeSummaryState, LocalDate, StartStep } from '@saldo/core';
import type { ListRowView } from '../transactions/listView';

export interface HomePeriodInfo {
  start: LocalDate;
  end: LocalDate;
  isCurrent: boolean;
  elapsed: number;
  length: number;
}

export interface HomeRemaining {
  period: HomePeriodInfo;
  state: HomeSummaryState;
  remaining: number;
  income: number;
  spent: number;
  /** spent / income. The island caps the bar at 100%. */
  ratio: number;
  /** elapsed / length: the tick on the bar. Null on a closed period. */
  pace: number | null;
  /** The spend so far minus the usual at the same day. Null when there is no usual yet. */
  usualGap: number | null;
  /** The line on top of the page on the first day of a period. */
  previousClose: { start: LocalDate; end: LocalDate; remaining: number } | null;
}

export interface HomeCalendarDay {
  date: LocalDate;
  future: boolean;
  spent: number;
  /** 0 to 4, from `heatLevels` of `@saldo/ui` over the days of the period. */
  level: number;
  /** The stack under the amount, largest first. */
  segments: { colorIndex: number | null; amount: number }[];
  upcoming: number;
  upcomingIcons: { icon: string; colorIndex: number | null }[];
}

export interface HomeCalendar {
  days: HomeCalendarDay[];
  /** «12,40 € al giorno, fissi esclusi». */
  perDay: number;
}

export interface HomeBudgetItem {
  id: string;
  name: string;
  icon: string;
  colorIndex: number | null;
  /** limit − spent. Negative when the budget is over its limit. */
  left: number;
  overLimit: boolean;
  /** Over the pace, on an open range. */
  overPace: boolean;
  ratio: number;
  /** Null on a closed range: no tick. */
  pace: number | null;
}

export interface HomeBudgets {
  items: HomeBudgetItem[];
  /** Two at most, in the order of `budgetsAtRisk`. */
  atRiskIds: string[];
  /** For «Nessun budget»: where the user spends most. Empty while there is a budget. */
  suggestions: { categoryId: string; name: string; icon: string; colorIndex: number | null; amount: number }[];
}

export interface HomeUpcoming {
  count: number;
  /** The scheduled expenses, without the excluded ones: the figure on the fold. */
  expense: number;
  rows: ListRowView[];
}

export interface HomeStart {
  steps: StartStep[];
  done: number;
  /** Before the device-local «Nascondi»: the island hides the card when the user hid it. */
  show: boolean;
  canHide: boolean;
  firstAccount: { name: string; balance: number } | null;
}
```

- [x] **Step 2: Write the failing tests**

Write `homeSections.test.ts` with a small `UserData` (use `emptyUserData()` of `@saldo/core` and the entity
shapes that `apps/web/src/features/home/homeView.test.ts` builds; that file goes away in Task 9, so copy its
builders). One test for each rule that this file owns:

1. `homeRemaining`: with an income and two expenses in the period, `remaining`, `ratio` and `pace` are the
   figures of `summarizePeriod`; `pace` is `null` on a closed period; `usualGap` is `null` with no period
   before, and `spent − usual` with one used period before.
2. `homeCalendar`: a day's `segments` carry the `colorIndex` of the parent category; `level` is 0 on a day
   without expenses and 4 on the only day with expenses.
3. `homeBudgets`: with no budget, `items` is empty and `suggestions` come from `budgetSuggestions` (two at
   most); with budgets, `suggestions` is empty and `atRiskIds` follows `budgetsAtRisk`.
4. `homeUpcoming`: counts every row after today up to the period end; `expense` leaves out income and excluded
   rows; a closed period has `count` 0.

- [x] **Step 3: Write the functions**

Add to `homeSections.ts` five functions. Each takes a `FinanceScope` (`src/server/trpc/scope.ts`; import the
type only) and returns one type of Step 1:

- `homeRemaining(scope)`: `summarizePeriod(data.transactions, period.range, today)`; `state` from
  `homeSummaryState`; `pace` is `summary.pace` when `period.isCurrent`, else `null`; `usualGap` from
  `usualToDate({ txs, def, period: period.range, today, categories })`: `null` when `periods === 0`, else
  `summary.spent − usual.total`; `previousClose` from `previousPeriodClose` (only when `period.isCurrent`).
- `homeCalendar(scope)`: `periodDays(...)`, then `heatLevels(days.map((day) => day.spent))` for `level`. Look
  up each category for `colorIndex` and `icon` (the id `UNCATEGORIZED` has neither: use `null` and the icon
  that `transactionRow` gives a row without a category). `perDay` from `discretionaryPerDay`.
- `homeBudgets(scope)`: `budgetsView({ data, today, def, period })` of `src/features/budgets/budgetsView.ts`.
  Take the icon and the colour of an item with the rule of `src/features/budgets/budgetRow.ts` (read it and
  reuse its function; do not copy the rule). `left` is `limit − spent` of the view (the limit with the carry).
  `overPace` is `view.open && view.overPace`; `pace` is `view.pace` when `view.open`, else `null`.
  `atRiskIds` from `budgetsAtRisk(items-as-views)`. `suggestions`: when there is no budget,
  `budgetSuggestions({ txs, categories, budgets, def, period: period.range, today, count: 2 })` with the name,
  icon and colour of each category.
- `homeUpcoming(scope)`: `listView({ data, filters: EMPTY_FILTERS, today, period, kindLabel })`, where
  `kindLabel` is `` (kind) => scope.t(`kinds.${kind}`) ``. `rows` are the rows of `upcomingDays`, nearest date
  first; `count` is `upcoming.count`; `expense` is `upcomingExpenses(data.transactions, period.range, today)`
  of `@saldo/core`. A period that is not current gives `{ count: 0, expense: 0, rows: [] }`.
- `homeStart(scope)`: `gettingStarted({ accounts, hasTransactions, hasBudgets, hidden: false })`; the balance of
  `firstAccount` from `accountBalances(data.accounts, data.transactions, today)`.

- [x] **Step 4: Add the day's net to the list view**

The Home list shows the net of a day beside its date (mockup `dg-h .t`). In
`src/features/transactions/listView.ts`, add to `DayView`:

```ts
  /** Income minus expenses of the day's counted rows: the signed figure of the Home day header. */
  net: number;
```

Fill it where `expenseTotal` is filled, with the same «counted» rule (`countsInTotals`). Add one assertion to
an existing test of `listView.test.ts`.

- [x] **Step 5: Run, then commit**

Run: `rtk proxy pnpm --filter web test src/features/home/homeSections.test.ts` and
`rtk proxy pnpm --filter web test src/features/transactions/listView.test.ts`
Expected: PASS.

```bash
git add apps/web/src/features/home/homeSections.ts apps/web/src/features/home/homeSections.test.ts apps/web/src/features/transactions
git commit -m "feat(web): view models of the redesign v2 Home sections"
```

---

### Task 5: The `home` and `transactions` routers (TDD)

**Files:**
- Create: `apps/web/src/features/transactions/composerData.ts`
- Create: `apps/web/src/server/trpc/routers/home.ts`, `transactions.ts`
- Create: `apps/web/src/server/trpc/routers/home.test.ts`, `transactions.test.ts`
- Modify: `apps/web/src/server/trpc/router.ts`

- [x] **Step 1: Write the failing guard and integration tests**

Follow `src/server/trpc/routers/search.test.ts` (same harness, `callerFor`, `seedOnboarded`, `FIXTURE_NOW`).

`home.test.ts`:

1. «refuses a request without a session»: `home.remaining({})` rejects with `UNAUTHORIZED`.
2. «gives each user their own figures»: seed A and B; A saves an expense (through
   `caller.transactions.save`); `home.remaining` of A has `spent` > 0 and of B has `spent` 0.
3. «reads the projection one time for a batch»: build one context with a counting `load` (see
   `src/server/trpc/context.test.ts`), call `remaining`, `calendar` and `budgets` on it, expect one read.
4. «falls back to the current period for a date ahead»: `home.remaining({ period: '2099-01-01' })` returns the
   period that contains the date of `FIXTURE_NOW`.

`transactions.test.ts`:

1. «refuses a request without a session» on `byPeriod` and on `save`.
2. «saves, lists, deletes and restores»: `save` answers `{ ok: true, id }`; `byPeriod` then holds the row;
   `delete` removes it; `restore` puts it back.
3. «a refused write carries its reason»: `save` with an `id` that does not exist rejects with a `TRPCError`
   whose `cause` is a `WriteFailed` with the reason `notFound` (code `NOT_FOUND`).
4. «a form with a missing field is a refused write»: `save` with an empty `buffer` rejects with `BAD_REQUEST`.
5. «user B cannot delete a row of user A»: rejects with `NOT_FOUND`, and the row of A stays.
6. «the composer data holds the live accounts with their balance» (`transactions.composer`).

- [x] **Step 2: Run and make sure that they fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers`
Expected: FAIL, `caller.home` is undefined.

- [x] **Step 3: Write the composer data**

`src/features/transactions/composerData.ts` exports `composerData(scope: FinanceScope)`. It returns plain JSON:

```ts
export interface ComposerData {
  accounts: { id: string; name: string; icon: string; colorIndex: number | null; balance: number }[];
  categories: {
    id: string;
    name: string;
    icon: string;
    colorIndex: number | null;
    direction: 'expense' | 'income';
    parentId: string | null;
  }[];
  tags: { id: string; name: string }[];
  /** The account of the newest transaction, or the first live account. */
  defaultAccountId: string | null;
  /** The quick chips of the bar: `recentPayees(data.transactions, today)`. */
  recent: PayeeSuggestion[];
  /** What `payeeSuggestions` reads, so «Dove» filters in the browser without a request. */
  history: { kind: TransactionKind; date: LocalDate; description: string; accountId: string; categoryId: string | null }[];
}
```

Rules: only live accounts that a transaction can use (read `src/features/transactions/formView.ts`: it already
decides which accounts and categories the full form offers; reuse its functions). Live categories only. Tags in
the order of `listView` (by name). `history`: the transactions of the last 400 days that are not transfers and
have a description, newest first.

- [x] **Step 4: Write the routers**

```ts
// apps/web/src/server/trpc/routers/home.ts
import {
  homeBudgets,
  homeCalendar,
  homeRemaining,
  homeStart,
  homeUpcoming,
} from '../../../features/home/homeSections';
import { router, userProcedure } from '../init';
import { financeScope, periodInput } from '../scope';

/** One procedure for each section of Home that loads alone (tRPC spec §04). */
export const homeRouter = router({
  remaining: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => homeRemaining(await financeScope(ctx, input.period))),
  calendar: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => homeCalendar(await financeScope(ctx, input.period))),
  budgets: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => homeBudgets(await financeScope(ctx, input.period))),
  upcoming: userProcedure
    .input(periodInput)
    .query(async ({ ctx, input }) => homeUpcoming(await financeScope(ctx, input.period))),
  gettingStarted: userProcedure.query(async ({ ctx }) => homeStart(await financeScope(ctx, undefined))),
});
```

```ts
// apps/web/src/server/trpc/routers/transactions.ts
import { EMPTY_FILTERS } from '@saldo/core';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { composerData } from '../../../features/transactions/composerData';
import { listView } from '../../../features/transactions/listView';
import { createTag } from '../../write/tags';
import {
  deleteTransaction,
  restoreTransaction,
  saveTransaction,
  transactionInputSchema,
} from '../../write/transactions';
import { postedVersion } from '../../write/writeChanges';
import { router, userProcedure } from '../init';
import { financeScope, periodInput } from '../scope';
import { unwrapWrite, WriteFailed } from '../writeFailed';

export const transactionsRouter = router({
  /** Every row of one period, by day, and the rows after today behind «In arrivo» (tRPC spec §04). */
  byPeriod: userProcedure.input(periodInput).query(async ({ ctx, input }) => {
    const scope = await financeScope(ctx, input.period);
    const view = listView({
      data: scope.data,
      filters: EMPTY_FILTERS,
      today: scope.today,
      period: scope.period,
      kindLabel: (kind) => scope.t(`kinds.${kind}`),
    });
    return {
      period: { start: scope.period.range.start, end: scope.period.range.end },
      days: view.days,
      upcomingDays: view.upcomingDays,
    };
  }),

  /** What the composer and the add sheet need: accounts, categories, tags and payees. */
  composer: userProcedure.query(async ({ ctx }) => composerData(await financeScope(ctx, undefined))),

  /** In place of `saveTransactionAction`: the same schema, the same write function. */
  save: userProcedure.input(transactionInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveTransaction(ctx.db, ctx.user.id, input, ctx.now);
    if (!result.ok && 'missing' in result) {
      // The island checks `missingForSave` before it sends: a missing field here is a broken client.
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'invalid',
        cause: new WriteFailed('invalid'),
      });
    }
    return unwrapWrite(result);
  }),

  delete: userProcedure
    .input(z.object({ id: z.string().min(1), expectedUpdatedAt: z.string().min(1).optional() }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await deleteTransaction(
          ctx.db,
          ctx.user.id,
          input.id,
          ctx.now,
          input.expectedUpdatedAt === undefined ? undefined : postedVersion(input.expectedUpdatedAt),
        ),
      ),
    ),

  /** «Annulla» after a delete. It works for 10 minutes (§17.1.3). */
  restore: userProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await restoreTransaction(ctx.db, ctx.user.id, input.id, ctx.now)),
    ),

  /** «Crea «X»» in the composer's tag popover. */
  createTag: userProcedure
    .input(z.object({ name: z.string().max(200) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await createTag(ctx.db, ctx.user.id, input.name, ctx.now)),
    ),
});
```

Read the signatures of `deleteTransaction`, `postedVersion` and `createTag` before you keep this code. If
`deleteTransaction` needs a version, make its last parameter optional in the write function and add one test
for a delete without a version. If a signature differs, follow the code and fix this plan in the same commit.

Add both routers to `src/server/trpc/router.ts`:

```ts
export const appRouter = router({
  home: homeRouter,
  search: searchRouter,
  transactions: transactionsRouter,
});
```

- [x] **Step 5: Run, then commit**

Run: `rtk proxy pnpm --filter web test src/server/trpc`
Expected: PASS.

```bash
git add apps/web/src/server/trpc apps/web/src/features/transactions/composerData.ts
git commit -m "feat(web): the home and transactions tRPC routers"
```

---

### Task 6: The client pieces of a write

**Files:**
- Create: `apps/web/src/client/invalidate.ts`
- Create: `apps/web/src/features/transactions/useAddTransaction.ts`

Read the `@trpc/tanstack-react-query` docs for `pathFilter`, `queryKey`, `mutationOptions` and optimistic
updates before you write this task. Follow the docs when they differ from the text below.

- [x] **Step 1: `useFinanceInvalidation`**

A hook that returns `() => Promise<void>`. It invalidates the routers that read `UserData` (tRPC spec §05):
`home` and `transactions` now. Write the list in one place with a comment: 3.3 adds `stats`, 3.4 adds
`accounts`.

- [x] **Step 2: `useAddTransaction`**

A hook for the composer's `onSubmit` and `onCreateTag`. Its contract:

```ts
export function useAddTransaction(input: {
  /** The start date of the period on screen: the list to change at once. */
  period: LocalDate;
  data: ComposerData;
  def: PeriodDef;
  today: LocalDate;
  /** `toTransactionInput` reads the buffer with the currency's minor digits. */
  minorDigits: MinorDigits;
  strings: {
    created: string;
    addedToPeriod: (range: string) => string;
    undo: string;
    /** The toast of a refused write, from its `data.reason` (`null` for a network error). */
    failed: (reason: string | null) => string;
  };
  /** «27 ott – 26 nov» for a period that holds a date. */
  periodLabel: (date: LocalDate) => string;
}): {
  submit: (values: TransactionFormValues, note: string) => Promise<boolean>;
  createTag: (name: string) => Promise<string | null>;
};
```

Rules (tRPC spec §05, figure 3):

1. `submit` builds the input of `transactions.save` from the form values (`id: null`, `toAccountId: null`,
   `excludeFromTotals: false`, `note`).
2. `onMutate`: cancel the running fetches of `transactions.byPeriod` for the period of the date, keep a
   snapshot, and put a provisional row in the cached list: in the day of its date (make the day when it does
   not exist, in date order), or in `upcomingDays` when the date is after today. Give the row
   `id: 'pending-<n>'` and the title, subtitle, icon, colour and amount that `transactionRow` gives the real
   row (read `packages/core/src/views/transactionRow.ts`). Do not change a total: the totals refresh from the
   server. If the cache has no list for that period, change nothing.
3. `onError`: put the snapshot back and show the toast `failed` (use the feature's `writeErrors` mapping if
   `app/(app)/transactions/` has one; map `data.reason` to its string).
4. `onSettled`: call `useFinanceInvalidation`.
5. On success: show the toast `created`, or `addedToPeriod(range)` when the date is outside the period on
   screen (`periodContaining(def, date).start !== period`). The toast has «Annulla»: it calls
   `transactions.delete({ id })` and then invalidates.
6. `submit` resolves `true` at once after `onMutate` (the composer empties itself and stays open for the next
   row) and `false` when the input cannot be built. `createTag` calls `transactions.createTag` and answers the
   id, or `null` on failure.

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`

```bash
git add apps/web/src/client/invalidate.ts apps/web/src/features/transactions/useAddTransaction.ts
git commit -m "feat(web): the optimistic add and the finance invalidation"
```

---

### Task 7: The page frame and the islands

**Files:**
- Rewrite: `apps/web/app/(app)/home/page.tsx`, `home.module.css`
- Create: `apps/web/app/(app)/home/HomeView.tsx`, `HomeRemaining.tsx`, `HomeCalendar.tsx`, `HomeBudgets.tsx`,
  `HomeList.tsx`, `HomeStart.tsx`, `HomeAdd.tsx`, `homeContext.ts`, `apps/web/src/i18n/homeMessages.ts`,
  `apps/web/src/ui/Rich.tsx`
- Modify: `apps/web/src/ui/PeriodPill.tsx`, `SplitLayout.module.css`, `AmountText.tsx`, `TabBar.module.css`,
  `apps/web/src/ui/composer/*`
- Delete: `apps/web/app/(app)/home/loading.tsx`, `loading.module.css`

**Changes from the first text of this task (the code wins):**

- Step 1: the islands get `homeMessages(catalog)`, a slice of the catalog, and build `t` with `makeTranslator`.
  This is the pattern of `formMessages.ts`. A strings object of every label was too large, and the functions of
  `ComposerStrings` cannot cross the server boundary.
- Step 2: `HomeView` also takes `neighbours`, `minorDigits` and `messages`. The period label is
  `formatPeriodRange`, as on the other pages. `homeContext.ts` gives the islands the frame, `t` and the chosen
  day.
- Step 3: below 760 px, `SplitLayout` `agenda` is one flex column, and its two columns are `display: contents`.
  Home orders its sections with `order`. The shell's FAB hides when a page has the add sheet's bar
  (`data-add-bar`).
- Step 4: the figure uses the new `AmountText` size `heroCard` (44 px, cents at 22 px).
- Step 6: the budget form reads `category` and `amount`. «Imposta» links to
  `/profile/budgets?new&category=<id>&amount=<amount>`, as the suggestions of Budget do.
- Step 7: `Composer` and `AddSheet` take an optional `open` and `onOpenChange`. A category takes an optional
  `kind`, and `categoriesFor` filters by the kind of the form. The popovers of the chips get `z-index: 50`: the
  sticky day heads of the list covered them. On Home, `N` opens the composer (its own capture listener). The
  top bar's «Nuova transazione» and the palette still open the full form, which also makes a transfer.

- [x] **Step 1: The strings object**

`homeStrings.ts` exports `homeStrings(frame: PageFrame): HomeStrings`, a plain object that the server builds
with `t` and gives to the islands. An island never imports a catalog. It holds every label of this page: the
keys of plan 3.1a, the keys of `home` that stay (`remaining`, `leftover`, `expenses`, `dayOf`, `closedCycle`,
`upcoming`, `allTransactions`, `startTitle`, `startProgress`, `step*`), `targets.allBudgets`,
`txForm.today`, `txForm.yesterday`, `transactions.created`, `common.undo` (find the real key of «Annulla»),
`web.status.*` and the `ComposerStrings` (take the mapping from the keys of `web.composer`; the functions
`periodLine`, `shortDate` and `monthTitle` cannot cross the server boundary, so give the island the templates
and build the functions in `HomeAdd.tsx` with `@saldo/i18n/format`).

A string with `<b>` (`onlyDay`, `emptyDay`, `previousClosedLeft`) goes to the island as it is. Render it with
a small `Rich` component (the old `page.tsx` has one: move it to `src/ui/Rich.tsx` and reuse it).

- [x] **Step 2: The server page**

```tsx
// apps/web/app/(app)/home/page.tsx
import { formatDayMonth } from '@saldo/i18n';
import { periodSteps } from '../../../src/features/period/periodParams';
import { readFrame } from '../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { HomeView } from './HomeView';
import { homeStrings } from './homeStrings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Home (docs/redesign.md 3.1): the server draws the frame and starts the queries; the islands show the data,
 * one section at a time (tRPC spec §04).
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const frame = await readFrame(searchParams);
  const { period, def, today, locale } = frame;
  const input = { period: period.range.start };
  prefetch(trpc.home.remaining.queryOptions(input));
  prefetch(trpc.home.calendar.queryOptions(input));
  prefetch(trpc.home.budgets.queryOptions(input));
  prefetch(trpc.home.upcoming.queryOptions(input));
  prefetch(trpc.home.gettingStarted.queryOptions());
  prefetch(trpc.transactions.byPeriod.queryOptions(input));
  prefetch(trpc.transactions.composer.queryOptions());
  const steps = periodSteps(def, period.range, today, '/home');
  return (
    <HydrateClient>
      <HomeView
        // A new period starts with no chosen day and a closed composer.
        key={period.range.start}
        period={{ ...period.range, isCurrent: period.isCurrent }}
        periodLabel={`${formatDayMonth(period.range.start, locale)} – ${formatDayMonth(period.range.end, locale)}`}
        steps={steps}
        today={today}
        def={def}
        currency={frame.currency}
        locale={locale}
        strings={homeStrings(frame)}
      />
    </HydrateClient>
  );
}
```

`minorDigits` for the composer: take it where `app/(app)/transactions/page.tsx` takes it for the full form.
The neighbour periods for the hover prefetch: give `HomeView` the start dates of the previous and the next
period (`shiftPeriod`), beside `steps`.

- [x] **Step 3: `HomeView` — the layout and the chosen day**

`'use client'`. It owns one state: `selectedDay: LocalDate | null`. A click on a calendar day sets it; a second
click on the same day, or «Tutti i giorni», clears it. It renders:

1. `PageTitleBar`: `title` «Home» (`tabs.home`; find the real key), `period` = `PeriodPill` with the `steps`
   hrefs, `meta` = `home.dayOf` or `home.closedCycle`, `trailing` = `SaveStatus`. Add two optional props to
   `PeriodPill`, `previousIntent` and `nextIntent` (the result of `useIntentPrefetch`), and spread them on the
   links. On intent, prefetch the six period queries of the neighbour period.
2. The previous-close line (`prevNote`, CSS `.e-prev`): from `home.remaining`, when `previousClose` is not
   null. «Rivedi» links to the previous period.
3. `SplitLayout kind="agenda"`: `first` = one card with three sections (`HomeRemaining`, `HomeCalendar`,
   `HomeBudgets`), `second` = `HomeList`.

Each section sits in its own `AsyncSection` with a skeleton of its real shape (mockup `agenda2`, the
`S.loading` branch, line 1073: the left card with a 7 × 5 grid, the list with a bar and six rows). The strings
of `AsyncSection` are `web.status.sectionError` and `common.retry`.

Widths (mockup lines 474–517 and 657–666): the left card is sticky; 320 px at 1024, 288 px at 834. Check that
`SplitLayout` `agenda` already does this; fix `SplitLayout.module.css` if it does not.

Below 760 px the page is the phone layout (mockup `home`, line 1001), in this order: the summary without a
card, the budget chips in a horizontal scroll, the calendar card with the «Settimana / Mese» switch, «Per
iniziare» when it shows, the list by day. The composer bar is hidden there and `AddSheet` takes its place
(`composer.module.css` already hides one or the other).

- [x] **Step 4: `HomeRemaining`**

Reads `home.remaining`. Mockup: `.a2-sum`, `.hero-amt`, `.pace`, `.pace-cap`.

| `state` | Label | Figure | Under the figure |
| --- | --- | --- | --- |
| `full` | `home.remaining`, or `home.leftover` on a closed period | `remaining`, with small decimals (`AmountText size="hero" faintCents`); the over-limit colour when it is negative | The pace bar: fill = `ratio` (capped at 100%), tick at `pace` when it is not null. Caption: «Uscite» + `spent` on the left; `home.vsUsualShort` with the signed `usualGap` on the right (attention colour above 0, positive colour at or below 0). No right part when `usualGap` is null. |
| `noIncome` | `home.spentInPeriod` | `spent` | `home.noIncomeNote` |
| `empty` | `home.remaining` | a faint zero | `home.noMovementNote` |

- [x] **Step 5: `HomeCalendar`**

Reads `home.calendar`. Props: `selectedDay`, `onSelectDay`, `today`, `locale`. Mockup: `calendar` (933), CSS
286–306.

- The grid follows the period, not the month: use `periodWeeks(start, end, firstWeekdayFor(locale))` of
  `@saldo/ui` and `@saldo/i18n`. Weekday initials on top, in the order of the first weekday.
- A cell is a `<button>` with `aria-pressed`. It shows the day number; the spend in whole units of the
  currency, without the symbol (mockup `Math.round(v / 100)`: round with the currency's minor digits); the
  stack of `segments` under it (2 px high, one `flex` part for each segment, category colours).
- The cell's background is the heat step `level` (the `heatmap` palette that `HeatCalendar` of
  `src/ui/charts/` uses; reuse its class names or its helper).
- A future day has no heat. It shows `upcomingIcons` (two at most) and the upcoming amount.
- Today has the «today» ring; the chosen day has the «selected» style.
- Desktop: a tooltip on hover with `home.daySpent`, `home.dayNoExpense` or `home.dayUpcoming` (reuse the
  tooltip of the charts if it fits a button; else the `title` attribute is not enough: use `aria-label` plus
  the same text in a tooltip). The legend under the grid: `home.calendarHint` and the heat scale with the
  «less / more» strings that `HeatCalendar` uses.
- Below 760 px: the card head shows `home.calendar`, `home.perDay` and the switch `home.calendarMonth` /
  `home.calendarWeek`. Closed, the grid shows only the week of the chosen day, or of today.
- Keyboard: the arrow keys move between the days (roving `tabindex`, see `src/ui/rovingRadios.ts`).

- [x] **Step 6: `HomeBudgets`**

Reads `home.budgets`. Mockup: `.a2-bud`, `.br`, `budEmpty` (1115), `.bchip` (1020).

- Desktop, with budgets: one row for each id in `atRiskIds` (category icon, name, and on the right
  `home.budgetOver` with `−left` in the over colour, or `home.budgetLeftOverPace` with `left`). No id at risk:
  one row, `home.budgetsFine`. Under the rows: the link `targets.allBudgets` to `/profile/budgets`.
- Below 760 px, with budgets: every item as a chip (icon and name; `left`, or `home.budgetOver`; a bar with
  the fill `ratio` and the tick `pace`). A chip links to `/profile/budgets?b=<id>`.
- No budget: `home.noBudgetTitle`, `home.noBudgetBody`, then one row for each suggestion (icon, name,
  `home.usually`, the button `home.setBudget` → `/profile/budgets?new&c=<categoryId>`; check which parameter
  the budget form reads for a preset category, and add none if it reads none: link to `/profile/budgets?new`).
  No suggestion: one button, `home.setABudget`.

- [x] **Step 7: `HomeAdd`**

Reads `transactions.composer` and uses `useAddTransaction`. It renders `Composer` and `AddSheet` with the same
`ComposerProps` (see `ComposerPreview.tsx`). Rules:

- `accounts`: `balanceLabel` with `formatMoney`; `colour` and the category `colour` are
  `var(--category-<n>)` through `paletteIndex` of `src/ui/IconBox`.
- `categories`: the list for the form's kind. Read how `ComposerChips` filters by kind; if it does not, give
  the composer both kinds and fix the filter there.
- `suggest`: `(query) => payeeSuggestions(data.history, query)`.
- `presetDate`: `selectedDay` when it is today or before; otherwise undefined. When the chosen day is a past
  day, the bar's text is `home.barForDay` (the composer takes the bar text in `strings.bar`).
- A closed period (not current) has no composer and no add sheet.
- `Shortcuts.tsx` of the shell may also listen to `N`. Make sure that on Home `N` opens the composer one time
  only.

- [x] **Step 8: `HomeList` and `HomeStart`**

`HomeList` reads `transactions.byPeriod` and `home.upcoming`. It is the right box (mockup `.a2-box`). From top
to bottom:

1. `HomeAdd` (the bar, or the open composer).
2. The filter bar, when a day is chosen: `home.onlyDay` and the button `home.allDays`.
3. `HomeStart`, when it shows.
4. The feed (mockup `feed`, 963): one group for each day, newest first. Head: «Oggi» / «Ieri» /
   the weekday with a capital letter, then the date, then `home.upcomingTag` for a day after today, then the
   day's `net`, signed. Rows: `ListRow`-style links to `/transactions?t=<id>`, as the old Home rows (icon in
   the category colour, title, the ↻ mark, subtitle, `AmountText`). A provisional row (`id` starts with
   `pending-`) is not a link.
   - No chosen day: the first seven days with rows, then the link `home.allTransactions` to `/transactions`
     (keep the `?p=` of the period).
   - A chosen day: only that day; a day after today takes its rows from `upcomingDays`.
   - An empty chosen day: `home.emptyDay` and, for a day up to today in the current period, the button
     `home.addForDay` (it opens the composer or the sheet). A day after today: `home.emptyFutureDay`.
   - The period has no row at all and «Per iniziare» does not show: `transactions.empty` with
     `transactions.emptyBody` (the `EmptyState` of today).
5. «In arrivo», folded (mockup `.a2-up`): only when no day is chosen, the period is current and
   `home.upcoming.count` > 0. A `<button aria-expanded>` with `home.upcoming`, `home.upcomingFold` (plural, with
   the period end) and the `expense` figure. Open, it lists `rows` with the date in the subtitle.

`HomeStart` reads `home.gettingStarted`. Mockup: `checklist` (1110), CSS 535–555. Head: `home.startTitle`,
`home.startProgress`, and `home.startHide` when `canHide`. A progress bar. Four steps: a done step has the
check and, for the account, `home.stepAccountDone` with the name; the first open step has the filled button,
the others the ghost button. Actions: `transaction` opens the composer (or the sheet); `budget` →
`/profile/budgets?new`; `goal` → `NEW_GOAL_HREF`; `account` → `/accounts?new`. «Nascondi» writes
`localStorage['saldo.home.startHidden'] = '1'` in a `try/catch` and hides the card; read the flag in an effect
(not during render: the server has no `localStorage`).

- [x] **Step 9: Check in the browser**

Start the app (see `apps/web/README.md`, or the `docker-compose` recipe in `docs/self-hosting.md`; the
maintainer's machine has Postgres in the container `saldo-dev-postgres`). Seed an account with the e2e
fixtures or by hand. Compare with the mockup at 1280, 1024, 834 and 390 px, in the light and the dark theme,
for these states: full, first run, first day of a period, no budget, an empty chosen day, a future chosen day,
a closed period. Add one expense with the composer and one with the sheet. Make sure that the console shows no
error and that a period change does not reload the page.

- [x] **Step 10: Commit**

```bash
git add apps/web/app/\(app\)/home apps/web/src/ui
git commit -m "feat(web): the redesign v2 Home on tRPC"
```

Make more than one commit if it helps a reviewer: one for the frame and the left card, one for the list and
the composer.

---

### Task 8: Playwright

**Files:**
- Modify: `apps/web/e2e/home-stats.spec.ts`, `apps/web/e2e/empty-states.spec.ts`

- [x] **Step 1: Rewrite the Home tests**

Read the helpers in `apps/web/e2e/support/` first. In `home-stats.spec.ts`, replace the tests of the
`Home` block. Keep the tests of Statistics as they are.

1. «shows what is left, the calendar and the list»: seed an income and expenses; expect the «Rimasto» figure,
   one calendar cell with its amount, one day group with its net.
2. «adds an expense with the popovers» (`docs/redesign.md` 3.1, Tests): press `N`, type the amount and «Dove»,
   choose the category, the account and yesterday's date with the popovers, press Enter. Expect the row under
   «Ieri», the toast `transactions.created`, the status `web.status.saved`, and a smaller «Rimasto». Click
   «Annulla» on the toast: the row goes away.
3. «a chosen day filters the list and presets the date»: click a past day; expect the filter bar and only that
   day's rows; open the composer and expect its date chip to show that day; «Tutti i giorni» brings the list
   back.
4. «names the budgets at risk»: seed one budget over its limit and one within it; expect the over one in the
   left card and the link to all budgets.
5. «goes to a closed period without a reload»: click ‹; expect `home.closedCycle`, `home.leftover` and no
   composer bar.

In `empty-states.spec.ts`, update the Home tests: «Per iniziare» with its four steps for a new account, and
«Nascondi» after two done steps.

- [x] **Step 2: Run the two files**

Run from `apps/web`: `rtk proxy pnpm exec playwright test home-stats.spec.ts empty-states.spec.ts`
(on a second checkout add `E2E_PORT=3171 E2E_DB_PORT=54371`).
Expected: PASS.

- [x] **Step 3: Commit**

```bash
git add apps/web/e2e
git commit -m "test(web): the redesign v2 Home end to end"
```

---

### Task 9: Remove what the new Home replaced, gates, docs

- [x] **Step 1: Remove the old pieces (`docs/redesign.md` 1.6)**

Delete `src/features/home/homeView.ts`, `homeView.test.ts`, `trend.ts`, `trend.test.ts`, and each file that
only they or the old page used. For each candidate, search for importers first:

```bash
rtk proxy grep -rn "TrendScrub\|features/home/homeView\|features/home/trend\|PeriodHeader\|TargetRing" apps/web --include="*.ts" --include="*.tsx"
```

Delete a file only when the search finds no importer. Do not delete `readPage`, `PanelSwitch`, `NavPending` or
`refreshAfterWrite`: other pages use them until they move. Do not remove strings from the catalogs: the phone
reads some of them until plan 3.1c is done.

What this step removed: `homeView.ts`, `trend.ts`, their tests, and `src/ui/charts/TrendScrub.*`, which only the
old page used. `features/assistant/parity.test.ts` compared `list_goals` with `homeView`: it now compares it with
`goalViews`, the figures of `/profile/goals`. The e2e helpers `homeFigure` and `labelStart` had no user left.
`transactions.spec.ts` read the old figures of Home, and `command-palette.spec.ts` pressed ⌘K before Home had
hydrated: both now read the new Home.

- [x] **Step 2: Run the gates**

```bash
rtk proxy pnpm lint
fnm exec --using=22 rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` line, no TypeScript error, every test passes. A failure that `main` also has is not from
this plan: name it in your report.

- [ ] **Step 3: Docs**

In `docs/redesign.md` §3.1, tick «Web» and add one line with the places: `apps/web/app/(app)/home/`,
`src/server/trpc/routers/home.ts` and `transactions.ts`, `src/features/home/homeSections.ts`. Under 1.6, add
«Home moved (3.1)». Tick the checkboxes of this plan.

- [x] **Step 4: Commit and report**

```bash
git add -A apps/web docs
git commit -m "chore(web): remove the server-rendered Home, and tick 3.1 web"
```

Report: the commits, the output of the gates, the result of the Playwright files, the browser states that you
checked, and every place where you did not follow this plan, with the reason.
