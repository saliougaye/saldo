# Redesign v2 — 3.2b Transactions on the web Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move `/transactions` of the web app to tRPC and to the redesign v2 layout «Facette»
(`docs/redesign.md` 3.2): a facet column, a list by day with the edit form inside the row, the composer, the
keyboard, and the four states.

**Architecture:** The page server component draws the frame and starts three queries. One client island,
`TransactionsView`, holds the filters and the open row. It reads the rows of the period from
`transactions.byPeriod` and filters them in the browser with the rules of `@saldo/core`, so a filter sends no
request (tRPC spec §04). The writes are tRPC mutations. The edit and the delete change the cached list at once.

**Tech Stack:** Next.js 16 App Router, tRPC 11 with TanStack Query, CSS modules with `@saldo/ui` tokens,
Playwright, Vitest with PGlite.

**Branch:** `redesign/3-2-transactions`. Plan 3.2a must be done first. Do not push.

**Runs in parallel with plan 3.2c (Expo), in the same checkout.** Change files in `apps/web/` only. Do not
change `packages/*`: if a rule or a string is missing, stop and report it. Commit with a pathspec:
`git commit -m "…" -- apps/web docs/superpowers/plans/2026-12-04-redesign-3-2b-transactions-web.md`. Never
use `git add -A` or `git commit -a`.

---

## Read first

1. `docs/superpowers/specs/2026-11-19-web-client-trpc.html`: §04 Reads, §05 Writes, §06 States, §07 Removal.
2. The Home of 3.1 is the model of a page on tRPC. Read `apps/web/app/(app)/home/page.tsx`, `HomeView.tsx`,
   `homeContext.ts`, `HomeList.tsx`, `HomeAdd.tsx`, `apps/web/src/i18n/homeMessages.ts`,
   `apps/web/src/features/transactions/useAddTransaction.ts` and `apps/web/src/client/invalidate.ts`.
3. The mockup, if `docs/design/redesign-v2/transazioni.html` is on your machine. Open it in a browser and use
   the `Confirmed` variant («Facette») and its state switch. The lines to read:
   - CSS: 317–630 (facets, list, row, edit form, tokens, phone sheet).
   - JS: `matches` 1014, `view` 1025, `rowBtn` 1035, `listBody` 1048, `noResults` 1052, `facetsHTML` 1084,
     `editForm` 1129, `facette` 1171, `phonePage` 1186, `facetSheet` 1200, `pick` and `moveCur` 1247–1259.
4. The page of today: `apps/web/app/(app)/transactions/page.tsx` and the files beside it. You replace it.

## Decisions made while writing this plan

- **The browser filters with `@saldo/core`.** `byPeriod` gives each row with its `LedgerTx`. The island calls
  `filterTransactions`, `transactionFacets`, `splitUpcoming`, `groupByDay`, `dayNet` and `totalsOf`. The
  island writes no money rule of its own.
- **The filters stay in the URL**, with the parameter names of `listParams.ts`. The island writes the URL with
  `window.history.replaceState`. The links of Statistics, of the tag page and of the command palette continue
  to work, and a reload keeps the filters.
- **One period at a time.** The period pill moves between periods. The tRPC spec names an infinite list; the
  mockup has none, and the mockup wins here.
- **`transactions.form` takes the place of `transactions.detail`** of the tRPC spec. A row opens its form, not
  a detail.
- **`?t=<id>` opens the row with its edit form.** The dialog of today stays only for `?new`: the full form has
  the transfer and the goal flows, and feature 3.5 redesigns it.
- **A row does not change its subtitle with the filters.** It shows «Category · Account», its tags as `#tag`,
  and «· esclusa». With an account filter, a transfer shows its sign from that account (`signedAmount`).
- **The line «N transfers hidden» goes away.** The facet «Tipo» shows the count of each kind.
- **A delete has no confirm window.** The row leaves at once and a toast offers «Annulla» (mockup).
- **This plan gives complete code for the server and contracts for the islands.** For the layout, the sizes
  and the motion, follow the mockup and the `@saldo/ui` tokens. Without the mockup, follow the contracts and
  the shared pieces of phase 2 (`apps/web/src/ui/`).

## Changes made while implementing

- **Tasks 4 to 7 are one commit.** `TransactionsView` imports the row editor, the `?new` dialog and
  `useRowWrites`, so no smaller commit compiles.
