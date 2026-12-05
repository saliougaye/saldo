# Redesign v2 — 3.5b Forms on the web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the account, goal and budget forms of the web to the redesign v2 (`docs/redesign.md` 3.5). The
account and goal forms open in place of the detail in Conti's right card. The budgets page becomes a tRPC island,
with its form in place of the list. «Nuova transazione» of an account opens the full form in the right card.
«Annulla» works after a goal close and after a budget delete.

**Architecture:** The server gives each form the inputs of the core rules of plan 3.5a (account refs and balances,
presets, candidates with their free money, the goal ledger, the category tiles with their spend and usual amount).
The client calls the core rules for the defaults and the live box, and the sentence builders of
`@saldo/i18n/formText` for the text. Every write is a tRPC mutation that checks the session user and
`expectedUpdatedAt`. A close returns a `CloseGoalUndo` token; the server checks the token again with
`canUndoCloseGoal` before it undoes anything.

**Tech Stack:** Next 16, tRPC 11, TanStack Query, PGlite (Vitest), Playwright, `@saldo/core`, `@saldo/i18n`,
`@saldo/ui`.

**Branch:** `redesign/3-5-forms`. Do not push.

**Order:** Run this plan after plan 3.5a is committed. Plan 3.5c (Expo) runs at the same time in the same
checkout: keep to the paths below.

## Read first

- `AGENTS.md`, then this plan.
- Plan 3.5a, sections «Decisions», «Decisions made while writing this plan», «New core exports» and «Reused
  keys»: `docs/superpowers/plans/2026-12-05-redesign-3-5a-forms-core-strings.md`. If «Reused keys» names a key,
  use the existing key where this plan names the new one.
- Plan 3.4b (Conti, the island, the URL, the focus, the writes): `docs/superpowers/plans/2026-12-05-redesign-3-4b-accounts-web.md`.
- The spec sections that 3.5a changed: §4.1, §5.8, §5.14, §6.18, §6.22, §6.37, §6.38, §17.1.7.
- The mockup, if you have it: `docs/design/redesign-v2/nuovo.html` and `.src-nuovo/forms.js`, `edit.js`.

## Decisions

The decisions D1–D21 of plan 3.5a apply. The user has not confirmed them yet. The ones that shape this plan:
D6 (close: «Li ho spesi» opens the expense form), D7 (undo of a close), D8 (undo of a budget delete), D9 (no undo
of create and edit), D10 (type lock), D11 («Archivia conto» in the edit form), D15 (goal forms in Conti), D16
(`?new` shows the type tiles), D17 (`?a=<id>&tx`), D19–D21.

## Decisions made while writing this plan

- **URL of the forms in Conti.** `?new` (type tiles), `?new&type=<type>`, `?a=<id>&edit`, `?a=<id>&tx`,
  `?newGoal`, `?newGoal&preset=<key>`, `?g=<id>&edit`, `?g=<id>&spend` (the expense of «Li ho spesi»). Precedence:
  `new`, `newGoal`, `g`, `a`; then `edit` over `tx` / `spend`. A bad value is ignored: an unknown type or preset
  opens the form without it.
- **`Selection` changes shape.** `{ kind: 'account'; id; view: 'detail' | 'edit' | 'tx' }`,
  `{ kind: 'goal'; id; view: 'detail' | 'edit' | 'spend' }`, `{ kind: 'new'; type }`,
  `{ kind: 'newGoal'; preset }`. The pure URL functions move to `accountsUrlState.ts`, with a test.
- **The type step is client state.** `accounts.form` no longer takes a type. «Cambia» goes back to the tiles and
  keeps the name that the user typed.
- **An edit sends `buffer: null` when the balance did not change** (spec §6.22). The server then keeps the stored
  opening balance.
- **`/profile/goals` keeps its list and loses its forms.** Its rows and «Nuovo obiettivo» link to Conti.
  `/profile/goals?new` and `/profile/goals?g=<id>` redirect to `/accounts?newGoal` and `/accounts?g=<id>&edit`.
- **`budgets.save` takes only the category ids and the limit.** The server builds the other fields with core
  `budgetSaveFields`, from the version of the row that it checks. The client cannot choose them.
- **`ListRow` gains `onPress`.** With it, the row is a `<button type="button">`. The budgets island needs it.
- **`useTransactionForm`'s `onSaved` gets a second argument**, the close token of «Li ho spesi». The other callers
  ignore it.
- **A web-only helper `messageText(message, t, locale)`** turns a `RichMessage` into a string for `<Rich>`.
  `richText` of `@saldo/i18n` is not on a subpath that a client can import.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22
(`eval "$(fnm env)" && fnm use 22`). Run one web test file with `rtk proxy pnpm --filter web test <path>` (no
`--`).

**Commits:** commit with a pathspec (`git commit -m "…" -- <paths>`). Before the first commit of a new file, run
`git add <that exact path>`. Never use `git add -A`, `git add .`, `git commit -a`, `git stash`, `git reset`,
`git checkout` or `git restore`. Plan 3.5c changes `apps/mobile/**` in the same checkout at the same time: never
name its paths.

**Paths you may change:** `apps/web/**`; in `docs/redesign.md`, only the sentence «Moved: …» of §1.6; this plan
file.

---

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/server/write/accounts.ts`, `accounts.test.ts` | Modify: the type lock (D10). |
| `apps/web/src/server/write/transactions.ts`, `transactions.test.ts` | Modify: `withinUndoWindow`; `saveTransaction` returns `closeUndo`. |
| `apps/web/src/server/write/goals.ts`, `goals.test.ts` | Modify: `closeGoalWrites` returns `{ writes, undo }`; `closeGoal` returns `undo`; new `undoCloseGoal`, `closeGoalUndoSchema`. |
| `apps/web/src/server/write/budgets.ts`, `budgets.test.ts` | Modify: new `restoreBudget`, `saveBudgetForm`. |
| `apps/web/src/server/trpc/routers/accounts.ts`, `accounts.test.ts` | Modify: `save`, `goalForm`, `saveGoal`, `closeGoal` with undo, `undoCloseGoal`; `form` without type. |
| `apps/web/src/server/trpc/routers/transactions.ts`, `transactions.test.ts` | Modify: `save` returns the close token. |
| `apps/web/src/server/trpc/routers/budgets.ts`, `budgets.test.ts` | Create: `list`, `form`, `save`, `delete`, `restore`. |
| `apps/web/src/server/trpc/router.ts` | Modify: `budgets`. |
| `apps/web/src/client/invalidate.ts` | Modify: invalidate `budgets`. |
| `apps/web/src/features/accounts/accountsSections.ts` | Modify: `formSection` v2, new `goalFormSection`. |
| `apps/web/src/features/accounts/formView.ts`, `formView.test.ts` | Modify: drop what the sections replace. |
| `apps/web/src/features/accounts/goalLinks.ts` | Modify: goal links point to Conti. |
| `apps/web/src/features/budgets/budgetSections.ts` | Create: `budgetsListSection`, `budgetFormSection`. |
| `apps/web/src/i18n/accountMessages.ts`, `budgetMessages.ts`, `messageText.ts` | Modify / create. |
| `apps/web/app/(app)/accounts/accountsUrlState.ts`, `accountsUrlState.test.ts` | Create: the URL state, lenient. |
| `apps/web/app/(app)/accounts/useAccountsUrl.ts` | Modify: uses `accountsUrlState.ts`. |
| `apps/web/app/(app)/accounts/AccountsView.tsx`, `page.tsx` | Modify: the new selections, the prefetches. |
| `apps/web/app/(app)/accounts/AccountFormCard.tsx` | Create (replaces `FormCard.tsx`, `AccountForm.tsx`). |
| `apps/web/app/(app)/accounts/GoalFormCard.tsx`, `CloseGoalDialog.tsx` | Create (replace `GoalForm.tsx`, `CloseGoal.tsx`). |
| `apps/web/app/(app)/accounts/TxCard.tsx` | Create: «Nuova transazione» and «Li ho spesi» in the right card. |
| `apps/web/app/(app)/accounts/useAccountWrites.ts` | Modify: save, saveGoal, close with undo, spent close. |
| `apps/web/app/(app)/accounts/AccountDetail.tsx`, `GoalDetail.tsx`, `GoalsGroup.tsx`, `AccountGroups.tsx`, `ArchiveInline.tsx` | Modify: the new `Selection`, the in-place links. |
| `apps/web/app/(app)/transactions/TransactionForm.tsx`, `src/features/transactions/useTransactionForm.ts` | Modify: `onSaved(id, closeUndo)`. |
| `apps/web/app/(app)/profile/budgets/page.tsx`, `BudgetsView.tsx`, `BudgetFormCard.tsx`, `useBudgetsUrl.ts`, `budgets.module.css` | Modify / create: the island. |
| `apps/web/app/(app)/profile/goals/page.tsx` | Modify: the list links to Conti; old form links redirect. |
| `apps/web/src/ui/ListRow.tsx` | Modify: `onPress`. |
| `apps/web/src/features/search/commands.ts`, `searchView.ts`, `src/server/mcp/urls.ts`, `app/(app)/home/HomeStart.tsx` | Modify: goal links. |
| `apps/web/e2e/*.spec.ts` | Modify: the new forms. |
| Removed | `accounts/actions.ts`, `AccountForm.tsx`, `FormCard.tsx`, `GoalForm.tsx`, `CloseGoal.tsx`, `RestoreButton.tsx` (if unused), `accountForms.module.css` (if unused), `profile/budgets/actions.ts`, `BudgetForm.tsx`, `DeleteBudget.tsx`. |

---

### Task 1: The type lock, and one undo window

**Files:**
- Modify: `apps/web/src/server/write/accounts.ts`, `apps/web/src/server/write/accounts.test.ts`
- Modify: `apps/web/src/server/write/transactions.ts`

- [x] **Step 1: Write the failing test**

Add to `apps/web/src/server/write/accounts.test.ts` (use its `onboarded` helper and the shape of its existing
`saveAccount` calls):

```ts
describe('saveAccount — the type does not change (redesign 3.5, D10)', () => {
  it('refuses a new type on an edit, and keeps the account as it was', async () => {
    await onboarded();
    const data = await readUserData(harness.db, userId);
    const main = data.accounts.find((row) => row.id === 'acc-main');
    if (main === undefined) throw new Error('no main account');
    const result = await saveAccount(
      harness.db,
      userId,
      {
        id: 'acc-main',
        name: main.name,
        institution: '',
        type: 'savings',
        buffer: null,
        includeInSpendable: false,
        colorIndex: main.colorIndex,
        icon: main.icon,
        creditCloseDay: null,
        creditChargeDay: null,
        creditPaymentAccountId: null,
        expectedUpdatedAt: main.updatedAt,
      },
      FIXTURE_NOW,
    );
    expect(result).toEqual({ ok: false, error: 'invalid' });
    const after = (await readUserData(harness.db, userId)).accounts.find((row) => row.id === 'acc-main');
    expect(after?.type).toBe(main.type);
  });
});
```

Import `readUserData` from `'../userData/read'` if the file does not have it.

- [x] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter web test src/server/write/accounts.test.ts`
Expected: FAIL: today `accountTypesFor` lets a checking account without goals become savings.

- [x] **Step 3: Change the check**

In `apps/web/src/server/write/accounts.ts`, replace `accountTypesFor` with `accountTypeChangeAllowed` in the
import, and replace the check:

```ts
      // D10: the type of an account does not change (§4.1). This also covers §5.14.
      if (!accountTypeChangeAllowed(existing?.type ?? null, input.type)) return fail('invalid');
```

In `apps/web/src/server/write/transactions.ts`, delete `RESTORE_WINDOW_MS` and its comment, import
`withinUndoWindow` from `@saldo/core`, and replace the window check of `restoreTransaction`:

```ts
      if (row.deletedAt === null || !withinUndoWindow(row.deletedAt, now.getTime())) {
        return { writes: [], result: { ok: false, error: 'notFound' } };
      }
```

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter web test src/server/write/accounts.test.ts src/server/write/transactions.test.ts`
Expected: PASS. A test that changed the type of an account (search `type:` in `accounts.test.ts`) now fails:
change it to keep the type, and say so in the report.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(web): the type of an account does not change" -- apps/web/src/server/write/accounts.ts apps/web/src/server/write/accounts.test.ts apps/web/src/server/write/transactions.ts
```

---

### Task 2: «Annulla» after a goal close, on the server

**Files:**
- Modify: `apps/web/src/server/write/goals.ts`, `apps/web/src/server/write/goals.test.ts`
- Modify: `apps/web/src/server/write/transactions.ts`, `apps/web/src/server/write/transactions.test.ts`

- [x] **Step 1: Write the failing tests**

Add to `apps/web/src/server/write/goals.test.ts` (import `undoCloseGoal`; `saveTransaction` is already imported).
`FIXTURE_NOW` is `2026-09-29T10:00:00Z`.

```ts
describe('undoCloseGoal (redesign 3.5, D7)', () => {
  async function closedGoal() {
    await onboarded();
    const saved = await saveGoal(
      harness.db,
      userId,
      {
        id: null,
        name: 'Viaggio',
        icon: 'plane',
        colorIndex: 3,
        buffer: '1000',
        deadline: null,
        parentAccountId: 'acc-main',
        savedBuffer: '200',
      },
      FIXTURE_NOW,
    );
    if (!saved.ok) throw new Error('goal');
    const closed = await closeGoal(harness.db, userId, saved.id, FIXTURE_NOW);
    if (!closed.ok) throw new Error('close');
    const pocket = (await accounts()).find((row) => row.id === saved.id);
    if (pocket === undefined) throw new Error('pocket');
    return { id: saved.id, undo: closed.undo, version: pocket.updatedAt };
  }

  it('reverts the whole close: the goal opens with its money, the settlement goes', async () => {
    const { id, undo, version } = await closedGoal();
    expect(undo.createdTransactionIds).toHaveLength(1);
    const later = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(await undoCloseGoal(harness.db, userId, undo, version, later)).toEqual({ ok: true });
    const data = await readUserData(harness.db, userId);
    expect(data.accounts.find((row) => row.id === id)?.archivedAt).toBeNull();
    expect(data.transactions.some((row) => undo.createdTransactionIds.includes(row.id))).toBe(false);
  });

  it('refuses after 10 minutes, and after a later edit of the goal', async () => {
    const { undo, version } = await closedGoal();
    const late = new Date(FIXTURE_NOW.getTime() + 11 * 60_000);
    expect(await undoCloseGoal(harness.db, userId, undo, version, late)).toEqual({
      ok: false,
      error: 'conflict',
    });
    const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(await undoCloseGoal(harness.db, userId, undo, 'stale-version', soon)).toEqual({
      ok: false,
      error: 'conflict',
    });
  });

  it('refuses a token that names a row outside the goal', async () => {
    const { undo, version } = await closedGoal();
    const other = await saveTransaction(
      harness.db,
      userId,
      {
        id: null,
        kind: 'transfer',
        buffer: '5',
        date: '2026-09-28',
        accountId: 'acc-main',
        toAccountId: 'acc-savings',
        categoryId: null,
        description: '',
        tagIds: [],
        excludeFromTotals: false,
      },
      FIXTURE_NOW,
    );
    if (!other.ok) throw new Error('transfer');
    const crafted = { ...undo, createdTransactionIds: [other.id] };
    const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(await undoCloseGoal(harness.db, userId, crafted, version, soon)).toEqual({
      ok: false,
      error: 'conflict',
    });
    expect((await readUserData(harness.db, userId)).transactions.some((row) => row.id === other.id)).toBe(
      true,
    );
  });

  it('refuses the token of another user, which works for its owner', async () => {
    const { undo, version } = await closedGoal();
    const owner = userId;
    const stranger = (await createTestSession(harness.db, 'Altro')).userId;
    await seedOnboarded(harness.db, stranger);
    const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
    expect(await undoCloseGoal(harness.db, stranger, undo, version, soon)).toEqual({
      ok: false,
      error: 'notFound',
    });
    expect(await undoCloseGoal(harness.db, owner, undo, version, soon)).toEqual({ ok: true });
  });
});
```

Add to `apps/web/src/server/write/transactions.test.ts`, in the block that tests `closeGoalId`:

```ts
  it('returns the close token with the expense in it («Li ho spesi», D7)', async () => {
    // Build the goal and the expense as the existing «Registra la spesa» test does.
    const result = await saveTransaction(harness.db, userId, expenseThatCloses, FIXTURE_NOW);
    if (!result.ok || !('id' in result)) throw new Error('save');
    expect(result.closeUndo?.createdTransactionIds).toContain(result.id);
  });
```

Name `expenseThatCloses` after the input of the existing test of `closeGoalId` (search `closeGoalId:` in the
file); reuse its setup.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter web test src/server/write/goals.test.ts src/server/write/transactions.test.ts`
Expected: FAIL: `undoCloseGoal` is not exported, `closed.undo` and `closeUndo` are undefined.

- [x] **Step 3: Return the token from the close**

In `apps/web/src/server/write/goals.ts`, import `type CloseGoalUndo`, `canUndoCloseGoal`, `closeGoalUndo` from
`@saldo/core`, and `loadRow` from `'../userData/row'`. Change `closeGoalWrites`:

```ts
/** The writes of a close, and the token that «Annulla» sends back (D7). */
export interface CloseGoalWrites {
  writes: EntityWrite[];
  undo: CloseGoalUndo;
}

