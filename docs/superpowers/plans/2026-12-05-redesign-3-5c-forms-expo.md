# Redesign v2 — 3.5c Forms on the phone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the account, goal and budget forms of the phone to the redesign v2 (`docs/redesign.md` 3.5): one
page each, as a modal route with the sheet header (Annulla | title | Crea or Salva), a live box, and «Annulla»
after a goal close and a budget delete.

**Architecture:** Each form is a modal route. The fields call the core rules of plan 3.5a for the defaults, the
choices and the live box, and the sentence builders of `@saldo/i18n` for the text. The writes go through services
in `src/db/` that run one SQLite transaction each and enforce the same rules as the web server: the type lock
(D10), the undo checks (`canUndoCloseGoal`, `canRestoreBudget`), and the budget fields (`budgetSaveFields`).

**Tech Stack:** Expo Router, React Native, drizzle SQLite, Jest, Maestro, `@saldo/core`, `@saldo/i18n`,
`@saldo/ui`.

**Branch:** `redesign/3-5-forms`. Do not push.

**Order:** Run this plan after plan 3.5a is committed. Plan 3.5b (web) runs at the same time in the same checkout:
keep to the paths below.

## Read first

- `AGENTS.md`, then this plan.
- Plan 3.5a, sections «Decisions», «Decisions made while writing this plan», «New core exports» and «Reused
  keys»: `docs/superpowers/plans/2026-12-05-redesign-3-5a-forms-core-strings.md`. If «Reused keys» names a key,
  use the existing key where this plan names the new one.
- Plan 3.4c (Conti on the phone, the writes, the toasts): `docs/superpowers/plans/2026-12-05-redesign-3-4c-accounts-expo.md`.
- The spec sections that 3.5a changed: §4.1, §5.8, §5.14, §6.18, §6.22, §6.37, §6.38.
- The mockup, if you have it: `docs/design/redesign-v2/nuovo.html` (the phone frames) and `.src-nuovo/forms.js`.
- The memory notes on the simulator and Maestro (UDID, `--device`, Node 22, Metro) before Task 11.

## Decisions

The decisions D1–D21 of plan 3.5a apply. The user has not confirmed them yet. The ones that shape this plan: D1,
D2, D4–D14, D18–D21.

## Decisions made while writing this plan

- **The six form routes become modal:** `account/new`, `account/edit/[id]`, `goal/new`, `goal/edit/[id]`,
  `budget/new`, `budget/[id]`. One chrome, `SheetRoute`, draws the header. The unused `FormSheet` (an RN `Modal`)
  is deleted: a `Modal` inside a modal route breaks the pickers (see the comment in `app/_layout.tsx`).
- **A create closes the sheet and shows the toast.** The new row appears in the list behind. The sheet does not
  push a detail: the back label of that detail would name a screen that is not behind it.
- **«Archivia conto» leaves the account detail** and goes to the bottom of the edit sheet (D11). After an archive,
  the sheet closes and `leaveGone` leaves the detail, as the detail does today.
- **The close confirm is the `ConfirmDialog` with two choices as its children** («Tornano liberi», «Li ho spesi»).
  «Chiudi obiettivo» stays off until a choice. `GoalCloseSheet` is deleted.
- **`goalService.closeGoal` and `closeGoalWithExpense` return the `CloseGoalUndo` token**; `undoCloseGoal` checks
  it with `canUndoCloseGoal` and throws when it is refused. The toast's «Annulla» then shows `common.undoFailed`.
- **The phone keeps the typed balance visible in hidden mode,** as the transaction form's amount field does. Every
  other figure of the new sheets (live box, chips, free money, «Messi da parte», confirm, toasts) follows hidden
  mode.
- **A route param is read leniently:** `type` (one of `ACCOUNT_TYPES`), `preset` (`goalPresetOf`), `category` (a
  free live top-level expense category). Anything else is ignored.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22
(`eval "$(fnm env)" && fnm use 22`). Run one phone test file with
`rtk proxy pnpm --filter mobile test -- <path>`.

**Commits:** commit with a pathspec (`git commit -m "…" -- <paths>`). Before the first commit of a new file, run
`git add <that exact path>`. Never use `git add -A`, `git add .`, `git commit -a`, `git stash`, `git reset`,
`git checkout` or `git restore`. Plan 3.5b changes `apps/web/**` and `docs/redesign.md` in the same checkout at the
same time: never name those paths.

**Paths you may change:** `apps/mobile/**`; this plan file; `apps/site/**` only if Task 12 finds a shown screen
that changed (it expects none).

---

## File structure

| Path | Change |
| --- | --- |
| `apps/mobile/src/db/repositories/budgets.ts`, `recurrences.ts` | Modify: `restore(id)`. |
| `apps/mobile/src/db/goalService.ts`, `goalService.test.ts` | Modify: the close returns `CloseGoalUndo`; new `undoCloseGoal`. |
| `apps/mobile/src/db/budgetService.ts`, `budgetService.test.ts` | Create: `saveBudgetForm`, `deleteBudget`, `restoreBudget`. |
| `apps/mobile/src/db/accountService.ts`, `accountService.test.ts` | Create: `saveAccount` with the type lock. |
| `apps/mobile/src/components/form/SheetRoute.tsx`, `RichLine.tsx`, `index.ts` | Create / modify; delete `FormSheet.tsx`. |
| `apps/mobile/app/_layout.tsx` | Modify: six modal routes. |
| `apps/mobile/src/features/accounts/AccountSheet.tsx` | Create (replaces `AccountForm.tsx`). |
| `apps/mobile/app/account/new.tsx`, `app/account/edit/[id].tsx`, `app/account/[id].tsx` | Modify. |
| `apps/mobile/src/features/goals/GoalSheet.tsx`, `CloseGoalConfirm.tsx` | Create (replace `GoalForm.tsx`, `GoalCloseSheet.tsx`). |
| `apps/mobile/app/goal/new.tsx`, `app/goal/edit/[id].tsx`, `app/goal/[id].tsx` | Modify. |
| `apps/mobile/src/features/budgets/BudgetSheet.tsx` | Create (replaces `BudgetForm.tsx`). |
| `apps/mobile/app/budget/new.tsx`, `app/budget/[id].tsx` | Modify. |
| `apps/mobile/app/transaction/new.tsx` | Modify: the close toast with «Annulla». |
| `apps/mobile/src/features/accounts/useAccountWrites.ts` | Modify: close and its undo. |
| `apps/mobile/maestro/goal.yaml`, `budget.yaml`, `amount-keypad-and-credit-card.yaml`, `transfer-and-settlement.yaml`, `hidden-amounts.yaml` | Modify. |

---

### Task 1: Restore on the budget and recurrence repositories

**Files:**
- Modify: `apps/mobile/src/db/repositories/budgets.ts`, `apps/mobile/src/db/repositories/recurrences.ts`

The services of Tasks 2 and 3 test these through the real database. A repository method alone gets no test
(AGENTS.md «Tests»).

- [x] **Step 1: Add `restore`**

In both interfaces add, under `remove`:

```ts
  /** Undoes `remove`: «Annulla» after a budget delete (D8) or a goal close (D7). */
  restore(id: string): void;
```

and in both implementations, as `transactions.restore` does:

```ts
    restore(id) {
      db.update(budgets)
        .set({ deletedAt: null, ...updateStamp(context) })
        .where(eq(budgets.id, id))
        .run();
    },
```

