# Redesign v2 — 3.2c Transactions on the phone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Transactions tab of the phone the redesign v2 layout (`docs/redesign.md` 3.2): the search,
one «Filtri» sheet with the facets of the web, the list by day with the signed net, the edit sheet on a tap,
and the four states.

**Architecture:** The screen already reads the rows of the period from SQLite and filters them with
`filterTransactions`. This plan keeps that. It replaces the chip row and the two filter sheets with one
`FilterSheet` that counts with `transactionFacets` of `@saldo/core` (plan 3.2a), and it changes what a tap and
a delete do. No rule is written in the app.

**Tech Stack:** Expo, expo-router, Reanimated, `@saldo/core`, `@saldo/i18n`, `@saldo/ui` tokens, Jest, Maestro,
Astro for the site screen.

**Branch:** `redesign/3-2-transactions`. Plan 3.2a must be done first. Do not push.

**Runs in parallel with plan 3.2b (web), in the same checkout.** Change files in `apps/mobile/` and
`apps/site/` only. Do not change `packages/*`: if a rule or a string is missing, stop and report it. Commit
with a pathspec: `git commit -m "…" -- apps/mobile apps/site
docs/superpowers/plans/2026-12-04-redesign-3-2c-transactions-expo.md`. Never use `git add -A` or
`git commit -a`.

---

## Read first

1. `apps/mobile/app/(tabs)/transactions.tsx`: the screen of today. You change it in place.
2. The Home of 3.1c is the model of a redesign v2 screen on the phone: `apps/mobile/app/(tabs)/index.tsx`,
   `apps/mobile/src/features/home/DayFeed.tsx` (day groups with the signed net, `useDayNames`),
   `apps/mobile/src/components/Sheet.tsx`, `Button.tsx` (`SmallButton`), `Toggle.tsx`, `Chip.tsx`.
3. `packages/core/src/facets.ts` and `filters.ts`.
4. The mockup, if `docs/design/redesign-v2/transazioni.html` is on your machine: the phone frame of the
   `Confirmed` variant. JS `phonePage` (line 1186) and `facetSheet` (line 1200); CSS 317–630.
5. The `animate-expo` skill, for the sheet, the press feedback and the rows that enter and leave.

## Decisions made while writing this plan

- **A tap on a row opens the edit sheet** (`/transaction/edit/[id]`, already a modal). The detail screen
  `/transaction/[id]` stays for the screens that link to it (account, category, tag, goal, recurrence, Home):
  their features change them later.
- **A delete has no confirm window.** The row leaves at once and the toast offers «Annulla», as today after the
  confirm. The guard for a row of a closed goal stays.
- **The swipe actions of a row stay** (edit, delete): the mockup does not show them, and they cost nothing.
- **The «Ricorrenti» card stays** over the list (decision of 2026-09-18).
- **The line «N transfers hidden» goes away.** The facet «Tipo» shows the count of each kind.
- **The tag filter matches any of the chosen tags**, as today (plan 3.2a).
- **The links into the tab continue to work**: the route params `accountId`, `direction` and `onlyExcluded`
  still set the filters.

### Changes made during the implementation

- `FilterSheet` also gets `accounts`, `categories` and `tags` as props. The screen already reads them, so the
  sheet does not start three more live queries.
- «Mostra tutte» shows only when there are more than 6 categories, as in the mockup (`LIM + 1`). With 6 or
  fewer, all show.
- `@saldo/ui` has no `filter` icon, so the «Filtri» button has no icon. The search has no ✕ button of its own:
  no string names it. It uses the system ✕ of iOS (`clearButtonMode`).
- The shared day group is `DaySection` in `apps/mobile/src/features/transactions/DaySection.tsx`. `useDayNames`
  moved there too. Its prop `hideable` is `false` on the tab: the tab has no eye, so its day net stays readable.
- The edit form deletes at once, with «Annulla», when the row has no attachments. A row with attachments still
  shows the confirm window and has no undo: its files leave the device at once (§10).
- `Toggle` gets a `disabled` prop for «Solo escluse».
- No simulator was booted, so nobody checked the screen on a device and the Maestro flows did not run.
  Only `transfer-and-settlement.yaml` (the facet check) and a comment of `edit-recurring-following.yaml`
  changed: the other flows do not touch the chips, the confirm window or a tap on a row of the tab.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22