export function closeGoalWrites(
  data: UserData,
  goalId: string,
  today: string,
  now: Date,
  /** Rows written in the same batch, not yet stored: the plan reads them, and «Annulla» removes them. */
  extra: readonly Transaction[] = [],
): CloseGoalWrites | null {
  // … the body as today, until `if (plan.settlement !== null)` …
  let settlementId: string | null = null;
  if (plan.settlement !== null) {
    settlementId = newId();
    writes.push({
      entity: 'transaction',
      id: settlementId,
      data: { ...plan.settlement, id: settlementId, createdAt: at, deletedAt: null },
      basis: null,
    });
  }
  writes.push({
    entity: 'account',
    id: goalId,
    data: { ...unstamped(pocket), archivedAt: at },
    basis: pocket.updatedAt,
  });
  return {
    writes,
    undo: closeGoalUndo({
      goalId,
      closedAt: at,
      plan,
      createdTransactionIds: [
        ...extra.map((row) => row.id),
        ...(settlementId === null ? [] : [settlementId]),
      ],
    }),
  };
}
```

Change `closeGoal` to return the token:

```ts
export type CloseGoalResult = { ok: true; undo: CloseGoalUndo } | { ok: false; error: AccountWriteError };
```

Its build returns `{ writes: closing.writes, result: { ok: true, undo: closing.undo } }` where
`const closing = closeGoalWrites(data, goalId, today, now)`. Use `CloseGoalResult` for `writeInTransaction` and
the return type.

In `apps/web/src/server/write/transactions.ts`, change the ok result of `SaveResult` to
`{ ok: true; id: string; closeUndo: CloseGoalUndo | null }`. In `saveTransaction`, keep `closing.writes` in the
batch and return `closeUndo: closing?.undo ?? null`:

```ts
      let closing: CloseGoalWrites | null = null;
      if (closeGoalId !== null) {
        const booked = transactionSchema.safeParse({ ...row, updatedAt: now.toISOString() });
        closing = booked.success ? closeGoalWrites(data, closeGoalId, today, now, [booked.data]) : null;
        if (closing === null) return { writes: [], result: { ok: false, error: 'invalid' } };
      }
      return {
        writes: [
          { entity: 'transaction', id, data: row, basis: existing?.updatedAt ?? null },
          ...(closing?.writes ?? []),
        ],
        result: { ok: true, id, closeUndo: closing?.undo ?? null },
      };