(`recurrences` in the recurrence repository.) Search `apps/mobile` for other implementations of these two
interfaces (test fakes): add `restore` there too.

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`

```bash
git commit -m "feat(mobile): restore a budget or a recurrence" -- apps/mobile/src/db/repositories
```

---

### Task 2: «Annulla» after a goal close

**Files:**
- Modify: `apps/mobile/src/db/goalService.ts`, `apps/mobile/src/db/goalService.test.ts`

- [x] **Step 1: Write the failing tests**

In `goalService.test.ts`, make the clock of `setup()` movable, and add a block. Import `undoCloseGoal`.

```ts
function setup() {
  const db = createTestDatabase();
  const clock = { now: NOW };
  const repos = createRepositories(db, () => clock.now);
  // … the checking account as today …
  return { db, repos, checking, clock };
}
```

```ts
describe('undoCloseGoal (redesign 3.5, D7)', () => {
  const LATER = '2026-09-24T10:01:00.000Z';

  it('reverts the whole close: the goal opens with its money, the settlement goes', () => {
    const { db, repos, clock } = setup();
    const pocket = createGoal(db, repos, input);
    const undo = closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(undo.createdTransactionIds).toHaveLength(1);
    clock.now = LATER;
    undoCloseGoal(db, repos, undo, Date.parse(LATER));
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBeNull();
    const settlement = repos.transactions.byId(undo.createdTransactionIds[0] ?? '');
    expect(settlement?.deletedAt).not.toBeNull();
  });

  it('brings back the contribution that the close stopped, with its old end date', () => {
    const { db, repos, clock } = setup();
    const pocket = createGoal(db, repos, input);
    // A monthly transfer into the goal, as the existing «drops a future contribution» test builds it.
    const recurrence = monthlyContribution(db, repos, pocket.id);
    const undo = closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(repos.recurrences.byId(recurrence.id)?.endDate).toBe(TODAY);
    clock.now = LATER;
    undoCloseGoal(db, repos, undo, Date.parse(LATER));
    expect(repos.recurrences.byId(recurrence.id)?.endDate).toBe(recurrence.endDate);
    for (const id of undo.tombstonedTransactionIds) {
      expect(repos.transactions.byId(id)?.deletedAt).toBeNull();
    }
  });

  it('refuses after 10 minutes, and after a change to the goal since', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    const undo = closeGoal(db, repos, pocket.id, TODAY, NOW);
    expect(() => undoCloseGoal(db, repos, undo, Date.parse(NOW) + 11 * 60_000)).toThrow();
    repos.transactions.remove(undo.createdTransactionIds[0] ?? '');
    expect(() => undoCloseGoal(db, repos, undo, Date.parse(NOW) + 60_000)).toThrow();
    expect(repos.accounts.byId(pocket.id)?.archivedAt).toBe(NOW);
  });

  it('returns the token of «Registra la spesa» with the expense in it', () => {
    const { db, repos } = setup();
    const pocket = createGoal(db, repos, input);
    const undo = closeGoalWithExpense(db, repos, {
      goalId: pocket.id,
      expense: expenseOf(pocket.id),
      today: TODAY,
      nowIso: NOW,
    });
    // The expense of 4 500 and the 500 back to the parent (the settlement): the pocket held 5 000.
    expect(undo.createdTransactionIds).toHaveLength(2);
  });
});
```

(Fixed while running the plan: «Li ho spesi» of 4 500 from a goal of 5 000 also writes the settlement of 500, so
the token has two created rows. The agent also added a block «undoCloseGoal with the app’s clocks»: repositories
with no fixed stamp, as in the app, a close and its undo, and a later write that makes the undo refused.)

`monthlyContribution` and `expenseOf` are helpers: copy what the existing tests of `closeGoal` («drops a future
contribution») and `closeGoalWithExpense` build, and move it into a helper both use.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter mobile test -- src/db/goalService.test.ts`
Expected: FAIL: `closeGoal` returns `undefined`, `undoCloseGoal` is not exported.

- [x] **Step 3: Return the token, and undo it**

In `apps/mobile/src/db/goalService.ts`, import `type CloseGoalUndo`, `canUndoCloseGoal`, `closeGoalUndo`. Change
`closeGoalIn` to return the token:

```ts
function closeGoalIn(
  repos: Repositories,
  goalId: string,
  today: LocalDate,
  nowIso: string,
  /** The expense of «Registra la spesa», written in the same transaction: «Annulla» removes it too. */
  createdIds: readonly string[] = [],
): CloseGoalUndo {
  // … the checks and `plan` as today …
  for (const edit of plan.recurrenceEdits) {
    if (edit.delete) repos.recurrences.remove(edit.id);
    else repos.recurrences.update(edit.id, { endDate: edit.endDate });
  }
  for (const id of plan.tombstoneTransactionIds) repos.transactions.remove(id);
  const settlement = plan.settlement === null ? null : repos.transactions.create(plan.settlement);
  repos.accounts.update(goalId, { archivedAt: nowIso });
  return closeGoalUndo({
    goalId,
    closedAt: nowIso,
    plan,
    createdTransactionIds: [...createdIds, ...(settlement === null ? [] : [settlement.id])],
  });
}
```

`closeGoal` returns `db.transaction(() => closeGoalIn(…))`. `closeGoalWithExpense` keeps the created expense and
returns `closeGoalIn(repos, input.goalId, input.today, input.nowIso, [expense.id])`.

`canUndoCloseGoal` compares `createdAt` and `deletedAt` with `closedAt` as strings: the repositories stamp them
with the context clock (`context.nowIso ?? isoNow`), which is the same instant or later in the app. Keep `nowIso`
the instant the screen reads just before the write, as today.

Add:

```ts
/**
 * «Annulla» after a close (D7): the goal opens again, the rows that the close made go, the rows it removed come
 * back, each recurrence gets its old end date. Throws when `canUndoCloseGoal` refuses (late, or the goal changed).
 */
export function undoCloseGoal(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: CloseGoalUndo,
  nowMs: number,
): void {
  db.transaction(() => {
    const ids = [...undo.createdTransactionIds, ...undo.tombstonedTransactionIds];
    const transactions = ids.flatMap((id) => repos.transactions.byId(id) ?? []);
    const recurrences = undo.recurrences.flatMap((edit) => repos.recurrences.byId(edit.id) ?? []);
    const state = {
      pocket: repos.accounts.byId(undo.goalId),
      accounts: repos.accounts.list(),
      transactions,
      recurrences,
    };
    if (!canUndoCloseGoal(undo, state, nowMs)) throw new Error(`Cannot undo the close of ${undo.goalId}`);
    repos.accounts.update(undo.goalId, { archivedAt: null });
    for (const id of undo.createdTransactionIds) repos.transactions.remove(id);
    for (const id of undo.tombstonedTransactionIds) repos.transactions.restore(id);
    for (const edit of undo.recurrences) {
      if (edit.deleted) repos.recurrences.restore(edit.id);
      else repos.recurrences.update(edit.id, { endDate: edit.endDateBefore });
    }
  });
}
```

Check that `repos.accounts.list()` returns the archived accounts too (`canRestoreGoal` needs the parent); if it
returns the live ones only, read the parent with `byId` and pass `[parent, pocket]`. Check that `byId` of the
transaction and recurrence repositories returns tombstones (it does today).

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter mobile test -- src/db/goalService.test.ts`
Expected: PASS. The callers of `closeGoal` compile unchanged (they ignore the return value) until Task 9.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(mobile): undo of a goal close" -- apps/mobile/src/db/goalService.ts apps/mobile/src/db/goalService.test.ts
```

---

### Task 3: The budget service

**Files:**
- Create: `apps/mobile/src/db/budgetService.ts`, `apps/mobile/src/db/budgetService.test.ts`

- [x] **Step 1: Write the failing tests**

