# Redesign v2 — 3.4c Accounts and archive on the phone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Give the Conti tab of the phone the redesign v2 layout (`docs/redesign.md` 3.4): the worth card with the
8-month line, the groups as cards, «Obiettivi», the «Archivio» row; the full-screen account detail; the «Archivio»
page with the archived accounts and the closed goals; the read-only details with «Ripristina» and «Annulla».

**Architecture:** The screens read the rows from SQLite, as today, and call the views of plan 3.4a
(`accountsOverview`, `accountDetailView`, `archiveList`) and `balanceLineGeometry` of `@saldo/ui`. No money,
grouping or ranking rule is written in the app: the rules that `app/account/[id].tsx` has today (`statementPaid`,
`canSettle`, `dueDate`) and the `SAVINGS_TYPES` of `app/(tabs)/accounts.tsx` go away.

**Tech Stack:** Expo, expo-router, react-native-svg, Reanimated, `@saldo/core`, `@saldo/i18n`, `@saldo/ui` tokens,
Jest with the SQLite test database, Maestro, Astro for the site screens.

**Branch:** `redesign/3-4-accounts`. Plan 3.4a must be done first (its commits are on the branch). Do not push.

**Runs in parallel with plan 3.4b (web), in the same checkout.** Follow these rules:

- You may change only these paths:
  - `apps/mobile/**`;
  - `apps/site/src/components/phone/screens/Accounts.astro`;
  - `apps/site/src/components/phone/screens/Card.astro`;
  - `apps/site/src/lib/sample.ts`;
  - this plan file (the ticks).
- Do not change `packages/*`, `apps/web/*`, `docs/redesign.md` or any other site file. If a rule or a string is
  missing, stop and report it.
- Commit with a pathspec: `git commit -m "…" -- apps/mobile <other paths of this list>`. Before the first commit
  of a new file, run `git add <that exact path>`.
- Never use `git add -A`, `git add .`, `git commit -a`, `git stash`, `git reset`, `git checkout` or `git restore`.
  The other agent has uncommitted work in the same checkout.

---

## Read first

1. The screens of today, which you rewrite: `apps/mobile/app/(tabs)/accounts.tsx`, `apps/mobile/app/account/[id].tsx`,
   `apps/mobile/app/settings/archived-accounts.tsx`, and the closed mode of `apps/mobile/app/goal/[id].tsx`.
2. The Statistics of 3.3 is the model of a redesign v2 screen on the phone: `apps/mobile/app/(tabs)/stats.tsx`,
   `apps/mobile/src/features/stats/useStatsData.ts`, `FigureCards.tsx`, `SplitBar.tsx`, and the charts of
   `apps/mobile/src/components/charts/` (`chartText.ts`: `chartMoney`, `CHART_FONT`).
3. The «Decisions», the core views and «Reused keys» of
   `docs/superpowers/plans/2026-12-05-redesign-3-4a-accounts-core-strings.md`, then
   `packages/core/src/views/accountViews.ts` and `packages/ui/src/charts/balanceLine.ts`.
4. The write services: `apps/mobile/src/db/adminService.ts` (`archiveAccount`, `restoreAccount`),
   `apps/mobile/src/db/goalService.ts` (`restoreGoal`) and its test `goalService.test.ts`.
5. «Salda carta» of today: `apps/mobile/src/features/accounts/settlement.ts` and `apps/mobile/app/transaction/new.tsx`.
6. The mockup, if `docs/design/redesign-v2/conti.html` is on your machine: the phone frame of the `Confirmed`
   variant. Sources in `docs/design/redesign-v2/.src-conti/`: `conti.js` (`phonePage` 142–146, `worthCard` 74,
   `accRow` 77–78, `subOf` 44–45, `goalRow` 79–80, `detailOf` 101–116, `lineChart` 54–62, `firstAccount` 119–120),
   `archived.js` (`archPanel` 21–22, `archDetail` 23–31, the restore 49–51).
7. The `animate-expo` skill, for the push of the detail and the chevron of a row.

## Decisions

The planner took these decisions on 2026-12-05. The user has not confirmed them yet. They go to the user for a last confirmation with the report.

- **Q5.** The sub-amount of an account row is the period net with `accounts.periodDelta`. A credit card in debt
  shows `accounts.toRepay` in its place.
- **Q6/Q7.** The account forms stay as today (plan 3.5). «Archivia conto» stays where it is today on the phone (the
  foot of the account detail). It opens the confirm with `accounts.archiveConfirmTitle` and
  `accounts.archiveConfirmBody`, and the toast has «Annulla».
- **Q8.** A goal row pushes the existing `app/goal/[id].tsx`.
- **Q9.** «Archivio» shows the archived accounts and the closed goals (`archiveList`). The goals screen keeps its
  section of closed goals for now (plan 3.6 decides). Do not break `maestro/goal.yaml`.
- **Q12.** «Saldato» (`accounts.paidShort`) stays. `accounts.creditNote` stays under the credit card box.
- **Q19.** The line of the phone has no tooltip. A tap on a month shows «Fine {mese} · {saldo}» above the chart
  (`accounts.monthEnd` and the balance). Before a tap, the line above the chart shows the last month.
- **Q22.** The «Archivio» page stays at `app/settings/archived-accounts.tsx`. You rewrite it.

