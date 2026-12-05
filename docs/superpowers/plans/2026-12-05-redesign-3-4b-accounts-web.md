# Redesign v2 — 3.4b Accounts and archive on the web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move `/accounts` of the web app to tRPC and to the redesign v2 layout «Dettaglio accanto»
(`docs/redesign.md` 3.4): the list card on the left (net worth, spendable total, the groups, «Obiettivi», «Archivio»
that opens in place), the detail card on the right, the read-only detail of an archived account or a closed goal,
and «Annulla» after each archive and restore.

**Architecture:** The page server component draws the frame and starts the queries. One client island,
`AccountsView`, holds the selection (in the URL) and the open archive. Each section reads its own procedure of a
new `accounts` router inside its own `AsyncSection` (tRPC spec §04). The server calculates with the core views of
plan 3.4a (`accountsOverview`, `accountDetailView`, `archiveList`); the island calculates no money. The writes
are tRPC mutations with a toast and «Annulla».

**Tech Stack:** Next.js 16 App Router, tRPC 11 with TanStack Query, CSS modules with `@saldo/ui` tokens,
`balanceLineGeometry` of `@saldo/ui`, Playwright, Vitest with PGlite.

**Branch:** `redesign/3-4-accounts`. Plan 3.4a must be done first (its commits are on the branch). Do not push.

**Runs in parallel with plan 3.4c (Expo), in the same checkout.** Follow these rules:

- You may change only these paths:
  - `apps/web/**`;
  - `docs/redesign.md`, the §1.6 sentence only (Task 9);
  - this plan file (the ticks).
- Do not change `packages/*`, `apps/mobile/*` or `apps/site/*`. If a rule or a string is missing, stop and report
  it.
- Commit with a pathspec: `git commit -m "…" -- apps/web <other paths of this list>`. Before the first commit of a
  new file, run `git add <that exact path>`.
- Never use `git add -A`, `git add .`, `git commit -a`, `git stash`, `git reset`, `git checkout` or `git restore`.
  The other agent has uncommitted work in the same checkout.

---

## Read first

1. `docs/superpowers/specs/2026-11-19-web-client-trpc.html` §04–§07.
2. The Statistics page of 3.3 is the model of a page on tRPC: `apps/web/app/(app)/stats/` (`page.tsx`,
   `StatsView.tsx`, `statsContext.ts`, `useCategoryFilter.ts` for a URL state that re-syncs on a soft navigation),
   `apps/web/src/features/stats/statsSections.ts` (the `WeakMap` memo) and
   `apps/web/src/server/trpc/routers/stats.ts`.
3. The mutations with «Annulla» of 3.2: `apps/web/src/server/trpc/routers/transactions.ts` (`delete`, `restore`)
   and their client in `apps/web/app/(app)/transactions/`. `useToast` is in `apps/web/src/ui/ToastProvider.tsx`.
4. The «Decisions», the core views and «Reused keys» of
   `docs/superpowers/plans/2026-12-05-redesign-3-4a-accounts-core-strings.md`, then
   `packages/core/src/views/accountViews.ts`.
5. The mockup, if `docs/design/redesign-v2/conti.html` is on your machine. Use the `Confirmed` variant. Sources in
   `docs/design/redesign-v2/.src-conti/`: `conti.js` (`deskPage` 129–133, `worthCard` 69–74, `accRow` 77–78,
   `subOf` 44–45, `goalRow` 79–80, `goalsBox` 82–85, `lists` 86–90, `txList` 93, `detailOf` 101–116,
   `lineChart` 54–62, `firstAccount` 119–120, `skel` 127), `archived.js` (18–53), `narrow.js`, `css.css`.
6. The page of today: `apps/web/app/(app)/accounts/page.tsx` and the files beside it. You replace it. Keep its
   goal panel content (lines 462–573): the new goal card shows the same content in the mockup layout.

## Decisions

The planner took these decisions on 2026-12-05. The user has not confirmed them yet. They go to the user for a last confirmation with the report.

- **Q5.** The trailing sub-line of an account row is the period net with `accounts.periodDelta`
  (`OverviewRow.periodNet`). A credit card in debt shows «Da rimborsare» (`accounts.toRepay`) in its place.
- **Q6/Q7.** The account forms stay as today (plan 3.5 changes them). «Archivia conto» stays where it is today:
  the foot of the detail and the foot of the edit form. It opens the confirm with the new copy, and the toast has
  «Annulla».
- **Q8.** A goal row opens the goal card on the right: today's goal content in the mockup layout. The buttons keep
  the names `goals.setAside` and `goals.withdraw`.
- **Q12.** «Saldato» (`accounts.paidShort`) stays. `accounts.creditNote` stays under the credit card box.
- **Q14/Q15.** «Salda carta», «Trasferisci» and «Nuova transazione» are links into the new-transaction form of
  Transactions (`/transactions?new&…`). The prefill takes `amount`, `date` and `kind` too. The server builds the
  «Salda carta» link from `CreditCardBox.settlement`.
- **Q16.** The archive confirm reads `accounts.archiveConfirmTitle` and `accounts.archiveConfirmBody`.
- **Q20/Q21. The URL:**
  - `?a=<id>` selects an account. The id of an archived account opens its read-only detail.
  - `?g=<id>` selects a goal. The id of a closed goal opens its read-only detail.
  - `?archive` opens «Archivio» in place.
  - On the desktop without a selection, the detail shows the first account of «Da spendere».
  - At 959 px and less, the page shows the list only. With a selection, it shows the detail only, as a page with
    «‹ Conti».

## Decisions made while writing this plan

- **The router:** queries `overview`, `detail({ id })`, `trend({ id })`, `goal({ id })`, `archive`, `form`;
  mutations `archiveAccount`, `restoreAccount`, `restoreGoal`, `undoGoalRestore`, `closeGoal`. `accounts.archive`
  is the read of «Archivio», as tRPC spec §04 lists it. `goal` and `form` are new: the goal card and the account
  forms load alone.
- **«Annulla» after a goal restore** sends back the `GoalRestoreSnapshot` that `restoreGoal` returned. A new write
  `undoGoalRestore` writes it back. It refuses with `conflict` when the goal is not empty any more
  (`canUndoGoalRestore`).
- **«Annulla» after an account restore** archives the account again (no version check). It then opens its
  read-only detail. «Annulla» after an archive restores the account and opens its detail.
- **«Chiudi obiettivo» becomes the mutation `accounts.closeGoal`.** Its question stays as today. It has no
  «Annulla»: plan 3.5 decides that.
- **The forms open in the right card** in place of the detail (`?new`, `?new&type=<type>`, `?a=<id>&edit`). At
  959 px and less they open as a page with «‹ Conti». `PanelSwitch` leaves this page.
- **An old link `?archived` opens `?archive`.**
- **The sparklines of the list hide at 1199 px and less** (the limit of `SplitLayout kind="listDetail"`); the mockup
  hides them at 1100 px. Do not add a limit.
- **The axis labels of the line are whole units** (`formatMajor(value, currency, locale, 'negative')`), not
  «4,6k».
- **`archivedView.ts` goes away.** Profilo → Obiettivi reads `archiveList` of core, with `dayOf` of the server.
- **«Salda carta» fills the amount of the statement** (`settlement.amount`). The web form has no chip «Estratto
  conto» / «Tutto il saldo» (the phone has them). Plan 3.5 decides.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22
(`eval "$(fnm env)" && fnm use 22`). Run a web test file with `rtk proxy pnpm --filter web test <path>` (no `--`).

---

## Decisions made while implementing this plan

These differ from the tasks above. The code follows them.

- Tasks 4 to 7 are one commit. The island imports every card, so a commit for each task does not build.
- With no selection, the server page waits for `accounts.overview` and prefetches `detail` and `trend` of
  `firstId`. A query that the server render did not start fails in that render.