```ts
// apps/mobile/src/db/budgetService.test.ts
import { deleteBudget, restoreBudget, saveBudgetForm } from './budgetService';
import { createRepositories } from './repositories';
import { createTestDatabase } from './testing';

const NOW = '2026-11-19T10:00:00.000Z';

function setup() {
  const db = createTestDatabase();
  const clock = { now: NOW };
  const repos = createRepositories(db, () => clock.now);
  const category = (id: string, name: string, icon: string) =>
    repos.categories.create({
      id,
      name,
      icon,
      colorIndex: 1,
      direction: 'expense',
      parentId: null,
      archivedAt: null,
      sortOrder: 0,
    });
  const food = category('food', 'Spesa', 'cart');
  const fun = category('fun', 'Svago', 'ticket');
  return { db, repos, clock, food, fun };
}

describe('saveBudgetForm (D1)', () => {
  it('gives a new budget its category name and icon, and the defaults', () => {
    const { db, repos, food } = setup();
    const budget = saveBudgetForm(db, repos, { id: null, categoryIds: [food.id], limit: 48000, conjunction: 'e' });
    expect(budget).toMatchObject({
      name: 'Spesa',
      icon: 'cart',
      amount: 48000,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
    });
  });

  it('keeps an edited budget’s period and alert, and refuses a taken category', () => {
    const { db, repos, food, fun } = setup();
    const first = saveBudgetForm(db, repos, { id: null, categoryIds: [food.id], limit: 100, conjunction: 'e' });
    repos.budgets.update(first.id, { period: 'month', alertThreshold: 75 });
    const edited = saveBudgetForm(db, repos, { id: first.id, categoryIds: [fun.id], limit: 90, conjunction: 'e' });
    expect(edited).toMatchObject({ period: 'month', alertThreshold: 75, amount: 90, name: 'Svago' });
    expect(() =>
      saveBudgetForm(db, repos, { id: null, categoryIds: [fun.id], limit: 50, conjunction: 'e' }),
    ).toThrow();
  });
});

describe('restoreBudget (D8)', () => {
  it('brings back a deleted budget while its category is free and the delete is recent', () => {
    const { db, repos, clock, food } = setup();
    const budget = saveBudgetForm(db, repos, { id: null, categoryIds: [food.id], limit: 100, conjunction: 'e' });
    deleteBudget(repos, budget.id);
    expect(restoreBudget(repos, budget.id, Date.parse(NOW) + 60_000)).toEqual({ ok: true });
    expect(repos.budgets.list().map((row) => row.id)).toEqual([budget.id]);

    deleteBudget(repos, budget.id);
    saveBudgetForm(db, repos, { id: null, categoryIds: [food.id], limit: 50, conjunction: 'e' });
    expect(restoreBudget(repos, budget.id, Date.parse(NOW) + 60_000)).toEqual({ ok: false, reason: 'taken' });

    clock.now = NOW;
    expect(restoreBudget(repos, 'missing', Date.parse(NOW))).toEqual({ ok: false, reason: 'notDeleted' });
  });

  it('refuses after 10 minutes', () => {
    const { db, repos, food } = setup();
    const budget = saveBudgetForm(db, repos, { id: null, categoryIds: [food.id], limit: 100, conjunction: 'e' });
    deleteBudget(repos, budget.id);
    expect(restoreBudget(repos, budget.id, Date.parse(NOW) + 11 * 60_000)).toEqual({
      ok: false,
      reason: 'expired',
    });
  });
});
```

Check the fields of `repos.categories.create` against `packages/core/src/entities.ts` (`categorySchema`) and fill
the missing ones.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter mobile test -- src/db/budgetService.test.ts`
Expected: FAIL: the module does not exist.

- [x] **Step 3: Write the service**

```ts
// apps/mobile/src/db/budgetService.ts
import {
  type Budget,
  budgetSaveFields,
  canRestoreBudget,
  expandCategoryIds,
  type MinorUnits,
  takenCategoryIds,
} from '@saldo/core';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';

/**
 * «Crea» / «Salva» of the redesign v2 budget sheet (D1): the category and the limit. The other fields come from
 * core `budgetSaveFields`. Throws when another budget holds one of the categories (§5.8): the sheet disables
 * those tiles, so this is a race.
 */
export function saveBudgetForm(
  db: RepositoryDatabase,
  repos: Repositories,
  input: { id: string | null; categoryIds: string[]; limit: MinorUnits; conjunction: string },
): Budget {
  return db.transaction(() => {
    const categories = repos.categories.list();
    const budgets = repos.budgets.list();
    const existing = input.id === null ? null : repos.budgets.byId(input.id);
    if (input.id !== null && (existing === null || existing.deletedAt !== null)) {
      throw new Error(`No budget ${input.id}`);
    }
    const taken = takenCategoryIds(budgets, categories, existing?.id ?? null);
    if ([...expandCategoryIds(input.categoryIds, categories)].some((id) => taken.has(id))) {
      throw new Error('A category already has a budget');
    }
    const fields = budgetSaveFields({
      existing,
      categoryIds: input.categoryIds,
      limit: input.limit,
      categories,
      conjunction: input.conjunction,
    });
    return existing === null
      ? repos.budgets.create({ ...fields, sortOrder: budgets.length })
      : repos.budgets.update(existing.id, fields);
  });
}

export function deleteBudget(repos: Repositories, id: string): void {
  repos.budgets.remove(id);
}

/** «Annulla» after «Elimina budget» (D8). */
export function restoreBudget(
  repos: Repositories,
  id: string,
  nowMs: number,
): { ok: true } | { ok: false; reason: 'notDeleted' | 'expired' | 'taken' } {
  const budget = repos.budgets.byId(id);
  if (budget === null) return { ok: false, reason: 'notDeleted' };
  const check = canRestoreBudget({
    budget,
    budgets: repos.budgets.list(),
    categories: repos.categories.list(),
    nowMs,
  });
  if (check.ok) repos.budgets.restore(id);
  return check;
}
```

`repos.categories.list()` must return the archived categories too (an edit keeps an archived one it holds): check
it, and use the method that returns them all if `list()` does not.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter mobile test -- src/db/budgetService.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/mobile/src/db/budgetService.ts apps/mobile/src/db/budgetService.test.ts
git commit -m "feat(mobile): budget service with undo of a delete" -- apps/mobile/src/db/budgetService.ts apps/mobile/src/db/budgetService.test.ts
```

---

### Task 4: The account service, with the type lock

**Files:**
- Create: `apps/mobile/src/db/accountService.ts`, `apps/mobile/src/db/accountService.test.ts`

- [x] **Step 1: Write the failing tests**

```ts
// apps/mobile/src/db/accountService.test.ts
import { emptyAccountForm } from '@saldo/core';
import { saveAccount } from './accountService';
import { createRepositories } from './repositories';
import { createTestDatabase } from './testing';

const NOW = '2026-11-19T10:00:00.000Z';
const TODAY = '2026-11-19';

function setup() {
  const db = createTestDatabase();
  const repos = createRepositories(db, () => NOW);
  return { db, repos };
}

const cash = { ...emptyAccountForm(), name: 'Contanti', type: 'cash' as const, buffer: '50' };

describe('saveAccount (redesign 3.5)', () => {
  it('creates an account with its typed balance as the opening balance', () => {
    const { db, repos } = setup();
    const account = saveAccount(db, repos, { id: null, values: cash, initialBuffer: null, minorDigits: 2, today: TODAY });
    expect(account).toMatchObject({ name: 'Contanti', type: 'cash', openingBalance: 5000 });
  });

  it('refuses a new type on an edit (D10)', () => {
    const { db, repos } = setup();
    const account = saveAccount(db, repos, { id: null, values: cash, initialBuffer: null, minorDigits: 2, today: TODAY });
    expect(() =>
      saveAccount(db, repos, {
        id: account.id,
        values: { ...cash, type: 'savings' },
        initialBuffer: '50',
        minorDigits: 2,
        today: TODAY,
      }),
    ).toThrow();
    expect(repos.accounts.byId(account.id)?.type).toBe('cash');
  });

  it('keeps the opening balance when the balance field did not change (§6.22)', () => {
    const { db, repos } = setup();
    const account = saveAccount(db, repos, { id: null, values: cash, initialBuffer: null, minorDigits: 2, today: TODAY });
    // A row that arrived after the sheet opened: recomputing from the old balance would shift the opening balance.
    repos.transactions.create({
      kind: 'income',
      amount: 1000,
      date: TODAY,
      accountId: account.id,
      toAccountId: null,
      categoryId: null,
      description: '',
      note: null,
      tagIds: [],
      excludeFromTotals: false,
      recurrenceId: null,
    });
    const edited = saveAccount(db, repos, {
      id: account.id,
      values: { ...cash, name: 'Portafoglio' },
      initialBuffer: '50',
      minorDigits: 2,
      today: TODAY,
    });
    expect(edited).toMatchObject({ name: 'Portafoglio', openingBalance: 5000 });
  });
});
```

