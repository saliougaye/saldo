# Redesign v2 — 3.2a Transactions: core rules and strings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the `@saldo/core` rule and the strings that the new Transactions needs on the web and on the phone
(`docs/redesign.md` 3.2): the facets, whose counts and amounts follow the other filters.

**Architecture:** One new core file, `packages/core/src/facets.ts`, with one pure function,
`transactionFacets`. It reuses `filterTransactions`, so a facet and the list can never disagree. The strings go
in the `transactions` block of the seven catalogs. This plan changes no screen.

**Tech Stack:** TypeScript strict, Vitest, `@saldo/core`, `@saldo/i18n`.

**Branch:** `redesign/3-2-transactions`. Start it from the local `main` after 3.1 is merged. Do not push.

**Order:** This plan is first. Plans 3.2b (web) and 3.2c (Expo) build on its commits and can then run in
parallel.

**Source of the rules:** `docs/design/redesign-v2/transazioni.html`, `Confirmed` variant («Facette»): the
functions `matches` (line 1014), `pool` (1023), `view` (1025) and `facetsHTML` (1084).

**Decisions made while writing this plan:**

- **The tag filter stays «any of these tags».** The mockup filters with «every tag». `filterTransactions`
  matches any tag today (§5.12), on both apps, and the links of today depend on it.
- **The search reads what it reads today**: the description, the category and the account names. The mockup
  also reads the note, the tags and the amount. The command palette already searches amounts and notes across
  periods.
- **No amount filter.** The mockup has `min` only in the «Ricerca» variant, which is not the confirmed one.
- **A facet of categories is at the parent level**, as the category filter is («matches the category itself or
  its children»).
- **The amount of a category facet follows the rule of the summary line (`totalsOf`).** It adds the rows up
  to today, excluded rows too: with «Solo escluse» on, the amounts must not all read zero. A row after today
  adds to the count, not to the amount.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22.

---

## File structure

| Path | Change |
| --- | --- |
| `packages/core/src/facets.ts` | Create: `transactionFacets`. |
| `packages/core/src/facets.test.ts` | Create. |
| `packages/core/src/index.ts` | Modify: export `./facets`. |
| `packages/i18n/src/locales/{en,it,fr,de,es,pt,sv}.ts` | Modify: new keys in `transactions`. |

---

### Task 1: Core — the facets (TDD)

**Files:**
- Create: `packages/core/src/facets.ts`, `packages/core/src/facets.test.ts`
- Modify: `packages/core/src/index.ts`

- [x] **Step 1: Write the failing test**