## Decisions made while writing this plan

- **«Trasferisci» and «Nuova transazione» open `/transaction/new` with the params `from` and `kind`.** A new reader
  in `settlement.ts` (`accountLinkForm`) fills the form. «Salda carta» keeps `settlementParams`.
- **«Annulla» after a goal restore** writes back the `GoalRestoreSnapshot` (a new `undoGoalRestore` in
  `goalService.ts`). It is refused when the goal is not empty any more (`canUndoGoalRestore`); the toast then says
  nothing else and the goal stays open.
- **«Annulla» after an account restore** archives it again with a new `archivedAt`.
- **After a restore from a read-only detail, the screen goes back to the Conti list** (mockup A3.7), with the toast.
  After an archive, the screen goes back to the Conti list, with the toast.
- **The back button of a read-only detail reads «Archivio»** (`accounts.archiveTitle`): the user came from the
  «Archivio» page. The back button of a live detail reads «Conti» (`accounts.title`).
- **The site worth card draws the line of a sample net worth** built in `lib/sample.ts` from the card's history
  (the other accounts stay at today's balance). The sample content has no other history.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22
(`eval "$(fnm env)" && fnm use 22`). The package name of the app is `mobile`. Run one Jest file with
`rtk proxy pnpm --filter mobile test -- <path>`.

---

## File structure

| Path | Change |
| --- | --- |
| `apps/mobile/src/features/accounts/useAccountsData.ts` | Create: the overview, for the Conti tab. |
| `apps/mobile/src/features/accounts/useAccountDetail.ts` | Create: one account, live or archived. |
| `apps/mobile/src/features/accounts/useArchiveData.ts` | Create: «Archivio». |
| `apps/mobile/src/features/accounts/useAccountWrites.ts` | Create: archive and restore with toast and «Annulla». |
| `apps/mobile/src/db/goalService.ts`, `goalService.test.ts` | Modify: `undoGoalRestore`. |
| `apps/mobile/src/components/charts/BalanceLine.tsx`, `index.ts` | Create / modify: the 8-month line. |
| `apps/mobile/src/features/accounts/{WorthCard,AccountRow,GoalsGroup,ArchiveRow,FlowCards,GoalsSplit,CreditBox,RecentRows,ArchivedAccountView,ClosedGoalView}.tsx` | Create. |
| `apps/mobile/src/features/accounts/settlement.ts` | Modify: `accountLinkForm`; remove the rules that move to core. |
| `apps/mobile/app/(tabs)/accounts.tsx` | Rewrite. |
| `apps/mobile/app/account/[id].tsx` | Rewrite. |
| `apps/mobile/app/settings/archived-accounts.tsx` | Rewrite: «Archivio». |
| `apps/mobile/app/goal/[id].tsx` | Modify: the closed mode. |
| `apps/mobile/app/transaction/new.tsx` | Modify: `from` and `kind`. |
| `apps/mobile/src/features/accounts/{AccountsSkeleton,Sparkline}.tsx` | Replace or delete (Task 8). |
| `apps/mobile/maestro/amount-keypad-and-credit-card.yaml`, `transfer-and-settlement.yaml` | Modify. |
| `apps/site/src/components/phone/screens/Accounts.astro`, `Card.astro`, `apps/site/src/lib/sample.ts` | Modify (AGENTS.md). |

---

### Task 1: The data

**Files:**
- Create: `useAccountsData.ts`, `useAccountDetail.ts`, `useArchiveData.ts` in `apps/mobile/src/features/accounts/`

These hooks read and call core. They hold no rule. Do not write unit tests for them (AGENTS.md «Tests»): Maestro
covers the screens.

- [x] **Step 1: The rows that every hook reads**

All three read the accounts (`useAccountsQuery`) and the rows from the start up to
`addDays(today, SETTLEMENT_LOOKAHEAD_DAYS)` (`useTransactionsInRangeQuery`). The rows after today matter: a payment
scheduled for the charge day settles the statement. The core views ignore the rows after today everywhere else.

```ts
// apps/mobile/src/features/accounts/useAccountsData.ts
import { type AccountsOverview, accountsOverview, addDays } from '@saldo/core';
import { useMemo } from 'react';
import { useAccountsQuery, useTransactionsInRangeQuery } from '../../db/hooks';
import { usePeriod } from '../period/PeriodProvider';
import { SETTLEMENT_LOOKAHEAD_DAYS } from './settlement';

/** The ledger that the Conti screens read: every row up to the last charge day that can settle a card. */
export function useAccountsLedger() {
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { today, def } = usePeriod();
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery(
    '1970-01-01',
    addDays(today, SETTLEMENT_LOOKAHEAD_DAYS),
  );
  return { accounts, rows, today, def, loaded: accountsLoaded && rowsLoaded };
}

/** Conti (redesign 3.4): the totals, the groups, the goals and the count of «Archivio». */
export function useAccountsData(): { overview: AccountsOverview | null; loaded: boolean } {
  const { accounts, rows, today, def, loaded } = useAccountsLedger();
  const overview = useMemo(
    () => (loaded ? accountsOverview({ accounts, txs: rows, today, def }) : null),
    [accounts, rows, today, def, loaded],
  );
  return { overview, loaded };
}
```

Check that `addDays` is exported by `@saldo/core` (it is in `dates.ts`) and the exact return shape of
`useTransactionsInRangeQuery`.

- [x] **Step 2: One account and «Archivio»**

```ts
// apps/mobile/src/features/accounts/useAccountDetail.ts — the contract
export interface AccountDetailData {
  detail: AccountDetail | null;
  /** The month of each point of `detail.series`: `monthEndDates(today, ACCOUNT_TREND_MONTHS)`. */
  months: LocalDate[];
  /** Up to 6 rows in or out of the account, up to today, the newest first (the `RECENT` rows of today). */
  recent: Transaction[];
  /** The settlement link of «Salda carta», or null. */
  settle: SettlementParams | null;
  /** The open goals inside it, for «Chiudi prima i {n} obiettivi». */
  openGoals: number;
  /** «archiviato il …» of an archived account: `todayLocal(new Date(archivedAt))`. */
  archivedOn: LocalDate | null;
  loaded: boolean;
}
export function useAccountDetail(id: string): AccountDetailData;
```

`detail` is `accountDetailView({ accounts, txs: rows, accountId: id, today, def })`. `settle` is
`settlementParams(detail.card.settlement, description)` when `detail.card?.settlement` is set, with the
description of today (`accounts.settleDescription`). `openGoals` is `detail.goals.length`.

```ts
// apps/mobile/src/features/accounts/useArchiveData.ts
/** «Archivio»: the archived accounts and the closed goals, newest first, the days in the device's zone. */
export function useArchiveData(): { list: ArchiveList | null; loaded: boolean } {
  const { accounts, rows, today, loaded } = useAccountsLedger();
  const list = useMemo(
    () =>
      loaded
        ? archiveList({ accounts, txs: rows, today, dayOf: (iso) => todayLocal(new Date(iso)) })
        : null,
    [accounts, rows, today, loaded],
  );
  return { list, loaded };
}
```

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no error.

```bash
git add apps/mobile/src/features/accounts/useAccountsData.ts apps/mobile/src/features/accounts/useAccountDetail.ts apps/mobile/src/features/accounts/useArchiveData.ts
git commit -m "feat(mobile): the data of the redesign v2 Conti" -- apps/mobile
```

---

### Task 2: The writes and «Annulla»

**Files:**
- Modify: `apps/mobile/src/db/goalService.ts`, `goalService.test.ts`
- Create: `apps/mobile/src/features/accounts/useAccountWrites.ts`

- [x] **Step 1: Write the failing test**

Add to `apps/mobile/src/db/goalService.test.ts`. It runs against the real SQLite test database (AGENTS.md
«Tests», integration). Use the `setup()` and `input` of the file; import `undoGoalRestore` from `./goalService`
and `goalRestoreSnapshot` from `@saldo/core`.

```ts
describe('undoGoalRestore', () => {
  it('closes a restored goal again with its old dates, while it is empty (redesign 3.4)', () => {
    const { db, repos } = setup();
    const goal = createGoal(db, repos, { ...input, alreadySaved: 0 });
    closeGoal(db, repos, goal.id, TODAY, NOW);
    const closed = repos.accounts.byId(goal.id);
    if (closed === null) throw new Error('goal missing');
    const before = goalRestoreSnapshot(closed);

    // A later day, so the restore really changes `goalStartDate`.
    restoreGoal(repos, goal.id, '2026-11-01');
    undoGoalRestore(repos, goal.id, before, '2026-11-01');

    const after = repos.accounts.byId(goal.id);
    expect(after?.archivedAt).toBe(before.archivedAt);
    expect(after?.goalStartDate ?? null).toBe(before.goalStartDate);
    expect(after?.goalDeadline ?? null).toBe(before.goalDeadline);
  });

  it('refuses once money is in the restored goal', () => {
    const { db, repos } = setup();
    const goal = createGoal(db, repos, { ...input, alreadySaved: 0 });
    closeGoal(db, repos, goal.id, TODAY, NOW);
    const closed = repos.accounts.byId(goal.id);
    if (closed === null) throw new Error('goal missing');
    const before = goalRestoreSnapshot(closed);
    restoreGoal(repos, goal.id, TODAY);
    repos.transactions.create({
      kind: 'transfer',
      amount: 1000,
      date: TODAY,
      accountId: 'checking',
      toAccountId: goal.id,
      categoryId: null,
      description: '',
      note: null,
      tagIds: [],
      excludeFromTotals: false,
      recurrenceId: null,
    });
    expect(() => undoGoalRestore(repos, goal.id, before, TODAY)).toThrow();
    expect(repos.accounts.byId(goal.id)?.archivedAt).toBeNull();
  });
});
```

Check the real signatures of `createGoal`, `closeGoal` and `repos.transactions.create` in the file and in
`repositories/transactions.ts`, and follow them (`TransactionInput` may need more fields, such as `note`). Keep
the two cases and their checks.

- [x] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter mobile test -- src/db/goalService.test.ts`
Expected: FAIL, `undoGoalRestore` is not exported.

- [x] **Step 3: Write `undoGoalRestore`**

```ts
/**
 * «Annulla» after «Ripristina obiettivo» (redesign 3.4): writes back what the restore changed. Throws when the goal
 * is not an open, empty pocket any more (`canUndoGoalRestore`): an archived pocket always holds zero (§5.14).
 */
export function undoGoalRestore(
  repos: Repositories,
  goalId: string,
  snapshot: GoalRestoreSnapshot,
  today: LocalDate,
): void {
  const pocket = repos.accounts.byId(goalId);
  if (pocket == null) throw new Error(`No goal ${goalId}`);
  const rows = repos.transactions.list();
  if (!canUndoGoalRestore(pocket, rows, today)) {
    throw new Error(`Goal ${goalId} is not empty any more`);
  }
  repos.accounts.update(goalId, snapshot);
}
```

If `repos.transactions.list()` reads too much here, read only the pocket's rows the way
`useTransactionsOfAccountsQuery` does. `canUndoGoalRestore` needs the rows that touch the pocket only.

- [x] **Step 4: Run the test and make sure that it passes**

Run: `rtk proxy pnpm --filter mobile test -- src/db/goalService.test.ts`
Expected: PASS.

- [x] **Step 5: `useAccountWrites`**

One hook gives the screens these functions. Each one writes, then shows the toast with `useToast().show(message,
{ label: t('common.undo'), onPress })`. Wrap each write in `try` / `catch`, as `useRestoreGoal` does.

| Function | Write | Toast | «Annulla» |
| --- | --- | --- | --- |
| `archive(account)` | `archiveAccount(repos, id, new Date().toISOString())` | `accounts.archivedToast` | `restoreAccount(repos, id)` |
| `restoreAccount(account)` | `restoreAccount(repos, id)` | `accounts.restored` | `archiveAccount(repos, id, new Date().toISOString())` |
| `restoreGoal(goal)` | `goalRestoreSnapshot(goal)`, then `restoreGoal(repos, id, today)` | `accounts.restored` | `undoGoalRestore(repos, id, snapshot, today)` |

A refused restore of a goal shows `goals.parentArchived`, as `useRestoreGoal` does today. A refused «Annulla» does
nothing more. `useRestoreGoal.ts` then has no user except the goals screen: keep it if the goals screen uses it.

- [x] **Step 6: Commit**

```bash
git add apps/mobile/src/features/accounts/useAccountWrites.ts
git commit -m "feat(mobile): archive and restore with «Annulla»" -- apps/mobile
```

---

### Task 3: The line chart

**Files:**
- Create: `apps/mobile/src/components/charts/BalanceLine.tsx`
- Modify: `apps/mobile/src/components/charts/index.ts`

- [x] **Step 1: Write `BalanceLine`**

```ts
// the contract
export interface BalanceLineProps {
  points: readonly number[];
  /** The month end of each point (`monthEndDates`). */
  months: readonly LocalDate[];
  /** The line and the area: the account colour, or the ink for the net worth. `over` when the last point < 0. */
  colour: string;
  width: number;
  /** 130 in the worth card, 120 in the detail (mockup). */
  height: number;
  /** `accounts.trendLabel` with the count: the accessibility label. */
  label: string;
  /** e.g. `account-line`: each month band gets `${testID}-month-${index}`. */
  testID?: string;
}
```

- Call `balanceLineGeometry({ series: points, width, height })` of `@saldo/ui`. Draw with `react-native-svg`: the
  dashed gridlines at `ticks[].y` with the labels in the left gutter (`formatMajor(value, currency, locale,
  'negative')`, `CHART_FONT`), the area (`fillOpacity` 0.07), the line 2 px, a dot for each month (the last one
  filled, r 3.5), and the month labels under each point (`formatPeriodTick(months[i], 'month', locale)`, the last
  one bold).
- Each month band (`bands[i]`) is a transparent `Rect` that you can press. The selected month starts at the last
  one. A press selects that month and draws its dot larger.
- Above the chart, one line: `accounts.monthEnd` with `formatMonthLong(months[selected], locale)`, «·», and the
  balance with `useHiddenMoney().format`. Hidden amounts hide the axis labels too (`chartMoney` of `chartText.ts`).
- `accessibilityLabel={label}` on the chart and `accessibilityRole="image"`; each band has the label of its month
  and balance, for Maestro and the screen reader.
- No hard-coded colours: the gridlines and labels use the theme tokens that `PeriodsChart` uses.

Export it from `index.ts`.

- [x] **Step 2: Commit**

```bash
git add apps/mobile/src/components/charts/BalanceLine.tsx
git commit -m "feat(mobile): the 8-month line of Conti" -- apps/mobile
```

---

### Task 4: The Conti tab

**Files:**
- Rewrite: `apps/mobile/app/(tabs)/accounts.tsx`
- Create: `WorthCard.tsx`, `AccountRow.tsx`, `GoalsGroup.tsx`, `ArchiveRow.tsx` in `apps/mobile/src/features/accounts/`

Follow the mockup `phonePage`. From the top:

- [x] **Step 1: The head and the worth card**

- `TabHeader` with `accounts.title` and an icon button «+» (`accessibilityLabel={t('accounts.newAccount')}`)
  that pushes `/account/new`, as today (`AccountTypeSheet` is the type picker inside the form, not a door to it).
  Keep `HideAmountsButton` where it is today.
- `WorthCard`: `accounts.netWorth`, the hero (`AnimatedAmount`), `accounts.netWorthChange` with `count` =
  `trend.points.length - 1` and the signed `trend.change` in whole units (`positive` above 0, `over` below 0); the
  `BalanceLine` of `trend.points` with the months of `monthEndDates(today, ACCOUNT_TREND_MONTHS)`, the ink colour,
  302 × 130 (take the width of the card); then `accounts.spendable`, the amount and `accounts.spendableNote`. No
  group bar. Remove the stray `money(netWorth)` caption of today (l.226–228).

- [x] **Step 2: The groups**

Each group is a `Card`:

- «Da spendere»: `accounts.spending`, meta `accounts.count`; the rows of `overview.spending`.
- «Risparmi e investimenti», only with rows: `accounts.savings`, meta `accounts.outsideSpendable`.
- `AccountRow` (mockup `accRow`, phone): the `IconBox` in the account colour, the name, the subtitle, the amount
  (`over` below 0), the sub-amount, a chevron; min height 62; no sparkline. The subtitle: a card with `charge` reads
  `accounts.chargedOn` (or `accounts.chargedOnDay` without a payment account); an account with `goalCount > 0`
  reads `accounts.goalsFree` with the formatted `free`; any other account reads `accountTypes.<type>`. The amount
  is `balance`; a card in debt shows `creditCardDue(balance)` and the sub-amount `accounts.toRepay`, any other
  account `accounts.periodDelta` with the signed `periodNet`. The accessibility label is
  `` `${name}, ${subtitle}, ${amount}, ${subAmount}` `` (Maestro reads it). A press pushes `/account/<id>`.

- [x] **Step 3: «Obiettivi» and «Archivio»**

- `GoalsGroup`: a `Card` with `goals.title`, the meta of `goalStatus` (`goals.behind_*` in `over`,
  `goals.reached_*`), and «Nuovo obiettivo» (`goals.newGoal`) when a live account can hold a goal
  (`pocketParentCandidates`). Rows: `TargetRing` 40, the name, `goals.savedOf` with the deadline or
  `goals.noDeadline`, `targets.percent` and the state, as the goal rows of today. A press pushes `/goal/<id>`.
  Empty: `goals.emptyBody`, the three presets (`goals.preset*`) and `goals.somethingElse`, as the goals screen
  of today does.
- `ArchiveRow`: a bordered button with the archive icon, `accounts.archiveTitle`, the count (`archiveCount`) and a
  chevron right. Hidden when the count is 0. A press pushes `/settings/archived-accounts`. `testID="accounts-archive"`.

- [x] **Step 4: Empty and loading**

- No account: the card «Che conto vuoi aggiungere?» (`accounts.whichType`, `accounts.whichTypeBody`) with the six
  tiles in two columns (`AccountTypeGrid` of today if it fits).
- Loading: replace `AccountsSkeleton` with the mockup's: a 240 block and two row boxes.

- [x] **Step 5: Commit**

```bash
git add apps/mobile/src/features/accounts/WorthCard.tsx apps/mobile/src/features/accounts/AccountRow.tsx apps/mobile/src/features/accounts/GoalsGroup.tsx apps/mobile/src/features/accounts/ArchiveRow.tsx
git commit -m "feat(mobile): the redesign v2 Conti tab" -- apps/mobile
```

---

### Task 5: The account detail

**Files:**
- Rewrite: `apps/mobile/app/account/[id].tsx`
- Create: `FlowCards.tsx`, `GoalsSplit.tsx`, `CreditBox.tsx`, `RecentRows.tsx`, `ArchivedAccountView.tsx` in
  `apps/mobile/src/features/accounts/`
- Modify: `apps/mobile/src/features/accounts/settlement.ts`, `apps/mobile/app/transaction/new.tsx`

- [x] **Step 1: The live detail** (mockup `detailOf`, phone)

The screen reads `useAccountDetail(id)`. A missing account goes back with `useLeaveGone`, as today. From the top:

1. `BackButton` with «‹» and `accounts.title`; the icon button pencil (`accounts.editAccount`) that opens the edit
   form of today.
2. The head: the icon, the name, the type (and the institution).
3. `accounts.balance` or `accounts.toRepay` (a card with `detail.due > 0`) and the hero (`over` below 0).
4. `GoalsSplit` when `detail.goals` is not empty: the `SplitBar` of `src/features/stats/SplitBar.tsx` with one
   segment for each goal in its colour and one for `free` in the track colour; under it `accounts.inGoals` and
   `accounts.freeAmount`.
5. `FlowCards`: two `FigureCard`s side by side, `stats.income` (positive tone) and `stats.expenses`, with
   `formatCycleRange(detail.period, locale)` under the value. Padding 12, value 20 (mockup).
6. `CreditBox` when `detail.card` is set, in two columns: `accounts.accruedInCycle` with `accrued` and
   `accounts.since`; `accounts.nextCharge` with `nextCharge`, `accounts.chargeFrom` and the due amount with
   `accounts.statementShort`, or `accounts.paidShort` with the check when `paid`. Under it, «Salda carta»
   (`accounts.settleCard`) full width when `settle` is set: it pushes `/transaction/new` with `settle`, as today.
   Then `accounts.creditNote`.
7. `accounts.monthsDelta` and the `BalanceLine` of `detail.series`, the account colour (`over` when the last point
   is below 0), 326 × 120, `testID="account-line"`.
8. Two buttons side by side: «Trasferisci» (`accounts.transfer`) and «Nuova transazione»
   (`transactions.newTransaction`). They push `/transaction/new` with `{ from: id, kind: 'transfer' }` and
   `{ from: id, kind: 'expense' }`.
9. `RecentRows`: `accounts.lastTransactions` and the `recent` rows as today; empty `transactions.empty`. A row
   pushes `/transaction/<id>`.
10. The foot: «Archivia conto» (`accounts.archive`) when `openGoals` is 0, else `accounts.closeGoalsFirst` with
    `count: openGoals`. The button opens `ConfirmDialog` with `accounts.archiveConfirmTitle` (the name),
    `accounts.archiveConfirmBody`, `common.archive` and `common.cancel`. Confirm calls `archive(account)` of
    `useAccountWrites`, then goes back to the list.

Delete the app rules that `creditCardBox` replaces: `statementPaid`, `canSettle`, `dueDate` and the calls of
`creditStatementDue` / `creditSettlementDraft` in this screen.

- [x] **Step 2: The read-only detail** (mockup `archDetail`)

When `detail.archived`, the screen shows `ArchivedAccountView` in place of the live detail:

- `BackButton` with `accounts.archiveTitle`.
- The head with the chip `accounts.archivedBadge`.
- `accounts.balanceOn` with `archivedOn` (`formatDayMonthLong`), and the hero.
- `accounts.stillInNetWorth`, or `accounts.zeroBalance` when the balance is 0; then `accounts.lastMovement` when
  `detail.lastMovement` is set.
- The primary button `accounts.restoreAccount` (`testID="account-restore"`): `restoreAccount(account)`, then back
  to the Conti list.
- «Vedi tutte le transazioni» (`home.allTransactions`): opens the Transactions tab with the account filter, as the
  rows of today do.
- `RecentRows`.
- No pencil, no figure cards, no line, no «Trasferisci», no «Nuova transazione», no archive button.

- [x] **Step 3: «Trasferisci» and «Nuova transazione» in the form**

Add to `settlement.ts`:

```ts
/**
 * «Trasferisci» and «Nuova transazione» of an account detail (redesign 3.4): the new-transaction form on that
 * account, as a transfer or an expense. Null without a `from` param.
 */
export function accountLinkForm(
  params: Partial<Record<string, string | string[]>>,
  today: LocalDate,
): TransactionFormValues | null {
  const from = params.from;
  if (typeof from !== 'string' || from.length === 0 || typeof params.settleTo === 'string') return null;
  const kind = params.kind === 'transfer' || params.kind === 'income' ? params.kind : 'expense';
  return { ...emptyForm(today, from), kind };
}
```

In `transaction/new.tsx`, read it once beside `settlementForm` and `goalExpenseForm`:

```ts
const [linked] = useState(() => accountLinkForm(params, today));
const [values, setValues] = useState(
  () => settlement?.values ?? closing?.values ?? linked ?? emptyForm(today, accounts[0]?.id ?? null),
);
```

- [x] **Step 4: Commit**

```bash
git add apps/mobile/src/features/accounts/FlowCards.tsx apps/mobile/src/features/accounts/GoalsSplit.tsx apps/mobile/src/features/accounts/CreditBox.tsx apps/mobile/src/features/accounts/RecentRows.tsx apps/mobile/src/features/accounts/ArchivedAccountView.tsx
git commit -m "feat(mobile): the redesign v2 account detail" -- apps/mobile
```

---

### Task 6: «Archivio» and the closed goal

**Files:**
- Rewrite: `apps/mobile/app/settings/archived-accounts.tsx`
- Modify: `apps/mobile/app/goal/[id].tsx`
- Create: `apps/mobile/src/features/accounts/ClosedGoalView.tsx`

- [x] **Step 1: The «Archivio» page** (mockup `archPanel`)

- Head: `BackButton` with `accounts.title`; the archive icon, `accounts.archiveTitle`, and `accounts.archiveCount`
  with the count.
- The note: `accounts.archivedNote` and `accounts.archivedRestoreNote`, in one paragraph.
- `web.accounts.archivedAccounts` is a web key: use `accounts.archived` («Conti archiviati») as the heading of the
  first group, and `goals.closedSection` as the heading of the second. Check the values; if one does not fit, stop
  and report it.
- Account rows: the faded `IconBox`, the name, `accounts.archivedOn` with the date, the balance, a chevron. A press
  pushes `/account/<id>` (the read-only detail).
- Goal rows: the faded `TargetRing` 36 at `ratio`, the name, `goals.closedOn` with the date and «·» and
  `goals.closedSpent` or `goals.closedReturned` (the larger of the two), `targets.percent`, a chevron. A press
  pushes `/goal/<id>`.
- Empty: `accounts.archiveEmpty`.
- The inline «Ripristina» of today goes: the restore is in the read-only detail.

- [x] **Step 2: The closed goal** (mockup `archDetail` of a goal)

In `goal/[id].tsx`, replace the closed mode of today (the single restore button) with `ClosedGoalView`. It reads
the item of `useArchiveData().list.goals` with that id:

- `BackButton` with `accounts.archiveTitle`.
- Head: the icon, the name, `goals.inAccount` with the parent name, the chip `goals.closedBadge`.
- `TargetRing` 88 at `ratio` (never the «behind» colour), the saved hero, `goals.ofTarget` and `goals.closedOn`.
- The sentence: `goals.closedMixedSentence` when `spent > 0` and `returned > 0`; `goals.closedSpentSentence` when
  only `spent > 0`; `goals.closedReturnedSentence` otherwise. Render the `<b>` as the goal sentence of today does.
- The primary button `goals.restore`, disabled with `goals.parentArchived` under it when `canRestore` is false. A
  press calls `restoreGoal(goal)` of `useAccountWrites`, then goes back to the Conti list.
- `goals.restoreSpentNote` when `spent > 0`.

The open mode of `goal/[id].tsx` does not change (plan 3.5). The goals screen keeps its closed section.

- [x] **Step 3: Commit**

```bash
git add apps/mobile/src/features/accounts/ClosedGoalView.tsx
git commit -m "feat(mobile): «Archivio» with the closed goals, and their read-only details" -- apps/mobile
```

---

### Task 7: Maestro

**Files:**
- Modify: `apps/mobile/maestro/amount-keypad-and-credit-card.yaml`, `transfer-and-settlement.yaml`

Use the memory notes of the repository for the simulator (`maestro/run.sh`, the UDID and `--device`). The flows
run in English. CI does not run them.

- [x] **Step 1: Extend `amount-keypad-and-credit-card.yaml`**

After `takeScreenshot: credit-card-listed`, add:

```yaml
- tapOn: "Maestro card.*"
- extendedWaitUntil:
    visible: "To repay"
    timeout: 10000
- assertVisible: "Last 8 months"
- scrollUntilVisible:
    element: "Archive account"
- tapOn: "Archive account"
- extendedWaitUntil:
    visible: "Archive “Maestro card”\\?"
    timeout: 10000
- tapOn:
    id: "account-archive-confirm"
- extendedWaitUntil:
    visible: "Undo"
    timeout: 10000
- tapOn: "Undo"
- extendedWaitUntil:
    visible: "Maestro card.*"
    timeout: 10000

- tapOn: "Maestro card.*"
- scrollUntilVisible:
    element: "Archive account"
- tapOn: "Archive account"
- tapOn:
    id: "account-archive-confirm"
- extendedWaitUntil:
    notVisible: "Maestro card.*"
    timeout: 10000
- tapOn:
    id: "accounts-archive"
- extendedWaitUntil:
    visible: "Maestro card.*"
    timeout: 10000
- tapOn: "Maestro card.*"
- assertVisible: "Archived"
- assertVisible: "It still counts in your net worth."
- tapOn:
    id: "account-restore"
- extendedWaitUntil:
    visible: "Maestro card.*−€2,500.50.*"
    timeout: 10000
- takeScreenshot: credit-card-restored
```

The English copy comes from the `en` catalog of plan 3.4a: check each text against
`packages/i18n/src/locales/en.ts` and fix the flow, not the catalog. The confirm button has the id
`account-archive-confirm` (an index on «Archive» is fragile). Escape the `?` of the confirm title in a regex.

- [x] **Step 2: Fix `transfer-and-settlement.yaml`**

- `assertVisible: "Contanti, .*€0\\.00"` becomes `assertVisible: "Contanti, .*€0\\.00.*"`: the row label now goes on
  with the sub-amount.
- `tapOn: "Amex, .*"`, «To repay», «Pay off card», «Current balance», «Paid» and `"Amex payment.*"` stay. Check
  that «Pay off card» is still the text of the button and that «Paid» shows after the payment.

`goal.yaml` does not change: it reads the goals screen, which keeps its closed section.

- [ ] **Step 3: Run the flows** (not run on 2026-12-05: no simulator was booted)

Run `apps/mobile/maestro/run.sh amount-keypad-and-credit-card.yaml transfer-and-settlement.yaml goal.yaml` if a
simulator is available. If you cannot run them, say so in your report.

- [x] **Step 4: Commit**

```bash
git commit -m "test(mobile): Maestro covers archive, restore and «Annulla» in Conti" -- apps/mobile/maestro
```

---

### Task 8: The site, the cleanup and the gates

**Files:**
- Modify: `apps/site/src/components/phone/screens/Accounts.astro`, `Card.astro`, `apps/site/src/lib/sample.ts`
- Delete: what nothing imports in `apps/mobile`

- [x] **Step 1: The site** (AGENTS.md: the site shows these screens)

- `sample.ts`: add `netWorthHistory(sample): number[]`. It is the card's `history` read as the card's balance at
  each month end, with every other account at today's balance:
  `sample.card.history.map((owed) => netWorth(sample) + cardDue(sample) - owed)`. Check the sign convention of
  `cardDue` and `card.history` in the file first.
- `Accounts.astro`: the worth card of the phone. `accounts.netWorth`, the hero, `accounts.netWorthChange` with the
  change of `netWorthHistory`, the line of `balanceLineGeometry` (`@saldo/ui`) with the axis labels, then
  `accounts.spendable` and the note. The groups as cards with the row subtitle and the sub-amount as the app shows
  them, and the «Archivio» row only if the sample has an archived account (it has none: leave it out).
- `Card.astro`: the account detail of the phone for the card. The hero «Da rimborsare»; two figure cards
  (`stats.income` 0, `stats.expenses` = the sum of the expenses of `card.recent`); the credit card box in two
  columns with «Salda carta» full width; `accounts.monthsDelta` and the line of `balanceLineGeometry` over
  `card.history` (negative values: the card owes); «Trasferisci» and «Nuova transazione»; the recent rows.
- Use `appText` / `appCount` for every string. Use the classes and tokens that the other screens use.

Run:

```bash
fnm exec --using=22.23.3 rtk proxy pnpm --filter site typecheck
fnm exec --using=22.23.3 rtk proxy pnpm --filter site build
```

Expected: no error; the build lists no missing key.

- [x] **Step 2: Delete what nothing imports**

Search the whole of `apps/mobile` before you delete a file. Candidates: `src/features/accounts/Sparkline.tsx` (the
phone rows have no sparkline now), the old `AccountsSkeleton.tsx` if Task 4 replaced it, and the helpers of
`app/account/[id].tsx` that Task 5 removed. Do not delete an i18n key: list in your report the keys that the
phone no longer reads (check with `grep -rn` in `apps/mobile` and `apps/web`). The expected ones:
`accounts.netWorthTrend_*`, `accounts.archivedEmpty`, `accounts.transferTo`.

- [x] **Step 3: Gates**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm typecheck --force
rtk proxy pnpm test --force
fnm exec --using=22.23.3 rtk proxy pnpm --filter site build
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.`; no TypeScript error; every
suite passes; the site builds. A failure in `apps/web` (plan 3.4b, same checkout) is not yours: name it and
continue.

- [x] **Step 4: Commit**

```bash
git commit -m "feat(site): the redesign v2 Conti and card screens" -- apps/site/src/components/phone/screens/Accounts.astro apps/site/src/components/phone/screens/Card.astro apps/site/src/lib/sample.ts
git commit -m "chore(mobile): remove the old Conti pieces" -- apps/mobile docs/superpowers/plans/2026-12-05-redesign-3-4c-accounts-expo.md
```

Tick the steps of this plan in the second commit.

---

## Report

Report these items to the user:

1. The commits, with their hashes.
2. The output of each gate: the last lines of lint, typecheck, test and the site build.
3. What you checked on a device, or that you checked nothing on a device; which Maestro flows you changed and
   whether you ran them.
4. Each place where you did not follow this plan, and why.
5. The i18n keys that the phone no longer reads (Task 8).
6. The decisions to confirm: the «Decisions» list and the «Decisions made while writing this plan» above, and each
   decision that you made while you implemented the plan.

---

## Review fixes

Round 1 of the 3.4 review, for the phone. The core commits e55329f5, cbe279f0, 99603674, 20349e28 and 10316d9d
came first. These steps adopt them and fix the review findings.

- [x] **Fix 1: hidden mode on the goals card.** `useGoalText().money` uses `useHiddenMoney().format`. The goals
  card of Conti, the goals list and the goal detail now mask «saved of target». The percent of a goal row on Conti
  and in «Archivio» shows `MASK` when the amounts are hidden. No jest pattern covers a screen in hidden mode, so
  `maestro/hidden-amounts.yaml` gets steps 6 and 7: make a goal from Home, then hide the amounts on Conti.
- [x] **Fix 2: back labels.** The rule: the caller that knows the screen behind passes the route param `back`
  (`backTo('accounts')` or `backTo('archive')`, `src/features/accounts/backTo.ts`). `useBackLabel()` turns it into
  «Accounts» or «Archive». Without the param the screen shows the plain «Back» disc. Conti passes `accounts` to an
  account and to «Archivio». «Archivio» passes `archive` to an archived account and to a closed goal. Profile, a
  transaction, the goals list and a notification pass nothing.
- [x] **Fix 3: restore on the goals list.** `app/goals.tsx` calls `useAccountWrites().restoreGoal`: the toast with
  «Annulla», as on Conti. `useRestoreGoal.ts` is deleted.
- [x] **Fix 4: one closed goal.** `ClosedGoalView` takes the goal, the accounts and the pockets' rows from
  `useGoalViews` and calls `closedGoalSummary` for that goal only. The sentence follows `summary.outcome`; `empty`
  reads `goals.closedEmptySentence`. The loading state of `app/goal/[id].tsx` shows the back button.
- [x] **Fix 5: dead code.** `src/components/CardHeader.tsx` had no importer. It is deleted.
- [x] **Core adoption.** The «Archivio» goal row reads `summary.lead` (`null` reads `goals.closedEmpty`).
  `GoalsSplit` reads `AccountDetail.inGoals`. `BalanceLine` and the site screens `Accounts.astro` and `Card.astro`
  pass `minorDigits` to `balanceLineGeometry`. `goalPresets`, `goalPresetParams` and `goalPrefill` come from
  `@saldo/core`; `goalLinks.ts` keeps only the transfer and expense links.
- [x] **Fix 6: Maestro.** `back-button`, `account-restore`, `accounts-archive`, `account-archive-confirm` and
  `goal-restore` do not change. The goals list still shows «Restore». `amount-keypad-and-credit-card.yaml`,
  `hidden-amounts.yaml` and `goal.yaml` match the code. The flows are not run: no simulator is booted.