Check the fields of `repos.transactions.create` (an income may need a `categoryId`; create a category as Task 3
does if the schema asks for one). (Done while running the plan: the schema needs a category on an income, and the
table has no foreign key, so the test passes `categoryId: 'salary'`. The agent also added a test that refuses a
paying account that is a card, and the service refuses a tombstoned account and the type `pocket`.)

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter mobile test -- src/db/accountService.test.ts`
Expected: FAIL: the module does not exist.

- [x] **Step 3: Write the service**

```ts
// apps/mobile/src/db/accountService.ts
import {
  type Account,
  type AccountFormValues,
  accountTypeChangeAllowed,
  amountBufferToMinor,
  type LocalDate,
  type MinorDigits,
  openingBalanceForCurrent,
  paymentAccountCandidates,
} from '@saldo/core';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';

/**
 * «Crea» / «Salva» of the redesign v2 account sheet. The same rules as the web's `saveAccount`: the type does not
 * change (D10); the balance field is the current balance (§6.22), and a field that the user did not change keeps
 * the stored opening balance; a card's paying account is one of `paymentAccountCandidates`, or its own.
 */
export function saveAccount(
  db: RepositoryDatabase,
  repos: Repositories,
  input: {
    id: string | null;
    values: AccountFormValues;
    /** The balance field as the sheet opened; null for a new account. */
    initialBuffer: string | null;
    minorDigits: MinorDigits;
    today: LocalDate;
  },
): Account {
  return db.transaction(() => {
    const { values } = input;
    const accounts = repos.accounts.list();
    const existing = input.id === null ? null : repos.accounts.byId(input.id);
    if (input.id !== null && (existing === null || existing.type === 'pocket' || existing.archivedAt !== null)) {
      throw new Error(`No account ${input.id}`);
    }
    if (!accountTypeChangeAllowed(existing?.type ?? null, values.type)) {
      throw new Error('The type of an account does not change');
    }
    const card = values.type === 'credit_card';
    const payment = card ? values.creditPaymentAccountId : null;
    if (
      payment !== null &&
      payment !== existing?.creditPaymentAccountId &&
      !paymentAccountCandidates(accounts, existing?.id ?? null).some((row) => row.id === payment)
    ) {
      throw new Error('Not a paying account');
    }
    const typed = amountBufferToMinor(values.buffer, input.minorDigits);
    const fields = {
      name: values.name.trim(),
      type: values.type,
      institution: values.institution.trim().length > 0 ? values.institution.trim() : null,
      includeInSpendable: values.includeInSpendable,
      colorIndex: values.colorIndex,
      icon: values.icon,
      creditCloseDay: card ? values.creditCloseDay : null,
      creditChargeDay: card ? values.creditChargeDay : null,
      creditPaymentAccountId: payment,
    };
    if (existing === null) {
      // A new account has no transactions: the typed balance is the opening balance.
      return repos.accounts.create({
        ...fields,
        openingBalance: typed,
        archivedAt: null,
        sortOrder: accounts.length,
      });
    }
    const openingBalance =
      values.buffer === input.initialBuffer
        ? existing.openingBalance
        : openingBalanceForCurrent({
            accountId: existing.id,
            currentBalance: typed,
            txs: repos.transactions.list(),
            today: input.today,
          });
    return repos.accounts.update(existing.id, { ...fields, openingBalance });
  });
}
```

Check the create input of the account repository (`parentAccountId` and the goal fields may be required: pass
`null`), and the type of `Account['type']` for the pocket check.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter mobile test -- src/db/accountService.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/mobile/src/db/accountService.ts apps/mobile/src/db/accountService.test.ts
git commit -m "feat(mobile): account service with the type lock" -- apps/mobile/src/db/accountService.ts apps/mobile/src/db/accountService.test.ts
```

---

### Task 5: The sheet chrome and the modal routes

**Files:**
- Create: `apps/mobile/src/components/form/SheetRoute.tsx`, `apps/mobile/src/components/form/RichLine.tsx`
- Modify: `apps/mobile/src/components/form/index.ts`, `apps/mobile/app/_layout.tsx`
- Delete: `apps/mobile/src/components/form/FormSheet.tsx`

- [x] **Step 1: `SheetRoute`**

Move the header and the scroll of `FormSheet.tsx` into a component for a modal route, without the `Modal`:

```tsx
// apps/mobile/src/components/form/SheetRoute.tsx
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * A redesign v2 form on the phone (D18, docs/redesign.md §0.2): a modal route with «Annulla», the title and the
 * submit («Crea», «Salva») on top, and the fields in a scroll under them. A swipe down closes it, as «Annulla».
 */
export function SheetRoute({
  title,
  cancelLabel,
  submitLabel,
  onCancel,
  onSubmit,
  submitDisabled = false,
  submitTestID,
  children,
}: {
  title: string;
  cancelLabel: string;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: () => void;
  submitDisabled?: boolean;
  submitTestID?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // … the header row of FormSheet: Pressable «Annulla» (accessibilityRole="button"), the title
  //   (accessibilityRole="header"), Pressable submit (disabled → accessibilityState.disabled, muted colour) …
  // … then a KeyboardAvoidingView with a ScrollView (keyboardShouldPersistTaps="handled", gap 18,
  //   paddingBottom insets.bottom + 24) around `children` …
}
```

Copy the header styles of `FormSheet.tsx` (they use tokens only). Delete `FormSheet.tsx` and its export; export
`SheetRoute` and `RichLine` from `index.ts`.

(Changed while running the plan: an `AmountInput` needs the keypad host of `Screen`, so `SheetRoute` draws the
header above a `<Screen sheet>`, not a plain `ScrollView`. The agent also added `FormAppearance` (the swatches and
icons of D14 over `AppearancePicker`), a `testID` on `ChoiceTile` and `CategoryOption`, a `note` on
`CategoryOption` («Ha già un budget»), and `confirmDisabled` on `ConfirmDialog` for the close confirm.)

- [x] **Step 2: `RichLine`**

```tsx
// apps/mobile/src/components/form/RichLine.tsx
import type { RichMessage } from '@saldo/i18n';
import { Trans, useTranslation } from 'react-i18next';
import { Text } from '../../theme/Text';

const BOLD = { b: <Text weight="semibold" color="text" /> };

/** A sentence of `@saldo/i18n` (`goalDraftMessage`, `accountDraftMessage`, `budgetDraftMessages`) with its `<b>`. */
export function RichLine({ message }: { message: RichMessage }) {
  const { t } = useTranslation();
  return (
    <Trans t={t} i18nKey={message.key} values={message.vars} count={message.count} components={BOLD} />
  );
}
```