```ts
// packages/core/src/facets.test.ts
import { describe, expect, it } from 'vitest';
import { CATEGORIES, TODAY, tx } from './__tests__/fixtures';
import { transactionFacets } from './facets';
import { EMPTY_FILTERS, type FilterLookup } from './filters';

const lookup: FilterLookup = {
  accountName: (id) => id,
  categoryName: (id) => id,
  categoryParentId: (id) => CATEGORIES.find((category) => category.id === id)?.parentId ?? null,
};

const rows = [
  tx({ date: '2026-04-01', amount: 5000, categoryId: 'cat-groceries', accountId: 'acc-card', tagIds: ['tag-trip'] }),
  tx({ date: '2026-04-02', amount: 3000, categoryId: 'cat-supermarket', accountId: 'acc-checking' }),
  tx({ date: '2026-04-03', amount: 78000, categoryId: 'cat-rent', accountId: 'acc-checking' }),
  tx({ date: '2026-04-04', amount: 9000, categoryId: 'cat-health', accountId: 'acc-card', excludeFromTotals: true }),
  tx({ date: '2026-04-05', amount: 231000, kind: 'income', categoryId: 'cat-salary', accountId: 'acc-checking' }),
  tx({
    date: '2026-04-06',
    amount: 20000,
    kind: 'transfer',
    categoryId: null,
    accountId: 'acc-checking',
    toAccountId: 'acc-savings',
  }),
];

const facets = (filters = EMPTY_FILTERS) =>
  transactionFacets({
    txs: rows,
    filters,
    lookup,
    today: TODAY,
    accountIds: ['acc-card', 'acc-checking', 'acc-savings'],
    tagIds: ['tag-trip', 'tag-work'],
  });

describe('transactionFacets', () => {
  it('counts the rows of each kind', () => {
    expect(facets().kinds).toEqual({ all: 6, expense: 4, income: 1, transfer: 1 });
  });

  it('adds the categories at the parent level, the largest amount first', () => {
    expect(facets().categories).toEqual([
      { categoryId: 'cat-salary', count: 1, amount: 231000 },
      { categoryId: 'cat-home', count: 1, amount: 78000 },
      // Excluded from the totals, and still in the amount: the rule of the summary line.
      { categoryId: 'cat-health', count: 1, amount: 9000 },
      { categoryId: 'cat-groceries', count: 2, amount: 8000 },
    ]);
  });

  it('counts a row after today, and does not add its amount', () => {
    const later = transactionFacets({
      txs: [tx({ date: '2026-04-20', amount: 7800, categoryId: 'cat-transport' })],
      filters: EMPTY_FILTERS,
      lookup,
      today: TODAY,
      accountIds: [],
      tagIds: [],
    });
    expect(later.categories).toEqual([{ categoryId: 'cat-transport', count: 1, amount: 0 }]);
  });

  it('counts an account for the rows that leave it or reach it', () => {
    expect(facets().accounts).toEqual([
      { accountId: 'acc-card', count: 2 },
      { accountId: 'acc-checking', count: 4 },
      { accountId: 'acc-savings', count: 1 },
    ]);
  });

  it('keeps a tag without rows, with a count of 0', () => {
    expect(facets().tags).toEqual([
      { tagId: 'tag-trip', count: 1 },
      { tagId: 'tag-work', count: 0 },
    ]);
  });

  it('counts the excluded rows', () => {
    expect(facets().excluded).toBe(1);
  });

  it('makes each group follow the other filters, and not its own', () => {
    const onCard = facets({ ...EMPTY_FILTERS, accountId: 'acc-card' });
    // The kinds and the categories follow the account filter.
    expect(onCard.kinds).toEqual({ all: 2, expense: 2, income: 0, transfer: 0 });
    expect(onCard.categories.map((entry) => entry.categoryId)).toEqual(['cat-health', 'cat-groceries']);
    // The accounts do not: the user must see what the other accounts would give.
    expect(onCard.accounts).toEqual(facets().accounts);
  });

  it('makes the kinds ignore the kind filter', () => {
    const income = facets({ ...EMPTY_FILTERS, direction: 'income' });
    expect(income.kinds).toEqual({ all: 6, expense: 4, income: 1, transfer: 1 });
    expect(income.categories).toEqual([{ categoryId: 'cat-salary', count: 1, amount: 231000 }]);
  });
});
```

- [x] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/core test facets`
Expected: FAIL, `Cannot find module './facets'`.

- [x] **Step 3: Write the rule**

```ts
// packages/core/src/facets.ts
import type { LocalDate } from './dates';
import {
  EMPTY_FILTERS,
  type FilterLookup,
  filterTransactions,
  type TransactionFilters,
} from './filters';
import { isUpcoming, type LedgerTx } from './ledger';
import type { MinorUnits } from './money';

export interface TransactionFacets {
  /** The rows of each kind. `all` is every row that the other filters keep. */
  kinds: Record<TransactionFilters['direction'], number>;
  /** Parent categories with one row or more, the largest amount first. */
  categories: { categoryId: string; count: number; amount: MinorUnits }[];
  /** Every account that the caller offers, in the caller's order. */
  accounts: { accountId: string; count: number }[];
  /** Every tag that the caller offers, in the caller's order. */
  tags: { tagId: string; count: number }[];
  /** The rows that are out of the totals: the figure beside «Solo escluse». */
  excluded: number;
}

/**
 * The facets of Transactions (docs/redesign.md 3.2). Each group counts the rows that the **other** filters
 * keep, without its own filter: the user reads «Ristoranti with the card» before the click. The search text
 * applies to every group. Give it the rows of the period on screen.
 */