(`eval "$(fnm env)" && fnm use 22`). The package name of the app is `mobile`.

---

## File structure

| Path | Change |
| --- | --- |
| `apps/mobile/src/features/transactions/FilterSheet.tsx` | Create: the facets in a sheet. |
| `apps/mobile/src/features/transactions/FilterTokens.tsx` | Create: the row of active filters. |
| `apps/mobile/src/features/transactions/OtherPeriods.tsx` | Create: «No results» — the periods where the search matches. |
| `apps/mobile/app/(tabs)/transactions.tsx` | Modify: header, search + «Filtri», tokens, summary line, day groups, tap, delete, states. |
| `apps/mobile/src/features/home/DayFeed.tsx` | Modify only to share the day group with the tab (see Task 2). |
| `apps/mobile/src/features/transactions/AccountFilterSheet.tsx`, `TagFilterSheet.tsx` | Delete when nothing imports them. |
| `apps/mobile/maestro/*.yaml` | Modify the flows that use the chips, the confirm window or a tap on a row of the tab. |
| `apps/site/src/components/phone/screens/Transactions.astro` | Modify: the screen that the site shows (AGENTS.md). |

---

### Task 1: The «Filtri» sheet

**Files:**
- Create: `apps/mobile/src/features/transactions/FilterSheet.tsx`, `FilterTokens.tsx`

- [x] **Step 1: Write `FilterSheet`**

```ts
// apps/mobile/src/features/transactions/FilterSheet.tsx — the contract
export interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
  filters: TransactionFilters;
  onChange: (filters: TransactionFilters) => void;
  /** `transactionFacets` on the rows of the period, with `filters`. */
  facets: TransactionFacets;
  /** How many rows the filters keep: «Mostra N voci». */
  count: number;
  currency: CurrencyCode;
}
```

The sheet uses `Sheet` and scrolls when it is taller than the screen. A change applies at once: the list
behind the sheet follows. Groups, top to bottom:

1. **«Tipo»** (`transactions.facetKind`): four rows that act as radio buttons, «Tutte / Uscite / Entrate /
   Trasferimenti» (`transactions.kindAll`, `kindExpenses`, `kindIncome`, `kindTransfers`), each with
   `facets.kinds[…]` on the right.
2. **«Categorie»** (`transactions.facetCategories`): the first 5 entries of `facets.categories`, each with its
   icon box, its name, its amount (`formatMoney`) and a bar in proportion to the largest amount.
   `transactions.showAll` opens the others, `transactions.showLess` closes them. The chosen category always
   shows, also outside the first 5 and also with a count of 0. A tap on the chosen category clears it.
   `transactions.facetNoCategories` when the list is empty.
3. **«Conti»** (`transactions.facetAccounts`): one row for each entry of `facets.accounts`, with its count. A
   row with 0 is disabled unless it is the chosen one. Hide an archived account that has no rows.
4. **«Tag»** (`transactions.tags`): rows that act as checkboxes, with counts. A row with 0 is disabled unless
   it is checked. Hide the group when the user has no tags.
5. **«Solo escluse»** (`transactions.onlyExcluded`): `Toggle`, with the line `transactions.excludedCount`
   under it. Disabled when the count is 0 and the toggle is off.

The foot stays in view: «Azzera» (`transactions.reset`, a `SmallButton`, disabled without an active filter)
and the primary button `transactions.showItems` with `count`, which closes the sheet.

- The names come from `useAccountsQuery`, `useCategoriesQuery` and `useTags`, as the screen reads them.
- Give each row its accessibility role (`radio`, `checkbox`, `switch`) and its state. A count is tabular.
- Test ids: `filter-kind-<kind>`, `filter-category-<id>`, `filter-show-all`, `filter-account-<id>`,
  `filter-tag-<id>`, `filter-excluded`, `filter-reset`, `filter-apply`.
- Use `@saldo/ui` tokens for every colour, radius and font size. Use `theme.categoryColor` for a bar.

- [x] **Step 2: Write `FilterTokens`**