- [x] **Step 3: The routes**

In `app/_layout.tsx`, after the transaction routes:

```tsx
                      {/*
                      Redesign 3.5 (D18): the account, goal and budget forms are sheets over the screen
                      they change, as the transaction form is.
                    */}
                      <Stack.Screen name="account/new" options={{ presentation: 'modal' }} />
                      <Stack.Screen name="account/edit/[id]" options={{ presentation: 'modal' }} />
                      <Stack.Screen name="goal/new" options={{ presentation: 'modal' }} />
                      <Stack.Screen name="goal/edit/[id]" options={{ presentation: 'modal' }} />
                      <Stack.Screen name="budget/new" options={{ presentation: 'modal' }} />
                      <Stack.Screen name="budget/[id]" options={{ presentation: 'modal' }} />
```

A modal route is its own native window: each of the six screens renders `<PrivacyOverlay />` last, as
`transaction/new.tsx` does (§18).

- [x] **Step 4: Typecheck and commit**

```bash
git add apps/mobile/src/components/form/SheetRoute.tsx apps/mobile/src/components/form/RichLine.tsx
git rm apps/mobile/src/components/form/FormSheet.tsx
git commit -m "feat(mobile): the sheet chrome of the redesign v2 forms" -- apps/mobile/src/components/form apps/mobile/app/_layout.tsx
```

---

### Task 6: The account sheet

**Files:**
- Create: `apps/mobile/src/features/accounts/AccountSheet.tsx`
- Modify: `apps/mobile/app/account/new.tsx`, `apps/mobile/app/account/edit/[id].tsx`, `apps/mobile/app/account/[id].tsx`
- Delete: `apps/mobile/src/features/accounts/AccountForm.tsx` (and `AccountTypeSheet.tsx`, `PaymentAccountSheet.tsx`
  if nothing else reads them)

- [x] **Step 1: The sheet**

`AccountSheet` takes `{ mode: 'new' | 'edit'; account: Account | null; initial: AccountFormValues; startType:
AccountFormType | null; onDone: () => void }` and draws `SheetRoute`:

1. **Type step** (new with no `startType`): the title `accounts.whichType`, the lead `accounts.whichTypeBody`,
   `ChoiceTiles` of `ACCOUNT_TYPES` (title `accountTypes.<type>`, note `accounts.typeHint.<type>`, icon
   `accountTypeIcons[type]`, colour `theme.categoryColor(accountTypeColorIndex[type])`), two columns. A tile calls
   `setValues(accountFormForType(values, type, look(type), accounts, null))` and goes to the form step. The submit
   of the header is off in this step.
2. **Form step.** `TypeChip` with `recurrence.change` (new only) back to the type step; on edit no change, and the hint
   `accounts.typeLockedHint`. `TextField` `accounts.name` with `accounts.namePlaceholder.<type>`. The balance:
   `AmountInput` with the label `accounts.toRepayToday` and `debtOfBuffer` / `bufferOfDebt` when
   `balanceEntryOf(values, minorDigits) === 'debt'`, else `accounts.balanceToday` with the sign tile. A card:
   `DayStepper` 1–28 for `accounts.closesOn` and `accounts.chargedOnLabel` (labels `accounts.dayDecrease`,
   `accounts.dayIncrease`), and `ChipGroup` `accounts.creditPaymentAccount` of
   `paymentAccountCandidates(accounts, account?.id ?? null)`; with no candidate, `accounts.noPaymentAccount`.
   `SwitchRow` `accounts.includeInSpendable` with `accounts.includeNote`. `AppearancePicker` with
   `withCurrent(FORM_SWATCH_INDEXES, values.colorIndex)` and `withCurrent(ACCOUNT_FORM_ICONS, values.icon)` under
   the label `accounts.appearance`. `TextField` `accounts.institution` with `accounts.institutionPlaceholder`.
3. **Live box.**
   ```tsx
   const balances = useMemo(() => accountBalances(accounts, rows, today), [accounts, rows, today]);
   const totals = accountDraftTotals({ accounts, balances, id: account?.id ?? null, values, minorDigits });
   <LiveSummary><RichLine message={accountDraftMessage(totals, money)} /></LiveSummary>
   ```
   `money` is `(minor) => format(minor, currency, locale)` of `useHiddenMoney()` (hidden mode).
4. **Archive** (edit only, D11): under the live box, `SecondaryButton` `accounts.archive` with the existing
   confirm (`accounts.archiveConfirmTitle`, `accounts.archiveConfirmBody`, `confirmTestID="account-archive-confirm"`),
   or the text `accounts.closeGoalsFirst` with the count of open goals. On confirm:
   `if (writes.archive(account)) { router.dismiss(); leaveGone({ kind: 'account', ids: [account.id] }); }`.
5. **Submit.** Disabled while `accountFormMissing(values, candidates.length) !== null`. It calls
   `saveAccount(db, repos, { id, values, initialBuffer, minorDigits, today })` (Task 4). A thrown error shows
   `ErrorNote` with `web.accounts.error_invalid`'s phone twin if there is one, else `common.retry`. A create toasts
   `accounts.created` with the name; an edit toasts `transactions.changesSaved`. Then `onDone()` (`router.back()`).

Give the submit `submitTestID="account-save"` and the type tiles `testID={\`account-type-${type}\`}` for Maestro.

(Changed while running the plan: the routes pass `accounts` and the ledger `rows` to the sheet and render it only
once both are loaded, so a card's default paying account reads the real list. The sheet keeps the balance buffer
of its first render as `initialBuffer`. After «Archivia conto» only `leaveGone` runs: it takes the sheet and the
detail out of the stack in one reset, so `router.dismiss()` is not needed. A thrown save shows `ErrorNote` with
`common.retry`: the phone has no twin of `web.accounts.error_invalid`. Under the live box, a muted line says
`accounts.missing_<name|payment>` while «Crea» is off. The testIDs `account-name`, `account-balance` and
`account-archive` were added for Maestro.)

- [x] **Step 2: The routes**

`app/account/new.tsx` reads `type` leniently (`ACCOUNT_TYPES.find((entry) => entry === type)`) and renders
`AccountSheet mode="new"` with `initial` `emptyAccountForm()` and `startType` that type. `app/account/edit/[id].tsx`
keeps its loading, not-found and archived states, and renders `AccountSheet mode="edit"` with
`accountFormFrom(account, balance, minorDigits)`; `initialBuffer` is that `buffer`.

In `app/account/[id].tsx`, remove «Archivia conto», its confirm and `closeGoalsFirst` from the foot (D11).

- [x] **Step 3: Typecheck and commit**

```bash
git add apps/mobile/src/features/accounts/AccountSheet.tsx
git rm apps/mobile/src/features/accounts/AccountForm.tsx
git commit -m "feat(mobile): the redesign v2 account sheet" -- apps/mobile/src/features/accounts apps/mobile/app/account
```

---

### Task 7: The goal sheet and the close confirm

**Files:**
- Create: `apps/mobile/src/features/goals/GoalSheet.tsx`, `apps/mobile/src/features/goals/CloseGoalConfirm.tsx`
- Modify: `apps/mobile/app/goal/new.tsx`, `apps/mobile/app/goal/edit/[id].tsx`, `apps/mobile/app/goal/[id].tsx`,
  `apps/mobile/src/features/accounts/useAccountWrites.ts`
- Delete: `apps/mobile/src/features/goals/GoalForm.tsx`, `apps/mobile/src/features/goals/GoalCloseSheet.tsx`

- [x] **Step 1: The sheet**