export function transactionFacets(input: {
  txs: readonly LedgerTx[];
  filters: TransactionFilters;
  lookup: FilterLookup;
  today: LocalDate;
  /** The accounts and the tags to offer, in the order to show them. */
  accountIds: readonly string[];
  tagIds: readonly string[];
}): TransactionFacets {
  const { txs, filters, lookup, today, accountIds, tagIds } = input;
  const without = (patch: Partial<TransactionFilters>) =>
    filterTransactions(txs, { ...filters, ...patch }, lookup);

  const kinds = { all: 0, expense: 0, income: 0, transfer: 0 };
  for (const tx of without({ direction: EMPTY_FILTERS.direction })) {
    kinds.all += 1;
    kinds[tx.kind] += 1;
  }

  const byCategory = new Map<string, { count: number; amount: MinorUnits }>();
  for (const tx of without({ categoryId: null })) {
    if (tx.categoryId === null) continue;
    const id = lookup.categoryParentId(tx.categoryId) ?? tx.categoryId;
    const entry = byCategory.get(id) ?? { count: 0, amount: 0 };
    entry.count += 1;
    if (!isUpcoming(tx, today)) entry.amount += tx.amount;
    byCategory.set(id, entry);
  }
  const categories = [...byCategory]
    .map(([categoryId, entry]) => ({ categoryId, ...entry }))
    .sort((a, b) => b.amount - a.amount || a.categoryId.localeCompare(b.categoryId));

  const forAccounts = without({ accountId: null });
  const accounts = accountIds.map((accountId) => ({
    accountId,
    count: forAccounts.filter((tx) => tx.accountId === accountId || tx.toAccountId === accountId)
      .length,
  }));

  const forTags = without({ tagIds: [] });
  const tags = tagIds.map((tagId) => ({
    tagId,
    count: forTags.filter((tx) => tx.tagIds.includes(tagId)).length,
  }));

  const excluded = without({ onlyExcluded: false }).filter((tx) => tx.excludeFromTotals).length;

  return { kinds, categories, accounts, tags, excluded };
}
```

A row after today adds to the count of its category and not to the amount: the summary line adds the rows
up to today only. A transfer has no category, so it is in no category facet.

Add the export to `packages/core/src/index.ts`, in alphabetical order (after `./entities`):

```ts
export * from './facets';
```

- [x] **Step 4: Run the test and make sure that it passes**

Run: `rtk proxy pnpm --filter @saldo/core test facets`
Expected: PASS, 8 tests. If an expected order differs because two amounts are equal, check the tie rule
(`localeCompare` on the id) before you change the test.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/facets.ts packages/core/src/facets.test.ts packages/core/src/index.ts
git commit -m "feat(core): the facets of the transaction list"
```

---

### Task 2: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{en,it,fr,de,es,pt,sv}.ts`

- [x] **Step 1: Know the keys that exist**

Do not add a key for a text that the catalogs already have. Plans 3.2b and 3.2c use these existing keys:

| Use | Existing key |
| --- | --- |
| Search placeholder | `transactions.searchPlaceholder` |
| Group title «Tag» | `transactions.tags` |
| «Solo escluse» | `transactions.onlyExcluded` |
| Summary line | `transactions.filteredTotal`, `transactions.filteredTotalMixed` |
| «In arrivo» fold | `transactions.upcoming`, `transactions.upcomingCount` |
| No results | `transactions.noResults`, `transactions.noResultsIn`, `transactions.noResultsBody`, `transactions.otherPeriods`, `transactions.resetFilters` |
| Empty | `transactions.empty`, `transactions.emptyBody`, `transactions.quickAddTitle`, `transactions.importCsvPrompt`, `transactions.importCsv` |
| Toasts | `transactions.deleted`, `transactions.changesSaved`, `common.undo` |
| Keyboard hints | `transactions.keysMove`, `transactions.keysOpen`, `transactions.keysNew`, `transactions.keysSearch` |
| Edit form | `txForm.editTitle`, `txForm.amount`, `txForm.category`, `txForm.account`, `txForm.from`, `txForm.to`, `txForm.date`, `txForm.descriptionExpense`, `txForm.descriptionIncome`, `txForm.description`, `txForm.tagsPlaceholder`, `txForm.createTag`, `txForm.exclude`, `txForm.save`, `txForm.missing_*`, `common.delete`, `transactions.detailNote` |

- [x] **Step 2: Add the new keys to the `transactions` block**

Before you add a key, search `it.ts` for its Italian text. If another key has the same text and the same
meaning, reuse that key, do not add the new one, and write the pair in the «Reused keys» list at the end of
this file.