A horizontal row of the active filters, one token for each: the kind, the category, the account, each tag,
«Solo escluse». A token has the name and a remove button (`accessibilityLabel` from
`transactions.removeFilter`). The last item is «Azzera». The row draws nothing without an active filter. The
search text is not a token: the field shows it. Test ids: `transactions-token-<kind|category|account|tag-<id>|excluded>`,
`transactions-reset`.

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`

```bash
git commit -m "feat(mobile): the filter sheet of Transactions with facets" -- apps/mobile
```

---

### Task 2: The screen

**Files:**
- Modify: `apps/mobile/app/(tabs)/transactions.tsx`, `apps/mobile/src/features/home/DayFeed.tsx`
- Create: `apps/mobile/src/features/transactions/OtherPeriods.tsx`

- [x] **Step 1: The pinned header**

Top to bottom, pinned as today (`stickyHeaderIndices={[0]}`):

1. `PeriodHeader` (the title and the period pill), unchanged.
2. One row: the search `TextField` (`transactions.searchPlaceholder`, `testID="transactions-search"`) and the
   «Filtri» button (`transactions.filters`, `testID="transactions-filters"`). The button shows a badge with
   the number of active filters, the search text not counted, and its `accessibilityLabel` is
   `transactions.filtersCount` when the number is not 0.
3. `FilterTokens`.
4. The summary line: `transactions.filteredTotalMixed` when the income is not 0, else
   `transactions.filteredTotal`, from `totalsOf(settled)`. It shows with and without filters.

Remove the chip row, the two old sheets and the line `transactions.transfersHidden`.

- [x] **Step 2: The facets**

```ts
const facets = useMemo(
  () =>
    transactionFacets({
      txs: rows,
      filters,
      lookup,
      today,
      accountIds: accounts.map((account) => account.id),
      tagIds: tags.map((tag) => tag.id),
    }),
  [rows, filters, lookup, today, accounts, tags],
);
```

`accounts` and `tags` are in the order that the old sheets used. Give `FilterSheet` `count={filtered.length}`.

- [x] **Step 3: The day groups**

A day group shows the day name on the left («Oggi», «Ieri», or the weekday and the date: `useDayNames` of
`DayFeed.tsx`) and the signed net on the right (`dayNet(group.items)` of core, in place of `expenseTotal`).
Home already draws this group. Do not copy it: move the day group of `DayFeed.tsx` to a shared component in
`apps/mobile/src/features/transactions/` and use it in both screens. Home must look and behave as before, and
its test ids must not change.

A row shows, as today, the title, the subtitle, the icon with the ↻ badge, and the amount. Add the tags as
`#tag` after the subtitle, and «· esclusa» (`transactions.excludedMark`) for a row out of the totals. The
subtitle no longer changes when a tag filter is on. Give each row `testID="transactions-row-<id>"`.

- [x] **Step 4: Tap and delete**

- A tap on a row pushes `/transaction/edit/[id]`. The swipe action «Modifica» does the same.
- The swipe action «Elimina» deletes at once: no `ConfirmDialog`. Keep the guard of today
  (`touchesClosedGoal` → the toast `goals.closedLocked`). The toast says `transactions.deleted` with the
  title, or `transactions.deletedOccurrence` for a row with a `recurrenceId`, and its action `common.undo`
  calls `repos.transactions.restore(id)`.
- Make sure that the edit form has «Elimina» with the same behaviour, and that it closes the sheet. If the
  form shows a confirm window for a recurring row or a scope choice (`RecurrenceScopeSheet`), keep it: that is
  a choice between two writes, not a confirm.

- [x] **Step 5: The states**

| State | What shows |
| --- | --- |
| Loading | `TransactionsSkeleton`, as today. |
| Full | The «Ricorrenti» card, the «In arrivo» fold (`UpcomingRow`), the day groups. When all rows are after today, `transactions.nothingSoFar` under the fold. |
| No results | `EmptyState kind="noMatch"`: `transactions.noResultsIn` with the period label, `transactions.noResultsBody`, the action `transactions.resetFilters`. With a search text, `OtherPeriods` under it. |
| Empty | `EmptyState kind="yet"`: `transactions.empty`, `transactions.emptyBody`, the action `transactions.quickAddTitle` → `/transaction/add`. Hide the search, «Filtri» and the summary line. |