- The server formats the goal sentences. A client component cannot import the root of `@saldo/i18n`.
- «Salda carta» names the month with `formatMonthYear`, as the phone does.
- `firstId` is the first spendable account, else the first savings account.
- With no account and no selection, «Che conto vuoi aggiungere?» fills the page. The split starts at a selection.
- `accounts.form` takes `type` as a string. An unknown type opens the form with the default type.
- `restoreGoal` returns `before: null` when the goal has no `archivedAt`.
- `PageTitleBar` takes `trailing`, not `actions`.
- `FormFoot` gets `onCancel`. `Sparkline` gets `tone` and an end dot.
- `CloseGoal` keeps `useNavTransition` for «Registra la spesa». The link leaves the page.
- The `formView` tests had no prefill case. Task 1 adds four.

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/features/accounts/accountsSections.ts` | Create: one view-model function for each section. |
| `apps/web/src/server/trpc/routers/accounts.ts`, `accounts.test.ts` | Create: the `accounts` router. |
| `apps/web/src/server/trpc/router.ts` | Modify: add `accounts`. |
| `apps/web/src/client/invalidate.ts` | Modify: add `accounts`. |
| `apps/web/src/server/write/goals.ts` | Modify: add `undoGoalRestore`. |
| `apps/web/src/features/transactions/formView.ts`, `formView.test.ts` | Modify: the prefill takes `kind`, `date` and `amount`. |
| `apps/web/src/server/trpc/routers/transactions.ts` | Modify: `prefillInput` takes `kind` and `date`. |
| `apps/web/app/(app)/transactions/page.tsx`, `NewTransactionDialog.tsx` | Modify: `PREFILL_KEYS` and `NEW_PARAMS` take `kind` and `date`. |
| `apps/web/src/i18n/accountMessages.ts` | Modify: the namespaces that the island reads. |
| `apps/web/src/ui/SplitLayout.tsx`, `SplitLayout.module.css` | Modify: the prop `focus` for 959 px and less. |
| `apps/web/src/ui/charts/BalanceLine.tsx` | Create: the 8-month line with an axis and a tooltip. |
| `apps/web/app/(app)/accounts/page.tsx` | Rewrite: frame + prefetch. |
| `apps/web/app/(app)/accounts/AccountsView.tsx`, `accountsContext.ts`, `useAccountsUrl.ts` | Create: the island, its context and its URL state. |
| `apps/web/app/(app)/accounts/{ListCard,WorthBlock,AccountGroups,GoalsGroup,ArchiveInline}.tsx` | Create: the list card. |
| `apps/web/app/(app)/accounts/{AccountDetail,CreditBox,GoalsSplit,GoalDetail,ArchivedAccountDetail,ClosedGoalDetail,FirstAccount,FormCard}.tsx` | Create: the right card. |
| `apps/web/app/(app)/accounts/useAccountWrites.ts` | Create: the mutations with toast and «Annulla». |
| `apps/web/app/(app)/accounts/ArchiveAccount.tsx`, `CloseGoal.tsx` | Rewrite: tRPC mutations. |
| `apps/web/app/(app)/accounts/AccountForm.tsx` | Modify: `onSaved` in place of `afterSave` and `router.replace`. |
| `apps/web/app/(app)/accounts/accounts.module.css` | Rewrite. |
| `apps/web/app/(app)/profile/goals/page.tsx` | Modify: `archiveList` in place of `archivedView`. |
| `apps/web/src/features/assistant/parity.test.ts` | Modify: «list_accounts matches Conti» reads `accountsOverview`. |
| `apps/web/e2e/accounts-goals.spec.ts`, `empty-states.spec.ts`, `command-palette.spec.ts` | Modify. |
| `apps/web/app/(app)/accounts/{NetWorthChart,loading}.tsx`, `src/features/accounts/{accountsView,detailView,archivedView}.ts` and their tests, unused Server Actions | Delete (Task 9). |
| `docs/redesign.md` | Modify: §1.6 «Moved:». |

---

### Task 1: The prefill of the new-transaction form

**Files:**
- Modify: `apps/web/src/features/transactions/formView.ts`, `formView.test.ts`
- Modify: `apps/web/src/server/trpc/routers/transactions.ts`
- Modify: `apps/web/app/(app)/transactions/page.tsx`, `NewTransactionDialog.tsx`

«Salda carta» needs a transfer with an amount and a date. «Trasferisci» needs a transfer from the account.
«Nuova transazione» needs an expense on the account. Today `from` alone always makes a transfer, and `amount` is
read only with `closeGoal`.

- [x] **Step 1: Write the failing tests**

Add to the `prefill` tests of `apps/web/src/features/transactions/formView.test.ts`. Use the fixture and the
helper that the file already has to call `formView` with a prefill (it has tests for `from` / `to` and for
`closeGoal`). The new cases:

1. `{ from: <live account>, kind: 'expense' }` gives `kind: 'expense'`, `accountId` = that account,
   `toAccountId: null`.
2. `{ from: <live account>, kind: 'transfer' }` gives `kind: 'transfer'`, `accountId` = that account,
   `toAccountId: null`.
3. `{ from: <checking>, to: <card>, kind: 'transfer', amount: '30000', date: '2026-10-05' }` gives a transfer with
   `buffer` = `minorToAmountBuffer(30000, minorDigits)` and `date: '2026-10-05'`.
4. `{ from: <checking>, amount: '-5', date: 'tomorrow' }` ignores the amount and the date: `buffer: ''`, `date` =
   today, and `kind: 'transfer'` (no `kind`: the behaviour of today).

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter web test src/features/transactions/formView.test.ts`
Expected: FAIL on cases 1 and 3.

- [x] **Step 3: Extend the prefill**

In `formView.ts`, extend `FormPrefill` and the end of `prefillFor`:

```ts
/**
 * What a link may fill in a new form: «Accantona» / «Preleva» and «Salda carta» (`from`, `to`, `description`,
 * `amount`, `date`), «Trasferisci» and «Nuova transazione» of Conti (`from`, `kind`), «Registra la spesa»
 * (`closeGoal`, `amount`). Plain strings, as read from the URL; `amount` is in minor units.
 */
export interface FormPrefill {
  from?: string;
  to?: string;
  description?: string;
  closeGoal?: string;
  amount?: string;
  date?: string;
  kind?: string;
}
```

```ts
  const from = usable(prefill.from);
  const to = usable(prefill.to);
  const fallback = accounts.find((account) => !account.pocket && !account.archived)?.id ?? null;
  const amount = Number(prefill.amount);
  const buffer =
    Number.isInteger(amount) && amount > 0 ? minorToAmountBuffer(amount, minorDigits) : '';
  const date = prefill.date !== undefined && isLocalDate(prefill.date) ? prefill.date : today;
  // Without `kind`, a link with an account is a transfer (the goal links of phase 2).
  const kind: TransactionKind =
    prefill.kind === 'expense' || prefill.kind === 'income' || prefill.kind === 'transfer'
      ? prefill.kind
      : 'transfer';
  if (from === null && to === null) {
    return { closeGoalId: null, values: { ...emptyForm(today, fallback), description } };
  }
  return {
    closeGoalId: null,
    values: {
      ...emptyForm(date, from ?? fallback),
      kind,
      toAccountId: kind === 'transfer' ? to : null,
      buffer,
      description,
    },
  };
```

Import `isLocalDate` from `@saldo/core` if the file does not import it. Then:

- `transactions.ts` router: add `date: z.string().max(10)` and `kind: z.string().max(10)` to `prefillInput`, and
  copy them in `prefillOf`.
- `transactions/page.tsx`: `PREFILL_KEYS = ['from', 'to', 'description', 'closeGoal', 'amount', 'date', 'kind']`.
- `NewTransactionDialog.tsx`: `NEW_PARAMS` gets `'date'` and `'kind'`.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter web test src/features/transactions`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(web): the new-transaction link takes the kind, the date and the amount" -- apps/web
```

---

### Task 2: The sections and the undo of a goal restore

**Files:**
- Create: `apps/web/src/features/accounts/accountsSections.ts`
- Modify: `apps/web/src/server/write/goals.ts`