- **`FacetOptions.accounts` carries the `icon`.** The account facet shows the icon of each account.
- **One `AsyncSection` holds the facets and the list.** Both read `byPeriod` and `facets`.
- **The categories fold at more than 6** (the mockup's limit plus one). Five rows and «Mostra tutte (1)» save
  no space.
- **«In arrivo» lists the soonest row first.** The fold shows what comes next.
- **The row button has no `aria-label`.** Its text is its name. `transactions.editRow` names the edit form.
- **The «Filtri» icon is inline SVG.** `@saldo/ui` has no filter icon; the SVG uses `iconDefaults`.
- **The date of the row editor is a ‹ day › stepper of its own.** `DayStepper` steps a day of the month, not
  a date.
- **The empty state links the import to `/profile/data`**, where the old quick add linked.
- **The delete toast shows after the server accepts the delete.** «Annulla» needs the delete to exist.
- **The ‹ › of the period pill keep the filters.** The client builds them from the neighbour ranges that the
  page passes.
- **`useRowWrites` takes the range of the period** (`range: DateRange`) in place of `period` and `def`, plus
  `minorDigits`, `close` and `flash`. It answers `applyEdit`, `saved` and `remove(row, updatedAt)`.
- **`useTransactionForm` also answers `update`, `tags` and `transfer`**, and takes `draft` and `optimistic`.
- **`TransactionForm` takes `t`, `onCancel` and `onSaved`** in place of the messages, `closeHref` and
  `afterSave`. It is the `?new` form only: the edit form lives in the row.
- **The key hints show from 760 px.** They hide on the phone only.
- **The save of `useTransactionForm` uses the promise of `mutateAsync`.** An optimistic save closes the
  row editor at once, and TanStack Query skips the callbacks of `mutate` after the component unmounts. The
  toast «Modifiche salvate», the refused draft and the refresh then did not happen.
- **The expense that closes a goal still ends on `/accounts`**, as the old `afterSave` did.
- **A day section is named «Oggi · 4 dic».** Two Mondays of a month have the same title.
- **Test 8 (no results) stays in `empty-states.spec.ts`.** That test already covers it; it now expects the
  row form in place of the dialog.
- **`SELECTION_PARAM` and `NEW_PARAM` move to `listParams.ts`**, and `panelState.ts` goes. `SearchField`,
  `formMessages` and `filterChoices().categories` go too: nothing reads them.
- **The «Elimina» block of `TransactionForm.module.css` goes.** The row editor deletes from its own foot.
- **The web no longer reads these keys:** `transactions.moreFilters`, `onlyExpenses`, `onlyIncome`,
  `onlyTransfers`, `quickAddBody`, `summaryLabel`, `tagsCount`, `transfersHidden`, `account`, `category`. A
  later plan deletes them, after it checks the mobile app.

**Changes after the review (2026-12-05):**

- **Every write of a row reads the promise of `mutateAsync`.** The delete and the restore did not: a second
  delete took the toast and the rollback of the first. `useWritesRefresh` counts the pending saves, deletes
  and restores for all three hooks.
- **A save drops the cached `transactions.form` of its row.** An untouched form follows a newer version of the
  row. A form with changes keeps them, so a refused draft is not lost when the refetch comes.
- **`?t=` of a row that the list does not draw opens the form in a dialog** (`RowLayer`). The links of Home,
  Conti, Statistiche and the palette add `?p=` (`rowHref`). A row after today opens «In arrivo».
- **`useListFilters` follows a URL that it did not write**: a link of the palette to the period on screen.
- **«Altri periodi» waits 300 ms after the last key** and keeps its last answer while the next one loads.
- **The focus goes to the next row** when a delete or an edit takes the open row out of the list.
- **The «Filtri» popover takes the focus when it opens.** Esc closes it from «Filtri» too.
- **The site's web screen draws the facet column**, and the keys that no app reads leave the catalogs.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22. Run a web test file with
`pnpm --filter web test <path>` (no `--`).

---

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/features/transactions/listView.ts` | Modify: each row carries `tx` and `updatedAt`. |
| `apps/web/src/features/transactions/facetOptions.ts` | Create: the accounts, tags and categories that the facets and the rows name. |
| `apps/web/src/server/trpc/routers/transactions.ts` | Modify: `facets`, `otherPeriods`, `form`. |
| `apps/web/src/server/trpc/routers/transactions.test.ts` | Modify: three tests. |
| `apps/web/src/features/transactions/useAddTransaction.ts` | Modify: the provisional row carries `tx` and `updatedAt`. |
| `apps/web/src/features/transactions/listModel.ts` | Create: rows + filters → what the island shows. Pure. |
| `apps/web/src/features/transactions/useListFilters.ts` | Create: the filters, the open row, and the URL. |
| `apps/web/src/features/transactions/useRowWrites.ts` | Create: edit, delete and restore, optimistic. |
| `apps/web/src/features/transactions/useTransactionForm.ts` | Create: the state and the checks of the form, out of `TransactionForm.tsx`. |
| `apps/web/src/i18n/transactionsMessages.ts` | Create: the catalog slice of the page. |
| `apps/web/app/(app)/transactions/page.tsx` | Rewrite: frame + prefetch. |
| `apps/web/app/(app)/transactions/TransactionsView.tsx` | Create: the island. |
| `apps/web/app/(app)/transactions/transactionsContext.ts` | Create. |
| `apps/web/app/(app)/transactions/Facets.tsx` | Create: the facet groups (column, popover and phone sheet). |
| `apps/web/app/(app)/transactions/TxList.tsx` | Create: summary line, tokens, «In arrivo», day groups. |
| `apps/web/app/(app)/transactions/TxRow.tsx` | Rewrite. |
| `apps/web/app/(app)/transactions/RowEditor.tsx` | Create: the edit form in the row, and in a sheet on the phone. |
| `apps/web/app/(app)/transactions/NoResults.tsx`, `EmptyList.tsx` | Create. |
| `apps/web/app/(app)/transactions/TransactionsAdd.tsx` | Create: the composer and the add sheet. |
| `apps/web/app/(app)/transactions/NewTransactionDialog.tsx` | Create: the full form for `?new`. |
| `apps/web/app/(app)/transactions/TransactionForm.tsx` | Modify: use `useTransactionForm`, write through tRPC. |
| `apps/web/app/(app)/transactions/transactions.module.css` | Rewrite. |
| `apps/web/app/(app)/transactions/{actions.ts,QuickAdd.tsx,UndoToast.tsx,DeleteTransaction.tsx,TransactionsPanels.tsx,saved.ts,deleting.ts}` | Delete when nothing imports them (Task 9). |
| `apps/web/e2e/transactions.spec.ts` and the specs that open `/transactions?t=` | Modify. |

---

### Task 1: The rows carry what the rules read

**Files:**
- Modify: `apps/web/src/features/transactions/listView.ts`, `apps/web/src/features/transactions/useAddTransaction.ts`

- [x] **Step 1: Add the two fields to `ListRowView`**

```ts
// apps/web/src/features/transactions/listView.ts — in `ListRowView`
  /**
   * The row as the rules of `@saldo/core` read it. The island of Transactions filters, counts and adds with
   * it, so a filter sends no request (tRPC spec §04). It has the fields of `LedgerTx` and no other.
   */
  tx: LedgerTx;
  /** The version of the row: the `expectedUpdatedAt` of a delete (§17.4.2). */
  updatedAt: string;
```

Import `LedgerTx` from `@saldo/core`. Add this function to the file and use it in `toDays`:

```ts
/** A `Transaction` has more than the rules read (the note, the sync stamps): send the ledger part only. */
function ledgerOf(tx: Transaction): LedgerTx {
  return {
    id: tx.id,
    kind: tx.kind,
    date: tx.date,
    amount: tx.amount,
    accountId: tx.accountId,
    toAccountId: tx.toAccountId,
    categoryId: tx.categoryId,
    tagIds: tx.tagIds,
    excludeFromTotals: tx.excludeFromTotals,
    recurrenceId: tx.recurrenceId,
    description: tx.description,
  };
}
```

```ts
// in `toDays`, in the object of each row
          tx: ledgerOf(tx),
          updatedAt: tx.updatedAt,
```

If `LedgerTx` has a field that this list does not have, add it. TypeScript tells you.

- [x] **Step 2: Give the provisional row of the composer the same fields**

`provisionalRow` in `useAddTransaction.ts` builds a `ListRowView` for an add that the server has not saved
yet. Add `tx` (from the values that the composer sends; the amount in minor units as the function already
calculates it) and `updatedAt: ''`. An empty `updatedAt` means «not saved»: Task 6 sends no
`expectedUpdatedAt` for it.

- [x] **Step 3: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter web test src/features/transactions`
Expected: no error; the tests pass. If a test compares a whole row with `toEqual`, add the two fields to its
expected value.

```bash
git commit -m "feat(web): the rows of byPeriod carry their ledger part" -- apps/web
```

---

### Task 2: Server — `facets`, `otherPeriods` and `form`

**Files:**
- Create: `apps/web/src/features/transactions/facetOptions.ts`
- Modify: `apps/web/src/server/trpc/routers/transactions.ts`, `apps/web/src/server/trpc/routers/transactions.test.ts`

- [x] **Step 1: Write the failing tests**

Add these tests to the `describe('transactions router')` block. They use the helpers of the file (`onboarded`,
`callerFor`, `expense`).

```ts
  it('the facets name the accounts, the tags and the categories of the user', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    const { tag } = await caller.transactions.createTag({ name: 'viaggio' });
    const options = await (await callerFor(session.bearer)).transactions.facets();
    expect(options.accounts.map((account) => account.id)).toEqual(['acc-main', 'acc-savings']);
    expect(options.tags).toEqual([{ id: tag.id, name: 'viaggio' }]);
    expect(options.categories.find((category) => category.id === 'seed-category-groceries')).toMatchObject({
      name: expect.any(String),
      icon: expect.any(String),
      parentId: null,
    });
  });

  it('the form of a row goes to its owner only', async () => {
    const a = await onboarded('Ada');
    const b = await onboarded('Bea');
    const asA = await callerFor(a.bearer);
    const saved = await asA.transactions.save({ ...expense, note: 'Scontrino' });
    const form = await (await callerFor(a.bearer)).transactions.form({ id: saved.id });
    expect(form).toMatchObject({ mode: 'edit', id: saved.id, note: 'Scontrino' });
    expect(form?.initial.description).toBe('Esselunga');
    expect(await (await callerFor(b.bearer)).transactions.form({ id: saved.id })).toBeNull();
  });

  it('otherPeriods finds the search in the periods that are not on screen', async () => {
    const session = await onboarded();
    const caller = await callerFor(session.bearer);
    // `expense` is dated 2026-09-28. Ask from a period that does not hold it.
    await caller.transactions.save(expense);
    const filters = {
      query: 'esselunga',
      accountId: null,
      categoryId: null,
      direction: 'all' as const,
      tagIds: [],
      onlyExcluded: false,
    };
    const fresh = await callerFor(session.bearer);
    const elsewhere = await fresh.transactions.otherPeriods({ period: '2026-06-15', filters });
    expect(elsewhere).toHaveLength(1);
    expect(elsewhere[0]?.rows.map((row) => row.title)).toEqual(['Esselunga']);
    // The period on screen is not «another period».
    expect(await fresh.transactions.otherPeriods({ period: '2026-09-28', filters })).toEqual([]);
  });
```

If `createTag` returns a different shape, or the seed has other account ids, read
`apps/web/src/server/write/fixtures.ts` and `tags.ts` and correct the expected values, not the intent.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/transactions.test.ts`
Expected: FAIL, `caller.transactions.facets is not a function` (and the same for `form`, `otherPeriods`).

- [x] **Step 3: Write `facetOptions`**

```ts
// apps/web/src/features/transactions/facetOptions.ts
import type { UserData } from '@saldo/core';
import { filterChoices } from './listView';

/**
 * What the facets and the rows of Transactions name (docs/redesign.md 3.2). It has no counts: the island
 * counts with `transactionFacets` of `@saldo/core`, on the rows that the other filters keep.
 */
export interface FacetOptions {
  /** Every account, archived ones too, in the order of the Accounts page. */
  accounts: { id: string; name: string; icon: string; archived: boolean }[];
  /** Every tag, the most used first. */
  tags: { id: string; name: string }[];
  /** Every category, archived ones too: a row of last year can have one. */
  categories: {
    id: string;
    name: string;
    icon: string;
    colorIndex: number;
    parentId: string | null;
  }[];
}

export function facetOptions(data: UserData): FacetOptions {
  const choices = filterChoices(data);
  const icons = new Map(data.accounts.map((account) => [account.id, account.icon]));
  return {
    accounts: choices.accounts.map((account) => ({
      ...account,
      icon: icons.get(account.id) ?? 'wallet',
    })),
    tags: choices.tags,
    categories: data.categories.map((category) => ({
      id: category.id,
      name: category.name,
      icon: category.icon,
      colorIndex: category.colorIndex,
      parentId: category.parentId,
    })),
  };
}
```

- [x] **Step 4: Add the three procedures**

```ts
// apps/web/src/server/trpc/routers/transactions.ts — new imports
import { EMPTY_FILTERS, MAX_SEARCH_QUERY } from '@saldo/core';
import { facetOptions } from '../../../features/transactions/facetOptions';
import { formView } from '../../../features/transactions/formView';
import { otherPeriodsView } from '../../../features/transactions/otherPeriodsView';

/** `TransactionFilters` as the island sends it. */
const filtersInput = z.object({
  query: z.string().max(MAX_SEARCH_QUERY),
  accountId: z.string().min(1).nullable(),
  categoryId: z.string().min(1).nullable(),
  direction: z.enum(['all', 'expense', 'income', 'transfer']),
  tagIds: z.array(z.string().min(1)).max(50),
  onlyExcluded: z.boolean(),
});

/** What a link can fill in a new form: `FormPrefill`. */
const prefillInput = z
  .object({
    from: z.string().max(200),
    to: z.string().max(200),
    description: z.string().max(120),
    closeGoal: z.string().max(200),
    amount: z.string().max(32),
  })
  .partial();
```

```ts
// in `transactionsRouter`
  /** The names that the facets and the rows show. The counts are the island's (`transactionFacets`). */
  facets: userProcedure.query(async ({ ctx }) =>
    facetOptions((await financeScope(ctx, undefined)).data),
  ),

  /** «No results»: the periods, not the one on screen, where the same filters match (W11). */
  otherPeriods: userProcedure
    .input(periodInput.extend({ filters: filtersInput }))
    .query(async ({ ctx, input }) => {
      const scope = await financeScope(ctx, input.period);
      return otherPeriodsView({
        data: scope.data,
        filters: input.filters,
        def: scope.def,
        exclude: scope.period.range,
        kindLabel: (kind) => scope.t(`kinds.${kind}`),
      });
    }),

  /**
   * The form of one row, or of a new one (`id: null`). Null when the row is not there: a deleted row, or the
   * id of another user's row.
   */
  form: userProcedure
    .input(z.object({ id: z.string().min(1).nullable(), prefill: prefillInput.optional() }))
    .query(async ({ ctx, input }) => {
      const scope = await financeScope(ctx, undefined);
      const view = formView({
        data: scope.data,
        today: scope.today,
        currency: scope.currency,
        mode: input.id === null ? 'new' : 'edit',
        id: input.id,
        ...(input.id === null && input.prefill !== undefined ? { prefill: input.prefill } : {}),
      });
      if (view === null) return null;
      const row = scope.data.transactions.find((tx) => tx.id === input.id);
      return { ...view, note: row?.note ?? '' };
    }),
```

If `prefill` does not fit `FormPrefill` because of `exactOptionalPropertyTypes`, build the object field by
field and leave out each `undefined` value. (Done: `prefillOf` in the router builds it so.) The account facet
shows the icon of the account, as the mockup does, so `FacetOptions.accounts` carries `icon`. If the search query has no `MAX_SEARCH_QUERY` export, use
`z.string().max(120)`.

- [x] **Step 5: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/transactions.test.ts`
Expected: PASS.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(web): tRPC reads for the facets, the row form and the other periods" -- apps/web
```

---

### Task 3: The list model and the filters

**Files:**
- Create: `apps/web/src/features/transactions/listModel.ts`, `apps/web/src/features/transactions/useListFilters.ts`,
  `apps/web/src/i18n/transactionsMessages.ts`

- [x] **Step 1: Write `listModel.ts`**

A pure function. It has no React and no tRPC import. The island calls it in `useMemo`.

```ts
// apps/web/src/features/transactions/listModel.ts — the contract
import type { ListTotals, LocalDate, TransactionFacets, TransactionFilters } from '@saldo/core';
import type { FacetOptions } from './facetOptions';
import type { DayView, ListRowView } from './listView';

export interface ListModel {
  /** The rows up to today that the filters keep, by day, newest day first. */
  days: DayView[];
  /** The rows after today that the filters keep: behind «In arrivo». */
  upcomingDays: DayView[];
  upcoming: { count: number; net: number };
  /** The summary line: the count, the expenses and the income of the rows up to today. */
  totals: ListTotals;
  facets: TransactionFacets;
  /** How many rows the filters keep, with the rows after today: «Mostra N voci» on the phone sheet. */
  count: number;
  /** True when the period has no row at all, before any filter: the empty state. */
  empty: boolean;
}

export function listModel(input: {
  /** `days` and `upcomingDays` of `transactions.byPeriod`. */
  days: readonly DayView[];
  upcomingDays: readonly DayView[];
  filters: TransactionFilters;
  options: FacetOptions;
  today: LocalDate;
}): ListModel;
```

Rules:

1. Build one `FilterLookup` from `options` (account name, category name, category parent).
2. Flatten the rows of `days` and `upcomingDays`. Keep the order.
3. `filterTransactions(rows.map((row) => row.tx), filters, lookup)` gives the ids to keep.
4. `splitUpcoming` and `groupByDay` on the kept `tx` give the groups. Map each `tx` back to its `ListRowView`
   by id. The day `net` is `dayNet(group.items)`, the day `expenseTotal` is the group's.
5. `totals` is `totalsOf(settled)`. `upcoming` is the count and `upcomingNet` of `splitUpcoming`.
6. `facets` is `transactionFacets({ txs: all the tx, filters, lookup, today, accountIds, tagIds })`, with the
   ids of `options.accounts` and `options.tags` in their order.
7. With an account filter, a transfer row gets its sign from that account: use `signedAmount(tx,
   filters.accountId)` and set `amount` as `transactionRow` does for a transfer with a viewpoint. Read
   `packages/core/src/views/transactionRow.ts` and do not write a second sign rule.

Do not write a unit test for this file: the rules it calls have their tests in `@saldo/core`, and Playwright
covers the result (Task 8). The file also exports `lookupOf(options)`, the `FilterLookup` of step 1: the
row form and the optimistic writes use it too.

- [x] **Step 2: Write `useListFilters.ts`**

```ts
// apps/web/src/features/transactions/useListFilters.ts — the contract
export interface ListFiltersState {
  filters: TransactionFilters;
  /** Merges a change into the filters and writes the URL. */
  set: (patch: Partial<TransactionFilters>) => void;
  /** «Azzera»: `EMPTY_FILTERS`. */
  reset: () => void;
  /** The row with its edit form open, or null. */
  openId: string | null;
  open: (id: string | null) => void;
}

export function useListFilters(initial: {
  filters: TransactionFilters;
  openId: string | null;
}): ListFiltersState;
```

- The first state comes from the server (`filtersFromSearch(frame.params)` and `params.t`). Do not read
  `window.location` during render: the first client render must equal the server render.
- Each change writes the URL with `window.history.replaceState(null, '', href)`. Build the query with
  `searchFromFilters` of `listParams.ts`, keep the `p` parameter of the period, and set or remove `t`.
  Do not call `router.push` or `router.replace`: they ask the server for the page again.
- Keep the search text in the state at each key. Write it to the URL after 250 ms without a key.

Remove `toggleHref` and its test from `listParams.ts` when nothing imports it (Task 9).

- [x] **Step 3: Write `transactionsMessages.ts`**

Copy the pattern of `apps/web/src/i18n/homeMessages.ts`: a function that takes a catalog and returns the
slice that the island needs (`transactions`, `txForm`, `kinds`, `common`, the `web.form` errors, the
composer strings that `HomeAdd` uses). The island builds its translator with `makeTranslator`.

- [x] **Step 4: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`

```bash
git commit -m "feat(web): the list model and the filters of Transactions" -- apps/web
```

---

### Task 4: The page, the island and the list

**Files:**
- Rewrite: `apps/web/app/(app)/transactions/page.tsx`, `TxRow.tsx`, `transactions.module.css`
- Create: `TransactionsView.tsx`, `transactionsContext.ts`, `Facets.tsx`, `TxList.tsx`, `NoResults.tsx`,
  `EmptyList.tsx`, `TransactionsAdd.tsx`

- [x] **Step 1: Rewrite `page.tsx`**

Follow `home/page.tsx`. The page:

1. calls `readFrame(searchParams)`;
2. starts `prefetch(trpc.transactions.byPeriod.queryOptions({ period: period.range.start }))`,
   `prefetch(trpc.transactions.facets.queryOptions())` and `prefetch(trpc.transactions.composer.queryOptions())`;
3. when the URL has `t`, starts `prefetch(trpc.transactions.form.queryOptions({ id }))`;
4. renders `<HydrateClient><TransactionsView key={period.range.start} … /></HydrateClient>` with the period,
   the period label, the ‹ › steps and their neighbour start dates, `today`, `def`, `currency`, `locale`,
   `minorDigits`, the messages, `initialFilters={filtersFromSearch(frame.params)}`,
   `initialOpenId={frame.params.t ?? null}`, and the `?new` prefill (`from`, `to`, `description`,
   `closeGoal`, `amount`) or null.

Keep `export const runtime = 'nodejs'` and `export const dynamic = 'force-dynamic'`. Delete
`loading.tsx` if the skeletons of the island cover the first load; if not, make it draw the frame of the new
layout.

- [x] **Step 2: Write `TransactionsView` and its context**

`TransactionsView` is the only `'use client'` entry. It owns:

- `useListFilters(initial)`;
- the two queries, each inside `AsyncSection` with a skeleton of the real shape:
  `useSuspenseQuery(trpc.transactions.byPeriod.queryOptions(input))` and
  `useSuspenseQuery(trpc.transactions.facets.queryOptions())`;
- `listModel(…)` in `useMemo`;
- the composer state (`open`/`onOpenChange`, as `HomeView` does) and the phone sheet state;
- `PageTitleBar` with the title, `PeriodPill` (with the intent prefetch of `byPeriod` for the two
  neighbours, as `HomeView` does) and `SaveStatus`;
- the keyboard (Task 7).

`transactionsContext.ts` gives the islands what `homeContext.ts` gives on Home: `t`, `locale`, `currency`,
`minorDigits`, `today`, `def`, the period, `input`, `money`, `dayTitle`, `rangeLabel`, plus `filters`,
`set`, `reset`, `openId`, `open`, the `ListModel` and the `FacetOptions`.

The layout at each width:

| Width | Layout |
| --- | --- |
| 1024 px and more | Facet column (220 px at 1024, as the mockup grows it) on the left, always open; the list box on the right. |
| 760–1023 px | No column. A «Filtri» button beside the search opens the facets in a popover. |
| Below 760 px | Title and period pill; search and «Filtri» button (a badge with the count of active filters); the token row; the list. «Filtri» opens a bottom sheet with the facets and the foot «Mostra N voci». |

Use one `Facets` component for the three places. Use CSS for the column / popover switch where you can; the
phone sheet can use the `PHONE_QUERY` of `HomeView`.

- [x] **Step 3: Write `Facets.tsx`**

Groups, top to bottom (mockup `facetsHTML`, line 1084):

1. **Search** (`SearchField` of `src/ui`, or its input): `transactions.searchPlaceholder`. In the column
   only; on the phone the search is over the list.
2. **«Tipo»**: a radio group «Tutte / Uscite / Entrate / Trasferimenti», each with `facets.kinds[…]`.
3. **«Categorie»**: the first 5 entries of `facets.categories` (the order of core: the largest amount first),
   each with its name, its amount and a bar in proportion to the largest. «Mostra tutte (N)» opens the others,
   «Mostra meno» closes them. The chosen category always shows, also when it is not in the first 5 and also
   when its count is 0. A click on the chosen category clears it.
4. **«Conti»**: one row for each account of `facets.accounts` with its count. An account with 0 is disabled,
   unless it is the chosen one. An archived account shows only when it has rows.
5. **«Tag»**: checkboxes with counts. A tag with 0 is disabled unless it is checked. Hide the group when the
   user has no tags.
6. **«Solo escluse»**: `Switch` with the line `transactions.excludedCount`. Disabled when the count is 0 and
   the switch is off.

Every control is a real `button`, `input type="radio"` or `input type="checkbox"` with a visible focus ring.
A count is `tabular-nums`. Give each control a `data-testid`: `facet-kind-<kind>`, `facet-category-<id>`,
`facet-account-<id>`, `facet-tag-<id>`, `facet-excluded`, `facet-show-all`.

- [x] **Step 4: Write `TxList.tsx` and `TxRow.tsx`**

`TxList`, top to bottom (mockup `listBody` 1048, `view` 1025):

1. The add bar and the composer (`TransactionsAdd`, Step 6). Not in a closed period.
2. The summary line: `transactions.filteredTotalMixed` when `totals.income > 0`, else
   `transactions.filteredTotal`. Then one token for each active filter, with a remove button
   (`aria-label` from `transactions.removeFilter`), and «Azzera» when a filter is active.
3. «In arrivo»: a disclosure with `transactions.upcomingCount` and the signed net. Closed at first. Open, it
   shows `upcomingDays`.
4. One group for each day: the day title (`dayTitle`) and the signed `net` on the right, then the rows.
5. When `days` is empty and `upcomingDays` is not: `transactions.nothingSoFar` under the fold.

`TxRow` (mockup `rowBtn` 1035): a `button` with the icon box (the ↻ badge for `recurring`), the title with
the search text marked (`<mark>`; match with `normalizeText` of core so accents do not matter), the subtitle,
`#tag` for each of `tagNames`, «· esclusa» (`transactions.excludedMark`) when `tx.excludeFromTotals`, and
`AmountText`. A click calls `open(row.id)`. The open row draws `RowEditor` in place of the button (Task 5).
Give the row `data-testid="tx-row-<id>"` and keep the `data-select-id` attribute.

- [x] **Step 5: Write `NoResults.tsx` and `EmptyList.tsx`**

- **No results** (`model.empty` is false, and `days` and `upcomingDays` are empty): `transactions.noResultsIn`
  with the period label, `transactions.noResultsBody`, and «Azzera filtri». When `filters.query` is not empty,
  call `useQuery(trpc.transactions.otherPeriods.queryOptions({ period, filters }))` and show
  `transactions.otherPeriods` with up to three periods: the period label as a link to that period with the
  same filters, the count, and up to three rows. Each row is a link to `/transactions?p=…&t=<id>`.
- **Empty** (`model.empty`): `EmptyState` with `transactions.empty`, `transactions.emptyBody`, the button
  `transactions.quickAddTitle` (it opens the composer; on the phone, the add sheet), and
  `transactions.importCsvPrompt` with the link `transactions.importCsv` to the import page that the page of
  today links. In the empty state, do not show the facets, the summary line or the search.

- [x] **Step 6: Write `TransactionsAdd.tsx`**

The composer of this page is the composer of Home: the same `Composer`, `AddSheet` and `useAddTransaction`.
Do not copy `HomeAdd.tsx`. Move its body to a shared component, for example
`apps/web/src/features/transactions/AddIsland.tsx`, that takes the frame values as props. Make `HomeAdd` and
`TransactionsAdd` two thin wrappers. The date preset of this page is `today` when the period is the current
one, else the last day of the period.

- [x] **Step 7: Check in the browser, then commit**

Start the app as `docs/self-hosting.md` or the memory of the machine says (a Postgres, `pnpm --filter web
dev`). With seeded data, check at 1440, 1024, 834 and 390 px, in the light and the dark theme: the facets
count, the tokens clear, the fold opens, the empty and the no-results states draw, the console has no error.

```bash
git commit -m "feat(web): the redesign v2 Transactions list with facets" -- apps/web
```

---

### Task 5: The edit form in the row

**Files:**
- Create: `apps/web/src/features/transactions/useTransactionForm.ts`, `apps/web/app/(app)/transactions/RowEditor.tsx`,
  `NewTransactionDialog.tsx`
- Modify: `apps/web/app/(app)/transactions/TransactionForm.tsx`

- [x] **Step 1: Move the state of the form to `useTransactionForm`**

`TransactionForm.tsx` holds the values, the checks (`missingForSave`), the amount buffer, the tag creation
and the save in one component. Move that logic, unchanged, to a hook:

```ts
// apps/web/src/features/transactions/useTransactionForm.ts — the contract
export function useTransactionForm(input: {
  view: FormView & { note: string };
  /** Called with the saved id after the server accepts the write. */
  onSaved: (id: string) => void;
  /** The sentence for a refused write, by its reason. */
  failed: (reason: string | null) => string;
}): {
  values: TransactionFormValues;
  note: string;
  set: (patch: Partial<TransactionFormValues>) => void;
  setNote: (note: string) => void;
  /** True when a value differs from `view.initial`: «Modifiche non salvate». */
  dirty: boolean;
  /** The first missing field after a save attempt, or null. */
  missing: MissingField | null;
  saving: boolean;
  error: string | null;
  save: () => void;
  createTag: (name: string) => Promise<string | null>;
};
```

The save calls `trpc.transactions.save` and sends `note` and `expectedUpdatedAt: view.updatedAt ?? undefined`.
`createTag` calls `trpc.transactions.createTag`. After a save, call `useFinanceInvalidation()`.
`TransactionForm.tsx` keeps its look and uses the hook. It no longer imports `./actions`.

- [x] **Step 2: Write `RowEditor.tsx`**

The edit form of a row (mockup `editForm`, line 1129). It reads
`useSuspenseQuery(trpc.transactions.form.queryOptions({ id }))` inside an `AsyncSection` whose skeleton has
the height of the form. When the answer is null, close the editor and show the toast `web.form.error_notFound`.

The head: the title `txForm.editTitle`, «Modifiche non salvate» (`transactions.unsaved`) when `dirty`, and a
close button (`common.close`, or the key that the dialogs use).

Fields, in order. Use the pieces of `apps/web/src/ui/form/` (`Field`, `CategoryGrid`, `ChipGroup`,
`DayStepper`, `SwitchRow`) and `AmountField`:

1. Kind: `Segmented` «Uscita / Entrata». A transfer has no segment: it stays a transfer.
2. Amount.
3. Description: the label is `txForm.descriptionExpense`, `txForm.descriptionIncome`, or
   `txForm.description` for a transfer.
4. Category grid, for an expense or an income (`accountsFor` and the category lists of `FormView` say what to
   offer). A transfer shows «Da» and «A» account chips in place of the category and the account.
5. Account chips.
6. Date: `DayStepper` with ‹ › (`transactions.dayBefore`, `transactions.dayAfter`).
7. Tags: chips, with `txForm.createTag`.
8. Note.
9. «Escludi dai totali»: `SwitchRow`.
10. For a recurring row, the line `transactions.recurringNote`.

The foot: «Elimina» on the left; the sentence of a missing field (`txForm.missing_*`) in the middle, in the
`over` colour, with `role="alert"`; «Salva» with the hint ⌘↵ on the right. «Salva» is `aria-disabled` until
`dirty`. The field that misses takes the focus. After a save, the row shows the highlight that a new row of
the composer shows.

Below 760 px the editor opens in a bottom sheet with the same fields (the sheet of `AddSheet` shows how the
project draws one). Use one `RowEditor` body for both.

Focus: when the editor opens, the amount takes the focus. When it closes, the row button takes the focus
back.

- [x] **Step 3: Write `NewTransactionDialog.tsx`**

`?new` in the URL opens the full form in the dialog, as today. The island reads
`trpc.transactions.form.queryOptions({ id: null, prefill })` and renders `TransactionForm` in the `Panel` of
`src/ui`. Closing the dialog removes `new` and the prefill parameters from the URL with `replaceState`. After
a save the dialog closes and the list shows the new row (the invalidation of Step 1 does that).

`NEW_TRANSACTION_HREF`, `goalLinks.ts` and `e2e/support/ledger.ts` use `/transactions?new`. They must
continue to work without a change.

- [x] **Step 4: Typecheck and commit**

```bash
git commit -m "feat(web): edit a transaction inside its row" -- apps/web
```

---

### Task 6: Optimistic edit, delete and «Annulla»

**Files:**
- Create: `apps/web/src/features/transactions/useRowWrites.ts`
- Modify: `RowEditor.tsx`, `apps/web/src/features/transactions/useTransactionForm.ts`

Read tRPC spec §05 and `useAddTransaction.ts` first. The same rules apply: cancel the list query, keep what
you need to go back, change the cache, and call `useFinanceInvalidation()` when the last write settles. A
refusal takes back only its own change.

- [x] **Step 1: Write `useRowWrites`**

```ts
// apps/web/src/features/transactions/useRowWrites.ts — the contract
export function useRowWrites(input: {
  /** The start date of the period on screen. */
  period: LocalDate;
  def: PeriodDef;
  today: LocalDate;
  options: FacetOptions;
  kindLabel: (kind: TransactionKind) => string;
  strings: {
    saved: string;
    deleted: (name: string) => string;
    deletedOccurrence: string;
    undo: string;
    failed: (reason: string | null) => string;
  };
}): {
  /** Puts the edited row in the cached list at once. The form calls it from `onMutate` of its save. */
  applyEdit: (row: ListRowView, next: TransactionInput) => () => void;
  /** Takes the row out at once, deletes it, and shows the toast with «Annulla». */
  remove: (row: ListRowView) => void;
};
```

- **Edit.** `applyEdit` returns the function that puts the old row back. It builds the new `ListRowView`
  with `transactionRow` of core and a `TransactionRowDeps` made from `options` (the same subtitle rule as
  `listView`: «Category · Account»). When the new date is not in the period on screen, the row leaves the
  list. When the date moves across today, the row moves between `days` and `upcomingDays`. The editor closes
  at once. On success: the toast `transactions.changesSaved`. On a refusal: put the old row back, open the
  editor again with the typed values, and show the reason (`conflict` has its own sentence).
- **Delete.** Take the row out of the cache, close its editor, call `transactions.delete` with
  `expectedUpdatedAt: row.updatedAt` (leave it out when it is empty). Show the toast for `UNDO_TOAST_MS`:
  `transactions.deleted` with the title, or `transactions.deletedOccurrence` for a recurring row. «Annulla»
  calls `transactions.restore` and then the invalidation. On a refused delete, put the row back and show the
  reason. On a refused restore, show the reason.
- A row whose id starts with `PENDING_PREFIX` is not saved yet: it does not open and it has no delete.

- [x] **Step 2: Check the three paths in the browser**

1. Edit the amount and save: the row and the day net change at once, and the facets follow.
2. Delete, then «Annulla»: the row comes back in its place.
3. Open a row, change it in a second tab, save in the first: the conflict sentence shows and the typed
   values stay.

- [x] **Step 3: Commit**

```bash
git commit -m "feat(web): optimistic edit and delete with undo in Transactions" -- apps/web
```

---

### Task 7: The keyboard

**Files:**
- Modify: `TransactionsView.tsx`, `TxList.tsx`; `apps/web/src/ui/ListKeys.tsx` (or a new hook beside the island)

| Key | Effect |
| --- | --- |
| ↓ or `J`, ↑ or `K` | Move the focus to the next or the previous row on screen. Without a focused row, ↓ takes the first and ↑ the last. |
| `↵` | Open the edit form of the focused row. |
| `N` | Open the composer (the add sheet below 760 px). Not in a closed period. |
| `/` | Put the focus in the search field. |
| `⌘↵` or `Ctrl ↵` | Save the open edit form, from any field of it. |
| `Esc` | Close the open edit form and give the focus back to its row. In the search field, leave the field. |
| `↵` in the search field | Leave the field and put the focus on the first row. |

- Use `ignoresShortcut` of `src/ui/isEditable.ts`: a letter typed in a field is text, not a shortcut.
- `ListKeys` already walks the rows with the arrows. Extend it with `J` and `K`, or replace it; do not keep
  two listeners for the same keys.
- The top bar already has an `N` shortcut (`src/ui/Shortcuts.tsx`, and see how `HomeView` takes it for the
  composer). Use the same way: one `N`, one effect.
- Show the hints under the list on a wide screen: `transactions.keysMove`, `keysOpen`, `keysNew`,
  `keysSearch`, with `kbd` elements. Do not show them below 760 px.
- Each row that can take the focus has a visible focus ring.

- [x] **Step 1: Implement the table above**
- [x] **Step 2: Commit**

```bash
git commit -m "feat(web): the keyboard of Transactions" -- apps/web
```

---

### Task 8: Playwright

**Files:**
- Modify: `apps/web/e2e/transactions.spec.ts`, `apps/web/e2e/empty-states.spec.ts`, and each spec that opens
  `/transactions?t=` or reads the old summary cells (`home-stats.spec.ts`, `accounts-goals.spec.ts`,
  `command-palette.spec.ts`: search them)

Rewrite `transactions.spec.ts` for the new page. Keep the helpers and the seeded data of the file. Wait for
a row or a facet before you press a key: the page hydrates after the first paint, and a key pressed before
that is lost. The tests:

1. **A closed period groups its rows by day**, newest first, with the signed net of each day and the summary
   line (keep the assertions of the test of today that still apply).
2. **«In arrivo» folds the rows after today** and opens on a click.
3. **A facet narrows the list and the other facets follow.** Choose a category: the list shows only its rows,
   the summary line changes, the count beside each account changes, and the count beside the chosen category
   does not. A token shows; its remove button brings the full list back. «Azzera» clears several filters.
   The URL carries the filter, and a reload keeps it.
4. **The search marks the text in the title**, and `/` puts the focus in the field.
5. **A row opens its edit form in place.** Change the amount, press `Control+Enter` (or `Meta+Enter`): the row
   shows the new amount, the toast says «Modifiche salvate», and Home shows the change.
6. **Delete and «Annulla».** Delete from the edit form: the row leaves, the toast shows, «Annulla» brings the
   row back.
7. **A conflict.** Keep the test of today («saving a transaction that moved since it was opened shows the
   conflict») with the row form.
8. **No results.** Search a text that only another period has: the page says «Nessun risultato in …» and
   lists that period; the link opens it with the search kept.
9. **The keyboard.** ↓ ↓ ↑ move the focus, `J` and `K` do the same, `↵` opens the form, `Escape` closes it and
   the row has the focus again, `N` opens the composer.
10. **The phone (390 px).** «Filtri» opens the sheet, a facet changes «Mostra N voci», the sheet closes on the
    list; a row opens its form in a sheet.
11. **`/transactions?new`** still opens the full form, and saving it adds the row (the helper of
    `e2e/support/ledger.ts`).

In `empty-states.spec.ts`, update the test of the empty Transactions: the title, the button that opens the
composer, and the CSV link.

- [x] **Step 1: Write the tests**
- [x] **Step 2: Run them**

Run: `rtk proxy pnpm --filter web e2e transactions.spec.ts empty-states.spec.ts` and then the whole suite:
`rtk proxy pnpm --filter web e2e`
Expected: PASS. The Statistics test «Ripartizione and Tag add up…» in `home-stats.spec.ts` can fail on some
dates on `main` too; if it does, name it in your report and do not change it.

- [x] **Step 3: Commit**

```bash
git commit -m "test(web): the redesign v2 Transactions end to end" -- apps/web
```

---

### Task 9: Remove the server-rendered Transactions

- [x] **Step 1: Delete what nothing imports**

Candidates: `app/(app)/transactions/actions.ts`, `QuickAdd.tsx`, `UndoToast.tsx`, `DeleteTransaction.tsx`,
`TransactionsPanels.tsx`, `saved.ts`, `deleting.ts`; `src/features/transactions/panelState.ts` and its test;
`detailView.ts`; `toggleHref` and `filterChoices().categories`; `src/ui/ListKeys.tsx`; the CSS classes of the
old page. For each one, search the whole of `apps/web` (the MCP tools and other pages can still use it).
Delete a file only when the search finds no import. `PanelSwitch`, `NavPending`, `readPage` and
`refreshAfterWrite` stay: other pages use them (docs/redesign.md 1.6).

Delete an i18n key only in a later plan: `packages/*` is not yours in this plan. List the keys that the web
no longer reads in your report.

- [x] **Step 2: Gates**

```bash
rtk proxy pnpm lint
fnm exec --using=22.23.3 rtk proxy pnpm typecheck
rtk proxy pnpm --filter web test
rtk proxy pnpm --filter web e2e
```

Expected: no `lint/…` line and no `× Some errors were emitted`; no TypeScript error; every test passes. The
mobile app changes in the same checkout (plan 3.2c): a failure in `apps/mobile` is not yours, name it and
continue.

- [x] **Step 3: Commit and report**

```bash
git commit -m "chore(web): remove the server-rendered Transactions" -- apps/web docs/superpowers/plans/2026-12-04-redesign-3-2b-transactions-web.md
```

Tick the steps of this plan. Report: the commits, the output of each gate, what you checked in the browser and
at which widths, each place where you did not follow this plan and why, the i18n keys that the web no longer
reads, and each decision that the user must confirm.