`OtherPeriods` mounts only in the no-results state with a search text, so its query runs only then. It reads
every transaction (`useTransactionsInRangeQuery` with a range that holds all dates), calls
`matchesInOtherPeriods` of core with `limit: 3` and `rowLimit: 3`, and shows `transactions.otherPeriods` and,
for each period, its label, its count and its rows. A tap on a period moves the screen to that period (the
setter of `usePeriod`) and keeps the filters. A tap on a row opens its edit sheet.

- [x] **Step 6: Check on a simulator if one is booted**

Run `xcrun simctl list devices booted`. If a device is booted and Metro can start, check the four states, the
sheet, a delete with «Annulla», and the dark theme. If no device is booted, say so in your report: do not
boot one.

- [x] **Step 7: Tests and commit**

Run: `rtk proxy pnpm --filter mobile typecheck` and `rtk proxy pnpm --filter mobile test`
Expected: no error; every suite passes. Do not write a component test with mocked data (AGENTS.md «Tests»).

```bash
git commit -m "feat(mobile): the redesign v2 Transactions tab" -- apps/mobile
```

---

### Task 3: Maestro, the site and the cleanup

**Files:**
- Modify: `apps/mobile/maestro/*.yaml`, `apps/site/src/components/phone/screens/Transactions.astro`
- Delete: `apps/mobile/src/features/transactions/AccountFilterSheet.tsx`, `TagFilterSheet.tsx`

- [x] **Step 1: Update the Maestro flows**

Search `apps/mobile/maestro/` for each thing that this plan changes: the chip labels («Only expenses»,
«Only .*»), the delete confirm window, a tap on a row of the Transactions tab that expects the detail screen,
and the ids of the old sheets. `docs/redesign.md` names `transfer-and-settlement.yaml` and
`edit-recurring-following.yaml` for this feature; `period-navigation.yaml`, `tags.yaml`, `goal.yaml` and
`hidden-amounts.yaml` also open the tab. Update each flow to the new ids of Tasks 1 and 2. Add to
`transfer-and-settlement.yaml` one check of the facets: open «Filtri», choose «Transfers», make sure that the
transfer row shows, clear the filter.

Run the flows only when a simulator is booted with a Release build (`apps/mobile/maestro/run.sh`). If not, say
in your report that the flows are updated and not run.

- [x] **Step 2: Update the site screen**

`Transactions.astro` draws the tab for the marketing site. Replace the three chips with the search row and the
«Filtri» button, show the signed net in the day heads, and keep the strings on `appText` /`appCount`. Run
`rtk proxy pnpm --filter site typecheck` (it needs Node 22.22 or later).

- [x] **Step 3: Delete what nothing imports**

Delete `AccountFilterSheet.tsx` and `TagFilterSheet.tsx` when a search of `apps/mobile` finds no import. Do the
same for any other file or style that this plan leaves without a user. Do not delete an i18n key:
`packages/*` is not yours in this plan. List in your report the keys that the phone no longer reads
(for example `transactions.onlyExpenses`, `transactions.transfersHidden`, `transactions.deleteTitle`).

- [x] **Step 4: Gates**

```bash
rtk proxy pnpm lint
rtk proxy pnpm --filter mobile typecheck
rtk proxy pnpm --filter mobile test
rtk proxy pnpm --filter site typecheck
```

Expected: no `lint/…` line and no `× Some errors were emitted`; no TypeScript error; every suite passes. The
web app changes in the same checkout (plan 3.2b): a failure in `apps/web` is not yours, name it and continue.

- [x] **Step 5: Commit and report**

```bash
git commit -m "test(mobile): Maestro flows and the site screen for the redesign v2 Transactions" -- apps/mobile apps/site docs/superpowers/plans/2026-12-04-redesign-3-2c-transactions-expo.md
```

Tick the steps of this plan. Report: the commits, the output of each gate, what you checked on a device or that
you checked nothing on a device, each place where you did not follow this plan and why, the i18n keys that the
phone no longer reads, and each decision that the user must confirm.