`accountsSections.ts` turns the core views into what the island draws. It holds no rule: names, labels, links and
formatted dates only. Every function takes the `FinanceScope` of `src/server/trpc/scope.ts`.

- [x] **Step 1: The memo and `dayOf`**

```ts
// apps/web/src/features/accounts/accountsSections.ts
import {
  ACCOUNT_TREND_MONTHS,
  type AccountsOverview,
  accountDetailView,
  accountsOverview,
  type ArchiveList,
  archiveList,
  bankBalanceSeries,
  type LocalDate,
  monthEndDates,
  type UserData,
} from '@saldo/core';
import { env } from '../../server/env';
import type { FinanceScope } from '../../server/trpc/scope';
import { todayFor } from '../../server/userData/today';

/**
 * One overview and one archive list for each `UserData` and day: the procedures of one batch share them. A write
 * makes a new `UserData` on the next request, and the old entries go with it.
 */
const overviewCache = new WeakMap<UserData, Map<string, AccountsOverview>>();
const archiveCache = new WeakMap<UserData, Map<string, ArchiveList>>();

function overviewOf(scope: FinanceScope): AccountsOverview {
  const key = `${scope.today}|${scope.def.kind}|${scope.def.startDay}`;
  const cached = overviewCache.get(scope.data)?.get(key);
  if (cached !== undefined) return cached;
  const overview = accountsOverview({
    accounts: scope.data.accounts,
    txs: scope.data.transactions,
    today: scope.today,
    def: scope.def,
  });
  const byKey = overviewCache.get(scope.data) ?? new Map<string, AccountsOverview>();
  byKey.set(key, overview);
  overviewCache.set(scope.data, byKey);
  return overview;
}

/** The user's day of an instant: «archiviato il …» in the user's time zone. */
export function dayOfFor(settings: FinanceScope['settings']): (iso: string) => LocalDate {
  return (iso) => todayFor(settings, env().defaultTimeZone, new Date(iso)).today;
}
```

Write `archiveOf(scope)` the same way, with `archiveList({ accounts, txs, today, dayOf: dayOfFor(scope.settings) })`.
Check the import path of `env` (`grep -rn "export function env" apps/web/src/server`).

- [x] **Step 2: The view models**

Write these functions. The types are the contract with the island: keep the names.