`GoalSheet` takes `{ mode; goal: Account | null; initial: GoalFormValues; onDone }`, reads the accounts, the
ledger, `today` and `def` (`usePeriod`), and draws `SheetRoute` (title `goals.newGoal` / `goals.editGoal`, submit
`common.create` / `common.save`):

1. **Presets** (new only). `ChipGroup` `goals.presetLabel` of `goalPresets({ text, emergency })` (the same `text`
   object as `GoalsGroup.tsx`, `emergencyFundTarget` for `emergency`). A chip calls
   `applyGoalPreset(values, preset, { today, minorDigits, candidates })`.
2. **Name.** `TextField` `goals.name`, placeholder `goals.namePlaceholder`.
3. **Target.** `AmountInput` `goals.targetLabel`.
4. **Deadline.** `ChipGroup` `goals.dueLabel` of `goalDeadlineChoices(today, extra)` with
   `goalDeadlineChipLabel(choice, t, locale)`, plus a chip `goals.deadlinePick` that opens `DateSheet` (min
   today). A picked date sets `deadline` and `extra`.
5. **Account.** New: `AccountRadioList` `goals.accountLabel` of `pocketParentCandidates(accounts)`, each with the
   note `goals.freeAmount` (its own balance, hidden mode). Edit (D4): a read-only row with the parent's name and
   `goals.accountLockedHint`.
6. **Saved.** New: `AmountInput` `goals.alreadySaved` with `goals.alreadySavedHint`. Edit: `goals.savedLabel` and
   `<Trans>` of `goals.savedNote` with the balance (hidden mode).
7. **Appearance.** `AppearancePicker` with `withCurrent(FORM_SWATCH_INDEXES, …)` and
   `withCurrent(GOAL_FORM_ICONS, …)`.
8. **Live box.** `goalDraftPreview({ target, deadline, today, def, alreadySaved, pocket })` with `pocket` for an
   edit (`{ goal, txs: rows that touch it }`), then `goalDraftMessage(preview, { money, periodKind: def.kind,
   locale })`: `RichLine` for `action`, muted `RichLine` for `note`.
9. **Close** (edit only): a `SecondaryButton` `goals.close` that opens `CloseGoalConfirm`.
10. **Submit.** Disabled while `goalStepMissing(mode === 'new' ? 'account' : 'edit', values, today, minorDigits)`
    is not null. New: `createGoal(db, repos, …)` as today, toast `goals.createdToast` with the name, `onDone()`.
    Edit: `repos.accounts.update(goal.id, { name, icon, colorIndex, goalTarget, goalDeadline })` (never the
    parent), toast `transactions.changesSaved`, `onDone()`.

`app/goal/new.tsx` builds `initial` with `newGoalForm(today, candidates)`, then `applyGoalPreset` of
`goalPresetOf(params)` when the route has a known preset. `goalPrefill(params, minorDigits)` stays for an old
link that has `name` and `target`.

- [x] **Step 2: The close confirm**

`CloseGoalConfirm` is a `ConfirmDialog` (`title` `goals.closeConfirmTitle`, `body` `goals.closeQuestion` with the
balance, or `goals.closeEmpty` for an empty goal; `confirmLabel` `goals.close`; `cancelLabel` `common.cancel`).
A funded goal shows two radio rows as `children` («Tornano liberi in {conto}» with `goals.closeFreeHint`, «Li ho
spesi: …» with `goals.closeSpentHint`; `accessibilityRole="radio"`, `accessibilityState.checked`, testIDs
`goal-close-free` and `goal-close-spent`). The confirm is off until a choice. A reached goal shows the mascot above
the question (§13), as `GoalCloseSheet` did.

- «Tornano liberi»: `writes.closeGoal(goal, balanceLabel)` (Step 3), then leave the detail as today.
- «Li ho spesi»: `router.push({ pathname: '/transaction/new', params: goalExpenseParams(goal.id, balance, goal.name) })`.

`app/goal/[id].tsx` replaces `GoalCloseSheet` with `CloseGoalConfirm`; its «Modifica» pushes `goal/edit/[id]`.

- [x] **Step 3: The writes**

Add to `useAccountWrites.ts`:

```ts
  /** «Tornano liberi» (D6): the toast has «Annulla», a full revert (D7). `amount` is null for an empty goal. */
  closeGoal(goal: Account, amount: string | null): boolean;
  /** The toast after «Li ho spesi»: the expense and the close were written by `closeGoalWithExpense`. */
  spentClosed(undo: CloseGoalUndo, amount: string): void;
```

```ts
    closeGoal(goal, amount) {
      let token: CloseGoalUndo;
      try {
        token = closeGoal(db, repos, goal.id, today, new Date().toISOString());
      } catch {
        return false;
      }
      toast.show(
        amount === null ? t('goals.closed') : t('goals.closedFreeToast', { amount }),
        undoClose(token),
      );
      return true;
    },
    spentClosed(undo, amount) {
      toast.show(t('goals.closedSpentToast', { amount }), undoClose(undo));
    },
```

with

```ts
  const undoClose = (token: CloseGoalUndo) => ({
    label: t('common.undo'),
    onPress: () => {
      try {
        undoCloseGoal(db, repos, token, Date.now());
      } catch {
        toast.show(t('common.undoFailed'));
      }
    },
  });
```

`db` is the database of `src/db/client` (as `app/goal/[id].tsx` imports it). The `amount` strings come from
`useHiddenMoney().format` (hidden mode).

(Changed while running the plan: `Gone` of `src/navigation/leave.ts` gets the kind `goal`. After «Tornano liberi»,
the detail and the edit sheet call `leaveGone({ kind: 'goal', ids })`: one reset takes the goal's detail and its
sheet out of the stack, as `router.back()` did for the detail. «Li ho spesi» from the edit sheet uses
`router.replace` to the expense form, so the sheet does not stay under it. `GoalSheet` takes the `GoalView` of an
edit (account, parent, progress) from `useGoalViews`, and `goalPresetText(t)` in `src/features/goals/` builds the
`text` of `goalPresets` for Conti and the sheet. `CloseGoalConfirm` draws the question in its children, under the
mascot, and uses the new `confirmDisabled` of `ConfirmDialog`. A muted line says `goals.missing_<…>` while «Crea»
is off. TestIDs: `goal-save`, `goal-name`, `goal-target`, `goal-saved`, `goal-close`, `goal-close-free`,
`goal-close-spent`, `goal-close-confirm`.)

- [x] **Step 4: Typecheck and commit**

```bash
git add apps/mobile/src/features/goals/GoalSheet.tsx apps/mobile/src/features/goals/CloseGoalConfirm.tsx
git rm apps/mobile/src/features/goals/GoalForm.tsx apps/mobile/src/features/goals/GoalCloseSheet.tsx
git commit -m "feat(mobile): the redesign v2 goal sheet and close confirm" -- apps/mobile/src/features/goals apps/mobile/src/features/accounts/useAccountWrites.ts apps/mobile/app/goal
```

---

### Task 8: The budget sheet

**Files:**
- Create: `apps/mobile/src/features/budgets/BudgetSheet.tsx`
- Modify: `apps/mobile/app/budget/new.tsx`, `apps/mobile/app/budget/[id].tsx`
- Delete: `apps/mobile/src/features/budgets/BudgetForm.tsx` (after you move what other files import from it)

- [x] **Step 1: The sheet**

`BudgetSheet` takes `{ budget: Budget | null; startCategory: string | null; onDone }` and reads the categories,
the budgets, the ledger of the history window and of the budget's range, `today`, `def` and the current period.