```

Search `apps/web` for other readers of `SaveResult` or of `closeGoal(`; adapt each one (the MCP write tools use
their own core path; check with `grep -rn "saveTransaction\|closeGoal(" apps/web/src`).

- [x] **Step 4: Write `undoCloseGoal`**

Add to `apps/web/src/server/write/goals.ts`:

```ts
const localDate = z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date');
const rowId = z.string().min(1).max(100);

/** The token as the client sends it back. `canUndoCloseGoal` bounds each field against the stored rows. */
export const closeGoalUndoSchema = z.object({
  goalId: rowId,
  closedAt: z.iso.datetime(),
  createdTransactionIds: z.array(rowId).max(2),
  tombstonedTransactionIds: z.array(rowId).max(500),
  recurrences: z
    .array(
      z.object({
        id: rowId,
        deleted: z.boolean(),
        endDateBefore: localDate.nullable(),
        endDateAfter: localDate.nullable(),
      }),
    )
    .max(100),
}) satisfies z.ZodType<CloseGoalUndo>;

/**
 * «Annulla» after a close (D7): the goal opens again, the rows that the close made go, the rows that it removed
 * come back, each recurrence gets its old end date. The client sends the token, so the server bounds it:
 * - `expectedUpdatedAt` is required: the version that the close wrote. Any other version is `conflict`.
 * - every row is read for this user only (`loadRow`), tombstones included; a row of another user is missing;
 * - `canUndoCloseGoal` checks each row against the token, and the 10 minutes. A failure is `conflict`.
 */
export async function undoCloseGoal(
  db: ServerDatabase,
  userId: string,
  undo: CloseGoalUndo,
  expectedUpdatedAt: string,
  now: Date,
): Promise<AccountResult> {
  try {
    return await writeInTransaction<AccountResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const pocket = data.accounts.find((row) => row.id === undo.goalId);
      if (pocket === undefined || !isPocket(pocket)) {
        return { writes: [], result: { ok: false, error: 'notFound' } };
      }
      const conflict = { writes: [], result: { ok: false, error: 'conflict' } } as const;
      if (movedSince(pocket, expectedUpdatedAt)) return conflict;

      const transactions: Transaction[] = [];
      for (const id of [...undo.createdTransactionIds, ...undo.tombstonedTransactionIds]) {
        const found = await loadRow(tx, userId, 'transaction', id);
        if (found.status !== 'found') return conflict;
        transactions.push(found.row);
      }
      const recurrences: Recurrence[] = [];
      for (const edit of undo.recurrences) {
        const found = await loadRow(tx, userId, 'recurrence', edit.id);
        if (found.status !== 'found') return conflict;
        recurrences.push(found.row);
      }
      const state = { pocket, accounts: data.accounts, transactions, recurrences };
      if (!canUndoCloseGoal(undo, state, now.getTime())) return conflict;

      const at = now.toISOString();
      const byId = new Map(transactions.map((row) => [row.id, row]));
      const writes: EntityWrite[] = [
        {
          entity: 'account',
          id: pocket.id,
          data: { ...unstamped(pocket), archivedAt: null },
          basis: pocket.updatedAt,
        },
      ];
      for (const id of undo.createdTransactionIds) {
        const row = byId.get(id);
        if (row !== undefined) {
          writes.push({ entity: 'transaction', id, data: tombstoned(row, at), basis: row.updatedAt });
        }
      }
      for (const id of undo.tombstonedTransactionIds) {
        const row = byId.get(id);
        if (row !== undefined) {
          writes.push({
            entity: 'transaction',
            id,
            data: { ...unstamped(row), deletedAt: null },
            basis: row.updatedAt,
          });
        }
      }
      for (const edit of undo.recurrences) {
        const row = recurrences.find((rec) => rec.id === edit.id);
        if (row === undefined) continue;
        writes.push({
          entity: 'recurrence',
          id: row.id,
          data: edit.deleted
            ? { ...unstamped(row), deletedAt: null }
            : { ...unstamped(row), endDate: edit.endDateBefore },
          basis: row.updatedAt,
        });
      }
      return { writes, result: { ok: true } };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}
```

Import `type Recurrence` from `@saldo/core`. `loadRow` takes a `ServerDatabase`; the `tx` of
`writeInTransaction` is one (`restoreTransaction` already calls `loadRow(tx, …)`).

- [x] **Step 5: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter web test src/server/write`
Expected: PASS.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(web): undo of a goal close on the server" -- apps/web/src/server/write/goals.ts apps/web/src/server/write/goals.test.ts apps/web/src/server/write/transactions.ts apps/web/src/server/write/transactions.test.ts
```

---

### Task 3: The budget writes of the new form

**Files:**
- Modify: `apps/web/src/server/write/budgets.ts`, `apps/web/src/server/write/budgets.test.ts`

- [x] **Step 1: Write the failing tests**

Add to `apps/web/src/server/write/budgets.test.ts` (reuse its setup; it seeds the categories through
`seedOnboarded`; pick two top-level expense category ids from `readUserData(...).categories`):

```ts
describe('saveBudgetForm (D1)', () => {
  it('gives a new budget its category name and icon, and the defaults', async () => {
    const { food } = await setup();
    const result = await saveBudgetForm(
      harness.db,
      userId,
      { id: null, categoryIds: [food.id], buffer: '480' },
      'e',
      FIXTURE_NOW,
    );
    if (!result.ok || !('id' in result)) throw new Error('save');
    const budget = (await readUserData(harness.db, userId)).budgets.find((row) => row.id === result.id);
    expect(budget).toMatchObject({
      name: food.name,
      icon: food.icon,
      amount: 48000,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
    });
  });

  it('keeps an edited budget’s period, alert and rollover', async () => {
    const { food, fun } = await setup();
    const created = await saveBudget(
      harness.db,
      userId,
      {
        id: null,
        name: 'Casa',
        categoryIds: [food.id],
        buffer: '100',
        period: 'month',
        alertThreshold: 75,
        rollover: false,
        icon: 'house',
      },
      FIXTURE_NOW,
    );
    if (!created.ok || !('id' in created)) throw new Error('save');
    const stored = (await readUserData(harness.db, userId)).budgets.find((row) => row.id === created.id);
    const edited = await saveBudgetForm(
      harness.db,
      userId,
      { id: created.id, categoryIds: [fun.id], buffer: '90', expectedUpdatedAt: stored?.updatedAt },
      'e',
      FIXTURE_NOW,
    );
    expect(edited.ok).toBe(true);
    const after = (await readUserData(harness.db, userId)).budgets.find((row) => row.id === created.id);
    expect(after).toMatchObject({ name: 'Casa', period: 'month', alertThreshold: 75, amount: 9000 });
  });
});

describe('restoreBudget (D8)', () => {
  it('brings back a deleted budget, and refuses when its category was taken since', async () => {
    const { food } = await setup();
    const first = await saveBudgetForm(
      harness.db,
      userId,
      { id: null, categoryIds: [food.id], buffer: '100' },
      'e',
      FIXTURE_NOW,
    );
    if (!first.ok || !('id' in first)) throw new Error('save');
    await deleteBudget(harness.db, userId, first.id, FIXTURE_NOW);
    expect(await restoreBudget(harness.db, userId, first.id, FIXTURE_NOW)).toEqual({ ok: true });

    await deleteBudget(harness.db, userId, first.id, FIXTURE_NOW);
    await saveBudgetForm(harness.db, userId, { id: null, categoryIds: [food.id], buffer: '50' }, 'e', FIXTURE_NOW);
    expect(await restoreBudget(harness.db, userId, first.id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'taken',
    });
  });

  it('refuses after 10 minutes, and for another user', async () => {
    const { food } = await setup();
    const first = await saveBudgetForm(
      harness.db,
      userId,
      { id: null, categoryIds: [food.id], buffer: '100' },
      'e',
      FIXTURE_NOW,
    );
    if (!first.ok || !('id' in first)) throw new Error('save');
    await deleteBudget(harness.db, userId, first.id, FIXTURE_NOW);
    const stranger = (await createTestSession(harness.db, 'Altro')).userId;
    expect(await restoreBudget(harness.db, stranger, first.id, FIXTURE_NOW)).toEqual({
      ok: false,
      error: 'notFound',
    });
    const late = new Date(FIXTURE_NOW.getTime() + 11 * 60_000);
    expect(await restoreBudget(harness.db, userId, first.id, late)).toEqual({ ok: false, error: 'notFound' });
    expect(await restoreBudget(harness.db, userId, first.id, FIXTURE_NOW)).toEqual({ ok: true });
  });
});
```

Write the helper `setup()` at the top of the block: it calls the file's onboarding helper and returns two
top-level expense categories as `food` and `fun`.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter web test src/server/write/budgets.test.ts`
Expected: FAIL: `saveBudgetForm` and `restoreBudget` are not exported.

- [x] **Step 3: Write the two functions**

Add to `apps/web/src/server/write/budgets.ts` (import `budgetSaveFields`, `canRestoreBudget`, `minorToAmountBuffer`
from `@saldo/core`, `loadRow` from `'../userData/row'`):

```ts
export const budgetFormInputSchema = z.object({
  id: z.string().min(1).max(100).nullable(),
  categoryIds: z.array(z.string().min(1).max(100)).min(1).max(50),
  buffer: budgetInputSchema.shape.buffer,
  expectedUpdatedAt: z.string().min(1).max(100).optional(),
});

/**
 * The redesign v2 budget form (D1): the category and the limit. The other fields come from core
 * `budgetSaveFields`, built from the row at the version that `saveBudget` then checks: the client cannot choose
 * them. `conjunction` is `common.and` of the user's language.
 */
export async function saveBudgetForm(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  conjunction: string,
  now: Date,
): Promise<BudgetSaveResult> {
  const parsed = budgetFormInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const input = parsed.data;
  const data = await readUserData(db, userId);
  const { minorDigits } = getCurrency(readSettings(data.settings).currency);
  const existing = input.id === null ? null : (data.budgets.find((row) => row.id === input.id) ?? null);
  if (input.id !== null && existing === null) return { ok: false, error: 'notFound' };
  const fields = budgetSaveFields({
    existing,
    categoryIds: input.categoryIds,
    limit: amountBufferToMinor(input.buffer, minorDigits),
    categories: data.categories,
    conjunction,
  });
  return saveBudget(
    db,
    userId,
    {
      id: input.id,
      name: fields.name,
      categoryIds: fields.categoryIds,
      buffer: input.buffer,
      period: fields.period,
      alertThreshold: fields.alertThreshold,
      rollover: fields.rollover,
      icon: fields.icon,
      // The fields above come from this version: a row that moved since is a `conflict`.
      expectedUpdatedAt: input.expectedUpdatedAt ?? existing?.updatedAt,
    },
    now,
  );
}

/** «Annulla» after «Elimina budget» (D8): the deleted row comes back while `canRestoreBudget` allows it. */
export async function restoreBudget(
  db: ServerDatabase,
  userId: string,
  id: string,
  now: Date,
): Promise<BudgetResult> {
  try {
    return await writeInTransaction<BudgetResult>(db, userId, now, async (tx) => {
      const found = await loadRow(tx, userId, 'budget', id);
      if (found.status !== 'found') return { writes: [], result: { ok: false, error: 'notFound' } };
      const data = await readUserData(tx, userId);
      const check = canRestoreBudget({
        budget: found.row,
        budgets: data.budgets.map((row) => ({ id: row.id, categoryIds: row.categoryIds })),
        categories: data.categories,
        nowMs: now.getTime(),
      });
      if (!check.ok) {
        return {
          writes: [],
          result: { ok: false, error: check.reason === 'taken' ? 'taken' : 'notFound' },
        };
      }
      return {
        writes: [
          {
            entity: 'budget',
            id,
            data: { ...unstamped(found.row), deletedAt: null },
            basis: found.row.updatedAt,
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

`minorToAmountBuffer` is not needed if you do not use it; drop it from the import. Change the comment of
`deleteBudget` to: «The budget is a tombstone (§7); the toast's «Annulla» calls `restoreBudget` (D8).»

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter web test src/server/write/budgets.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(web): budget form write and undo of a budget delete" -- apps/web/src/server/write/budgets.ts apps/web/src/server/write/budgets.test.ts
```

---

### Task 4: The form sections

**Files:**
- Modify: `apps/web/src/features/accounts/accountsSections.ts`
- Modify: `apps/web/src/features/accounts/formView.ts`, `apps/web/src/features/accounts/formView.test.ts`
- Create: `apps/web/src/features/budgets/budgetSections.ts`

These sections only load data and call core. AGENTS.md «Tests»: no unit test for a view model; the router tests
of Tasks 5 and 6 and Playwright cover them.

- [x] **Step 1: The account form section**

Replace `FormSection` and `formSection` in `accountsSections.ts`:

```ts
/** «Nuovo conto» and «Modifica conto» (§6.22 v2): the inputs of the core rules of the form. */
export interface FormSection {
  mode: 'new' | 'edit';
  id: string | null;
  /** The version the page read; sent back as `expectedUpdatedAt`. Null for a new account. */
  updatedAt: string | null;
  /** The stored name, for the archive confirm and the toasts. */
  name: string;
  initial: AccountFormValues;
  /** Every live account: `accountFormForType`, the chips of «Addebitata su». */
  accounts: { id: string; name: string; type: AccountType; archivedAt: string | null; icon: string; colorIndex: number }[];
  /** `accountDraftTotals`. */
  refs: AccountRef[];
  balances: Record<string, number>;
  /** «Archivia conto» only when the account holds no open goal (§5.14). */
  canArchive: boolean;
  openGoals: number;
  minorDigits: MinorDigits;
  decimalSeparator: string;
  symbol: string;
  symbolPosition: 'prefix' | 'suffix';
}

export function formSection(scope: FinanceScope, id: string | null): FormSection | null {
  const { data, today, currency, locale } = scope;
  const { minorDigits } = getCurrency(currency);
  const editing = id === null ? undefined : data.accounts.find((row) => row.id === id);
  if (id !== null && (editing === undefined || isPocket(editing) || editing.archivedAt !== null)) {
    return null;
  }
  const balances = accountBalances(data.accounts, data.transactions, today);
  const parts = formatMoneyParts(0, currency, locale, 'never');
  return {
    mode: editing === undefined ? 'new' : 'edit',
    id: editing?.id ?? null,
    updatedAt: editing?.updatedAt ?? null,
    name: editing?.name ?? '',
    initial:
      editing === undefined
        ? emptyAccountForm()
        : accountFormFrom(editing, balances.get(editing.id) ?? 0, minorDigits),
    accounts: data.accounts
      .filter((row) => !isPocket(row) && row.archivedAt === null)
      .map((row) => ({
        id: row.id,
        name: row.name,
        type: row.type,
        archivedAt: row.archivedAt,
        icon: row.icon,
        colorIndex: row.colorIndex,
      })),
    refs: data.accounts.map((row) => ({
      id: row.id,
      type: row.type,
      openingBalance: row.openingBalance,
      includeInSpendable: row.includeInSpendable,
      archivedAt: row.archivedAt,
      creditCloseDay: row.creditCloseDay,
      creditChargeDay: row.creditChargeDay,
    })),
    balances: Object.fromEntries(balances),
    canArchive: editing !== undefined && canArchiveAccount(data.accounts, editing.id),
    openGoals:
      editing === undefined
        ? 0
        : data.accounts.filter(
            (row) => isPocket(row) && row.parentAccountId === editing.id && row.archivedAt === null,
          ).length,
    minorDigits,
    decimalSeparator: parts.decimalSeparator,
    symbol: parts.symbol,
    symbolPosition: parts.symbolPosition,
  };
}
```

Check the fields of `AccountRef` in `packages/core/src/accounts.ts`: if it has more fields, add them. Import what
the code needs (`accountBalances`, `accountFormFrom`, `type AccountFormValues`, `type AccountRef`,
`emptyAccountForm`, `getCurrency`, `type MinorDigits` from `@saldo/core`) and remove `accountTypesFor`.

- [x] **Step 2: The goal form section**

Add to `accountsSections.ts`:

```ts
/** «In quale conto»: a candidate parent, with its free money (spec §6.37). */
export interface GoalAccountChoice {
  id: string;
  name: string;
  type: AccountType;
  free: number;
  icon: string;
  colorIndex: number;
}

/** «Nuovo obiettivo» and «Modifica obiettivo» (§6.37 v2). */
export interface GoalFormSection {
  mode: 'new' | 'edit';
  id: string | null;
  updatedAt: string | null;
  name: string;
  initial: GoalFormValues;
  /** The four preset chips; empty on an edit. */
  presets: GoalPreset[];
  candidates: GoalAccountChoice[];
  /** An edit: the goal's account, read-only (D4), and «Messi da parte». */
  parent: { id: string; name: string } | null;
  saved: number;
  /** An edit: the goal and its ledger, for `goalDraftPreview`. */
  pocket: { goal: { id: string; openingBalance: number; goalStartDate: string | null }; txs: LedgerTx[] } | null;
  /** «Chiudi obiettivo» of the edit form. */
  close: { reached: boolean; parentName: string } | null;
  def: PeriodDef;
  today: LocalDate;
  minorDigits: MinorDigits;
  decimalSeparator: string;
  symbol: string;
  symbolPosition: 'prefix' | 'suffix';
}

export function goalFormSection(
  scope: FinanceScope,
  id: string | null,
  presetParam: string | undefined,
): GoalFormSection | null {
  const { data, today, def, currency, locale, t } = scope;
  const { minorDigits } = getCurrency(currency);
  const balances = accountBalances(data.accounts, data.transactions, today);
  const parts = formatMoneyParts(0, currency, locale, 'never');
  const frame = {
    def,
    today,
    minorDigits,
    decimalSeparator: parts.decimalSeparator,
    symbol: parts.symbol,
    symbolPosition: parts.symbolPosition,
  };
  const candidates = pocketParentCandidates(data.accounts).map((row) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    free: balances.get(row.id) ?? 0,
    icon: row.icon,
    colorIndex: row.colorIndex,
  }));

  if (id === null) {
    const presets = goalPresets({
      text: {
        emergency: t('goals.presetEmergency'),
        trip: t('goals.presetTrip'),
        tripName: t('goals.presetTripName'),
        purchase: t('goals.presetPurchase'),
        other: t('goals.presetOther'),
      },
      emergency: emergencyFundTarget({ txs: data.transactions, def, today }),
    });
    const key = goalPresetOf({ preset: presetParam });
    const preset = presets.find((entry) => entry.key === key);
    const base = newGoalForm(today, candidates);
    return {
      mode: 'new',
      id: null,
      updatedAt: null,
      name: '',
      initial:
        preset === undefined ? base : applyGoalPreset(base, preset, { today, minorDigits, candidates }),
      presets,
      candidates,
      parent: null,
      saved: 0,
      pocket: null,
      close: null,
      ...frame,
    };
  }

  const goal = data.accounts.find((row) => row.id === id);
  if (goal === undefined || !isPocket(goal) || goal.archivedAt !== null) return null;
  const parent = data.accounts.find((row) => row.id === goal.parentAccountId);
  const saved = balances.get(goal.id) ?? 0;
  const target = goal.goalTarget ?? 0;
  return {
    mode: 'edit',
    id: goal.id,
    updatedAt: goal.updatedAt,
    name: goal.name,
    initial: goalFormFrom(goal, minorDigits),
    presets: [],
    candidates,
    parent: parent === undefined ? null : { id: parent.id, name: parent.name },
    saved,
    pocket: {
      goal: { id: goal.id, openingBalance: goal.openingBalance, goalStartDate: goal.goalStartDate ?? null },
      txs: data.transactions.filter((row) => row.accountId === goal.id || row.toAccountId === goal.id),
    },
    close: { reached: target > 0 && saved >= target, parentName: parent?.name ?? t('common.missing') },
    ...frame,
  };
}
```

Check the signature of `goalFormFrom` in `packages/core/src/views/goalForm.ts` and of `emergencyFundTarget`; pass
what they take. Delete the old `goalFormView` from `src/features/accounts/formView.ts` and `accountFormView` once no
file reads them (Task 13 checks it); update `formView.test.ts` to keep only the tests of what stays.

- [x] **Step 3: The budget sections**

Create `apps/web/src/features/budgets/budgetSections.ts`:

```ts
import {
  type BudgetLimitChoices,
  type BudgetView,
  budgetDraftSpent,
  budgetLimitChoices,
  budgetRange,
  budgetSuggestions,
  categorySpendHistory,
  type DateRange,
  getCurrency,
  HISTORY_WINDOW,
  type LocalDate,
  type MinorDigits,
  minorToAmountBuffer,
  periodHistory,
  suggestBudgetAmount,
  takenCategoryIds,
} from '@saldo/core';
import { formatMoneyParts } from '@saldo/i18n/format';
import type { FinanceScope } from '../../server/trpc/scope';
import { budgetsView } from './budgetsView';

/** Profilo → Budget, the list (§5.8): the rows, and the suggestions when there is no budget (W11). */
export interface BudgetsListSection {
  items: BudgetView[];
  categories: { id: string; name: string; icon: string; colorIndex: number }[];
  suggestions: { categoryId: string; amount: number; txCount: number }[];
  periodKind: FinanceScope['def']['kind'];
}

export function budgetsListSection(scope: FinanceScope): BudgetsListSection {
  const { data, today, def, period } = scope;
  return {
    items: budgetsView({ data, today, def, period }).items,
    categories: data.categories.map((row) => ({
      id: row.id,
      name: row.name,
      icon: row.icon,
      colorIndex: row.colorIndex,
    })),
    suggestions: budgetSuggestions({
      txs: data.transactions,
      categories: data.categories,
      budgets: data.budgets,
      def,
      period: period.range,
      today,
    }).map((row) => ({ categoryId: row.categoryId, amount: row.amount, txCount: row.txCount })),
    periodKind: def.kind,
  };
}

/** A tile of «Categoria»: taken by another budget, its spend so far, and the chips of «Limite per periodo». */
export interface BudgetTileView {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  taken: boolean;
  spent: number;
  limits: BudgetLimitChoices | null;
}

/** «Nuovo budget» and «Modifica budget» (§6.18 v2). */
export interface BudgetFormSection {
  mode: 'new' | 'edit';
  id: string | null;
  updatedAt: string | null;
  name: string;
  /** The stored categories; an edit of a budget with several keeps them until a tile is chosen. */
  categoryIds: string[];
  buffer: string;
  tiles: BudgetTileView[];
  /** What the stored categories spent together, for an edit that keeps several. */
  heldSpent: number;
  range: DateRange;
  today: LocalDate;
  minorDigits: MinorDigits;
  decimalSeparator: string;
  symbol: string;
  symbolPosition: 'prefix' | 'suffix';
}

/**
 * `prefill` comes from the URL (`?new&category=&amount=`): a category that is not a free live top-level expense
 * category, or an amount that is not a positive whole number of minor units, is ignored.
 */
export function budgetFormSection(
  scope: FinanceScope,
  id: string | null,
  prefill: { category?: string; amount?: string },
): BudgetFormSection | null {
  const { data, today, def, period, currency, locale } = scope;
  const { minorDigits } = getCurrency(currency);
  const editing = id === null ? undefined : data.budgets.find((row) => row.id === id);
  if (id !== null && editing === undefined) return null;
  const range = budgetRange(editing?.period ?? 'period', period.range, today);
  const taken = takenCategoryIds(data.budgets, data.categories, editing?.id ?? null);
  const history = categorySpendHistory(
    periodHistory(data.transactions, def, period.range, HISTORY_WINDOW),
    data.categories,
    today,
  );
  const spentOf = (ids: readonly string[]) =>
    budgetDraftSpent({ categoryIds: ids, categories: data.categories, transactions: data.transactions, range, today });
  const tiles = data.categories
    .filter(
      (row) =>
        row.direction === 'expense' &&
        row.parentId === null &&
        (row.archivedAt === null || editing?.categoryIds.includes(row.id) === true),
    )
    .map((row) => ({
      id: row.id,
      name: row.name,
      icon: row.icon,
      colorIndex: row.colorIndex,
      taken: taken.has(row.id),
      spent: spentOf([row.id]),
      limits: budgetLimitChoices(suggestBudgetAmount(history, [row.id], data.categories), minorDigits),
    }));
  const free = tiles.find((tile) => tile.id === prefill.category && !tile.taken);
  const amount =
    prefill.amount !== undefined && /^[1-9]\d{0,14}$/.test(prefill.amount)
      ? minorToAmountBuffer(Number(prefill.amount), minorDigits)
      : '';
  const parts = formatMoneyParts(0, currency, locale, 'never');
  return {
    mode: editing === undefined ? 'new' : 'edit',
    id: editing?.id ?? null,
    updatedAt: editing?.updatedAt ?? null,
    name: editing?.name ?? '',
    categoryIds: editing?.categoryIds ?? (free === undefined ? [] : [free.id]),
    buffer: editing === undefined ? amount : minorToAmountBuffer(editing.amount, minorDigits),
    tiles,
    heldSpent: editing === undefined ? 0 : spentOf(editing.categoryIds),
    range,
    today,
    minorDigits,
    decimalSeparator: parts.decimalSeparator,
    symbol: parts.symbol,
    symbolPosition: parts.symbolPosition,
  };
}
```

Check the names in `@saldo/core` (`budgetSuggestions` and its row fields, `categorySpendHistory`, `periodHistory`,
`HISTORY_WINDOW`, `budgetRange`) against `packages/core/src/index.ts`; the old `profile/budgets/page.tsx` and
`features/budgets/formView.ts` use them. `budgetLimitChoices` rounds a prefilled amount only in the chips, not in
the field.

- [x] **Step 4: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: errors only in files that Tasks 5–13 change (the old `FormCard`, the budgets page). Note them; they go
away later.

```bash
git add apps/web/src/features/budgets/budgetSections.ts
git commit -m "feat(web): sections of the redesign v2 forms" -- apps/web/src/features/accounts/accountsSections.ts apps/web/src/features/accounts/formView.ts apps/web/src/features/accounts/formView.test.ts apps/web/src/features/budgets/budgetSections.ts
```

---

### Task 5: The account and transaction procedures

**Files:**
- Modify: `apps/web/src/server/trpc/routers/accounts.ts`, `apps/web/src/server/trpc/routers/accounts.test.ts`
- Modify: `apps/web/src/server/trpc/routers/transactions.ts`, `apps/web/src/server/trpc/routers/transactions.test.ts`

- [x] **Step 1: Write the failing tests**

Add to `apps/web/src/server/trpc/routers/accounts.test.ts`:

```ts
describe('accounts router — the forms of 3.5', () => {
  it('creates and edits an account; an edit with a stale version is CONFLICT', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const { id } = await caller.accounts.save({
      id: null,
      name: 'Contanti',
      institution: '',
      type: 'cash',
      buffer: '50',
      includeInSpendable: true,
      colorIndex: 12,
      icon: 'coins',
      creditCloseDay: null,
      creditChargeDay: null,
      creditPaymentAccountId: null,
    });
    const form = await caller.accounts.form({ id });
    if (form === null) throw new Error('form');
    expect(form.initial).toMatchObject({ name: 'Contanti', type: 'cash', buffer: '50' });
    const edit = { ...form.initial, id, buffer: null, expectedUpdatedAt: 'stale' };
    await expect(caller.accounts.save(edit)).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('refuses to edit another user’s account that its owner can edit', async () => {
    const owner = await onboarded('Owner');
    const stranger = await onboarded('Stranger');
    const id = await accountOf(owner.userId, 'Cassetto');
    const form = await (await callerFor(owner.bearer)).accounts.form({ id });
    if (form === null) throw new Error('form');
    const input = { ...form.initial, id, name: 'Preso', buffer: null, expectedUpdatedAt: form.updatedAt ?? '' };
    await expect((await callerFor(stranger.bearer)).accounts.save(input)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await (await callerFor(stranger.bearer)).accounts.form({ id })).toBeNull();
    await expect((await callerFor(owner.bearer)).accounts.save(input)).resolves.toMatchObject({ id });
  });

  it('opens the goal form with a preset, and ignores a bad one', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const trip = await caller.accounts.goalForm({ id: null, preset: 'trip' });
    expect(trip?.initial).toMatchObject({ icon: 'plane', colorIndex: 10 });
    const bad = await caller.accounts.goalForm({ id: null, preset: 'x'.repeat(500) });
    expect(bad?.initial.icon).toBe('target');
  });

  it('closes a goal with a token, and «Annulla» opens it again', async () => {
    const session = await onboarded();
    const id = await goalOf(session.userId, 'Viaggio', '200');
    const caller = await callerFor(session.bearer);
    const goal = await caller.accounts.goal({ id });
    const closed = await caller.accounts.closeGoal({ id, expectedUpdatedAt: goal?.updatedAt });
    if (closed.undo === null) throw new Error('no undo');
    await caller.accounts.undoCloseGoal(closed.undo);
    expect(await (await callerFor(session.bearer)).accounts.goal({ id })).toMatchObject({ saved: 20000 });
  });

  it('refuses another user’s close token that works for its owner', async () => {
    const owner = await onboarded('Owner');
    const stranger = await onboarded('Stranger');
    const id = await goalOf(owner.userId, 'Viaggio', '200');
    const closed = await (await callerFor(owner.bearer)).accounts.closeGoal({ id });
    if (closed.undo === null) throw new Error('no undo');
    await expect(
      (await callerFor(stranger.bearer)).accounts.undoCloseGoal(closed.undo),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect((await callerFor(owner.bearer)).accounts.undoCloseGoal(closed.undo)).resolves.toEqual({
      ok: true,
    });
  });

  it('refuses another user’s goal edit, and never moves a goal to another account (D4)', async () => {
    const owner = await onboarded('Owner');
    const stranger = await onboarded('Stranger');
    const id = await goalOf(owner.userId, 'Viaggio');
    const form = await (await callerFor(owner.bearer)).accounts.goalForm({ id });
    if (form === null) throw new Error('form');
    const input = {
      ...form.initial,
      id,
      parentAccountId: 'acc-savings',
      expectedUpdatedAt: form.updatedAt ?? '',
    };
    await expect((await callerFor(stranger.bearer)).accounts.saveGoal(input)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await (await callerFor(owner.bearer)).accounts.saveGoal(input);
    const after = await (await callerFor(owner.bearer)).accounts.goalForm({ id });
    expect(after?.parent?.id).toBe('acc-main');
  });
});
```

`goal({ id })` returns `saved` through `GoalRowView`; check the field name in `accountsSections.ts` and use it.

Add to `apps/web/src/server/trpc/routers/transactions.test.ts` a test that saves an expense with `closeGoalId`
(as the existing «Registra la spesa» test) and expects `result.closeUndo?.expectedUpdatedAt` to be a string.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/accounts.test.ts src/server/trpc/routers/transactions.test.ts`
Expected: FAIL: `accounts.save`, `goalForm`, `saveGoal`, `undoCloseGoal` do not exist.

- [x] **Step 3: Write the procedures**

In `apps/web/src/server/trpc/routers/accounts.ts`:

```ts
/** A link's value: anything that is not a short string is dropped, and the form still opens. */
const lenient = (max: number) => z.string().max(max).optional().catch(undefined);

/** The token of a close, and the version that the close wrote: «Annulla» applies on top of it only. */
async function closeToken(ctx: TrpcContext, undo: CloseGoalUndo) {
  const after = await loadRow(ctx.db, ctx.user.id, 'account', undo.goalId);
  return after.status === 'found' ? { undo, expectedUpdatedAt: after.row.updatedAt } : null;
}
```

Replace `form` and add the new procedures:

```ts
  /** «Nuovo conto» (`id: null`) and «Modifica conto». Null for a missing id. The type step is client state. */
  form: userProcedure
    .input(z.object({ id: z.string().min(1).nullable() }))
    .query(async ({ ctx, input }) => formSection(await financeScope(ctx, undefined), input.id)),
  /** «Nuovo obiettivo» (`id: null`, with a preset of the link) and «Modifica obiettivo». */
  goalForm: userProcedure
    .input(z.object({ id: z.string().min(1).nullable(), preset: lenient(20) }))
    .query(async ({ ctx, input }) =>
      goalFormSection(await financeScope(ctx, undefined), input.id, input.preset),
    ),
  save: userProcedure.input(accountInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveAccount(ctx.db, ctx.user.id, input, ctx.now);
    // The form checks `accountFormMissing` before it sends: a missing field here is a broken client.
    if (!result.ok && 'missing' in result) throw invalidInput();
    return unwrapWrite(result);
  }),
  saveGoal: userProcedure.input(goalInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveGoal(ctx.db, ctx.user.id, input, ctx.now);
    if (!result.ok && 'missing' in result) throw invalidInput();
    return unwrapWrite(result);
  }),
  closeGoal: userProcedure.input(versionedInput).mutation(async ({ ctx, input }) => {
    const result = unwrapWrite(
      await closeGoal(ctx.db, ctx.user.id, input.id, ctx.now, postedVersion(input.expectedUpdatedAt)),
    );
    return { ok: true as const, undo: await closeToken(ctx, result.undo) };
  }),
  /** «Annulla» after a close (D7). */
  undoCloseGoal: userProcedure
    .input(z.object({ undo: closeGoalUndoSchema, expectedUpdatedAt: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await undoCloseGoal(ctx.db, ctx.user.id, input.undo, input.expectedUpdatedAt, ctx.now)),
    ),
```

`invalidInput()` builds the error that `transactions.save` throws today; move it to `writeFailed.ts`:

```ts
/** A form checks its own gaps before it sends: a missing field on the server is a broken client. */
export function invalidInput(): TRPCError {
  return new TRPCError({ code: 'BAD_REQUEST', message: 'invalid', cause: new WriteFailed('invalid') });
}
```

and use it in `transactions.save` too. `TrpcContext` is the type of `ctx` (import it from `'../context'`).

In `transactions.save`, return the token:

```ts
  save: userProcedure.input(transactionInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveTransaction(ctx.db, ctx.user.id, input, ctx.now);
    if (!result.ok && 'missing' in result) throw invalidInput();
    const saved = unwrapWrite(result);
    return {
      ok: true as const,
      id: saved.id,
      closeUndo: saved.closeUndo === null ? null : await closeToken(ctx, saved.closeUndo),
    };
  }),