| Function | Returns | Source |
| --- | --- | --- |
| `overviewSection(scope)` | `OverviewSection` | `overviewOf` |
| `detailSection(scope, id)` | `DetailSection \| null` | `accountDetailView` |
| `trendSection(scope, id)` | `TrendSection \| null` | `bankBalanceSeries`, `monthEndDates` |
| `goalSection(scope, id)` | `GoalSection \| null` | `goalViews` (via `overviewOf(scope).goals`) and today's goal panel |
| `archiveSection(scope)` | `ArchiveSection` | `archiveOf` |
| `formSection(scope, id, type)` | what `AccountForm` reads today, or null for a missing id | `accountFormView` of `formView.ts` (today's `page.tsx` 575–610 and 701–737) |

`OverviewSection`:

```ts
export interface OverviewRowView {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  /** The second line (`subOf` of the mockup): «Addebito il {date} su {account}», «{n} obiettivi · {x} liberi»,
   *  or the type label. Formatted on the server. */
  subtitle: string;
  /** The bank balance; for a card in debt, what it owes. */
  amount: number;
  /** True for a card in debt: the sub-amount reads «da rimborsare». */
  owes: boolean;
  /** `periodNet` of the row: «{±x} in questo periodo». */
  periodNet: number;
  /** The sparkline: the bank balance at each month end. */
  series: number[];
}

export interface OverviewSection {
  empty: boolean;
  netWorth: number;
  spendable: number;
  /** The worth sparkline and «{±x} in 8 mesi». */
  trend: { points: number[]; change: number; months: number };
  spending: OverviewRowView[];
  savings: OverviewRowView[];
  goals: GoalRowView[];
  goalStatus: { behind: number; reached: number };
  /** «Nuovo obiettivo» shows when a live account can hold a goal (`pocketParentCandidates`). */
  canAddGoal: boolean;
  archiveCount: number;
  /** The account the desktop opens without a selection: the first of «Da spendere», or null. */
  firstId: string | null;
}
```

`GoalRowView` is `{ id, name, icon, colorIndex, saved, target, ratio, deadline: string | null (formatted),
state: 'reached' | 'behind' | 'onTime' | 'open', behindBy: number }`. Take the state and the amounts from
`GoalView.progress`; take the text keys from today's `goalRow` of `page.tsx` (265–305) and `goalCardStatusText`.

The subtitle of an account row: a credit card with `charge !== null` reads `accounts.chargedOn` with
`formatDayMonth(charge.date, locale)` and the name of `charge.paymentAccountId`; without a payment account it
reads `accounts.chargedOnDay`. An account with `goalCount > 0` reads `accounts.goalsFree` with `count` and the
formatted `free`. Any other account reads `accountTypes.<type>`. Format the money with `formatMoney` of
`@saldo/i18n` and the scope's `currency` and `locale`.

`DetailSection`:

```ts
export interface DetailSection {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  /** The type label, and the institution when it has one: «Intesa Sanpaolo · Conto corrente». */
  subtitle: string;
  updatedAt: string;
  archived: boolean;
  /** «Saldo attuale» or «Da rimborsare», and its amount. */
  hero: { label: 'balance' | 'toRepay'; amount: number };
  /** The goals split. Empty without goals. */
  goals: { id: string; name: string; colorIndex: number; saved: number }[];
  free: number;
  /** «Entrate» / «Uscite», and the range under them: «27 ott – 26 nov». */
  flows: { income: number; expenses: number; range: string };
  card: CardBoxView | null;
  /** Up to 6 rows, the newest first, as today (`recentOf` of `page.tsx`, `transactionRow` from this account). */
  recent: RecentRowView[];
  /** The read-only detail: «archiviato il …», «Saldo al …» and «Ultimo movimento il …». Null on a live account. */
  archive: { archivedOn: string; lastMovement: string | null } | null;
  /** False while it holds open goals: the foot shows `accounts.closeGoalsFirst` with `openGoals`. */
  canArchive: boolean;
  openGoals: number;
  links: {
    /** `/transactions?new&from=<id>&kind=transfer`. */
    transfer: string;
    /** `/transactions?new&from=<id>&kind=expense`. */
    newTransaction: string;
    /** «Vedi tutte le transazioni»: `/transactions?account=<id>`. */
    all: string;
  };
}

export interface CardBoxView {
  accrued: number | null;
  /** «dal {date}», formatted. */
  accruedSince: string | null;
  nextCharge: string | null;
  /** «su {account}». */
  paymentAccount: string | null;
  due: { amount: number; date: string } | null;
  paid: boolean;
  /** «Salda carta», or null when there is nothing to settle. */
  settleHref: string | null;
  /** `accounts.creditNote`, filled, or null without close or charge day. */
  note: string | null;
}
```

Build `settleHref` from `card.settlement`:

```ts
function settleHref(draft: CreditSettlementDraft, description: string): string {
  const params = new URLSearchParams({ kind: 'transfer', to: draft.toAccountId, amount: String(draft.amount), date: draft.date, description });
  if (draft.fromAccountId !== null) params.set('from', draft.fromAccountId);
  return `/transactions?new&${params.toString()}`;
}
```

The description is `accounts.settleDescription` with `card` = the card name and `month` =
`formatMonthLong(draft.statementDate, locale)`, as the phone writes it (`apps/mobile/app/account/[id].tsx`). Use
the same month format as the phone, so that both apps write the same row.

`TrendSection` is `{ points: number[]; months: LocalDate[]; negative: boolean }`. `points` is
`bankBalanceSeries({ accounts, accountId: id, txs, today, months: ACCOUNT_TREND_MONTHS })`, `months` is
`monthEndDates(today, ACCOUNT_TREND_MONTHS)`, `negative` is `points[last] < 0`. Null for a missing id or a pocket.

`GoalSection` is the goal card: the `GoalRowView` fields, the parent name and whether the parent is live, the
`GoalProgress` that the client sentence helpers read (today's `goalSentence` / `goalDeps` of `page.tsx`), the
movements (`transactionRow` from the pocket's view, as today), and the links of today (`goalTransferHref` for
`goals.setAside` and `goals.withdraw`, `goalEditHref`, `goalExpenseHref` for the question of `CloseGoal`). Null for
a missing id, an account that is not a pocket, or a closed goal.

`ArchiveSection` is `{ accounts: ArchivedAccountView[]; goals: ClosedGoalView[]; count: number }`:

- `ArchivedAccountView`: `id`, `name`, `icon`, `colorIndex`, `type` label, `archivedOn` (formatted), `balance`.
- `ClosedGoalView`: `id`, `name`, `icon`, `colorIndex`, `parentName`, `closedOn` (formatted), `saved`, `spent`,
  `returned`, `target`, `ratio`, `canRestore`.

Return the money as numbers and the dates as formatted strings. The island formats the money with `AmountText`.

- [x] **Step 3: The write `undoGoalRestore`**

Add to `apps/web/src/server/write/goals.ts`, after `restoreGoal`:

```ts
export const goalRestoreSnapshotSchema = z.object({
  archivedAt: z.iso.datetime(),
  goalStartDate: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date').nullable(),
  goalDeadline: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date').nullable(),
});

/**
 * «Annulla» after «Ripristina obiettivo»: writes back what the restore changed (`GoalRestoreSnapshot`). Refused
 * with `conflict` once the goal holds money or is closed again (`canUndoGoalRestore`).
 */
export async function undoGoalRestore(
  db: ServerDatabase,
  userId: string,
  goalId: string,
  snapshot: z.infer<typeof goalRestoreSnapshotSchema>,
  now: Date,
): Promise<AccountResult> {
  try {
    return await writeInTransaction<AccountResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const { today } = todayFor(readSettings(data.settings), env().defaultTimeZone, now);
      const pocket = data.accounts.find((row) => row.id === goalId);
      if (pocket === undefined || !isPocket(pocket)) {
        return { writes: [], result: { ok: false, error: 'notFound' } };
      }
      if (!canUndoGoalRestore(pocket, data.transactions, today)) {
        return { writes: [], result: { ok: false, error: 'conflict' } };
      }
      return {
        writes: [
          {
            entity: 'account',
            id: goalId,
            data: { ...unstamped(pocket), ...snapshot },
            basis: pocket.updatedAt,
          },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}
```

Import `canUndoGoalRestore` and `isLocalDate` from `@saldo/core` if the file does not import them.

- [x] **Step 4: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no error.

```bash
git add apps/web/src/features/accounts/accountsSections.ts
git commit -m "feat(web): the view models of the redesign v2 Conti" -- apps/web
```

---

### Task 3: The `accounts` router

**Files:**
- Create: `apps/web/src/server/trpc/routers/accounts.ts`, `accounts.test.ts`
- Modify: `apps/web/src/server/trpc/router.ts`, `apps/web/src/client/invalidate.ts`

- [x] **Step 1: Write the failing tests**

Copy the setup of `transactions.test.ts` (`createTestDatabase`, `createTestSession`, `seedOnboarded`,
`FIXTURE_NOW`, `callerFor`, `onboarded`). `seedOnboarded` gives `acc-main` (100 000, spendable) and `acc-savings`
(0). Make a goal with `saveGoal` of `src/server/write/goals.ts`:

```ts
async function goalOf(userId: string, name: string, saved = ''): Promise<string> {
  const result = await saveGoal(
    harness.db,
    userId,
    {
      id: null,
      name,
      icon: 'plane',
      colorIndex: 3,
      buffer: '1000',
      deadline: null,
      parentAccountId: 'acc-main',
      savedBuffer: saved,
    },
    FIXTURE_NOW,
  );
  if (!result.ok) throw new Error(`goal: ${JSON.stringify(result)}`);
  return result.id;
}
```

The tests:

1. **No session.** `accounts.overview()` and `accounts.archiveAccount({ id: 'acc-main' })` reject with
   `UNAUTHORIZED`.
2. **An archived account stays in the net worth (redesign 3.4).** Save a transfer of 200 € from `acc-main` to
   `acc-savings` (`caller.transactions.save`, date `'2026-09-28'`). Archive `acc-savings`. Then `overview()` has
   `netWorth: 100000`, `spendable: 80000`, no row in `savings`, `archiveCount: 1`; `archive()` lists `acc-savings`
   with `balance: 20000`; `detail({ id: 'acc-savings' })` has `archived: true`.
3. **An account with an open goal cannot be archived.** After `goalOf(userId, 'Viaggio')`, `archiveAccount({ id:
   'acc-main' })` rejects with `cause` `WriteFailed('holdsGoals')` (match it as `transactions.test.ts` matches
   `WriteFailed`). `detail({ id: 'acc-main' })` has `canArchive: false` and `openGoals: 1`.
4. **Restore a goal and undo it.** Make a goal, close it (`closeGoal`), then `restoreGoal({ id })`. The answer has
   `before.archivedAt` = the close instant. `archive().goals` is empty. `undoGoalRestore({ id, snapshot: before })`
   puts it back in `archive().goals` with the same `closedOn`.
5. **The undo is refused once the goal holds money.** Restore a closed goal, save a transfer of 10 € from
   `acc-main` into it, then `undoGoalRestore` rejects with `CONFLICT`.
6. **Another user's goal.** User A makes a goal. User B gets `null` from `goal({ id })` and from
   `detail({ id })`, and `NOT_FOUND` from `restoreGoal({ id })`. (Both users have an `acc-main`: the seed ids are the
   same. Use the goal's id, which is new for each user.)

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/accounts.test.ts`
Expected: FAIL, `accounts` is not on the router.

- [x] **Step 3: Write the router**

```ts
// apps/web/src/server/trpc/routers/accounts.ts
import { accountTypeSchema, goalRestoreSnapshot } from '@saldo/core';
import { z } from 'zod';
import {
  archiveSection,
  detailSection,
  formSection,
  goalSection,
  overviewSection,
  trendSection,
} from '../../../features/accounts/accountsSections';
import { archiveAccount, restoreAccount } from '../../write/accounts';
import {
  closeGoal,
  goalRestoreSnapshotSchema,
  restoreGoal,
  undoGoalRestore,
} from '../../write/goals';
import { postedVersion } from '../../write/writeChanges';
import { router, userProcedure } from '../init';
import { financeScope } from '../scope';
import { unwrapWrite } from '../writeFailed';

const idInput = z.object({ id: z.string().min(1) });
const versionedInput = idInput.extend({ expectedUpdatedAt: z.string().min(1).optional() });

/** One procedure for each section of Conti that loads alone (tRPC spec §04), and the writes of 3.4. */
export const accountsRouter = router({
  overview: userProcedure.query(async ({ ctx }) =>
    overviewSection(await financeScope(ctx, undefined)),
  ),
  /** A live or an archived account. Null for a missing id, a pocket, or the id of another user's row. */
  detail: userProcedure
    .input(idInput)
    .query(async ({ ctx, input }) => detailSection(await financeScope(ctx, undefined), input.id)),
  /** «Ultimi 8 mesi» of an account. */
  trend: userProcedure
    .input(idInput)
    .query(async ({ ctx, input }) => trendSection(await financeScope(ctx, undefined), input.id)),
  /** The card of an open goal. */
  goal: userProcedure
    .input(idInput)
    .query(async ({ ctx, input }) => goalSection(await financeScope(ctx, undefined), input.id)),
  /** «Archivio»: the archived accounts and the closed goals. */
  archive: userProcedure.query(async ({ ctx }) =>
    archiveSection(await financeScope(ctx, undefined)),
  ),
  /** «Nuovo conto» (`id: null`, with an optional type) and «Modifica conto». Null for a missing id. */
  form: userProcedure
    .input(z.object({ id: z.string().min(1).nullable(), type: accountTypeSchema.optional() }))
    .query(async ({ ctx, input }) =>
      formSection(await financeScope(ctx, undefined), input.id, input.type),
    ),

  archiveAccount: userProcedure
    .input(versionedInput)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await archiveAccount(
          ctx.db,
          ctx.user.id,
          input.id,
          ctx.now,
          postedVersion(input.expectedUpdatedAt),
        ),
      ),
    ),
  /** «Ripristina conto», and «Annulla» after an archive. */
  restoreAccount: userProcedure
    .input(idInput)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await restoreAccount(ctx.db, ctx.user.id, input.id, ctx.now)),
    ),
  /** «Ripristina obiettivo». `before` is what «Annulla» sends back to `undoGoalRestore`. */
  restoreGoal: userProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    const data = await ctx.userData();
    const pocket = data.accounts.find((row) => row.id === input.id);
    const result = unwrapWrite(await restoreGoal(ctx.db, ctx.user.id, input.id, ctx.now));
    // `restoreGoal` refuses a missing id: here `pocket` is the user's closed goal.
    return { ...result, before: pocket === undefined ? null : goalRestoreSnapshot(pocket) };
  }),
  undoGoalRestore: userProcedure
    .input(idInput.extend({ snapshot: goalRestoreSnapshotSchema }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await undoGoalRestore(ctx.db, ctx.user.id, input.id, input.snapshot, ctx.now)),
    ),
  closeGoal: userProcedure
    .input(versionedInput)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await closeGoal(ctx.db, ctx.user.id, input.id, ctx.now, postedVersion(input.expectedUpdatedAt)),
      ),
    ),
});
```

Notes:

- Check that `accountTypeSchema` is exported by `@saldo/core`. If not, use `z.string().min(1).optional()` and let
  `formSection` ignore a type that is not an account type.
- `ctx.userData()` reads the data before the write: that is the closed goal that the snapshot needs. Check in
  `src/server/trpc/context.ts` that `userData()` is not shared with a read after the write in the same request.
- `formSection(scope, id, type)` returns what `AccountForm` reads today: move the calls that today's `page.tsx`
  makes for the form (575–610 and 701–737, `accountFormView` of `formView.ts`) into it.

Add `accounts: accountsRouter` to `router.ts` (the comment: «Phase 3 adds profile, admin.»). Add
`queryClient.invalidateQueries(trpc.accounts.pathFilter())` to `useFinanceInvalidation` and remove «Plan 3.4 adds
`accounts`» from its comment.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/accounts.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/routers/accounts.ts apps/web/src/server/trpc/routers/accounts.test.ts
git commit -m "feat(web): tRPC reads and writes of the redesign v2 Conti" -- apps/web
```