1. **Categoria.** `CategoryGrid` `txForm.category` of the top-level expense categories (live, plus the archived
   ones the budget holds). A taken one (`takenCategoryIds(budgets, categories, budget?.id ?? null)`) is
   disabled, with `budgets.hasBudget`. Under the grid, `budgets.takenNote` (plural) with the taken names.
   `startCategory` is used only when it is a free live tile.
2. **Limite per periodo.** `AmountInput` `budgets.limitLabel`. Under it, a `ChipGroup` of
   `budgetLimitChoices(suggestBudgetAmount(history, [categoryId], categories), minorDigits)`: `budgets.usualChip`
   and `budgets.lessChip` (amounts with the hidden-mode formatter). A chip sets the buffer.
3. **Pace bar.** `ProgressBar` with `view.ratio`, the mark at `view.pace`, the tone of `view.state`; the caption
   `budgetPaceCaption(view, t)`.
4. **Live box.** `budgetDraftMessages(view, { t, money, category })`, each with `RichLine`.
   ```ts
   const range = budgetRange(budget?.period ?? 'period', period.range, today);
   const spent =
     categoryIds.length === 0
       ? null
       : budgetDraftSpent({ categoryIds, categories, transactions, range, today });
   const view = budgetDraftView({ spent, limit: amountBufferToMinor(buffer, minorDigits), range, today });
   ```
5. **Delete** (edit only): `SecondaryButton` `budgets.deleteBudget`, a `ConfirmDialog` with
   `budgets.deleteTitle` (`name`) and `budgets.deleteBody`. On confirm: `deleteBudget(repos, id)`, toast
   `budgets.deletedToast` with «Annulla» → `restoreBudget(repos, id, Date.now())`; a refusal toasts
   `budgets.taken` for `taken`, else `common.undoFailed`. Then `leaveGone({ kind: 'budget', ids: [id] })`.
6. **Submit.** Disabled with no category or a limit of zero. `saveBudgetForm(db, repos, { id, categoryIds, limit,
   conjunction: t('common.and') })`. A create toasts `budgets.createdToast` (`name`, `amount`); an edit
   `transactions.changesSaved`. Then `onDone()`.

Give the tiles `testID={\`budget-category-${id}\`}` only if `CategoryGrid` does not already set one, and the
submit `submitTestID="budget-save"`.

(Changed while running the plan: the routes pass the categories and the budgets to the sheet and render it once
both are loaded, so `?category=` is checked against the real list. The pace and «Il solito» use the period that
holds today (`periodContaining`), not the period the screens behind show. The grid selects one category; an edit of
an old budget with more categories keeps them all until a tile is tapped. `budgets.takenNote` and the live box name
the categories with `autoBudgetName` («Spesa e Svago»). A refused «Annulla» for `taken` toasts `budgets.taken` with
the budget's name. A thrown save shows `ErrorNote` with `common.retry`. TestIDs: `budget-save`, `budget-limit`,
`budget-category-<id>`, `budget-delete`, `budget-delete-confirm`.)

- [x] **Step 2: The routes**

`app/budget/new.tsx` reads `category` (a string, else null) and renders `BudgetSheet`. `app/budget/[id].tsx` reads
the budget with `byId` once, shows `NotFoundScreen` for a missing or deleted one, and renders `BudgetSheet`.
Move `budgetFormFrom` / `emptyBudgetForm` users off `BudgetForm.tsx` (they are core exports: import them from
`@saldo/core`), then delete the file.

- [x] **Step 3: Typecheck and commit**

```bash
git add apps/mobile/src/features/budgets/BudgetSheet.tsx
git rm apps/mobile/src/features/budgets/BudgetForm.tsx
git commit -m "feat(mobile): the redesign v2 budget sheet with undo of a delete" -- apps/mobile/src/features/budgets apps/mobile/app/budget
```

---

### Task 9: «Li ho spesi»: the toast with «Annulla»

**Files:**
- Modify: `apps/mobile/app/transaction/new.tsx`

- [x] **Step 1: Use the token**

In the `closing !== null` branch, keep the token and show the toast through the writes:

```ts
            let token: CloseGoalUndo;
            try {
              token = closeGoalWithExpense(db, repos, { … as today … });
            } catch {
              savedRef.current = false;
              setSaving(false);
              return;
            }
            writes.spentClosed(token, format(amountBufferToMinor(values.buffer, minorDigits), currency, locale));
```

`writes` is `useAccountWrites()`; `format` is `useHiddenMoney().format`. Replace `toast.show(t('goals.closed'))`.
After the toast, leave the sheet as today (`router.dismiss()`, then the goals list). Its back label is the goals
list, which is the screen behind it.

- [x] **Step 2: Typecheck and commit**

```bash
git commit -m "feat(mobile): undo after «Li ho spesi»" -- apps/mobile/app/transaction/new.tsx
```

---

### Task 10: Hidden amounts and back labels

**Files:**
- Modify: the sheets of Tasks 6–8, if a check fails

- [x] **Step 1: Check every money string**

Search the new files for `formatMoney(` and `money(`. Each figure that a sheet shows (live boxes, chips, free
money, «Messi da parte», the close question, the radios, every toast) must come from `useHiddenMoney().format`.
The fields you type into stay visible (decision above).

- [x] **Step 2: Check the back labels**

Each detail that a sheet leaves (`account/[id]`, `goal/[id]`) keeps its `BackButton` label of `useBackLabel()`.
A sheet never pushes a detail (decision above). After «Li ho spesi» the goals list shows; its back label is the
screen behind it.

- [x] **Step 3: Commit if you changed something**

(Nothing to change: every figure of the new sheets, toasts and the close confirm goes through `useHiddenMoney`.)

```bash
git commit -m "fix(mobile): hidden amounts in the redesign v2 sheets" -- apps/mobile/src/features apps/mobile/app
```

---

### Task 11: Maestro

**Files:**
- Modify: `apps/mobile/maestro/goal.yaml`, `apps/mobile/maestro/budget.yaml`,
  `apps/mobile/maestro/amount-keypad-and-credit-card.yaml`, `apps/mobile/maestro/transfer-and-settlement.yaml`,
  `apps/mobile/maestro/hidden-amounts.yaml`

- [x] **Step 1: Rewrite `goal.yaml`**

Keep the header style (WHAT IT COVERS, WHERE IT STARTS, `--seed`). The flow:

1. From Home «Crea un obiettivo» (or Conti «Obiettivi» +), the goal sheet opens.
2. Tap the preset «A trip»; type the name «Japan», the target 2400 on the keypad; keep «In a year»; choose
   «Conto corrente»; type 100 in «Already set aside». The live box shows «… a month».
3. «Create»: the toast «Goal “Japan” created»; the goal is in the list.
4. Open the goal; «Close goal»; choose «I spent them…»; «Close goal». The expense sheet opens with the goal as
   account and 100 as amount; pick a category; save. The toast «Goal closed · expense of … recorded»; tap «Undo»;
   the goal is back in the list.

Use the English strings of `en.ts` (the simulator is in English) and the testIDs of Tasks 6–8.

- [x] **Step 2: Rewrite `budget.yaml`**

From a fresh install (as today): «New budget» opens the sheet; tap a category; tap «The usual · …» if it shows,
else type 300; check the live box; «Create»; open the budget; «Delete budget»; confirm; tap «Undo»; the budget is
back.

- [x] **Step 3: Fix the flows that create an account**

`amount-keypad-and-credit-card.yaml` and `transfer-and-settlement.yaml` create accounts through the old form:
start with the type tile (`account-type-credit_card`), then the name, then the debt in «To repay today» as a
positive amount. The flows check the stored debt the same way as before.

`hidden-amounts.yaml`: add one step that opens «New budget» in hidden mode and checks that the live box shows the
dots (`••••`), not a figure.

- [ ] **Step 4: Run the flows**