```

Export `closeToken` from a new file `apps/web/src/server/trpc/closeToken.ts` so that both routers import it.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc`
Expected: PASS. The old test of `accounts.form({ id: null, type })` fails: delete it (the type step is client
state now) and say so in the report.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/closeToken.ts
git commit -m "feat(web): account and goal form procedures, undo of a close" -- apps/web/src/server/trpc
```

---

### Task 6: The `budgets` router

**Files:**
- Create: `apps/web/src/server/trpc/routers/budgets.ts`, `apps/web/src/server/trpc/routers/budgets.test.ts`
- Modify: `apps/web/src/server/trpc/router.ts`, `apps/web/src/client/invalidate.ts`

- [x] **Step 1: Write the failing tests**

```ts
// apps/web/src/server/trpc/routers/budgets.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { readUserData } from '../../userData/read';
import { FIXTURE_NOW, seedOnboarded } from '../../write/fixtures';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
}

async function onboarded(name?: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  const categories = (await readUserData(harness.db, session.userId)).categories.filter(
    (row) => row.direction === 'expense' && row.parentId === null,
  );
  const [food, fun] = categories;
  if (food === undefined || fun === undefined) throw new Error('categories');
  return { ...session, food, fun };
}

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

describe('budgets router', () => {
  it('refuses a request without a session', async () => {
    await expect((await callerFor(null)).budgets.list()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('creates, deletes and restores a budget', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const { id } = await caller.budgets.save({ id: null, categoryIds: [session.food.id], buffer: '480' });
    expect((await caller.budgets.list()).items.map((item) => item.budget.id)).toEqual([id]);
    const form = await caller.budgets.form({ id });
    await caller.budgets.delete({ id, expectedUpdatedAt: form?.updatedAt ?? '' });
    expect((await caller.budgets.list()).items).toEqual([]);
    await caller.budgets.restore({ id });
    expect((await caller.budgets.list()).items).toHaveLength(1);
  });

  it('marks a taken category, and refuses it', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    await caller.budgets.save({ id: null, categoryIds: [session.food.id], buffer: '100' });
    const form = await caller.budgets.form({ id: null });
    expect(form?.tiles.find((tile) => tile.id === session.food.id)?.taken).toBe(true);
    await expect(
      caller.budgets.save({ id: null, categoryIds: [session.food.id], buffer: '50' }),
    ).rejects.toMatchObject({ message: 'taken' });
  });

  it('ignores a bad prefill of a link', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const form = await caller.budgets.form({ id: null, category: 'nope', amount: '-3' });
    expect(form).toMatchObject({ categoryIds: [], buffer: '' });
    const long = await caller.budgets.form({ id: null, category: 'x'.repeat(500) });
    expect(long?.categoryIds).toEqual([]);
  });

  it('refuses to touch another user’s budget that works for its owner', async () => {
    const owner = await onboarded('Owner');
    const stranger = await onboarded('Stranger');
    const mine = await callerFor(owner.bearer);
    const { id } = await mine.budgets.save({ id: null, categoryIds: [owner.food.id], buffer: '100' });
    const form = await mine.budgets.form({ id });
    const theirs = await callerFor(stranger.bearer);
    expect(await theirs.budgets.form({ id })).toBeNull();
    await expect(
      theirs.budgets.save({ id, categoryIds: [stranger.fun.id], buffer: '1', expectedUpdatedAt: form?.updatedAt }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(theirs.budgets.delete({ id, expectedUpdatedAt: form?.updatedAt ?? '' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await mine.budgets.delete({ id, expectedUpdatedAt: form?.updatedAt ?? '' });
    await expect(theirs.budgets.restore({ id })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(mine.budgets.restore({ id })).resolves.toEqual({ ok: true });
  });

  it('refuses a stale version on edit and delete (CONFLICT)', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const { id } = await caller.budgets.save({ id: null, categoryIds: [session.food.id], buffer: '100' });
    await expect(
      caller.budgets.save({ id, categoryIds: [session.food.id], buffer: '2', expectedUpdatedAt: 'stale' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(caller.budgets.delete({ id, expectedUpdatedAt: 'stale' })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
  });
});
```

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/budgets.test.ts`
Expected: FAIL: `budgets` is not a router.

- [x] **Step 3: Write the router**

```ts
// apps/web/src/server/trpc/routers/budgets.ts
import { z } from 'zod';
import { budgetFormSection, budgetsListSection } from '../../../features/budgets/budgetSections';
import { budgetFormInputSchema, deleteBudget, restoreBudget, saveBudgetForm } from '../../write/budgets';
import { router, userProcedure } from '../init';
import { financeScope } from '../scope';
import { invalidInput, unwrapWrite } from '../writeFailed';

const lenient = (max: number) => z.string().max(max).optional().catch(undefined);

/** Profilo → Budget (redesign 3.5): the list, the form, and its writes. */
export const budgetsRouter = router({
  list: userProcedure.query(async ({ ctx }) => budgetsListSection(await financeScope(ctx, undefined))),
  /** `id: null` is «Nuovo budget»; `category` and `amount` are a suggestion's link (W11). Null for a missing id. */
  form: userProcedure
    .input(z.object({ id: z.string().min(1).nullable(), category: lenient(100), amount: lenient(20) }))
    .query(async ({ ctx, input }) => {
      const prefill: { category?: string; amount?: string } = {};
      if (input.category !== undefined) prefill.category = input.category;
      if (input.amount !== undefined) prefill.amount = input.amount;
      return budgetFormSection(await financeScope(ctx, undefined), input.id, prefill);
    }),
  save: userProcedure.input(budgetFormInputSchema).mutation(async ({ ctx, input }) => {
    const scope = await financeScope(ctx, undefined);
    const result = await saveBudgetForm(ctx.db, ctx.user.id, input, scope.t('common.and'), ctx.now);
    if (!result.ok && 'missing' in result) throw invalidInput();
    return unwrapWrite(result);
  }),
  delete: userProcedure
    .input(z.object({ id: z.string().min(1), expectedUpdatedAt: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await deleteBudget(ctx.db, ctx.user.id, input.id, ctx.now, input.expectedUpdatedAt)),
    ),
  /** «Annulla» after a delete (D8). */
  restore: userProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await restoreBudget(ctx.db, ctx.user.id, input.id, ctx.now)),
    ),
});
```

Add `budgets: budgetsRouter` to `appRouter` (alphabetical). Add
`queryClient.invalidateQueries(trpc.budgets.pathFilter())` to `useFinanceInvalidation`.

A `taken` refusal: `unwrapWrite` gives `BAD_REQUEST` with `message: 'taken'`; the test checks the message.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/routers/budgets.ts apps/web/src/server/trpc/routers/budgets.test.ts
git commit -m "feat(web): budgets router" -- apps/web/src/server/trpc/routers/budgets.ts apps/web/src/server/trpc/routers/budgets.test.ts apps/web/src/server/trpc/router.ts apps/web/src/client/invalidate.ts
```

---

### Task 7: The URL of Conti

**Files:**
- Create: `apps/web/app/(app)/accounts/accountsUrlState.ts`, `apps/web/app/(app)/accounts/accountsUrlState.test.ts`
- Modify: `apps/web/app/(app)/accounts/useAccountsUrl.ts`, and the readers of `Selection`

The URL is user input (3.4 review, fix 2): a test is a security guard here.

- [x] **Step 1: Write the failing test**

```ts
// apps/web/app/(app)/accounts/accountsUrlState.test.ts
import { describe, expect, it } from 'vitest';
import { queryOf, stateOf } from './accountsUrlState';

const state = (query: string) => stateOf(new URLSearchParams(query)).selection;

describe('the URL of Conti (redesign 3.5)', () => {
  it('reads each form', () => {
    expect(state('new')).toEqual({ kind: 'new', type: null });
    expect(state('new&type=cash')).toEqual({ kind: 'new', type: 'cash' });
    expect(state('a=x&edit')).toEqual({ kind: 'account', id: 'x', view: 'edit' });
    expect(state('a=x&tx')).toEqual({ kind: 'account', id: 'x', view: 'tx' });
    expect(state('newGoal&preset=trip')).toEqual({ kind: 'newGoal', preset: 'trip' });
    expect(state('g=y&edit')).toEqual({ kind: 'goal', id: 'y', view: 'edit' });
    expect(state('g=y&spend')).toEqual({ kind: 'goal', id: 'y', view: 'spend' });
  });

  it('ignores a bad value instead of failing', () => {
    expect(state('new&type=boat')).toEqual({ kind: 'new', type: null });
    expect(state('newGoal&preset=boat')).toEqual({ kind: 'newGoal', preset: null });
    expect(state(`a=${'x'.repeat(300)}`)).toBeNull();
    expect(state('a=')).toBeNull();
  });

  it('writes back what it reads', () => {
    for (const query of ['new&type=cash', 'a=x&tx', 'g=y&spend', 'newGoal&preset=trip', 'a=x&archive']) {
      const read = stateOf(new URLSearchParams(query));
      expect(queryOf(read, new URLSearchParams())).toBe(query);
    }
  });
});
```

- [x] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter web test "app/(app)/accounts/accountsUrlState.test.ts"`
Expected: FAIL: the module does not exist.

- [x] **Step 3: Write the URL state**

Move `Selection`, `UrlState`, `OWN_PARAMS`, `nonEmpty`, `stateOf`, `keyOf` and `queryOf` from `useAccountsUrl.ts` to
`accountsUrlState.ts` (no `'use client'`), and change them:

```ts
// apps/web/app/(app)/accounts/accountsUrlState.ts
import { ACCOUNT_TYPES, GOAL_PRESET_KEYS } from '@saldo/core';

/** What the right card shows. */
export type Selection =
  | { kind: 'account'; id: string; view: 'detail' | 'edit' | 'tx' }
  | { kind: 'goal'; id: string; view: 'detail' | 'edit' | 'spend' }
  | { kind: 'new'; type: string | null }
  | { kind: 'newGoal'; preset: string | null }
  | null;

export interface UrlState {
  selection: Selection;
  archiveOpen: boolean;
}

/** The parameters this page reads. The others (a period of another page, for one) stay in the URL. */
export const OWN_PARAMS = ['a', 'g', 'new', 'type', 'edit', 'tx', 'spend', 'newGoal', 'preset', 'archive', 'archived'];

/** An id of the URL: a short non-empty string, or nothing. A longer one is not a row of the app. */
function idOf(value: string | null): string | null {
  return value === null || value === '' || value.length > 100 ? null : value;
}

function oneOf(value: string | null, values: readonly string[]): string | null {
  return value !== null && values.includes(value) ? value : null;
}

/** `?new` wins, then `?newGoal`, then `?g=` over `?a=`; `edit` wins over `tx` and `spend`. A bad value is ignored. */
export function stateOf(search: URLSearchParams): UrlState {
  const archiveOpen = search.has('archive') || search.has('archived');
  const goal = idOf(search.get('g'));
  const account = idOf(search.get('a'));
  let selection: Selection = null;
  if (search.has('new')) selection = { kind: 'new', type: oneOf(search.get('type'), ACCOUNT_TYPES) };
  else if (search.has('newGoal')) {
    selection = { kind: 'newGoal', preset: oneOf(search.get('preset'), GOAL_PRESET_KEYS) };
  } else if (goal !== null) {
    selection = {
      kind: 'goal',
      id: goal,
      view: search.has('edit') ? 'edit' : search.has('spend') ? 'spend' : 'detail',
    };
  } else if (account !== null) {
    selection = {
      kind: 'account',
      id: account,
      view: search.has('edit') ? 'edit' : search.has('tx') ? 'tx' : 'detail',
    };
  }
  return { selection, archiveOpen };
}

export function keyOf(state: UrlState): string {
  return `${queryOf(state, new URLSearchParams())}`;
}

/** The query of a state, in a fixed order, then `archive`, then the other parameters. */
export function queryOf(state: UrlState, rest: URLSearchParams): string {
  const parts: string[] = [];
  const { selection } = state;
  if (selection?.kind === 'account') {
    parts.push(`a=${encodeURIComponent(selection.id)}`);
    if (selection.view !== 'detail') parts.push(selection.view);
  } else if (selection?.kind === 'goal') {
    parts.push(`g=${encodeURIComponent(selection.id)}`);
    if (selection.view !== 'detail') parts.push(selection.view);
  } else if (selection?.kind === 'new') {
    parts.push('new');
    if (selection.type !== null) parts.push(`type=${encodeURIComponent(selection.type)}`);
  } else if (selection?.kind === 'newGoal') {
    parts.push('newGoal');
    if (selection.preset !== null) parts.push(`preset=${encodeURIComponent(selection.preset)}`);
  }
  if (state.archiveOpen) parts.push('archive');
  const others = rest.toString();
  if (others !== '') parts.push(others);
  return parts.join('&');
}
```

`ACCOUNT_TYPES` has no `pocket` (core `views/accountForm.ts`). `GOAL_PRESET_KEYS` comes from plan 3.5a. In
`useAccountsUrl.ts`, import these and re-export `type Selection`.

- [x] **Step 4: Change the readers**

Search: `grep -rn "edit: false\|edit: true\|selection.edit\|kind: 'goal', id" "apps/web/app/(app)/accounts"`.
Replace `edit: false` with `view: 'detail'`, `edit: true` with `view: 'edit'`, and `{ kind: 'goal', id }` with
`{ kind: 'goal', id, view: 'detail' }`. In `AccountsView.tsx`, `rowKey` reads `kind` only; the `new` and
`newGoal` kinds have no row.

- [x] **Step 5: Run the tests, typecheck and commit**

Run: `rtk proxy pnpm --filter web test "app/(app)/accounts"` and `rtk proxy pnpm --filter web typecheck`.
Expected: the test passes; the type errors left are in the files of Tasks 8–12.

```bash
git add "apps/web/app/(app)/accounts/accountsUrlState.ts" "apps/web/app/(app)/accounts/accountsUrlState.test.ts"
git commit -m "feat(web): the URL of the Conti forms, lenient" -- "apps/web/app/(app)/accounts"
```

---

### Task 8: The messages and the small UI changes

**Files:**
- Modify: `apps/web/src/i18n/accountMessages.ts`, `apps/web/src/i18n/budgetMessages.ts`
- Create: `apps/web/src/i18n/messageText.ts`
- Modify: `apps/web/src/ui/ListRow.tsx`
- Modify: `apps/web/src/features/transactions/useTransactionForm.ts`, `apps/web/app/(app)/transactions/TransactionForm.tsx`

- [x] **Step 1: Messages**

`AccountMessages` gains what the forms and the in-place transaction form read:

```ts
export type AccountMessages = Pick<
  Messages,
  'accounts' | 'accountTypes' | 'goals' | 'common' | 'kinds' | 'colors' | 'txForm'
> & {
  web: Pick<Messages['web'], 'accounts' | 'form' | 'status' | 'shell'>;
  categories: Pick<Messages['categories'], 'noParent' | 'archivedBadge'>;
  home: Pick<Messages['home'], 'income' | 'expenses' | 'allTransactions' | 'calendarMonth'>;
  transactions: Pick<Messages['transactions'], 'empty' | 'newTransaction' | 'tags' | 'created'>;
  targets: Pick<Messages['targets'], 'percent' | 'inLine'>;
};
```

Fill `accountMessages()` to match. `TransactionForm` reads more keys: search it for `t('` and add each namespace
it reads that is missing. `src/i18n/keysResolve.test.ts` fails when a literal key does not resolve: run it.

`BudgetMessages` gains `targets: Pick<Messages['targets'], 'inLine' | 'percent'>` and
`categories: … 'colour' | 'icon' | 'archivedBadge'` stays; add `transactions: Pick<Messages['transactions'],
'periodCount'>` for the suggestions.

```ts
// apps/web/src/i18n/messageText.ts
import type { RichMessage } from '@saldo/i18n/formText';
import type { AppLocale } from '@saldo/i18n/format';
import { plural, type Translate } from '@saldo/i18n/translate';

/** A `RichMessage` as the string that `<Rich>` draws: `richText` of `@saldo/i18n`, which a client cannot import. */
export function messageText(message: RichMessage, t: Translate, locale: AppLocale): string {
  return message.count === undefined
    ? t(message.key, message.vars)
    : plural(t, locale, message.key, message.count, message.vars);
}
```

If `@saldo/i18n/formText` does not export the type `RichMessage`, import it from where `formText.ts` imports it
(`goalText.ts`) through `import type` of the root: `import type { RichMessage } from '@saldo/i18n'` (a type-only
import pulls nothing into the bundle).

- [x] **Step 2: `ListRow` with `onPress`**

Add `onPress?: () => void` to the props. With it (and no `href`), render the row's content in a
`<button type="button" className={…the classes of the link row…} onClick={onPress} aria-current={selected ? 'true' : undefined}>`.
Keep the other cases as they are.

- [x] **Step 3: `onSaved` with the close token**

In `useTransactionForm.ts`, change `onSaved: (id: string) => void` to:

```ts
  /** After the server accepts the write. `closeUndo` is the token of «Li ho spesi» (D7), else null. */
  onSaved: (id: string, closeUndo: CloseUndoToken | null) => void;
```

with `export type CloseUndoToken = { undo: CloseGoalUndo; expectedUpdatedAt: string };` and the call
`onSaved(result.id, result.closeUndo)`. Change the prop type in `TransactionForm.tsx` the same way. The other
callers pass a function of one argument: they need no change.

- [x] **Step 4: Test and commit**

Run: `rtk proxy pnpm --filter web test src/i18n` and `rtk proxy pnpm --filter web typecheck`.

```bash
git add apps/web/src/i18n/messageText.ts
git commit -m "feat(web): messages and pieces of the redesign v2 forms" -- apps/web/src/i18n apps/web/src/ui/ListRow.tsx apps/web/src/features/transactions/useTransactionForm.ts "apps/web/app/(app)/transactions/TransactionForm.tsx"
```

---

### Task 9: The writes of Conti

**Files:**
- Modify: `apps/web/app/(app)/accounts/useAccountWrites.ts`

- [x] **Step 1: Add the writes**

Extend `AccountWrites`:

```ts
export interface AccountWrites {
  archive: (id: string, name: string, updatedAt: string) => Promise<string | null>;
  restoreAccount: (id: string, name: string) => Promise<string | null>;
  restoreGoal: (id: string, name: string) => Promise<string | null>;
  /** «Tornano liberi» (D6). `amount` is the formatted balance, null for an empty goal. */
  closeGoal: (id: string, updatedAt: string, amount: string | null) => Promise<string | null>;
  /** After the expense of «Li ho spesi»: the toast and «Annulla». */
  spentClose: (amount: string, token: CloseUndoToken | null) => void;
  /** «Crea» / «Salva» of the account form. Answers the saved id, or the sentence of the refusal. */
  saveAccount: (input: AccountSaveInput, name: string) => Promise<{ id: string } | { error: string }>;
  saveGoal: (input: GoalSaveInput, name: string) => Promise<{ id: string } | { error: string }>;
}
```

`AccountSaveInput` and `GoalSaveInput` are `inferRouterInputs<AppRouter>['accounts']['save']` and
`['saveGoal']` (import `type inferRouterInputs` from `@trpc/server`, `type AppRouter` from
`'../../../src/server/trpc/router'`).

Write them in the style of the existing writes:

```ts
  const closeToast = useCallback(
    (message: string, token: CloseUndoToken | null, id: string) => {
      toast.show({
        message,
        undo:
          token === null
            ? undefined
            : {
                label: t('common.undo'),
                onUndo: () =>
                  undo(
                    () => undoCloseMutation.mutateAsync(token),
                    () => select({ kind: 'goal', id, view: 'detail' }),
                  ),
              },
      });
    },
    [toast, t, undo, undoCloseMutation.mutateAsync, select],
  );

  const closeGoal = useCallback(
    async (id: string, updatedAt: string, amount: string | null) => {
      let token: CloseUndoToken | null;
      try {
        ({ undo: token } = await closeGoalMutation.mutateAsync({ id, expectedUpdatedAt: updatedAt }));
      } catch (error) {
        return failed(error);
      }
      await invalidate();
      select(null);
      closeToast(amount === null ? t('goals.closed') : t('goals.closedFreeToast', { amount }), token, id);
      return null;
    },
    [closeGoalMutation.mutateAsync, invalidate, select, closeToast, t, failed],
  );

  const spentClose = useCallback(
    (amount: string, token: CloseUndoToken | null) => {
      select(null);
      closeToast(t('goals.closedSpentToast', { amount }), token, token?.undo.goalId ?? '');
    },
    [select, closeToast, t],
  );

  const saveAccount = useCallback(
    async (input: AccountSaveInput, name: string) => {
      let id: string;
      try {
        ({ id } = await saveAccountMutation.mutateAsync(input));
      } catch (error) {
        return { error: failed(error) };
      }
      await invalidate();
      select({ kind: 'account', id, view: 'detail' });
      // D9: no «Annulla» after a create or an edit.
      toast.show({ message: input.id === null ? t('accounts.created', { name }) : t('transactions.changesSaved') });
      return { id };
    },
    [saveAccountMutation.mutateAsync, invalidate, select, toast, t, failed],
  );
```

`saveGoal` is the same with `saveGoalMutation`, `{ kind: 'goal', id, view: 'detail' }` and the toast
`goals.createdToast` or `transactions.changesSaved`. `undoCloseMutation` is
`useMutation(trpc.accounts.undoCloseGoal.mutationOptions())`. A refused «Annulla» shows `common.undoFailed` for
`CONFLICT` (map it in `failed` only for the undo path: pass a flag to `undo`, or wrap the error in the undo
callback).

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`.

```bash
git commit -m "feat(web): Conti writes of the forms, with undo of a close" -- "apps/web/app/(app)/accounts/useAccountWrites.ts"
```

---

### Task 10: The account form in the right card

**Files:**
- Create: `apps/web/app/(app)/accounts/AccountFormCard.tsx`
- Modify: `apps/web/app/(app)/accounts/AccountsView.tsx`, `apps/web/app/(app)/accounts/page.tsx`
- Delete: `apps/web/app/(app)/accounts/FormCard.tsx`, `apps/web/app/(app)/accounts/AccountForm.tsx`

- [x] **Step 1: Write the card**

```tsx
// apps/web/app/(app)/accounts/AccountFormCard.tsx
'use client';

import {
  ACCOUNT_TYPES,
  type AccountFormType,
  type AccountFormValues,
  accountDraftTotals,
  accountFormForType,
  accountFormMissing,
  balanceEntryOf,
  bufferOfDebt,
  debtOfBuffer,
  paymentAccountCandidates,
} from '@saldo/core';
import { accountDraftMessage } from '@saldo/i18n/formText';
import {
  ACCOUNT_FORM_ICONS,
  accountTypeColorIndex,
  accountTypeIcons,
  categoryColors,
  categoryColorNames,
  FORM_SWATCH_INDEXES,
  type IconName,
  withCurrent,
} from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useMemo, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { messageText } from '../../../src/i18n/messageText';
import { Alert } from '../../../src/ui/Alert';
import { AmountField } from '../../../src/ui/AmountField';
import { EmptyState } from '../../../src/ui/EmptyState';
import { AppearancePicker } from '../../../src/ui/form/AppearancePicker';
import { ChipGroup } from '../../../src/ui/form/ChipGroup';
import { ChoiceTiles } from '../../../src/ui/form/ChoiceTiles';
import { DayStepper } from '../../../src/ui/form/DayStepper';
import { Field, TextInput } from '../../../src/ui/form/Field';
import { FormFrame } from '../../../src/ui/form/FormFrame';
import { LiveSummary } from '../../../src/ui/form/LiveSummary';
import { SwitchRow } from '../../../src/ui/form/SwitchRow';
import { TypeChip } from '../../../src/ui/form/TypeChip';
import { Rich } from '../../../src/ui/Rich';
import { ArchiveAccount } from './ArchiveAccount';
import styles from './accounts.module.css';
import { useAccounts, useDetailHeading } from './accountsContext';

const look = (type: AccountFormType) => ({
  icon: accountTypeIcons[type],
  colorIndex: accountTypeColorIndex[type],
});
const swatch = (index: number) => categoryColors[index] ?? categoryColors[0];

/**
 * «Nuovo conto» and «Modifica conto» in the right card (§6.22 v2, D10–D13, D16). A new account starts with the
 * type tiles unless the URL names a type; «Cambia» goes back to them and keeps what was typed. The live box is core
 * `accountDraftTotals`; the text is `accountDraftMessage`.
 */
export function AccountFormCard({ id, type }: { id: string | null; type: string | null }) {
  const { t, locale, money, url, focus, writes } = useAccounts();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.accounts.form.queryOptions({ id }));
  if (data === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  return <AccountFormBody key={data.id ?? 'new'} data={data} type={type} />;
}

function AccountFormBody({ data, type }: { data: NonNullable<FormSectionOf>; type: string | null }) {
  // … see Step 2 …
}
```

Name `FormSectionOf` as `inferRouterOutputs<AppRouter>['accounts']['form']`.

- [x] **Step 2: The body**

Write `AccountFormBody` with these parts. Each string comes from the keys of plan 3.5a Task 1.

1. **State.** `const initialType = ACCOUNT_TYPES.find((entry) => entry === type)`. `values` starts as
   `data.initial` for an edit; for a new account with `initialType`, as
   `accountFormForType(data.initial, initialType, look(initialType), data.accounts, null)`. `step` is `'form'`
   for an edit or a known type, else `'type'`. `error: string | null`, `busy: boolean`.
2. **Type step.** A `<section aria-labelledby>` with the `h2` `accounts.whichType` (ref `useDetailHeading()`,
   `tabIndex={-1}`), the lead `accounts.whichTypeBody`, and `ChoiceTiles` of the six `ACCOUNT_TYPES`
   (title `accountTypes.<type>`, note `accounts.typeHint.<type>`, icon `accountTypeIcons[type]`, colour
   `swatch(accountTypeColorIndex[type])`). A tile calls
   `setValues(accountFormForType(values, picked, look(picked), data.accounts, data.id))`, sets `step` to `'form'`,
   and calls `url.select({ kind: 'new', type: picked })` (the card key does not include the type, so nothing
   remounts: see Task 13).
3. **Form step.** `FormFrame` with `title` `accounts.newAccount` / `accounts.editAccount`, `submitLabel`
   `common.create` / `common.save`, `strings` `{ close: common.close, back: common.back, cancel: common.cancel,
   escHint: web.form.escHint }`, `onBack` (new only) back to the type step, `onCancel` that calls
   `focus.requestDetail()` then `url.select(id === null ? null : { kind: 'account', id, view: 'detail' })`.
   `submitDisabled` is `accountFormMissing(values, candidates.length) !== null`. Put the `useDetailHeading` ref on
   the `h2` that `FormFrame` draws: if `FormFrame` has no prop for it, add `headingRef?: Ref<HTMLHeadingElement>`
   to `FormFrame` (with `tabIndex={-1}` on its title) in this task.
4. **Type chip.** `TypeChip` with the type's icon, colour and name. A new account passes `changeLabel`
   `recurrence.change` and `onChange` to the type step. An edit passes neither, and shows the hint
   `accounts.typeLockedHint` under it (D10).
5. **Name.** `Field` `accounts.name` with `TextInput`, `placeholder` `accounts.namePlaceholder.<type>`,
   `maxLength` 60, `autoFocus` on a new account.
6. **Balance.** With `balanceEntryOf(values, data.minorDigits) === 'debt'`: `AmountField` labelled
   `accounts.toRepayToday`, `buffer={debtOfBuffer(values.buffer)}`,
   `onChange={(debt) => set({ buffer: bufferOfDebt(debt) })}`, no `allowNegative`. Otherwise `AmountField`
   labelled `accounts.balanceToday` with `allowNegative`. Both `size="body"`, with the money parts of `data`.
7. **Card fields** (type `credit_card` only). `Field` `accounts.closesOn` with `DayStepper` 1–28
   (`decreaseLabel` `accounts.dayDecrease`, `increaseLabel` `accounts.dayIncrease`, `labelledBy` the label id);
   the same for `accounts.chargedOnLabel`. «Addebitata su»: `ChipGroup` labelled
   `accounts.creditPaymentAccount`, options from `paymentAccountCandidates(data.accounts, data.id)` (label the
   name, icon and colour of the account), selected `[values.creditPaymentAccountId]`, one choice. With no
   candidate, show `accounts.noPaymentAccount` instead of the chips.
8. **Spendable.** `SwitchRow` `accounts.includeInSpendable` with the hint `accounts.includeNote`.
9. **Appearance.** `AppearancePicker` with `colours` `withCurrent(FORM_SWATCH_INDEXES, values.colorIndex)` mapped
   to `{ value: String(index), css: swatch(index) }`, `icons` `withCurrent(ACCOUNT_FORM_ICONS, values.icon as IconName)`,
   `colourLabel` `accounts.colour`, `iconLabel` `accounts.icon`, `nameOf` the colour name
   `t(\`colors.${categoryColorNames[index]}\`)` or the icon name. Group title: `accounts.appearance`.
10. **Bank.** `Field` `accounts.institution`, `placeholder` `accounts.institutionPlaceholder`, `maxLength` 60.
11. **Live box.**
    ```tsx
    const totals = accountDraftTotals({
      accounts: data.refs,
      balances: new Map(Object.entries(data.balances)),
      id: data.id,
      values,
      minorDigits: data.minorDigits,
    });
    <LiveSummary><Rich text={messageText(accountDraftMessage(totals, money), t, locale)} /></LiveSummary>
    ```
12. **Archive** (edit only, D11): the `danger` slot of `FormFrame`. With `data.canArchive`: the existing
    `ArchiveAccount` (`id`, `name: data.name`, `updatedAt: data.updatedAt`). Else the text
    `accounts.closeGoalsFirst` with `count: data.openGoals` (use `plural`).
13. **Submit.**
    ```ts
    const submit = async () => {
      setBusy(true);
      const result = await writes.saveAccount(
        {
          id: data.id,
          name: values.name,
          institution: values.institution,
          type: values.type,
          // §6.22: a balance that the user did not change is not sent again.
          buffer: data.id !== null && values.buffer === data.initial.buffer ? null : values.buffer,
          includeInSpendable: values.includeInSpendable,
          colorIndex: values.colorIndex,
          icon: values.icon,
          creditCloseDay: values.creditCloseDay,
          creditChargeDay: values.creditChargeDay,
          creditPaymentAccountId: values.creditPaymentAccountId,
          expectedUpdatedAt: data.updatedAt ?? undefined,
        },
        values.name.trim(),
      );
      setBusy(false);
      if ('error' in result) setError(result.error);
    };
    ```
    Show `error` in an `Alert` above the foot. Use `exactOptionalPropertyTypes`-safe code: leave
    `expectedUpdatedAt` out when `data.updatedAt` is null.

Check each prop name against the component files in `src/ui/form/` before you use it.

- [x] **Step 3: Wire the card**

In `AccountsView.tsx`'s `RightCard`:

```tsx
  } else if (selection.kind === 'account') {
    key = `a:${selection.id}:${selection.view}`;
    content =
      selection.view === 'edit' ? (
        <AccountFormCard id={selection.id} type={null} />
      ) : selection.view === 'tx' ? (
        <TxCard accountId={selection.id} />
      ) : (
        <AccountDetail id={selection.id} />
      );
  } else if (selection.kind === 'goal') {
    key = `g:${selection.id}:${selection.view}`;
    content =
      selection.view === 'edit' ? (
        <GoalFormCard id={selection.id} preset={null} />
      ) : selection.view === 'spend' ? (
        <TxCard goalId={selection.id} />
      ) : (
        <GoalCard id={selection.id} />
      );
  } else if (selection.kind === 'newGoal') {
    key = 'newGoal';
    content = <GoalFormCard id={null} preset={selection.preset} />;
  } else {
    // The type step is state of the card: a picked type must not remount it.
    key = 'new';
    content = <AccountFormCard id={null} type={selection.type} />;
  }
```

`GoalFormCard` and `TxCard` come in Tasks 11 and 12: create them now as files that return `null`, and fill them
there.

The «Nuovo conto» button of the title bar stays. Add «Nuovo obiettivo» where the goals group has its «+» (Task 13).

In `page.tsx`, prefetch what the URL names, leniently: `?new` → `accounts.form({ id: null })`; `?newGoal` →
`accounts.goalForm({ id: null, preset })` with `preset` only when it is one of `GOAL_PRESET_KEYS`; `?g=<id>&edit`
→ `goalForm({ id })`; `?a=<id>&edit` → `form({ id })`; `?a=<id>&tx` or `?g=<id>&spend` → nothing (the card
builds its prefill). Read the selection with `stateOf(new URLSearchParams(…))` of `accountsUrlState.ts`, so the
server and the client read the URL the same way. Do not prefetch a query that the card does not mount (3.4 review,
fix 4).

- [x] **Step 4: Delete the old form**

Delete `FormCard.tsx` and `AccountForm.tsx` with `git rm`. Remove `saveAccountAction` and `restoreAccountAction`
from `actions.ts` if nothing reads them.

- [x] **Step 5: Typecheck, run the dev server, commit**

Run: `rtk proxy pnpm --filter web typecheck`. Then open `/accounts?new` in the dev server (see AGENTS.md and the
web run recipe) and make sure that the tiles, the form, «Cambia» and the live box work, at 1440 px and at 834 px.

```bash
git add "apps/web/app/(app)/accounts/AccountFormCard.tsx" "apps/web/app/(app)/accounts/GoalFormCard.tsx" "apps/web/app/(app)/accounts/TxCard.tsx"
git rm "apps/web/app/(app)/accounts/FormCard.tsx" "apps/web/app/(app)/accounts/AccountForm.tsx"
git commit -m "feat(web): the redesign v2 account form in Conti" -- "apps/web/app/(app)/accounts" apps/web/src/ui/form/FormFrame.tsx
```

---

### Task 11: The goal form and the close confirm

**Files:**
- Modify: `apps/web/app/(app)/accounts/GoalFormCard.tsx`
- Create: `apps/web/app/(app)/accounts/CloseGoalDialog.tsx`
- Modify: `apps/web/app/(app)/accounts/GoalDetail.tsx`
- Delete: `apps/web/app/(app)/accounts/GoalForm.tsx`, `apps/web/app/(app)/accounts/CloseGoal.tsx`

- [x] **Step 1: The goal form**

`GoalFormCard({ id, preset })` reads `trpc.accounts.goalForm.queryOptions(preset === null ? { id } : { id, preset })`
and draws a `FormFrame` (title `goals.newGoal` / `goals.editGoal`, submit `common.create` / `common.save`):

1. **Presets** (new only). `ChipGroup` labelled `goals.presetLabel`, options `data.presets` (label
   `preset.label`, icon `preset.icon`, colour `swatch(preset.colorIndex)`); a tap calls
   `setValues(applyGoalPreset(values, preset, { today: data.today, minorDigits: data.minorDigits, candidates: data.candidates }))`
   and `url.select({ kind: 'newGoal', preset: preset.key })` (the key `newGoal` does not remount).
2. **Name.** `Field` `goals.name`, placeholder `goals.namePlaceholder`.
3. **Target.** `AmountField` `goals.targetLabel`, `size="body"`.
4. **Deadline.** `ChipGroup` labelled `goals.dueLabel` with
   `goalDeadlineChoices(data.today, extra)` (`extra` is the stored deadline of an edit, or the last date picked)
   and labels `goalDeadlineChipLabel(choice, t, locale)` from `@saldo/i18n/formText`, plus one chip
   `goals.deadlinePick` that shows `<input type="date" min={data.today}>` under the chips (the web has no
   calendar component; the transaction form uses the same input). A picked date sets `deadline` and `extra`.
   The chip whose `date` equals `values.deadline` is selected.
5. **Account.** New: `AccountRadioList` labelled `goals.accountLabel`, `accounts` from `data.candidates`
   (`note: t('goals.freeAmount', { amount: money(candidate.free) })`). Edit (D4): one read-only row with
   `data.parent.name` and the hint `goals.accountLockedHint`.
6. **Saved.** New: `AmountField` `goals.alreadySaved` with the aside `goals.alreadySavedHint` (0 allowed). Edit: the
   line `<Rich text={t('goals.savedNote', { amount: money(data.saved) })} />` under the label `goals.savedLabel`.
7. **Appearance.** `AppearancePicker` with `withCurrent(FORM_SWATCH_INDEXES, values.colorIndex)` and
   `withCurrent(GOAL_FORM_ICONS, values.icon as IconName)`.
8. **Live box.**
   ```ts
   const preview = goalDraftPreview({
     target: amountBufferToMinor(values.buffer, data.minorDigits),
     deadline: values.deadline,
     today: data.today,
     def: data.def,
     alreadySaved: amountBufferToMinor(values.savedBuffer, data.minorDigits),
     pocket: data.pocket,
   });
   const { action, note } = goalDraftMessage(preview, { money, periodKind: data.def.kind, locale });
   ```
   Draw `action` with `<Rich text={messageText(action, t, locale)} />` and `note` muted under it.
9. **Missing.** `goalStepMissing(data.mode === 'new' ? 'account' : 'edit', values, data.today, data.minorDigits)`
   disables «Crea»; show its line (`goals.missing_<gap>`) under the foot only after a press.
10. **Close** (edit only): the `danger` slot holds «Chiudi obiettivo» (`goals.close`), which opens
    `CloseGoalDialog`.
11. **Submit.** `writes.saveGoal({ id: data.id, name, icon, colorIndex, buffer, deadline, parentAccountId,
    savedBuffer, expectedUpdatedAt }, name)`. An edit sends the stored `parentAccountId` (the server keeps it
    anyway).

- [x] **Step 2: The close confirm**

```tsx
// apps/web/app/(app)/accounts/CloseGoalDialog.tsx
'use client';

import { useState } from 'react';
import { ConfirmDialog } from '../../../src/ui/ConfirmDialog';
import { useAccounts } from './accountsContext';

/**
 * «Chiudi obiettivo» (§6.38 v2, D6): a funded goal asks what happened to the money. «Tornano liberi» closes it
 * here; «Li ho spesi» opens the expense in the right card, and saving it closes the goal. «Chiudi obiettivo» stays
 * off until a choice. An empty goal only confirms.
 */
export function CloseGoalDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  id: string;
  name: string;
  updatedAt: string;
  saved: number;
  parentName: string;
}) {
  const { t, money, url, focus, writes } = useAccounts();
  const [choice, setChoice] = useState<'free' | 'spent' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const funded = props.saved > 0;
  const amount = money(props.saved);
  const confirm = async () => {
    if (choice === 'spent') {
      props.onOpenChange(false);
      focus.requestDetail();
      url.select({ kind: 'goal', id: props.id, view: 'spend' });
      return;
    }
    setBusy(true);
    const refused = await writes.closeGoal(props.id, props.updatedAt, funded ? amount : null);
    setBusy(false);
    if (refused !== null) setError(refused);
    else props.onOpenChange(false);
  };
  return (
    <ConfirmDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('goals.closeConfirmTitle', { name: props.name })}
      body={funded ? t('goals.closeQuestion', { amount }) : t('goals.closeEmpty')}
      confirmLabel={t('goals.close')}
      cancelLabel={t('common.cancel')}
      busy={busy}
      error={error ?? undefined}
      confirmDisabled={funded && choice === null}
      onConfirm={confirm}
    >
      {funded ? (
        <fieldset>
          <legend className="visually-hidden">{t('goals.closeQuestion', { amount })}</legend>
          <label>
            <input type="radio" name="close" checked={choice === 'free'} onChange={() => setChoice('free')} />
            <span>{t('goals.closeFree', { name: props.parentName })}</span>
            <small>{t('goals.closeFreeHint')}</small>
          </label>
          <label>
            <input type="radio" name="close" checked={choice === 'spent'} onChange={() => setChoice('spent')} />
            <span>{t('goals.closeSpent', { amount })}</span>
            <small>{t('goals.closeSpentHint')}</small>
          </label>
        </fieldset>
      ) : null}
    </ConfirmDialog>
  );
}
```

Style the choices with classes in `accounts.module.css` (tokens only); use the `VisuallyHidden` component for the
legend instead of a global class. `exactOptionalPropertyTypes`: pass `error` only when it is a string.

The goal detail (`GoalDetail.tsx`) opens the same dialog for its «Chiudi obiettivo», and its «Modifica» calls
`url.select({ kind: 'goal', id, view: 'edit' })` with `focus.requestDetail()` (it no longer links to
`/profile/goals`). A reached goal shows the mascot above the question (§13), as `CloseGoal.tsx` did; copy that
part.

- [x] **Step 3: Delete the old pieces, typecheck, commit**

Delete `GoalForm.tsx` and `CloseGoal.tsx`; remove `saveGoalAction` and `restoreGoalAction` from `actions.ts`, and
delete `actions.ts` when it is empty. `useNavTransition` is no longer used in Conti.

Run: `rtk proxy pnpm --filter web typecheck`.

```bash
git add "apps/web/app/(app)/accounts/CloseGoalDialog.tsx"
git rm "apps/web/app/(app)/accounts/GoalForm.tsx" "apps/web/app/(app)/accounts/CloseGoal.tsx"
git commit -m "feat(web): the redesign v2 goal form and close confirm in Conti" -- "apps/web/app/(app)/accounts"
```

---

### Task 12: «Nuova transazione» and «Li ho spesi» in the right card

**Files:**
- Modify: `apps/web/app/(app)/accounts/TxCard.tsx`, `apps/web/app/(app)/accounts/AccountDetail.tsx`

- [x] **Step 1: The card**

```tsx
// apps/web/app/(app)/accounts/TxCard.tsx
'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useFinanceInvalidation } from '../../../src/client/invalidate';
import { useTRPC } from '../../../src/client/trpc';
import { EmptyState } from '../../../src/ui/EmptyState';
import { useToast } from '../../../src/ui/ToastProvider';
import { TransactionForm } from '../transactions/TransactionForm';
import styles from './accounts.module.css';
import { useAccounts, useDetailHeading } from './accountsContext';

/**
 * «Nuova transazione» of an account (D17, `?a=<id>&tx`) and the expense of «Li ho spesi» (D6, `?g=<id>&spend`): the
 * full transaction form in the right card, with the account chosen. The goal's expense is the server's
 * `closeGoal` prefill: from the goal, for its whole balance; saving it closes the goal.
 */
export function TxCard(props: { accountId: string } | { goalId: string }) {
  const { t, locale, currency, money, url, focus, writes } = useAccounts();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useFinanceInvalidation();
  const heading = useDetailHeading();
  const headingId = useId();
  const goal = useSuspenseQuery(
    trpc.accounts.goal.queryOptions({ id: 'goalId' in props ? props.goalId : '' }),
  );
  // … build `prefill` …
}
```

Do not query a goal for an account: split the card into `AccountTxCard({ accountId })` and
`GoalSpendCard({ goalId })`, each with its own query (3.4 review: no hidden query that fetches).

- `AccountTxCard`: `useSuspenseQuery(trpc.transactions.form.queryOptions({ id: null, prefill: { from: accountId } }))`.
  `onSaved` invalidates, toasts `transactions.created`, and calls
  `url.select({ kind: 'account', id: accountId, view: 'detail' })` with `focus.requestDetail()`. `onCancel` goes
  to the same detail.
- `GoalSpendCard`: reads `trpc.accounts.goal.queryOptions({ id: goalId })`; with null (closed, missing) it shows
  `EmptyState` `web.accounts.error_notFound`. Else the prefill is
  `{ closeGoal: goalId, amount: String(goal.saved), description: goal.name }`. `onSaved(id, closeUndo)` invalidates,
  then calls `writes.spentClose(money(goal.saved), closeUndo)`. `onCancel` goes back to the goal detail.

Each card has an `h2` (`transactions.newTransaction`, or `goals.close` for the spend card) with `ref={heading}`
and `tabIndex={-1}`, and passes `view`, `t`, `locale`, `currency` to `TransactionForm`.

- [x] **Step 2: The detail's buttons**

In `AccountDetail.tsx`, «Nuova transazione» becomes a button:

```tsx
onClick={() => {
  focus.requestDetail();
  url.select({ kind: 'account', id: account.id, view: 'tx' });
}}
```

«Trasferisci» and «Salda carta» stay links (D17).

- [x] **Step 3: Typecheck and commit**

```bash
git commit -m "feat(web): new transaction and «Li ho spesi» in the Conti right card" -- "apps/web/app/(app)/accounts"
```

---

### Task 13: Focus, narrow screens and the links to the forms

**Files:**
- Modify: `apps/web/app/(app)/accounts/AccountsView.tsx`, `GoalsGroup.tsx`
- Modify: `apps/web/src/features/accounts/goalLinks.ts`, `apps/web/src/features/accounts/accountsSections.ts`
- Modify: `apps/web/src/features/search/commands.ts`, `apps/web/src/features/search/searchView.ts`,
  `apps/web/src/server/mcp/urls.ts`, `apps/web/app/(app)/home/HomeStart.tsx`
- Modify: `apps/web/app/(app)/profile/goals/page.tsx`

- [x] **Step 1: Focus (3.4 review, fix 3)**

Every way into a form calls `focus.requestDetail()` before `url.select`, and the form's `h2` takes the focus
(`useDetailHeading`). Every way out (Annulla, Esc, ✕, save) calls `focus.requestDetail()` and selects the card
that the form came from: its heading takes the focus. At 959 px and less, «‹ Conti» from a form goes back to the
list; the row of the account or goal takes the focus (`rowKey` returns `a:<id>` / `g:<id>` for every `view`).
The «+» of «Obiettivi» and a preset tile select `{ kind: 'newGoal', preset }`.

- [x] **Step 2: No pressed state on hidden rows (3.4 review, fix 4)**

At 959 px and less with a form open, the list is not on screen. Make sure that no row of the list carries
`aria-pressed="true"` or `aria-current` while `narrow` is true, and that no card of the list mounts a query that
only the right card needs.

- [x] **Step 3: The links**

`goalLinks.ts`:

```ts
/** A goal's form, in Conti's right card (D15). */
export function goalEditHref(goalId: string): string {
  return `/accounts?g=${encodeURIComponent(goalId)}&edit`;
}

/** «Nuovo obiettivo», in Conti's right card. */
export const NEW_GOAL_HREF = '/accounts?newGoal';

/** A preset's link: the new goal form with the preset chosen. */
export function goalPresetHref(preset: GoalPreset): string {
  return `${NEW_GOAL_HREF}&preset=${encodeURIComponent(preset.key)}`;
}
```

`goalExpenseHref` stays (the palette and old links use `/transactions?new&closeGoal=`). In
`accountsSections.ts`, the goal section's `links.edit` is unchanged in shape. `commands.ts` `new-goal` →
`/accounts?newGoal`. `searchView.ts` and `mcp/urls.ts`: a goal → `/accounts?g=<id>`. `HomeStart.tsx`: `goal` →
`/accounts?newGoal`. Search for `/profile/goals?` in `apps/web` and change each one; `/profile/goals` alone stays.

- [x] **Step 4: `/profile/goals`**

The page keeps its list. Each row links to `/accounts?g=<id>`; «Nuovo obiettivo» and the presets link to Conti
(`NEW_GOAL_HREF`, `goalPresetHref`). Remove its form panels and the `goalPrefill` read. At the top of the page,
redirect an old link:

```ts
  if (params.new !== undefined) redirect(NEW_GOAL_HREF);
  const goalParam = typeof params.g === 'string' ? params.g : undefined;
  if (goalParam !== undefined && goalParam !== '') redirect(goalEditHref(goalParam));
```

(`redirect` from `next/navigation`.)

- [x] **Step 5: Typecheck and commit**

```bash
git commit -m "feat(web): goal forms open in Conti; focus and links" -- "apps/web/app/(app)/accounts" apps/web/src/features/accounts apps/web/src/features/search apps/web/src/server/mcp/urls.ts "apps/web/app/(app)/home/HomeStart.tsx" "apps/web/app/(app)/profile/goals/page.tsx"
```

---

### Task 14: The budgets island

**Files:**
- Modify: `apps/web/app/(app)/profile/budgets/page.tsx`, `apps/web/app/(app)/profile/budgets/budgets.module.css`
- Create: `apps/web/app/(app)/profile/budgets/BudgetsView.tsx`, `BudgetFormCard.tsx`, `useBudgetsUrl.ts`
- Delete: `apps/web/app/(app)/profile/budgets/actions.ts`, `BudgetForm.tsx`, `DeleteBudget.tsx`

- [x] **Step 1: The page**

```tsx
// apps/web/app/(app)/profile/budgets/page.tsx
import { catalogs } from '@saldo/i18n';
import { budgetMessages } from '../../../../src/i18n/budgetMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { BudgetsView } from './BudgetsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Budget (§5.8, §17.1.7, redesign 3.5): a tRPC island. `?new` opens «Nuovo budget» in place of the
 * list, `?new&category=&amount=` a suggestion, `?b={id}` one budget.
 */
export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const frame = await readFrame(searchParams);
  const { locale, params } = frame;
  prefetch(trpc.budgets.list.queryOptions());
  const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : undefined);
  const id = one(params.b);
  if (params.new !== undefined) {
    prefetch(trpc.budgets.form.queryOptions(prefillInput(one(params.category), one(params.amount))));
  } else if (id !== undefined && id !== '') {
    prefetch(trpc.budgets.form.queryOptions({ id }));
  }
  return (
    <HydrateClient>
      <BudgetsView locale={locale} currency={frame.currency} messages={budgetMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

`prefillInput(category, amount)` builds `{ id: null }` plus each defined value; put it in `useBudgetsUrl.ts`
(no `'use client'` part) so that the page and the island build the same query key. Check `readFrame` and its
`params` type in `src/server/page/frame.ts`.

- [x] **Step 2: The URL**

`useBudgetsUrl.ts` follows `useAccountsUrl`: client state, the URL with `history.replaceState`, a link while open
moves the state. The state is `{ kind: 'list' } | { kind: 'new'; category: string | null; amount: string | null }
| { kind: 'edit'; id: string }`. Own params: `new`, `category`, `amount`, `b`. An id or a value longer than 100
characters is ignored.

- [x] **Step 3: The island**

`BudgetsView` holds the URL state, a translator from `messages`, `money` and `percent`, and the writes:

- **List** (`trpc.budgets.list`): the title `budgets.title` with «Nuovo budget» (a button that selects `new`), the
  rows with `budgetRowFor` and `onPress` (Task 8) that select `edit`, the empty state, and the suggestions (each
  «Crea» selects `new` with its category and amount). Keep the markup and the classes of the old page.
- **Form** (`BudgetFormCard`) replaces the list in place when the state is `new` or `edit`. Its `h2` takes the
  focus; closing it gives the focus back to the row of the budget, or to «Nuovo budget».

`BudgetFormCard` reads `trpc.budgets.form` and draws a `FormFrame` (title `budgets.newBudget` /
`budgets.editBudget`, submit `common.create` / `common.save`):

1. **Categoria.** `CategoryGrid` labelled `txForm.category`, the tiles of `data.tiles` (`disabled` when
   `taken`, with `budgets.hasBudget` as the tile note), one selected. A tap sets `categoryIds` to `[id]`. Under
   the grid, when some tiles are taken: `plural(t, locale, 'budgets.takenNote', count, { names })`, with the names
   joined by `, ` and `common.and`.
2. **Limite per periodo.** `AmountField` `budgets.limitLabel`. Under it a `ChipGroup` with
   `budgets.usualChip` and `budgets.lessChip` of the chosen tile's `limits` (amounts with `money`); a chip sets
   the buffer with `minorToAmountBuffer`.
3. **Pace bar and live box.**
   ```ts
   const tile = data.tiles.find((entry) => entry.id === categoryIds[0]);
   const spent =
     categoryIds.length === 0 ? null : categoryIds === data.categoryIds && categoryIds.length > 1 ? data.heldSpent : (tile?.spent ?? 0);
   const view = budgetDraftView({
     spent,
     limit: amountBufferToMinor(buffer, data.minorDigits),
     range: data.range,
     today: data.today,
   });
   ```
   The bar is `ProgressBar` (check its props in `src/ui/ProgressBar.tsx`) with `view.ratio`, the mark at
   `view.pace`, the tone over the pace or the limit; the caption `budgetPaceCaption(view, t)`. The live box draws
   each message of `budgetDraftMessages(view, { t, money, category })` with `<Rich>` and `messageText`.
4. **Delete** (edit only): the `danger` slot «Elimina budget» opens a `ConfirmDialog` with `budgets.deleteTitle`
   (`name`) and `budgets.deleteBody`. On confirm: `budgets.delete({ id, expectedUpdatedAt })`, invalidate, back
   to the list, toast `budgets.deletedToast` with «Annulla» → `budgets.restore({ id })`, then the form of the
   budget again. A refused «Annulla» shows `budgets.taken` for `taken`, else `common.undoFailed`.
5. **Submit.** `budgets.save({ id, categoryIds, buffer, expectedUpdatedAt })`. A new budget toasts
   `budgets.createdToast` with `name` (the name of the category) and `amount`; an edit toasts
   `transactions.changesSaved`. No «Annulla» (D9). `taken` shows `budgets.taken` under the grid; other refusals use
   `budgetWriteErrors`.

Delete `actions.ts`, `BudgetForm.tsx` and `DeleteBudget.tsx`; remove `PanelSwitch` from the page. Keep
`features/budgets/formView.ts` only for what other files still read; delete the rest with its tests.

- [x] **Step 4: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter web test src/features`.

```bash
git add "apps/web/app/(app)/profile/budgets/BudgetsView.tsx" "apps/web/app/(app)/profile/budgets/BudgetFormCard.tsx" "apps/web/app/(app)/profile/budgets/useBudgetsUrl.ts"
git rm "apps/web/app/(app)/profile/budgets/actions.ts" "apps/web/app/(app)/profile/budgets/BudgetForm.tsx" "apps/web/app/(app)/profile/budgets/DeleteBudget.tsx"
git commit -m "feat(web): the budgets page as a tRPC island with the redesign v2 form" -- "apps/web/app/(app)/profile/budgets" apps/web/src/features/budgets
```

---

### Task 15: Playwright

**Files:**
- Modify: `apps/web/e2e/accounts-goals.spec.ts`, `apps/web/e2e/budgets-categories-tags.spec.ts`,
  `apps/web/e2e/empty-states.spec.ts`, `apps/web/e2e/command-palette.spec.ts`, `apps/web/e2e/home-stats.spec.ts`

- [x] **Step 1: Update the tests that use the old forms**

Search the five files for `/profile/goals?`, `accounts.newAccount`, `goals.newGoal`, `budgets.newBudget`,
`goals.recordExpense`, `goals.returnTo`. Change each flow to the new forms: «Nuovo conto» shows the tiles first;
the goal forms open in Conti; the budget form replaces the list.

- [x] **Step 2: Add the flows of 3.5**

In `accounts-goals.spec.ts`:

```ts
test('creates a credit card from the type tiles; the debt is stored below zero', async ({ page, t }) => {
  await openAccounts(page);
  await page.getByRole('button', { name: t('accounts.newAccount') }).click();
  await page.getByRole('radio', { name: new RegExp(escapeRegExp(t('accountTypes.credit_card'))) }).click();
  await expect(page.getByRole('heading', { name: t('accounts.newAccount') })).toBeFocused();
  await page.getByLabel(t('accounts.name')).fill('Visa');
  await page.getByLabel(t('accounts.toRepayToday')).fill('120');
  await page.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('accounts.created', { name: 'Visa' }))).toBeVisible();
  await expect(card(page, 'Visa')).toContainText(money(-12000));
});

test('locks the type of an account on edit', async ({ page, t }) => {
  await openAccounts(page, '?a=acc-main&edit');
  await expect(page.getByText(t('accounts.typeLockedHint'))).toBeVisible();
  await expect(page.getByRole('button', { name: t('recurrence.change') })).toHaveCount(0);
});

test('creates a goal from a preset, closes it, and «Annulla» brings it back', async ({ page, t }) => {
  await openAccounts(page, '?newGoal&preset=trip');
  await page.getByLabel(t('goals.name')).fill('Giappone');
  await page.getByLabel(t('goals.targetLabel')).fill('2400');
  await page.getByLabel(t('goals.alreadySaved')).fill('100');
  await page.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('goals.createdToast', { name: 'Giappone' }))).toBeVisible();
  await card(page, 'Giappone').getByRole('button', { name: t('goals.close') }).click();
  await page.getByRole('radio', { name: new RegExp(escapeRegExp(t('goals.closeFreeHint'))) }).check();
  await page.getByRole('dialog').getByRole('button', { name: t('goals.close') }).click();
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(row(page, page, 'Giappone')).toBeVisible();
});

test('«Li ho spesi» opens the expense in the right card, and saving it closes the goal', async ({ page, t }) => {
  // A goal with money: create it as in the test above, then:
  await card(page, 'Giappone').getByRole('button', { name: t('goals.close') }).click();
  await page.getByRole('radio', { name: new RegExp(escapeRegExp(t('goals.closeSpentHint'))) }).check();
  await page.getByRole('dialog').getByRole('button', { name: t('goals.close') }).click();
  await expect(page).toHaveURL(/g=.*&spend/);
  await pickOption(page, t('txForm.category'), /./);
  await saveTransaction(page, t);
  await expect(page.getByText(t('goals.closedSpentToast', { amount: money(10000) }))).toBeVisible();
});

test('«Nuova transazione» of an account opens in the right card', async ({ page, t }) => {
  await openAccounts(page, '?a=acc-main');
  await card(page, MAIN).getByRole('button', { name: t('transactions.newTransaction') }).click();
  await expect(page).toHaveURL(/a=acc-main&tx/);
  await fillTransaction(page, t, { amount: '12', category: /./ });
  await saveTransaction(page, t);
  await expect(card(page, MAIN)).toBeVisible();
});

test('a bad value in a form link opens the form without it', async ({ page, t }) => {
  await openAccounts(page, '?newGoal&preset=boat');
  await expect(page.getByRole('heading', { name: t('goals.newGoal') })).toBeVisible();
  await openAccounts(page, '?new&type=boat');
  await expect(page.getByText(t('accounts.whichType'))).toBeVisible();
});
```

Adapt the helper calls (`pickOption`, `fillTransaction`, `saveTransaction`) to their signatures in
`e2e/support/ledger.ts`; the ids of the seeded accounts come from the e2e seed, not from `fixtures.ts`: check them.

In `budgets-categories-tags.spec.ts`:

```ts
test('creates a budget with «Il solito», deletes it, and «Annulla» brings it back', async ({ page, t }) => {
  await page.goto('/profile/budgets?new');
  await page.waitForLoadState('networkidle');
  await page.getByRole('radio', { name: /Spesa/ }).click();
  await page.getByLabel(t('budgets.limitLabel')).fill('300');
  await expect(page.getByRole('status')).toContainText(t('targets.inLine'));
  await page.getByRole('button', { name: t('common.create') }).click();
  await page.getByRole('button', { name: /Spesa/ }).click();
  await page.getByRole('button', { name: t('budgets.deleteBudget') }).click();
  await page.getByRole('dialog').getByRole('button', { name: t('common.delete') }).click();
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(page.getByRole('button', { name: /Spesa/ })).toBeVisible();
});
```

Use the name of a seeded expense category that the e2e user has.

- [x] **Step 3: Run Playwright**

Run: `rtk proxy pnpm --filter web e2e accounts-goals.spec.ts budgets-categories-tags.spec.ts empty-states.spec.ts command-palette.spec.ts home-stats.spec.ts`
Expected: PASS. See the memory note «Web manual run recipe» for the database and the `.env` of a fresh run.

- [x] **Step 4: Commit**

```bash
git commit -m "test(web): e2e of the redesign v2 forms" -- apps/web/e2e
```

---

### Task 16: Remove what is unused, and §1.6

**Files:**
- Modify / delete: the files that Tasks 10–14 left unused
- Modify: `docs/redesign.md` (the sentence «Moved: …» of §1.6 only)

- [x] **Step 1: Find the unused files and exports**

Run: `rtk proxy pnpm --filter web typecheck` and search for each of these; delete each one that nothing reads,
with its test and its CSS module:

- `app/(app)/accounts/RestoreButton.tsx`, `accountForms.module.css`, `actions.ts`
- `src/features/accounts/formView.ts`: `accountFormView`, `goalFormView`, `balanceToSend`
- `src/features/budgets/formView.ts`: `budgetFormShared`, `budgetFormView`, `budgetPrefillFrom`,
  `budgetCategoryTiles`, and `formView.test.ts`
- `src/ui/AppearancePicker.tsx` (the old one, not `src/ui/form/AppearancePicker.tsx`), `src/ui/FormFoot.tsx`,
  `src/ui/PanelSwitch.tsx`, `src/ui/actionApplied.ts`, `src/ui/sharedProps.tsx`: only if nothing reads them.

- [x] **Step 2: List the i18n keys that no web file reads any more**

Do not delete keys: plan 3.5a's cleanup does that after 3.5c. For each key of this list, run
`grep -rn "'<key>'\|\"<key>\"\|<last segment>" apps packages --include='*.ts' --include='*.tsx'` and write in the
report the keys that no app reads: `goals.closeTitle`, `goals.closeBody`, `goals.recordExpense`,
`goals.returnTo`, `goals.confirmClose`, `goals.created`, `goals.saved`, `goals.step_*`, `goals.presetHoliday`,
`goals.presetHolidayHint`, `goals.presetCar`, `goals.presetCarHint`, `budgets.created`, `budgets.deleted`,
`budgets.saved`, `web.budgets.*`, `web.accounts.*` of the old forms, `accounts.noPaymentAccount` (if the chips
replaced it).

- [x] **Step 3: §1.6**

In `docs/redesign.md` §1.6, change «Moved: Home (3.1), Transactions (3.2), Statistics (3.3), Accounts (3.4).» to
«Moved: Home (3.1), Transactions (3.2), Statistics (3.3), Accounts (3.4), Budgets (3.5).». Change nothing else
in the file: plan 3.5c does not touch it.

- [x] **Step 4: Commit**

```bash
git commit -m "chore(web): remove the server-rendered forms" -- apps/web docs/redesign.md
```

---

### Task 17: Gates

- [x] **Step 1: Run the gates, forced and without the filter**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm typecheck --force
rtk proxy pnpm test --force
rtk proxy pnpm --filter web e2e
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.` in the lint output; no
TypeScript error; every test passes; every Playwright test passes. Plan 3.5c may be in progress in the same
checkout: a failure in `apps/mobile` is not from this plan. Name it in the report and run
`rtk proxy pnpm --filter web test --force` and `rtk proxy pnpm --filter web typecheck --force` as the web gates.

- [x] **Step 2: Look at the screens**

Open in the dev server, at 1440 px and at 834 px, in the light and the dark theme: `/accounts?new`,
`/accounts?new&type=credit_card`, `/accounts?a=<id>&edit`, `/accounts?newGoal`, `/accounts?g=<id>&edit`, the close
confirm, `/accounts?a=<id>&tx`, `/profile/budgets?new`. Make sure that no text clips and that the console shows no
error.

- [x] **Step 3: Tick the steps of this plan and commit**

```bash
git commit -m "docs(plans): tick redesign 3.5b" -- docs/superpowers/plans/2026-12-05-redesign-3-5b-forms-web.md
```

---

## Deviations (as built)

The code differed from this plan in these places. The implementation follows the code.

- **Tasks 3 and 6.** The test fixture seeds one top-level expense category. The budget tests add `cat-fun`.
- **Task 4.** The overview sends `types: [...ACCOUNT_TYPES]`. The web no longer reads `accountTypesFor`.
- **Task 5.** `closeToken` takes `{ db, user }`, not the full tRPC context.
- **Task 8.** `formText` does not export its message type. `messageText.ts` gets `RichMessage` from
  `accountDraftMessage`.
- **Task 10.** The name field has no `autoFocus`. The heading of the form takes the focus (3.4 review).
- **Task 11.** The goal form shows its missing line after the first change, because «Crea» stays off until the
  form is complete. `goalFormSection` gives a pocket without `goalStartDate` the date of today, because core
  `GoalAccount` needs a date.
- **Task 12.** `GoalSpendCard` reads the goal, then `SpendForm` reads the transaction form: two components, one
  query each. `DetailSection.links.newTransaction` is gone, because the detail uses a button.
- **Task 13.** «Nuovo obiettivo» and the preset tiles of Conti are links with an `onClick` that selects the
  form. A modified click keeps the link. `FirstAccount` also asks for the focus.
- **Task 14.** The URL functions are in `budgetsUrlState.ts`, without `'use client'`, so the server page can
  import them. The context is in `budgetsContext.ts`. `CategoryGrid` has a `note`, read after the name by a
  screen reader: the cell has no room to show it. An edit of a budget with several categories selects no tile.
  `features/budgets/formView.ts`, `name.ts` and their test are deleted.
- **Task 15.** `FormFrame` names its `<form>` with its title, so a screen reader lists it and the tests find
  `role=form`. `fillTransaction` and `saveTransaction` take the form as an optional locator. The new flows are
  in the existing tests where they fit: the credit card from the tiles, «Li ho spesi» and the budget «Annulla».
  The budget test uses the monthly period (the form has no period) and skips the last day of the month.
- **Task 15, fixes that the e2e run found.** The budget island's translator lacked the `targets` keys of the
  rows. A new budget's row takes the focus after the refetch of the list. `transactions.form` needs
  `kind: 'expense'` with `from`, or it opens a transfer. The server prefetches the forms of `&tx` and `&spend`,
  so the card does not fall back to the client. The form of a transaction card shows its own title, so the
  `h2` of the card is for a screen reader only, and the new form puts the focus on the amount.
- **Task 16.** `RestoreButton.tsx`, `accounts/actions.ts` and `accountForms.module.css` are gone. The closed
  goals of Profilo use `profile/goals/RestoreGoal.tsx` and `profile/goals/actions.ts`. `goalExpenseHref` is
  gone, because nothing reads it. `features/accounts/formView.ts` and its test are deleted. The old
  `AppearancePicker`, `FormFoot`, `PanelSwitch`, `actionApplied` and `sharedProps` stay: other pages use them.

## Review fixes

Round 1 of the 3.5 review, after the core fixes `40788782`, `49533724` and `9290221a`.

- [x] **Goal preset chip.** `GoalFormCard` keeps the preset that the card opened with, in `useState`, and builds
  the query from it. A chip still writes `&preset=` to the URL, but the query key does not change. The e2e test
  clicks «Un viaggio»: no new `accounts.goalForm` request, and the chip keeps the focus.
- [x] **Card days.** The day steppers fall back to core `CREDIT_CLOSE_DAY_DEFAULT` and
  `CREDIT_CHARGE_DAY_DEFAULT`, not to 28 and 15. Core `accountFormFrom` fills the days of a card stored without
  days. A router test renames such a card, and the stored days are 28 and 15.
- [x] **Budget of several categories.** `budgets.form` returns `heldLimits`, from core `budgetUsualChoices` for
  the stored set. The tiles also use `budgetUsualChoices`. The form shows `heldLimits` while it keeps the stored
  set, and the tile's own choices after a tile is chosen. A router test: «Spesa» 300 and «Svago» 100 → 400.
- [x] **Names of the taken tiles.** The form uses `nameList` of `@saldo/i18n/formText`. `namesOf` is gone.
- [x] **Close-goal undo token.** The server signs the token. `closeToken` adds `signature`, an HMAC-SHA256 of the
  user id, `expectedUpdatedAt` and every field of `undo`, in a fixed order. The key is an HMAC of
  `JWT_SECRET` with a fixed label, so the signature is valid for this use only. `undoCloseGoal` compares the
  signature with `timingSafeEqual` before it reads a row. A bad signature is `CONFLICT`. No new env var.
  A router test changes `endDateBefore`, `deleted`, `tombstonedTransactionIds`, `createdTransactionIds`,
  `expectedUpdatedAt` and the signature: the server refuses each one, then accepts the real token. A token of
  another user is now `CONFLICT`, not `NOT_FOUND`.
- [x] **Undo tests.** The test of the close checks the balances after «Annulla». A new write test runs «Li ho
  spesi», then «Annulla»: the expense goes, the goal opens with its money, and the main account has its old
  balance.
- [x] **Old goal links.** `/profile/goals?new&preset=trip` redirects with `goalPresetHref`. `?g=` of an open goal
  opens its edit card. `?g=` of a closed goal opens its read-only card. The e2e test opens both links.

## The 3.4 review, as steps of this plan

| Lesson | Where |
| --- | --- |
| Every write checks the session user and `expectedUpdatedAt` → `CONFLICT`; a cross-user test on a row that would work for its owner | Task 2 (Step 1), Task 5 (Step 1), Task 6 (Step 1) |
| An undo payload cannot choose a server-trusted field | Task 2 (`canUndoCloseGoal`, `loadRow` per user), Task 3 (`saveBudgetForm` builds the fields; `restoreBudget` takes an id only) |
| A URL param is lenient; amounts through core | Task 5 (`lenient`), Task 6 (`budgets.form`), Task 7 (test) |
| Focus to the form heading, and back on close or save | Task 10 Step 2, Task 13 Step 1, Task 14 Step 3 |
| No `aria-pressed` on hidden rows at ≤959 px, no hidden query | Task 12 Step 1, Task 13 Step 2 |
| No rule duplicated between apps | Every default and preview is a core call of plan 3.5a |
| List the keys that stop being read; do not delete them | Task 16 Step 2 |

---

## Report

Report these items to the user:

1. The commits, with their hashes.
2. The output of each gate: the last lines of lint, typecheck, test and Playwright.
3. The i18n keys that no app reads any more (Task 16 Step 2).
4. The tests that you changed or deleted because the behaviour changed (the type lock, `accounts.form` with a
   type, the old forms' e2e steps), and why.
5. Each place where you did not follow this plan, and why.
6. The decisions to confirm: D1–D21 of plan 3.5a, and the «Decisions made while writing this plan» above.