---

### Task 4: The page, the island and the URL

**Files:**
- Rewrite: `apps/web/app/(app)/accounts/page.tsx`
- Create: `AccountsView.tsx`, `accountsContext.ts`, `useAccountsUrl.ts`
- Modify: `apps/web/src/ui/SplitLayout.tsx`, `SplitLayout.module.css`, `apps/web/src/i18n/accountMessages.ts`

- [x] **Step 1: The URL state**

`useAccountsUrl()` reads `useSearchParams()` and returns the selection and the setters. It writes with
`history.replaceState` and re-syncs from `useSearchParams` on a soft navigation, as `useCategoryFilter.ts` of
Statistics does.

```ts
export type Selection =
  | { kind: 'account'; id: string; edit: boolean }
  | { kind: 'goal'; id: string }
  | { kind: 'new'; type: string | null }
  | null;

export interface AccountsUrl {
  /** What the URL names. Null: nothing (the desktop shows `firstId`). */
  selection: Selection;
  /** `?archive`, or `?archived` of an old link. */
  archiveOpen: boolean;
  select: (next: Selection) => void;
  setArchiveOpen: (open: boolean) => void;
}
```

`select` writes one of `?a=<id>`, `?a=<id>&edit`, `?g=<id>`, `?new`, `?new&type=<type>`, or nothing. It keeps
`?archive`. A link from elsewhere (`searchView.ts`, `mcp/urls.ts`, `goalAccountsHref`, `HomeStart.tsx`,
`commands.ts`) still lands on the right card: do not change those links.

- [x] **Step 2: `SplitLayout` gets `focus`**

Add an optional prop `focus?: 'first' | 'second'`. At 959 px and less (the one-column limit that the CSS already
has), `focus="first"` hides the second column and `focus="second"` hides the first one. Without `focus` nothing
changes, so the other pages keep their layout. Write the hiding in `SplitLayout.module.css` in the media query that
makes one column.

- [x] **Step 3: The page**

Follow `stats/page.tsx`:

```tsx
export default async function AccountsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const frame = await readFrame(searchParams);
  const { locale, currency, params } = frame;
  const scope = { id: params.a, goal: params.g };
  prefetch(trpc.accounts.overview.queryOptions());
  if (typeof scope.id === 'string' && scope.id !== '') {
    prefetch(trpc.accounts.detail.queryOptions({ id: scope.id }));
    prefetch(trpc.accounts.trend.queryOptions({ id: scope.id }));
  }
  if (typeof scope.goal === 'string' && scope.goal !== '') {
    prefetch(trpc.accounts.goal.queryOptions({ id: scope.goal }));
    prefetch(trpc.accounts.archive.queryOptions());
  }
  if (params.archive !== undefined || params.archived !== undefined) {
    prefetch(trpc.accounts.archive.queryOptions());
  }
  return (
    <HydrateClient>
      <AccountsView
        today={frame.today}
        currency={currency}
        locale={locale}
        minorDigits={getCurrency(currency).minorDigits}
        messages={accountMessages(catalogs[locale])}
      />
    </HydrateClient>
  );
}
```

Read the exact names of the frame fields in `src/server/page/frame.ts`. Without a selection the page does not
know the first account before the overview loads: the island prefetches its detail when the overview arrives
(Step 4). The goal card of a closed goal reads `accounts.archive`; that is why `?g=` prefetches it too.

- [x] **Step 4: The island**

`AccountsView` gives a context (`accountsContext.ts`: `t`, `plural`, `currency`, `locale`, `minorDigits`, the URL
state, the writes of Task 7) and draws:

```tsx
<PageTitleBar title={t('accounts.title')} actions={<><SaveStatus strings={…} /><NewAccountButton /></>} />
<SplitLayout
  kind="listDetail"
  focus={url.selection === null ? 'first' : 'second'}
  first={<ListCard />}
  second={<RightCard />}
/>
```

`RightCard` chooses its content:

| Selection | Content |
| --- | --- |
| `null` | The detail of `overview.firstId` (desktop only: `focus="first"` hides it at 959 px and less). With no account: `FirstAccount`. |
| `account`, `edit: false` | `AccountDetail` of `detail({ id })`. When `detail.archived`: `ArchivedAccountDetail`. Null: a «not found» empty state and the list. |
| `account`, `edit: true` | `FormCard` with `AccountForm` of `form({ id })`. |
| `goal` | `GoalDetail` of `goal({ id })`. When it is null and `archive.goals` has the id: `ClosedGoalDetail`. |
| `new` | `FormCard` with `AccountForm` of `form({ id: null, type })`. |

At 959 px and less the right card starts with a button «‹ Conti»: the chevron icon and `accounts.title`, with
`aria-label={t('common.back')}`. It calls `select(null)`. On a wider screen the button is hidden
with CSS.

When the overview arrives without a selection, prefetch `detail` and `trend` of `firstId`.

`AccountMessages` gets the namespaces that the island reads: add `home` (`income`, `expenses`,
`allTransactions`), `transactions` (`empty`, `newTransaction`), `kinds`, `targets` (`percent`), and `web`
(`status`, `shell`) next to the ones that it has. Keep `accountMessages()` the one function that builds it.

- [x] **Step 5: Commit**