Build the Release app once (see the header of `run.sh`), then run each flow on the simulator:

```bash
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/goal.yaml --seed
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/budget.yaml
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/amount-keypad-and-credit-card.yaml
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/transfer-and-settlement.yaml
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/hidden-amounts.yaml
```

Expected: each flow passes. If no simulator is available, say so in the report; do not mark the step done.

(Not run: no simulator was booted for this run. The flows are written against the testIDs of Tasks 6–8.)

(Changed while running the plan: `transfer-and-settlement.yaml` creates no account, so it does not change. The
preset «A trip» picks «In 6 months» (core `goalPresets`), so `goal.yaml` taps «In a year». Home has no «Create a
goal» any more: `goal.yaml` and `hidden-amounts.yaml` open the sheet from the empty «Goals» card of Accounts.
`budget.yaml` opens the sheet from «Set a budget» (`home-set-budget`), the button of Home today, and keeps the
limit at €100, so its overspend steps stay exact. `hidden-amounts.yaml` checks the masks in the edit sheet of a
seeded budget: a new budget shows no figure until a free category is chosen, and the flow cannot know which seeded
category is free. `amount-keypad-and-credit-card.yaml` tests the keypad on a bank account (it has the sign tile),
then «Change» to a credit card, and archives the card from the edit sheet.)

- [x] **Step 5: Commit**

```bash
git commit -m "test(mobile): Maestro flows of the redesign v2 forms" -- apps/mobile/maestro
```

---

### Task 12: The site, the unread keys, the gates

- [x] **Step 1: The site**

AGENTS.md: a change to a screen that the site shows needs the same change in
`apps/site/src/components/phone/screens/`. The site shows Accounts, Budgets and Goals as lists, and no form and no
«Archivia conto». Run:

```bash
grep -rn "archive\|preset\|holiday\|closeGoal\|newBudget\|newGoal\|newAccount" apps/site/src/components/phone/screens
```

Expected: nothing that this plan changed. If a line matches a changed screen, change it in the same commit
series, and run `fnm exec --using=22.23.3 rtk proxy pnpm --filter site build`.

(Result: one comment in `Accounts.astro` about the «Archivio» row. No shown screen changed; the site is unchanged.)

- [x] **Step 2: List the i18n keys that no phone file reads any more**

Do not delete keys: plan 3.5a's cleanup does that after 3.5b. For each key, search `apps` and `packages`; write in
the report the ones that no app reads: `goals.closeTitle`, `goals.closeBody`, `goals.recordExpense`,
`goals.returnTo`, `goals.confirmClose`, `goals.created`, `goals.saved`, `goals.step_*`, `goals.presetHoliday*`,
`goals.presetCar*`, `budgets.created`, `budgets.deleted`, `budgets.saved`, `budgets.step_*` (if any), the keys of
`AccountTypeSheet` and `PaymentAccountSheet` if you deleted them.

(Result on 2026-12-05, with plan 3.5b still in progress: no app reads `goals.closeTitle`, `goals.closeBody`,
`goals.recordExpense`, `goals.returnTo`, `goals.confirmClose`, `goals.created`, `goals.saved`, `goals.step_*`,
`goals.presetHoliday*`, `goals.presetCar*`, `goals.freeHint`, `goals.target`, `budgets.created`,
`budgets.deleted`, `budgets.saved`, `budgets.step_*`, `accounts.type`, `accounts.creditCloseDay`,
`accounts.creditChargeDay`. The phone no longer reads the keys of the old budget form; the web `BudgetForm.tsx`
still reads them: `budgets.amount`, `medianHint`, `useMedian`, `footnote`, `categories`, `name`, `repeats`,
`periodCycle`, `periodWeek`, `periodYear`, `alertAt`, `alertNever`, `alertNote`, `rollover`, `create`,
`missing_*`.)

- [x] **Step 3: Run the gates, forced and without the filter**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm typecheck --force
rtk proxy pnpm test --force
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.` in the lint output; no
TypeScript error; every test passes. Plan 3.5b may be in progress in the same checkout: a failure in `apps/web` is
not from this plan. Name it in the report and run `rtk proxy pnpm --filter mobile test --force` and
`rtk proxy pnpm --filter mobile typecheck --force` as the phone gates.

(Result: lint clean. `pnpm test --force`: every package passes, mobile 225 tests. `pnpm typecheck --force` fails
only in `apps/web` (`profile/goals/page.tsx` imports `../../accounts/GoalForm`, a file of plan 3.5b in progress);
`pnpm --filter mobile typecheck` passes. `tsc` does not take `--force`, so the phone gates run without it.)

- [x] **Step 4: Tick the steps of this plan and commit**

```bash
git commit -m "docs(plans): tick redesign 3.5c" -- docs/superpowers/plans/2026-12-05-redesign-3-5c-forms-expo.md
```

---

## The 3.4 review, as steps of this plan

| Lesson | Where |
| --- | --- |
| Every write checks what it changes; a stale state refuses | Task 2 (`canUndoCloseGoal`), Task 3 (`canRestoreBudget`, taken), Task 4 (type lock, paying account) |
| An undo cannot choose a trusted field | Task 2 (the token is checked against the stored rows), Task 3 (restore by id only) |
| A route param is lenient | Tasks 6–8 Step 2 |
| Hidden mode covers every new money string | Task 10 Step 1, Task 11 Step 3 |
| Back labels name the real screen | Decision «a create closes the sheet», Task 10 Step 2 |
| No rule duplicated between apps | Every default, choice and preview is a core call of plan 3.5a |
| List the keys that stop being read; do not delete them | Task 12 Step 2 |

---

## Report

Report these items to the user:

1. The commits, with their hashes.
2. The output of each gate: the last lines of lint, typecheck and test, and the result of each Maestro flow.
3. The site check of Task 12 Step 1.
4. The i18n keys that no app reads any more (Task 12 Step 2).
5. The tests and flows that you changed because the behaviour changed, and why.
6. Each place where you did not follow this plan, and why.
7. The decisions to confirm: D1–D21 of plan 3.5a, and the «Decisions made while writing this plan» above.

---

## Review fixes, round 1

The review of 3.5 found these on the phone. The core fixes are 40788782, 49533724 and 9290221a.

- [x] **1. «Elimina budget» of `BudgetDetailSheet`** deleted at once, with no confirm, toast or «Annulla» (D8).
  The button is removed: «Modifica», one tap away, opens the edit sheet, which deletes with the confirm and
  «Annulla». `budget.yaml` already deletes through the edit sheet.
- [x] **2. Card days.** `AccountSheet` showed `?? 28` and `?? 15` and saved null. Core `accountFormFrom` now fills
  the defaults, so the sheet drops its fallbacks and draws the steppers only when the form has the days. A Jest
  test on real SQLite renames a card stored without days: the saved days are 28 and 15.
- [x] **3. A budget of several categories.** No tile is selected; a line names the held categories
  (`nameList`); a tap on a tile replaces the set with that category. «Il solito» is core `budgetUsualChoices` on
  the categories that the sheet holds. Its history is `spendingByCategory` of each past period, as core expects
  (the sheet passed the history rolled up to the parents, which counted a child twice).
- [x] **4. The pace mark of `BudgetDetailSheet`** was the fill ratio. It is `view.pace`, as `budgets.tsx` does.
- [x] **5. `DayOfMonthSheet.tsx`** had no importer. It is deleted.
- [x] **6. Lists of names** in the budget sheet use `nameList` (`budgets.takenNote`, the live box, the held line).

Gates: `pnpm lint` clean; `pnpm --filter mobile typecheck` passes; `pnpm --filter mobile test` 226 tests pass.
No i18n key stops being read on the phone.