| Key | it | en |
| --- | --- | --- |
| `facetKind` | Tipo | Kind |
| `facetCategories` | Categorie | Categories |
| `facetAccounts` | Conti | Accounts |
| `kindAll` | Tutte | All |
| `kindExpenses` | Uscite | Expenses |
| `kindIncome` | Entrate | Income |
| `kindTransfers` | Trasferimenti | Transfers |
| `facetNoCategories` | Nessuna categoria. | No categories. |
| `showAll` | Mostra tutte ({{count}}) | Show all ({{count}}) |
| `showLess` | Mostra meno | Show less |
| `excludedCount_one` | {{count}} voce fuori dai totali | {{count}} item out of the totals |
| `excludedCount_other` | {{count}} voci fuori dai totali | {{count}} items out of the totals |
| `reset` | Azzera | Clear |
| `filters` | Filtri | Filters |
| `filtersCount_one` | Filtri, {{count}} attivo | Filters, {{count}} active |
| `filtersCount_other` | Filtri, {{count}} attivi | Filters, {{count}} active |
| `showItems_one` | Mostra {{count}} voce | Show {{count}} item |
| `showItems_other` | Mostra {{count}} voci | Show {{count}} items |
| `removeFilter` | Togli il filtro {{name}} | Remove the filter {{name}} |
| `nothingSoFar` | Nessuna voce registrata finora. | Nothing recorded so far. |
| `unsaved` | Modifiche non salvate | Unsaved changes |
| `deletedOccurrence` | Eliminata questa occorrenza | Deleted this occurrence |
| `recurringNote` | Ricorrente. Le modifiche valgono solo per questa occorrenza. | Recurring. The changes apply to this occurrence only. |
| `excludedMark` | esclusa | excluded |
| `dayBefore` | Giorno prima | Day before |
| `dayAfter` | Giorno dopo | Day after |
| `editRow` | Modifica «{{name}}» | Edit “{{name}}” |

The `en` value of `editRow` uses “ ”, as `transactions.deleted` and `transactions.deleteTitle` do in `en.ts`.

Translate the keys that you add in `fr`, `de`, `es`, `pt` and `sv`, in the tone of the `transactions` block of
each file. Keep `{{…}}` unchanged. Follow the plural suffixes that each file already uses.

- [x] **Step 3: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test).

```bash
git add packages/i18n/src/locales docs/superpowers/plans/2026-12-04-redesign-3-2a-transactions-core-strings.md
git commit -m "feat(i18n): strings of the redesign v2 Transactions"
```

---

### Task 3: Gates

- [x] **Step 1: Run the three gates**

```bash
rtk proxy pnpm lint
fnm exec --using=22.23.3 rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` line and no `× Some errors were emitted`; no TypeScript error; every test passes. A
failure that `main` also has is not from this plan: name it in your report and continue.

- [x] **Step 2: Report**

Report the commits, the gate output, the keys that you reused in place of a new key, and each place where you
did not follow this plan.

---

## Reused keys

The agent of this plan writes here each key of the table of Task 2 that it did not add, with the existing key
that has its text. Plans 3.2b and 3.2c read this list.

| Key of Task 2 | Use this existing key | it | en |
| --- | --- | --- | --- |
| `facetKind` | `quickAdd.kind` | Tipo | Kind |
| `facetCategories` | `categories.title` | Categorie | Categories |
| `facetAccounts` | `accounts.title` | Conti | Accounts |
| `kindExpenses` | `stats.expenses` | Uscite | Expenses |
| `kindIncome` | `stats.income` | Entrate | Income |
| `reset` | `common.reset` | Azzera | Reset |

`stats.expenses` and `stats.income` are the kind toggle of Statistiche. `common.reset` already clears the tag
filter on the phone (`TagFilterSheet`).

These keys have the same Italian text, and a different meaning. This plan adds a new key for each:

| New key | Existing key with the same text | Why the meaning is different |
| --- | --- | --- |
| `transactions.kindAll` | `stats.allShort` («Tutte») | It is the label of a «see all» link, not a kind. |
| `transactions.kindTransfers` | `guide.transfers.title` («Trasferimenti») | It is the title of a guide section. |
| `transactions.facetNoCategories` | `categories.empty` («Nessuna categoria») | It tells that the user has no categories. The text also has no full stop. |