```bash
git add apps/web/app/\(app\)/accounts/AccountsView.tsx apps/web/app/\(app\)/accounts/accountsContext.ts apps/web/app/\(app\)/accounts/useAccountsUrl.ts
git commit -m "feat(web): the frame and the URL of the redesign v2 Conti" -- apps/web
```

---

### Task 5: The list card

**Files:**
- Create: `ListCard.tsx`, `WorthBlock.tsx`, `AccountGroups.tsx`, `GoalsGroup.tsx`, `ArchiveInline.tsx`

The list card is one `AsyncSection` on `accounts.overview`. Its skeleton is the mockup's `skel`: a line at 30 %
and six rows. Follow the mockup `deskPage` for the order and the sizes.

- [x] **Step 1: `WorthBlock`** (mockup `worthCard(dv, 'mini')`)

- `accounts.netWorth`, the amount (hero size), and `accounts.netWorthChange` with `count` = `trend.months - 1`
  and the signed `trend.change` in whole units (`formatMajor(change, currency, locale, 'always')`). The change is
  in the `positive` colour above 0 and the `over` colour below 0.
- On the right, the web `Sparkline` (`src/ui/charts/Sparkline.tsx`) of `trend.points`, 96 × 32, with the end dot.
  No tooltip.
- Under it: `accounts.spendable`, the amount, and `accounts.spendableNote`.
- No group bar.

- [x] **Step 2: `AccountGroups`** (mockup `lists`, `accRow`)

Two groups: «Da spendere» (`accounts.spending`, meta `accounts.count` with the count) and, when it has rows,
«Risparmi e investimenti» (`accounts.savings`, meta `accounts.outsideSpendable`). Each row is a `<button>` with
`aria-pressed` when it is the selected account (on the desktop the implicit `firstId` too). A row has the icon in
its colour, the name, `subtitle`, a sparkline 64 × 22 (the `over` colour when the amount is below 0), the amount
(the `over` colour below 0) and the sub-amount: «da rimborsare» (`accounts.toRepay`, lower case as the mockup
draws it; use CSS `text-transform` only if the key is capitalised) when `owes`, else `accounts.periodDelta` with
the signed `periodNet`. A click selects the account. Hover and focus prefetch `detail` and `trend` with
`useIntentPrefetch`.

- [x] **Step 3: `GoalsGroup`** (mockup `goalsBox`, `goalRow`)

- Head: `goals.title`, the meta of `goalStatus` (`goals.behind_*` in the `over` colour, `goals.reached_*`), and
  the link «+ Nuovo obiettivo» (`goals.newGoal`, `NEW_GOAL_HREF`) when `canAddGoal`.
- Rows: `TargetRing` 40 (the `over` colour when behind; the check when reached), the name, `goals.savedOf` with
  the deadline (`goals.by`) or `goals.noDeadline`, then `targets.percent` and the state (`goals.statusReached` +
  `goals.toClose`, `goals.behind_*`, `goals.onTime`). Reuse the text helpers of today's `goalRow`. A click selects
  the goal.
- Empty: `goals.emptyBody`, the three presets of `goalPresets` (`goals.preset*`) as `PickTile`s in one column, and
  `goals.somethingElse` with `goals.create`, as today.

- [x] **Step 4: `ArchiveInline`** (mockup `archived.js` 34–39)

- A `<button aria-expanded>` row with the archive icon, `accounts.archiveTitle`, the count (`archiveCount`) and a
  chevron down that turns 180° when open. Hidden when the count is 0.
- When open, an `AsyncSection` on `accounts.archive` under it:
  - `web.accounts.archivedAccounts` (the small upper-case heading): faded icon, name (muted),
    `accounts.archivedOn` with the date, the balance;
  - `web.accounts.closedGoals`: faded `TargetRing` 36, name, `goals.closedOn` with the date, then
    `goals.closedSpent` or `goals.closedReturned` (the larger of `spent` and `returned`), and `targets.percent`;
  - neither: `accounts.archiveEmpty`.
- A click on a row selects it (`?a=` or `?g=`) and keeps the archive open.
- The open state is `?archive` in the URL.

- [x] **Step 5: Commit**

```bash
git add apps/web/app/\(app\)/accounts/ListCard.tsx apps/web/app/\(app\)/accounts/WorthBlock.tsx apps/web/app/\(app\)/accounts/AccountGroups.tsx apps/web/app/\(app\)/accounts/GoalsGroup.tsx apps/web/app/\(app\)/accounts/ArchiveInline.tsx
git commit -m "feat(web): the list card of the redesign v2 Conti" -- apps/web
```

---

### Task 6: The right card and the line

**Files:**
- Create: `apps/web/src/ui/charts/BalanceLine.tsx`
- Create: `AccountDetail.tsx`, `GoalsSplit.tsx`, `CreditBox.tsx`, `GoalDetail.tsx`, `ArchivedAccountDetail.tsx`,
  `ClosedGoalDetail.tsx`, `FirstAccount.tsx`, `FormCard.tsx`
- Modify: `AccountForm.tsx`

The right card is sticky (`SplitLayout` does it). Each part below is its own `AsyncSection`, so that the line
loads after the figures.

- [x] **Step 1: `BalanceLine`** (mockup `lineChart`)

Props: `{ points: readonly number[]; months: readonly LocalDate[]; colour: string; label: string; width?: number;
height?: number }`. Default size 520 × 130; take the width of the card with `useChartWidth`.

- Call `balanceLineGeometry({ series: points, width, height })` of `@saldo/ui`.
- Draw the dashed gridlines at `ticks[].y` with the label at the left gutter
  (`formatMajor(value, currency, locale, 'negative')`), the area at 7 % opacity (`fillOpacity`), the line 2 px,
  a dot for each month (the last one filled, r 3.5), and the month labels under each point
  (`formatPeriodTick(months[i], 'month', locale)`, the last one bold).
- Each month has a band (`bands[i]`) with the hover props of `useChartHover`. The tooltip is `ChartTooltip` with
  `accounts.monthEnd` (the month of `formatMonthLong`), `txForm.balance` and the balance, and from the second
  month on `accounts.vsPreviousMonth` with the signed difference.
- `role="img"` and `aria-label={label}`, where `label` is `accounts.trendLabel` with `count` = `points.length`.
  Add a `ChartTable` (`src/ui/charts/ChartTable.tsx`) with the month and the balance, as the other charts do.
- Colours: the account colour (the CSS variable that `IconBox` reads through `paletteIndex(colorIndex)`); `over` when `negative`. No
  hard-coded colour.

- [x] **Step 2: `AccountDetail`** (mockup `detailOf`, desktop 107–116)

From the top:

1. Head: the icon in its colour, `h2` with the name, `subtitle`, and an icon button (pencil,
   `aria-label={t('accounts.editAccount')}`) that selects `{ kind: 'account', id, edit: true }`.
2. `accounts.balance` or `accounts.toRepay` and the hero amount (the `over` colour below 0).
3. `GoalsSplit` when `goals` is not empty (max width 320): a bar with one segment for each goal in its colour and a
   track segment for `free`; under it `accounts.inGoals` with the count and the sum on the left,
   `accounts.freeAmount` on the right. Compute the segment widths with `splitShares` of `@saldo/ui`.
4. Two `FigureCard`s side by side: `home.income` (arrow-down icon, positive tone) and `home.expenses` (arrow-up),
   the value at the figure size, and `flows.range` under it.
5. `CreditBox` when `card` is set (mockup `.dcc`, a grid `1fr 1fr auto` in a bordered box):
   `accounts.accruedInCycle` with `accrued` and `accounts.since` with `accruedSince`; `accounts.nextCharge` with
   `nextCharge`, then `accounts.chargeFrom` with `paymentAccount` and «· `accounts.statementShort`» when `due` is
   set, and the due amount; `accounts.paidShort` with the check when `paid`; a ghost link «Salda carta»
   (`accounts.settleCard`, `settleHref`) when `settleHref` is set. Then `note` under the box.
6. `accounts.monthsDelta` and the `BalanceLine` of `accounts.trend({ id })` in its own `AsyncSection`.
7. Two ghost links side by side: «⇄ Trasferisci» (`accounts.transfer`, `links.transfer`) and «+ Nuova
   transazione» (`transactions.newTransaction`, `links.newTransaction`).
8. `accounts.lastTransactions` (h3) and the `recent` rows, as today's rows (`ListRow`, the link of `rowHref`).
   Empty: `transactions.empty`.
9. The foot: `ArchiveAccount` when `canArchive`, else `accounts.closeGoalsFirst` with `count: openGoals` (muted).

- [x] **Step 3: `GoalDetail`** (mockup `detailOf` `g:`, 101–106)

Head (goal icon, name, `goals.inAccount` with the parent name). `TargetRing` 96 with the saved amount (hero 34)
and `goals.ofTarget` with the deadline or `goals.noDeadline`. The sentence of today (`goalSentence`, rich text).
The buttons of today: `goals.setAside` and `goals.withdraw` (links, only when the parent is live), `CloseGoal`,
and «Modifica» (`common.edit`, `goalEditHref`). `goals.movements` and its rows; empty `goals.noMovements`.

- [x] **Step 4: The read-only details** (mockup `archDetail`)

`ArchivedAccountDetail` (from `detail` with `archived: true`):

- Head: icon, name, type, the chip `accounts.archivedBadge`.
- `accounts.balanceOn` with `archive.archivedOn`, and the hero.
- `accounts.stillInNetWorth`, or `accounts.zeroBalance` when the balance is 0. Then `accounts.lastMovement` when
  `archive.lastMovement` is set.
- The ink button `accounts.restoreAccount`, and the ghost link `home.allTransactions` with «›» (`links.all`).
- `accounts.lastTransactions` with `recent`.
- No pencil, no figure cards, no line, no «Trasferisci», no «Nuova transazione».

`ClosedGoalDetail` (from `archive.goals`):

- Head: icon, name, `goals.inAccount`, the chip `goals.closedBadge`.
- `TargetRing` 88 at `ratio` (never the «behind» colour), the saved hero, `goals.ofTarget` · `goals.closedOn`.
- The sentence: `goals.closedMixedSentence` when `spent > 0` and `returned > 0`; `goals.closedSpentSentence` when
  only `spent > 0`; `goals.closedReturnedSentence` otherwise. Render the `<b>` with the rich-text helper of
  today's goal sentence.
- The ink button `goals.restore`, disabled with `goals.parentArchived` when `canRestore` is false.
- `goals.restoreSpentNote` when `spent > 0`.

- [x] **Step 5: `FirstAccount` and `FormCard`**

`FirstAccount` (mockup `firstAccount`): `accounts.whichType`, `accounts.whichTypeBody`, six `PickTile`s in three
columns (`accountTypes.*`, `accounts.typeHint.*`, the colours of today's `TYPE_TILE_COLORS`). A tile selects
`{ kind: 'new', type }`. It shows in the right card and in place of the groups when the user has no account.

`FormCard` holds `AccountForm`. Change `AccountForm`: replace `afterSave` and the `router.replace` after a save with
`onSaved: (id: string) => void`. The island's `onSaved` calls `useFinanceInvalidation()` and selects
`{ kind: 'account', id, edit: false }`. Replace `closeHref` with `onClose: () => void` the same way. Keep the
`archive` slot: the edit form shows `ArchiveAccount` there, as today. Keep `saveAccountAction`: the forms are
plan 3.5.

- [x] **Step 6: Commit**

```bash
git add apps/web/src/ui/charts/BalanceLine.tsx apps/web/app/\(app\)/accounts/AccountDetail.tsx apps/web/app/\(app\)/accounts/GoalsSplit.tsx apps/web/app/\(app\)/accounts/CreditBox.tsx apps/web/app/\(app\)/accounts/GoalDetail.tsx apps/web/app/\(app\)/accounts/ArchivedAccountDetail.tsx apps/web/app/\(app\)/accounts/ClosedGoalDetail.tsx apps/web/app/\(app\)/accounts/FirstAccount.tsx apps/web/app/\(app\)/accounts/FormCard.tsx
git commit -m "feat(web): the detail card of the redesign v2 Conti" -- apps/web
```

---

### Task 7: The writes, the toasts and «Annulla»

**Files:**
- Create: `useAccountWrites.ts`
- Rewrite: `ArchiveAccount.tsx`, `CloseGoal.tsx`

- [x] **Step 1: `useAccountWrites`**

One hook gives the island these functions. Each one calls its mutation, then `useFinanceInvalidation()`, then
shows the toast (`useToast().show({ message, undo })`). An error shows the copy of `accountWriteErrors` for
`error.data.reason` (`unexpected` when there is none), as `transactions/writeErrors.ts` does.

| Function | Mutation | Toast | «Annulla» (`common.undo`) |
| --- | --- | --- | --- |
| `archive(id, name, updatedAt)` | `archiveAccount` | `accounts.archivedToast` | `restoreAccount({ id })`, then select `{ account, id }`. |
| `restoreAccount(id, name)` | `restoreAccount` | `accounts.restored` | `archiveAccount({ id })`, then select `{ account, id }` (its read-only detail). |
| `restoreGoal(id, name)` | `restoreGoal` | `accounts.restored` | `undoGoalRestore({ id, snapshot: before })`, then select `{ goal, id }`. |
| `closeGoal(id, updatedAt)` | `closeGoal` | `goals.closed` | none (plan 3.5). |

After an archive, select `null`: the desktop shows the first account. After a restore, select the restored item:
the desktop opens it in the right card; the archive closes. An «Annulla» that fails shows its error and changes
nothing else.

- [x] **Step 2: `ArchiveAccount`**

Keep the button and `ConfirmDialog`. Change:

- the title: `accounts.archiveConfirmTitle` with the name; the body: `accounts.archiveConfirmBody`; the buttons:
  `common.archive` and `common.cancel`;
- the write: `archive(id, name, updatedAt)` of `useAccountWrites`, in place of `archiveAccountAction`,
  `actionApplied` and `router.push`.

Read the strings from the island context, not from `ArchiveAccountShared` / `sharedProps`: delete that provider if
nothing else uses it.

- [x] **Step 3: `CloseGoal`**

Keep the question and its two answers as today. Replace `closeGoalAction` and `useNavTransition` with
`closeGoal(id, updatedAt)`. «Registra la spesa» stays a link (`goalExpenseHref`).

- [x] **Step 4: Commit**

```bash
git add apps/web/app/\(app\)/accounts/useAccountWrites.ts
git commit -m "feat(web): archive and restore with «Annulla» in Conti" -- apps/web
```

---

### Task 8: Playwright

**Files:**
- Modify: `apps/web/e2e/accounts-goals.spec.ts`, `empty-states.spec.ts`, `command-palette.spec.ts`

Wait for a row of the list before you click: the page hydrates after the first paint. Find a row by its role
(`button` with its name) and the right card by its heading. The seed has «Conto principale», «Contanti» and
«Risparmi» (savings, with the goals «Viaggio in Giappone» and «Fondo emergenza»).

- [x] **Step 1: Rewrite and add the tests**

Keep the intent of the four tests of today and move them to the new layout. Then add the missing ones:

1. **Open an account** (1280 px). Without a selection the right card shows «Conto principale»; the row has
   `aria-pressed="true"`. A click on «Contanti» shows its heading, the figure cards «Entrate» and «Uscite», the
   line (`role="img"` named «Andamento negli ultimi 8 mesi») and `?a=` in the URL.
2. **Archive with «Annulla».** On «Contanti», «Archivia conto», then the confirm «Archiviare «Contanti»?» and
   «Archivia». The row leaves the list; the toast has «Annulla». «Annulla» brings the row back and opens its
   detail.
3. **Archive and restore from «Archivio».** Archive «Contanti». The row «Archivio» shows 1; a click opens it in
   place and the URL has `archive`. A click on «Contanti» opens the read-only detail: «Archiviato», «Conta ancora
   nel patrimonio complessivo.» or the zero line, no «Modifica conto». «Ripristina conto» brings it back in
   «Da spendere» and opens it.
4. **The net worth keeps the archived account.** Note «Patrimonio complessivo» before and after the archive of an
   account with money: it does not change; «Totale spendibile» does.
5. **An account with goals cannot be archived.** «Risparmi» shows «2 obiettivi · … liberi» in the row and the goals
   split in the detail; its foot reads «Chiudi prima i 2 obiettivi in questo conto.».
6. **A closed goal and its restore.** Close «Viaggio in Giappone» (the test of today). «Archivio» lists it with
   «chiuso il …». Its read-only detail has «Ripristina obiettivo»; after the restore the toast «Annulla» puts it
   back in «Archivio».
7. **«Salda carta».** With the credit card of today's credit card test and a closed statement, «Salda carta» opens
   the new-transaction dialog with a transfer, the card as «A», the amount of the statement and the charge date.
8. **834 px.** `page.setViewportSize({ width: 834, height: 1000 })`. The list only. A click on «Contanti» shows
   the detail only, with «‹ Conti». «‹ Conti» shows the list again.

In `empty-states.spec.ts`, fix `archiveMainAccount` (l.12–24) to the new confirm. In `command-palette.spec.ts`
(l.40–45), fix the check of the account that the palette opens: the right card shows its heading.

- [x] **Step 2: Run the tests**

Run: `rtk proxy pnpm --filter web e2e accounts-goals.spec.ts empty-states.spec.ts command-palette.spec.ts`, then
the whole suite: `rtk proxy pnpm --filter web e2e`.
Expected: PASS. A test of another page that fails on `main` too is not yours: name it in your report.

- [x] **Step 3: Commit**

```bash
git commit -m "test(web): the redesign v2 Conti end to end" -- apps/web
```

---

### Task 9: Remove the server-rendered Conti

- [x] **Step 1: Delete what nothing imports**

Search the whole of `apps/web` (the MCP tools, the dev preview and the tests too) before you delete a file. The
candidates:

- `app/(app)/accounts/NetWorthChart.tsx`, `loading.tsx`, the old CSS of `accounts.module.css`;
- `src/features/accounts/accountsView.ts`, `detailView.ts`, `archivedView.ts` and their tests;
- the Server Actions of `app/(app)/accounts/actions.ts` that nothing calls. Expected: `archiveAccountAction` and
  `closeGoalAction` go; `saveAccountAction` (the forms), `saveGoalAction` and `restoreGoalAction` (Profilo →
  Obiettivi) stay. `restoreAccountAction` stays while `RestoreButton` uses it.

Before you delete `archivedView.ts`, change `app/(app)/profile/goals/page.tsx` to `archiveList` of core with
`dayOfFor(settings)` (`accountsSections.ts`). Before you delete `accountsView.ts`, rewrite «list_accounts matches
Conti» of `src/features/assistant/parity.test.ts` (201–213) against `accountsOverview` of core: `netWorth`,
`spendable` and the balance of each row.

`readPage`, `PanelSwitch`, `NavPending` and `refreshAfterWrite` stay: Profilo, Admin and the onboarding use them.

List in your report the i18n keys that the web no longer reads. The expected ones: `accounts.netWorthTrend_*`,
`accounts.archivedEmpty`, `accounts.transferTo`, `web.accounts.archivedTitle`, `web.accounts.archiveBody`,
`profile.archivedAccounts` (check it: Profilo can still read it). Check each with `grep -rn` in `apps/web` and
`apps/mobile`. Do not delete them: plan 3.4c reads the same catalogs, and the cleanup comes after both plans.

- [x] **Step 2: Update the roadmap**

In `docs/redesign.md` §1.6, change «Moved: Home (3.1), Transactions (3.2), Statistics (3.3).» to «Moved: Home
(3.1), Transactions (3.2), Statistics (3.3), Accounts (3.4).» Change nothing else in that file.

- [x] **Step 3: The site**

`apps/site/src/components/` has no web screen of Conti (`WebHome.astro` and `WebTransactions.astro` only). Do not
change the site. Say so in your report.

- [x] **Step 4: Gates**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm typecheck --force
rtk proxy pnpm test --force
rtk proxy pnpm --filter web e2e
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.`; no TypeScript error; every
test passes. A failure in `apps/mobile` or `apps/site` (plan 3.4c, same checkout) is not yours: name it and
continue.

Open `/accounts` in a browser at 1440, 1024 and 834 px, in the light and the dark theme. Make sure that no text
clips, that the sparklines hide at 1024, and that the console shows no errors.

- [x] **Step 5: Commit**

```bash
git commit -m "chore(web): remove the server-rendered Conti" -- apps/web docs/redesign.md docs/superpowers/plans/2026-12-05-redesign-3-4b-accounts-web.md
```

Tick the steps of this plan in the same commit.

---

## Review fixes

Round 1 of the review of 3.4. The core and ui fixes came first (e55329f5, cbe279f0, 99603674, 20349e28,
10316d9d). The web adopts them and fixes these items.

- [x] **Core adoption.** «Archivio» and the closed goal detail read `outcome` and `lead` of `closedGoalSummary`.
  An empty goal shows `goals.closedEmpty` and `goals.closedEmptySentence`. `GoalsSplit` reads `inGoals`.
  `BalanceLine` passes the currency's `minorDigits`. The web copies of `goalPresets` and the goal prefill are
  gone: the web uses `goalPresets`, `goalPresetParams` and `goalPrefill` of core. `goalPresetHref` builds the link.
- [x] **Fix 1: «Annulla» of a goal restore.** `restoreGoal` returns `undo`: the snapshot and the version that the
  restore wrote (`expectedUpdatedAt`). `undoGoalRestore` requires that version. Another version is `CONFLICT`.
  The goal must be open and pass `canUndoGoalRestore`, else `CONFLICT`. The `archivedAt` that the client sends must
  be in the goal's life before the restore: `createdAt ≤ archivedAt ≤` the wall time of that version, and not
  after now. Else `BAD_REQUEST`. A crafted call can only close one of the user's own open, empty goals, at an
  instant of its past.
- [x] **Fix 2: the prefill of a link.** Each field of `prefill` drops a bad value (`.catch(undefined)`). The form
  still opens. `formView` reads `amount` with `parseMinorUnits`, above zero and inside the keypad's digits.
- [x] **Fix 3: focus.** A write, a row opened at 959 px and less, «Nuovo conto», «Modifica conto» and the form's
  close ask for the focus. The next detail `h2` (`tabIndex={-1}`, `useDetailHeading`) takes it. «‹ Conti»
  gives the focus back to the row that the detail came from.
- [x] **Fix 4: 834 px.** `useNarrow` (`(max-width: 959px)`, `useSyncExternalStore`) tells the page that the list
  fills the screen. With no selection, no row is pressed, the right card does not mount, and the page does not
  prefetch the first account.
- [x] **Fix 5: names.** The name of «‹ Conti» starts with the visible «Conti». The month column of the line's table
  is `home.calendarMonth`.
- [x] **Fix 6: Q5.** The row's period line shows whole units with `formatMajor` («−1.071 in questo periodo»), as
  «+1.806 in 7 mesi» does. No formatter writes whole units with the symbol.
- [x] **Fix 7: tests.** The router tests use another user's archived account, closed goal, live account, open
  goal and restored goal. They also check a stale version for the archive and the undo.

## Report

Report these items to the user:

1. The commits, with their hashes.
2. The output of each gate: the last lines of lint, typecheck, test and Playwright.
3. What you checked in the browser, at which widths and in which theme.
4. Each place where you did not follow this plan, and why.
5. The i18n keys that the web no longer reads (Task 9).
6. The decisions to confirm: the «Decisions» list and the «Decisions made while writing this plan» above, and each
   decision that you made while you implemented the plan.
