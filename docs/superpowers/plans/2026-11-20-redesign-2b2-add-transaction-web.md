# Redesign v2 — 2B-2 add a transaction (core + web) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the web half of docs/redesign.md 2.3: the inline composer with one-click popovers on the desktop,
and the add bar with its sheet on the mobile browser. Add the two core rules they need.

**Architecture:** Two pure rules go into `@saldo/core` with unit tests first: the «Dove» suggestions (a payee
remembers its category and account) and the date range the composer offers. The web pieces live in
`apps/web/src/ui/composer/`. They are controlled by one hook, `useComposer`, over the core
`TransactionFormValues`; they never save. The page passes `onSubmit` in phase 3 (a tRPC mutation). The Expo half
of 2.3 is plan 2B-3.

**Tech Stack:** `@saldo/core` (Vitest), Next 16 client components, Base UI `Popover` and `Dialog`, CSS modules.

**Branch:** `redesign/2-components`.

**Source of the values:** the `Confirmed` variant of `docs/design/redesign-v2/home-registro.html` (composer,
popovers, phone add bar and sheet), measured on 2026-11-20.

**Decisions made while writing this plan:**

- The composer adds an expense or an income. A transfer stays in the full form (phase 3.5: «Nuova transazione»
  from an account). The sign button switches expense and income.
- «Nota» is the transaction's `note` field. `TransactionFormValues` has no `note`, so `useComposer` keeps it beside
  the values, and `onSubmit` receives both.
- On the mobile browser the amount uses the system keyboard (`inputmode="decimal"`). Saldo's own keypad is a phone
  app feature (D23).
- `N` opens the composer where the page has one. The shell's `N` («Nuova transazione») must not also fire: the
  composer marks the event handled, and `Shortcuts.tsx` skips a handled event.
- A date outside the current period is allowed back to six months: the date popover says which period it goes to.
  Phase 3 names that period in the toast (docs/redesign.md 2.3).

---

## File structure

| Path | Responsibility |
| --- | --- |
| `packages/core/src/payees.ts` (+ test) | `payeeSuggestions`, `recentPayees`. |
| `packages/core/src/views/transactionForm.ts` (+ test) | `composerDateRange`. |
| `packages/i18n/src/locales/*.ts` | `web.composer` strings. |
| `apps/web/src/ui/composer/useComposer.ts` | The composer state over `TransactionFormValues` + note. |
| `apps/web/src/ui/composer/composer.module.css` | All composer styles. |
| `apps/web/src/ui/composer/DatePicker.tsx` | Oggi / Ieri, the month grid, the period line. |
| `apps/web/src/ui/composer/ComposerChips.tsx` | Categoria, Conto, Data, Tag, Nota popovers. |
| `apps/web/src/ui/composer/WhereField.tsx` | «Dove» with its suggestions. |
| `apps/web/src/ui/composer/Composer.tsx` | The desktop composer: the bar, then the open composer. |
| `apps/web/src/ui/composer/AddSheet.tsx` | The mobile browser: the add bar and the sheet. |
| `apps/web/src/ui/composer/types.ts` | The props both share. |

---

### Task 1: Core — payee suggestions (TDD)

**Files:**
- Create: `packages/core/src/payees.test.ts`
- Create: `packages/core/src/payees.ts`
- Modify: `packages/core/src/index.ts`

- [x] **Step 1: Write the failing tests**

```ts
// packages/core/src/payees.test.ts
import { describe, expect, it } from 'vitest';
import { payeeSuggestions, recentPayees } from './payees';

type Tx = Parameters<typeof payeeSuggestions>[0][number];

let seq = 0;
function tx(over: Partial<Tx>): Tx {
  seq += 1;
  return {
    id: `t${seq}`,
    kind: 'expense',
    date: '2026-11-10',
    description: 'Esselunga',
    accountId: 'acc-main',
    categoryId: 'cat-groceries',
    ...over,
  } as Tx;
}

describe('payeeSuggestions', () => {
  it('finds a payee by any part of its name, ignoring case and spaces around', () => {
    const list = [tx({ description: 'Esselunga' }), tx({ description: 'Bar Centrale' })];
    expect(payeeSuggestions(list, '  sselu ').map((s) => s.description)).toEqual(['Esselunga']);
  });

  it('remembers the category and the account of the most recent use', () => {
    const list = [
      tx({ description: 'Bar Centrale', date: '2026-10-01', categoryId: 'cat-food', accountId: 'acc-main' }),
      tx({ description: 'bar centrale', date: '2026-11-15', categoryId: 'cat-bar', accountId: 'acc-cash' }),
    ];
    const [first] = payeeSuggestions(list, 'bar');
    expect(first).toMatchObject({
      description: 'bar centrale',
      categoryId: 'cat-bar',
      accountId: 'acc-cash',
      count: 2,
      lastDate: '2026-11-15',
    });
  });

  it('puts names that start with the query first, then the most used', () => {
    const list = [
      tx({ description: 'Il Mercato' }),
      tx({ description: 'Il Mercato' }),
      tx({ description: 'Il Mercato' }),
      tx({ description: 'Mercato rionale' }),
    ];
    expect(payeeSuggestions(list, 'merc').map((s) => s.description)).toEqual(['Mercato rionale', 'Il Mercato']);
  });

  it('skips transfers and transactions without a description', () => {
    const list = [tx({ kind: 'transfer', description: 'Esselunga' }), tx({ description: '' })];
    expect(payeeSuggestions(list, 'e')).toEqual([]);
  });

  it('returns nothing for an empty query, and at most `limit` payees', () => {
    const list = ['A1', 'A2', 'A3', 'A4'].map((description) => tx({ description }));
    expect(payeeSuggestions(list, ' ')).toEqual([]);
    expect(payeeSuggestions(list, 'a', 2)).toHaveLength(2);
  });
});

describe('recentPayees', () => {
  it('ranks the payees used in the last 90 days by use, then by the last date', () => {
    const list = [
      tx({ description: 'Bar', date: '2026-11-18' }),
      tx({ description: 'Bar', date: '2026-11-17' }),
      tx({ description: 'Mercato', date: '2026-11-19' }),
      tx({ description: 'Mercato', date: '2026-11-01' }),
      tx({ description: 'Eni', date: '2026-11-19' }),
      tx({ description: 'Old shop', date: '2026-07-01' }),
      tx({ description: 'Old shop', date: '2026-07-02' }),
      tx({ description: 'Old shop', date: '2026-07-03' }),
    ];
    expect(recentPayees(list, '2026-11-19', 3).map((s) => s.description)).toEqual(['Mercato', 'Bar', 'Eni']);
  });

  it('ignores a transaction dated after today', () => {
    const list = [tx({ description: 'Affitto', date: '2026-11-27' })];
    expect(recentPayees(list, '2026-11-19')).toEqual([]);
  });
});
```

Before you save, open `packages/core/src/entities.ts` and check the `Transaction` field names (`kind`, `date`,
`description`, `accountId`, `categoryId`). Use the real names if they differ.

- [x] **Step 2: Run them and see them fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/payees.test.ts`
Expected: FAIL — `Cannot find module './payees'`.

- [x] **Step 3: Write the rules**

```ts
// packages/core/src/payees.ts
import { compareLocalDate, diffDays, type LocalDate } from './dates';
import type { Transaction } from './entities';
import { RECENTS_WINDOW_DAYS } from './recents';

type PayeeSource = Pick<Transaction, 'kind' | 'date' | 'description' | 'accountId' | 'categoryId'>;

export interface PayeeSuggestion {
  /** The spelling of the most recent use. */
  description: string;
  kind: 'expense' | 'income';
  /** What the most recent use had: choosing the payee fills them (docs/redesign.md 2.3, «Dove» remembers). */
  categoryId: string | null;
  accountId: string;
  count: number;
  lastDate: LocalDate;
}

const keyOf = (description: string): string => description.trim().toLowerCase();

/** Every payee once, with what its most recent use had. Transfers and blank descriptions are not payees. */
function payees(transactions: readonly PayeeSource[]): PayeeSuggestion[] {
  const byKey = new Map<string, PayeeSuggestion>();
  for (const tx of transactions) {
    if (tx.kind === 'transfer') continue;
    const key = keyOf(tx.description);
    if (key === '') continue;
    const seen = byKey.get(key);
    if (seen === undefined) {
      byKey.set(key, {
        description: tx.description.trim(),
        kind: tx.kind,
        categoryId: tx.categoryId,
        accountId: tx.accountId,
        count: 1,
        lastDate: tx.date,
      });
      continue;
    }
    seen.count += 1;
    // `>=`: a later transaction of the same day is the more recent use.
    if (compareLocalDate(tx.date, seen.lastDate) >= 0) {
      seen.description = tx.description.trim();
      seen.kind = tx.kind;
      seen.categoryId = tx.categoryId;
      seen.accountId = tx.accountId;
      seen.lastDate = tx.date;
    }
  }
  return [...byKey.values()];
}

const byUse = (a: PayeeSuggestion, b: PayeeSuggestion): number =>
  b.count - a.count ||
  compareLocalDate(b.lastDate, a.lastDate) ||
  a.description.localeCompare(b.description);

/**
 * The payees whose name holds `query`, for the «Dove» field. Names that start with the query come first,
 * then the most used, then the most recent.
 */
export function payeeSuggestions(
  transactions: readonly PayeeSource[],
  query: string,
  limit = 6,
): PayeeSuggestion[] {
  const needle = keyOf(query);
  if (needle === '') return [];
  return payees(transactions)
    .filter((payee) => keyOf(payee.description).includes(needle))
    .sort((a, b) => {
      const starts = Number(keyOf(b.description).startsWith(needle)) - Number(keyOf(a.description).startsWith(needle));
      return starts || byUse(a, b);
    })
    .slice(0, limit);
}

/**
 * The quick chips of the add bar («Mercato», «Bar»): the payees used in the last 90 days, most used first.
 * A transaction after `today` is scheduled, not a habit.
 */
export function recentPayees(
  transactions: readonly PayeeSource[],
  today: LocalDate,
  limit = 3,
): PayeeSuggestion[] {
  const recent = transactions.filter((tx) => {
    const age = diffDays(tx.date, today);
    return age >= 0 && age <= RECENTS_WINDOW_DAYS;
  });
  return payees(recent).sort(byUse).slice(0, limit);
}
```

Before you save, check `diffDays(from, to)` in `dates.ts`: the code assumes it returns `to − from` in days
(positive when `from` is earlier). If it is the other way, swap the arguments. The `recentPayees` tests tell you.

- [x] **Step 4: Export them and run the tests**

In `packages/core/src/index.ts`, add `export * from './payees';` in the same style as the other lines.

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/payees.test.ts`
Expected: PASS, 7 tests.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/payees.ts packages/core/src/payees.test.ts packages/core/src/index.ts
git commit -m "feat(core): payee suggestions that remember the category and the account"
```

---

### Task 2: Core — the composer's date range (TDD)

**Files:**
- Modify: `packages/core/src/views/transactionForm.ts`
- Test: `packages/core/src/views/transactionForm.test.ts` (create it if it does not exist)

- [x] **Step 1: Write the failing tests**

Add to the test file:

```ts
import { describe, expect, it } from 'vitest';
import { composerDateRange } from './transactionForm';

describe('composerDateRange', () => {
  it('goes back to the first day of the month six months ago', () => {
    const range = composerDateRange({ kind: 'cycle', startDay: 27 }, '2026-11-19');
    expect(range.min).toBe('2026-05-01');
  });

  it('goes forward to the last day of the current period', () => {
    expect(composerDateRange({ kind: 'cycle', startDay: 27 }, '2026-11-19').max).toBe('2026-11-26');
    expect(composerDateRange({ kind: 'month', startDay: 1 }, '2026-11-19').max).toBe('2026-11-30');
  });

  it('crosses a year going back', () => {
    expect(composerDateRange({ kind: 'month', startDay: 1 }, '2026-02-10').min).toBe('2025-08-01');
  });
});
```

Before you save, check the `PeriodDef` shape in `packages/core/src/period.ts` (the plan assumes
`{ kind, startDay }`) and the `DateRange` fields (`start`, `end`). Use the real names in the tests and the code.

- [x] **Step 2: Run them and see them fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/views/transactionForm.test.ts`
Expected: FAIL — `composerDateRange` is not exported.

- [x] **Step 3: Write the rule**

Add to `packages/core/src/views/transactionForm.ts` (import what is missing from `../dates` and `../period`):

```ts
/** How far back the composer's calendar goes (docs/redesign.md 2.3: «up to 6 months back»). */
export const COMPOSER_MONTHS_BACK = 6;

/**
 * The dates the composer offers: from the first day of the month six months ago to the last day of the
 * current period. A date in an earlier period saves into that period; a date after the period is a scheduled
 * transaction, which belongs to the full form.
 */
export function composerDateRange(def: PeriodDef, today: LocalDate): { min: LocalDate; max: LocalDate } {
  const { year, month } = parseLocalDate(today);
  const back = addMonths({ year, month }, -COMPOSER_MONTHS_BACK);
  return {
    min: makeLocalDate(back.year, back.month, 1),
    max: periodContaining(def, today).end,
  };
}
```

- [x] **Step 4: Run the tests**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/views/transactionForm.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/views/transactionForm.ts packages/core/src/views/transactionForm.test.ts
git commit -m "feat(core): the date range of the transaction composer"
```

---

### Task 3: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{en,it,fr,de,es,pt,sv}.ts`

- [x] **Step 1: Add `web.composer` in every locale**

In `en.ts`, inside `web: { … }`, after the `status: { … }` block of phase 1, add:

```ts
    composer: {
      bar: 'Add an expense…',
      amount: 'Amount',
      expense: 'Expense',
      income: 'Income',
      switchToIncome: 'Make it an income',
      switchToExpense: 'Make it an expense',
      where: 'Where — e.g. a shop',
      whereShort: 'Where',
      category: 'Category',
      account: 'Account',
      tag: 'Tag',
      note: 'Note',
      notePlaceholder: 'Add a note',
      add: 'Add',
      cancel: 'Cancel',
      currentPeriod: 'Current period, {{range}}.',
      otherPeriod: 'Goes into the period {{range}}.',
      newTagPlaceholder: 'New tag',
      createTag: 'Create “{{name}}”',
    },
```

In `it.ts`, at the same place:

```ts
    composer: {
      bar: 'Aggiungi una spesa…',
      amount: 'Importo',
      expense: 'Uscita',
      income: 'Entrata',
      switchToIncome: 'Rendi entrata',
      switchToExpense: 'Rendi uscita',
      where: 'Dove — es. Esselunga',
      whereShort: 'Dove',
      category: 'Categoria',
      account: 'Conto',
      tag: 'Tag',
      note: 'Nota',
      notePlaceholder: 'Aggiungi una nota',
      add: 'Aggiungi',
      cancel: 'Annulla',
      currentPeriod: 'Periodo in corso, {{range}}.',
      otherPeriod: 'Va nel periodo {{range}}.',
      newTagPlaceholder: 'Nuovo tag',
      createTag: 'Crea «{{name}}»',
    },
```

In `fr.ts`, `de.ts`, `es.ts`, `pt.ts` and `sv.ts`, add the same keys, translated. Follow the tone of the strings
around them in each file (look at their `web.status` block and their `txForm` block). Keep `{{range}}` and
`{{name}}` exactly.

The composer also reuses keys that exist: `txForm.missing_amount`, `txForm.missing_account`,
`txForm.missing_category`, `txForm.today`, `txForm.yesterday`, `calendar.previousMonth`, `calendar.nextMonth`.
Note: the real paths are `txForm.missing_*`, `txForm.today`, `txForm.yesterday`, `calendar.previousMonth`, `calendar.nextMonth` (checked).
Before you go on, open `en.ts` and confirm those paths. Write the real paths in Task 6 if they differ.

- [x] **Step 2: Run the i18n tests**

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test sees the same keys in the seven catalogs).

- [x] **Step 3: Commit**

```bash
git add packages/i18n/src/locales
git commit -m "feat(i18n): strings of the web transaction composer"
```

---

### Task 4: Web — `useComposer` and the shared types

**Files:**
- Create: `apps/web/src/ui/composer/types.ts`
- Create: `apps/web/src/ui/composer/useComposer.ts`
- Modify: `apps/web/src/ui/form/CategoryGrid.tsx`
- Modify: `apps/web/src/ui/isEditable.ts` (only if Step 3 says so)
- Modify: `apps/web/src/ui/Shortcuts.tsx`

- [x] **Step 1: Write the shared types**

```ts
// apps/web/src/ui/composer/types.ts
import type { CurrencyCode, LocalDate, MinorDigits, PayeeSuggestion, PeriodDef, TransactionFormValues } from '@saldo/core';
import type { AppLocale } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import type { CategoryOption } from '../form/CategoryGrid';

export interface ComposerAccount {
  id: string;
  name: string;
  icon: IconName;
  colour: string;
  /** The balance, formatted by the page: «4620,15 €». */
  balanceLabel: string;
}

export interface ComposerStrings {
  bar: string;
  amount: string;
  expense: string;
  income: string;
  switchToIncome: string;
  switchToExpense: string;
  where: string;
  whereShort: string;
  category: string;
  account: string;
  tag: string;
  note: string;
  notePlaceholder: string;
  add: string;
  cancel: string;
  today: string;
  yesterday: string;
  previousMonth: string;
  nextMonth: string;
  /** Already filled with the range: «Periodo in corso, 27 ott – 26 nov.» */
  periodLine: (date: LocalDate) => string;
  newTagPlaceholder: string;
  createTag: (name: string) => string;
  missing: { amount: string; account: string; category: string };
  /** «19 nov» for the date chip, and the month title «novembre 2026». */
  shortDate: (date: LocalDate) => string;
  monthTitle: (year: number, month: number) => string;
  /** Weekday initials, Monday first: «L M M G V S D». */
  weekdays: readonly string[];
}

/** What a page gives the composer and the mobile sheet. They read; they never write. */
export interface ComposerProps {
  today: LocalDate;
  def: PeriodDef;
  currency: CurrencyCode;
  minorDigits: MinorDigits;
  locale: AppLocale;
  accounts: readonly ComposerAccount[];
  categories: readonly CategoryOption[];
  tags: readonly { id: string; name: string }[];
  /** The account a new transaction starts on (the last used, or the first). */
  defaultAccountId: string | null;
  /** Home: the chosen day of the calendar presets the date (docs/redesign.md 3.1). */
  presetDate?: LocalDate;
  /** «Dove» suggestions for a query, and the quick chips of the bar. */
  suggest: (query: string) => readonly PayeeSuggestion[];
  recent: readonly PayeeSuggestion[];
  /** Creates a tag and answers its id, or null when it failed. */
  onCreateTag: (name: string) => Promise<string | null>;
  /** Saves. Answers true when it worked: the composer then empties itself. */
  onSubmit: (values: TransactionFormValues, note: string) => Promise<boolean>;
  strings: ComposerStrings;
}
```

Before you save, check that `PayeeSuggestion`, `PeriodDef`, `MinorDigits`, `TransactionFormValues`, `LocalDate`
and `CurrencyCode` are exported by `@saldo/core`, and `AppLocale` by `@saldo/i18n/format`.

- [x] **Step 2: Write `useComposer`**

```ts
// apps/web/src/ui/composer/useComposer.ts
'use client';

import {
  emptyForm,
  type LocalDate,
  type MinorDigits,
  type MissingField,
  missingForSave,
  type PayeeSuggestion,
  sanitizeAmountInput,
  type TransactionFormValues,
} from '@saldo/core';
import { useCallback, useEffect, useState } from 'react';

/**
 * The composer's state: the core form values, plus the note the form values do not carry. The composer and
 * the mobile sheet both use it, so they follow the same rules (`missingForSave`, the amount buffer).
 */
export function useComposer({
  today,
  minorDigits,
  defaultAccountId,
  presetDate,
}: {
  today: LocalDate;
  minorDigits: MinorDigits;
  defaultAccountId: string | null;
  presetDate?: LocalDate;
}) {
  const fresh = useCallback(
    () => ({ ...emptyForm(today, defaultAccountId), date: presetDate ?? today }),
    [today, defaultAccountId, presetDate],
  );
  const [values, setValues] = useState<TransactionFormValues>(fresh);
  const [note, setNote] = useState('');

  // The chosen day of the Home calendar moves the date of a composer that is still empty.
  useEffect(() => {
    if (presetDate === undefined) return;
    setValues((current) => (current.buffer === '' ? { ...current, date: presetDate } : current));
  }, [presetDate]);

  const set = useCallback((patch: Partial<TransactionFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
  }, []);

  const setAmountText = useCallback(
    (text: string) => set({ buffer: sanitizeAmountInput(text, minorDigits) }),
    [set, minorDigits],
  );

  const toggleSign = useCallback(() => {
    setValues((current) => ({
      ...current,
      kind: current.kind === 'income' ? 'expense' : 'income',
      // A category of the other kind would be wrong: the user picks again.
      categoryId: null,
    }));
  }, []);

  /** «Dove» chose a payee: it brings its category and account, if that account is still offered. */
  const choosePayee = useCallback(
    (payee: PayeeSuggestion, accountIds: readonly string[]) => {
      setValues((current) => ({
        ...current,
        description: payee.description,
        kind: payee.kind,
        categoryId: payee.categoryId,
        accountId: accountIds.includes(payee.accountId) ? payee.accountId : current.accountId,
      }));
    },
    [],
  );

  const toggleTag = useCallback((id: string) => {
    setValues((current) => ({
      ...current,
      tagIds: current.tagIds.includes(id) ? current.tagIds.filter((tag) => tag !== id) : [...current.tagIds, id],
    }));
  }, []);

  const reset = useCallback(() => {
    setValues(fresh());
    setNote('');
  }, [fresh]);

  const missing: MissingField | null = missingForSave(values, minorDigits);

  return { values, note, setNote, set, setAmountText, toggleSign, choosePayee, toggleTag, reset, missing };
}

export type ComposerState = ReturnType<typeof useComposer>;
```

- [x] **Step 3: Let the shell's `N` skip a handled event**

Open `apps/web/src/ui/Shortcuts.tsx`. In its `keydown` handler, add as the first line:

```ts
      // A page's own `N` (the composer of Home and Transazioni) handled it first.
      if (event.defaultPrevented) return;
```

The composer listens in the capture phase and calls `preventDefault()`, so it runs before the shell.

- [x] **Step 4: Let `CategoryGrid` take three columns**

In `apps/web/src/ui/form/CategoryGrid.tsx`, add the prop `columns?: 3 | 4` (default `4`). Put
`style={{ '--grid-columns': columns } as CSSProperties}` on the grid, and in `form.module.css` change `.categories`
to `grid-template-columns: repeat(var(--grid-columns, 4), minmax(0, 1fr));`. Keep the phone rule (three columns).

- [x] **Step 5: Typecheck, lint, test, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui`
Expected: no errors, no `lint/…` lines, tests pass.

```bash
git add apps/web/src/ui/composer apps/web/src/ui/form apps/web/src/ui/Shortcuts.tsx
git commit -m "feat(web): useComposer, the state of the transaction composer"
```

---

### Task 5: Web — composer styles

**Files:**
- Create: `apps/web/src/ui/composer/composer.module.css`

- [x] **Step 1: Write the styles**

```css
/* apps/web/src/ui/composer/composer.module.css — docs/redesign.md 2.3, `home-registro.html`. */

/* ── The bar: «Aggiungi una spesa…» on top of the list box ────────────── */
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 56px;
  padding: 0 10px 0 6px;
  border-bottom: 1px solid var(--color-border);
  border-radius: var(--radius-card) var(--radius-card) 0 0;
  font-size: var(--font-size-body);
  color: var(--color-text-faint);
  text-align: left;
  transition: background-color 150ms var(--motion-easing);
}

@media (hover: hover) and (pointer: fine) {
  .bar:hover {
    background: var(--color-raised);
  }
}

.barIcon {
  display: grid;
  place-items: center;
  width: 44px;
  color: var(--color-text);
}

.recent {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

.recentChip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: var(--radius-pill);
  background: var(--color-raised);
  font-size: var(--font-size-figure-note);
  color: var(--color-text);
}

.kbd {
  margin-left: 4px;
  font-size: var(--font-size-caption);
  color: var(--color-text-faint);
}

/* ── The open composer ─────────────────────────────────────────────────── */
.open {
  padding: 6px;
  border-bottom: 1px solid var(--color-border);
  animation: open 200ms var(--motion-easing);
}

@keyframes open {
  from {
    opacity: 0;
    translate: 0 -4px;
  }
}

.line {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px 6px 10px;
}

.sign {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: var(--radius-icon-box);
  background: var(--color-raised);
  font-size: var(--font-size-headline);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-muted);
  transition: scale 160ms var(--motion-easing);
}

.sign:active {
  scale: 0.92;
}

.signIncome {
  color: var(--color-positive);
}

.amount {
  width: 130px;
  padding: 0 4px;
  border: 0;
  outline: 0;
  background: none;
  font: inherit;
  font-size: var(--font-size-amount-key);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tightest);
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}

.amount::placeholder,
.where::placeholder {
  color: var(--color-bar-grey);
}

.currency {
  margin-right: 8px;
  font-size: var(--font-size-body);
  color: var(--color-text-faint);
}

.separator {
  width: 1px;
  height: 26px;
  margin: 0 8px;
  background: var(--color-border);
}

.where {
  flex: 1;
  min-width: 0;
  padding: 0 4px;
  border: 0;
  outline: 0;
  background: none;
  font: inherit;
  font-size: var(--font-size-headline);
  color: var(--color-text);
}

/* ── «Dove» suggestions ────────────────────────────────────────────────── */
.suggestions {
  position: absolute;
  z-index: 30;
  top: calc(100% + 4px);
  left: 200px;
  width: 380px;
  padding: 6px;
  border-radius: var(--radius-button);
  background: var(--color-card);
  box-shadow:
    0 1px 2px var(--color-shadow),
    0 12px 32px var(--color-shadow);
}

.suggestion {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 42px;
  padding: 0 10px;
  border-radius: var(--radius-icon-box);
  font-size: var(--font-size-control);
  text-align: left;
}

.suggestion[aria-selected='true'] {
  background: var(--color-raised);
}

@media (hover: hover) and (pointer: fine) {
  .suggestion:hover {
    background: var(--color-raised);
  }
}

.suggestionMeta {
  margin-left: auto;
  font-size: var(--font-size-figure-note);
  color: var(--color-text-muted);
}

/* ── Chips row ─────────────────────────────────────────────────────────── */
.chips {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  padding: 10px 6px 4px 8px;
  border-top: 1px solid var(--color-border);
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-figure-note);
  white-space: nowrap;
  transition-property: border-color, scale;
  transition-duration: 150ms;
  transition-timing-function: var(--motion-easing);
}

.chip:active {
  scale: 0.96;
}

.chipSet {
  border-color: var(--color-border-strong);
}

.chip[data-popup-open] {
  border-color: var(--color-text);
}

.chipCaret {
  margin-left: -2px;
  color: var(--color-text-muted);
}

.hint {
  margin-left: auto;
  max-width: 120px;
  font-size: var(--font-size-figure-note);
  line-height: 1.35;
  color: var(--color-text-muted);
  text-align: right;
}

.note {
  padding: 0 10px 6px 54px;
}

.noteInput {
  width: 100%;
  height: 30px;
  border: 0;
  outline: 0;
  background: none;
  font: inherit;
  font-size: var(--font-size-control);
  color: var(--color-text);
}

/* ── Popovers ──────────────────────────────────────────────────────────── */
.popup {
  padding: 10px;
  border-radius: var(--radius-card);
  background: var(--color-card);
  box-shadow:
    0 1px 2px var(--color-shadow),
    0 12px 32px var(--color-shadow);
  transform-origin: var(--transform-origin);
  transition-property: opacity, scale;
  transition-duration: 160ms;
  transition-timing-function: var(--motion-easing);
}

.popup[data-starting-style],
.popup[data-ending-style] {
  opacity: 0;
  scale: 0.97;
}

.popupCategories {
  width: 440px;
}

.popupList {
  width: 260px;
  padding: 6px;
}

.popupDate {
  width: 292px;
}

.item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border-radius: var(--radius-icon-box);
  font-size: var(--font-size-choice);
  text-align: left;
}

.item[aria-pressed='true'],
.item[aria-checked='true'] {
  background: var(--color-raised);
}

@media (hover: hover) and (pointer: fine) {
  .item:hover {
    background: var(--color-raised);
  }
}

.itemMeta {
  margin-left: auto;
  font-size: var(--font-size-figure-note);
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}

.check {
  display: grid;
  place-items: center;
  width: 16px;
}

.newTag {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  margin-top: 4px;
  padding: 0 10px;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-faint);
}

.newTagInput {
  flex: 1;
  border: 0;
  outline: 0;
  background: none;
  font: inherit;
  font-size: var(--font-size-choice);
  color: var(--color-text);
}

/* ── Date picker ───────────────────────────────────────────────────────── */
.quick {
  display: flex;
  gap: 6px;
  margin-bottom: 6px;
  padding: 0 2px 8px;
  border-bottom: 1px solid var(--color-border);
}

.monthHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: var(--font-size-choice);
  font-weight: var(--font-weight-medium);
}

.weekdays,
.days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
}

.weekdays span {
  height: 22px;
  line-height: 22px;
  font-size: var(--font-size-caption);
  color: var(--color-text-faint);
  text-align: center;
}

.day {
  position: relative;
  height: 34px;
  border-radius: var(--radius-icon-box);
  font-size: var(--font-size-footnote);
  font-variant-numeric: tabular-nums;
  transition-property: background-color, scale;
  transition-duration: 120ms;
  transition-timing-function: var(--motion-easing);
}

@media (hover: hover) and (pointer: fine) {
  .day:hover:not(:disabled) {
    background: var(--color-raised);
  }
}

.day:active:not(:disabled) {
  scale: 0.94;
}

.dayToday {
  box-shadow: inset 0 0 0 1.5px var(--color-text);
  font-weight: var(--font-weight-semibold);
}

.dayFuture {
  color: var(--color-text-muted);
}

/* The first day of a period: a thin mark on its left edge. */
.dayPeriodStart::before {
  content: '';
  position: absolute;
  top: 7px;
  bottom: 7px;
  left: -1px;
  width: 2px;
  border-radius: 1px;
  background: var(--color-border-strong);
}

.day[aria-pressed='true'] {
  background: var(--color-text);
  color: var(--color-bg);
}

.day:disabled {
  opacity: 0.35;
  color: var(--color-text-faint);
  cursor: default;
}

.periodLine {
  margin-top: 8px;
  padding: 8px 4px 2px;
  border-top: 1px solid var(--color-border);
  font-size: var(--font-size-choice-note);
  line-height: 1.4;
  color: var(--color-text-muted);
}

/* ── Mobile browser: the add bar and the sheet ─────────────────────────── */
.addBar {
  position: fixed;
  z-index: 10;
  right: 12px;
  bottom: calc(var(--layout-tab-bar-height) + env(safe-area-inset-bottom) + 12px);
  display: flex;
  align-items: center;
  width: calc(100% - 24px);
  height: 52px;
  overflow: hidden;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-fab);
  background: var(--color-card);
  color: var(--color-text-faint);
  box-shadow: 0 10px 30px -10px var(--color-shadow);
  text-align: left;
  transition-property: width, height, background-color, border-color, scale;
  transition-duration: 240ms;
  transition-timing-function: var(--motion-easing);
}

.addBar:active {
  scale: 0.97;
}

.addBarIcon {
  display: grid;
  flex: none;
  place-items: center;
  width: 54px;
  height: 100%;
  color: var(--color-text);
  transition: color 220ms var(--motion-easing);
}

.addBarText {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding-right: 8px;
  font-size: var(--font-size-body);
  white-space: nowrap;
  transition-property: opacity, translate;
  transition-duration: 140ms, 240ms;
  transition-timing-function: var(--motion-easing);
}

/* Scrolled down: the bar becomes the floating button. */
.addBarMini {
  width: var(--layout-fab-size);
  height: var(--layout-fab-size);
  border-color: var(--color-text);
  background: var(--color-text);
}

.addBarMini .addBarIcon {
  color: var(--color-bg);
}

.addBarMini .addBarText {
  opacity: 0;
  translate: 10px 0;
}

.sheet {
  position: fixed;
  z-index: 41;
  inset: auto 0 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 92dvh;
  overflow: auto;
  padding: 8px 0 calc(16px + env(safe-area-inset-bottom));
  border-radius: var(--radius-dialog) var(--radius-dialog) 0 0;
  background: var(--color-card);
  transition: translate 300ms var(--motion-easing);
}

.sheet[data-starting-style],
.sheet[data-ending-style] {
  translate: 0 100%;
}

.backdrop {
  position: fixed;
  z-index: 40;
  inset: 0;
  background: var(--color-dialog-scrim);
  transition: opacity 200ms var(--motion-easing);
}

.backdrop[data-starting-style],
.backdrop[data-ending-style] {
  opacity: 0;
}

.sheetHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--layout-screen-padding-x);
}

.sheetCancel {
  height: 32px;
  font-size: var(--font-size-body);
  color: var(--color-text-muted);
}

.sheetAmount {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 4px;
  padding: 14px var(--layout-screen-padding-x) 6px;
  font-variant-numeric: tabular-nums;
}

.sheetSign {
  font-size: var(--font-size-amount-md);
  color: var(--color-text-faint);
}

.sheetValue {
  width: 7ch;
  border: 0;
  outline: 0;
  background: none;
  font: inherit;
  font-size: var(--font-size-hero);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tightest);
  text-align: center;
  color: var(--color-text);
}

.sheetValue::placeholder {
  color: var(--color-bar-grey);
}

.sheetSection {
  padding: 6px var(--layout-screen-padding-x);
}

.scrollRow {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.categoryTile {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 64px;
  font-size: var(--font-size-caption);
  color: var(--color-text-muted);
}

.categoryTile[aria-checked='true'] {
  color: var(--color-text);
  font-weight: var(--font-weight-medium);
}

.categoryCircle {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-pill);
  color: var(--chip-colour);
  background: color-mix(in srgb, var(--chip-colour) 13%, transparent);
}

.categoryTile[aria-checked='true'] .categoryCircle {
  box-shadow: 0 0 0 2px var(--chip-colour);
}

.inlinePick {
  margin: 0 var(--layout-screen-padding-x) 10px;
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.inlinePick .item {
  height: 46px;
}

.inlinePick .day {
  height: 40px;
}

.sheetFoot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px var(--layout-screen-padding-x) 0;
}

.sheetFoot > button:last-child {
  flex: 1;
}

@media (prefers-reduced-motion: reduce) {
  .open,
  .sheet,
  .addBar,
  .addBarText,
  .popup {
    animation: none;
    transition-duration: 0ms;
  }
}
```

Before you save, check the custom properties used here against `tokensCss()`: `--font-size-amount-key` (22),
`--font-size-amount-md` (28), `--font-size-hero` (44), `--radius-fab`, `--layout-fab-size`,
`--layout-tab-bar-height`, `--color-bar-grey`, `--color-text-faint`. The mockup's composer amount is 26 px; the
nearest token is `amountKey` (22) or `amountMd` (28): use `amountMd` if it looks closer in the Task 9 screenshot.
Base UI sets `--transform-origin` on the positioner and `data-starting-style` / `data-ending-style` /
`data-popup-open`; check those names in `node_modules/@base-ui/react`. Run the `src/ui` tests: the CSS guard
must pass (no `50%` radius, no raw colours, no raw font sizes).

- [x] **Step 2: Lint, test, commit**

Run: `rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui`
Expected: no `lint/…` lines; tests pass.

```bash
git add apps/web/src/ui/composer/composer.module.css
git commit -m "feat(web): styles of the transaction composer"
```

---

### Task 6: Web — `DatePicker`, `WhereField`, `ComposerChips`

**Files:**
- Create: `apps/web/src/ui/composer/DatePicker.tsx`
- Create: `apps/web/src/ui/composer/WhereField.tsx`
- Create: `apps/web/src/ui/composer/ComposerChips.tsx`

- [x] **Step 1: Write `DatePicker`**

```tsx
// apps/web/src/ui/composer/DatePicker.tsx
'use client';

import {
  addMonths,
  compareLocalDate,
  type LocalDate,
  monthGrid,
  parseLocalDate,
  type PeriodDef,
  periodContaining,
  type YearMonth,
} from '@saldo/core';
import { useState } from 'react';
import { Icon } from '../Icon';
import styles from './composer.module.css';
import type { ComposerStrings } from './types';

/**
 * Oggi / Ieri, then the month with ‹ › (docs/redesign.md 2.3). Days outside `min`…`max` are off. The line
 * under the grid says which period the chosen date goes into.
 */
export function DatePicker({
  value,
  onChange,
  today,
  def,
  min,
  max,
  strings,
}: {
  value: LocalDate;
  onChange: (date: LocalDate) => void;
  today: LocalDate;
  def: PeriodDef;
  min: LocalDate;
  max: LocalDate;
  strings: ComposerStrings;
}) {
  const start = parseLocalDate(value);
  const [month, setMonth] = useState<YearMonth>({ year: start.year, month: start.month });
  const grid = monthGrid(month, 'monday');
  const yesterday = periodSafeYesterday(today);
  const first = parseLocalDate(min);
  const last = parseLocalDate(max);
  const canBack = month.year * 12 + month.month > first.year * 12 + first.month;
  const canForward = month.year * 12 + month.month < last.year * 12 + last.month;
  const periodStart = (date: LocalDate) => periodContaining(def, date).start === date;

  return (
    <div>
      <div className={styles.quick}>
        {[
          { date: today, label: strings.today },
          { date: yesterday, label: strings.yesterday },
        ].map((quick) => (
          <button
            key={quick.date}
            type="button"
            className={styles.chip}
            aria-pressed={quick.date === value}
            onClick={() => onChange(quick.date)}
          >
            {quick.label}
          </button>
        ))}
      </div>
      <div className={styles.monthHead}>
        <button
          type="button"
          className={styles.sign}
          onClick={() => setMonth(addMonths(month, -1))}
          disabled={!canBack}
          aria-label={strings.previousMonth}
        >
          <Icon name="chevL" size={14} />
        </button>
        <span>{strings.monthTitle(month.year, month.month)}</span>
        <button
          type="button"
          className={styles.sign}
          onClick={() => setMonth(addMonths(month, 1))}
          disabled={!canForward}
          aria-label={strings.nextMonth}
        >
          <Icon name="chevR" size={14} />
        </button>
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {strings.weekdays.map((day, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two weekdays share an initial (M, M)
          <span key={index}>{day}</span>
        ))}
      </div>
      <div className={styles.days}>
        {grid.map((cell) => {
          if (!cell.inMonth) return <span key={cell.date} />;
          const off = compareLocalDate(cell.date, min) < 0 || compareLocalDate(cell.date, max) > 0;
          const classes = [
            styles.day,
            cell.date === today ? styles.dayToday : '',
            compareLocalDate(cell.date, today) > 0 ? styles.dayFuture : '',
            periodStart(cell.date) ? styles.dayPeriodStart : '',
          ].join(' ');
          return (
            <button
              key={cell.date}
              type="button"
              className={classes}
              disabled={off}
              aria-pressed={cell.date === value}
              onClick={() => onChange(cell.date)}
            >
              {parseLocalDate(cell.date).day}
            </button>
          );
        })}
      </div>
      <p className={styles.periodLine}>{strings.periodLine(value)}</p>
    </div>
  );
}

function periodSafeYesterday(today: LocalDate): LocalDate {
  const { year, month, day } = parseLocalDate(today);
  const date = new Date(Date.UTC(year, month - 1, day - 1));
  return date.toISOString().slice(0, 10);
}
```

Before you save:
- Replace `periodSafeYesterday` with the core helper: `dateChoices(today)` (in `views/transactionForm.ts`) gives
  today and yesterday, or use `addDays(today, -1)` from `dates.ts`. AGENTS.md forbids `new Date(localDate)`-style
  date maths in apps. Delete the local function.
- Note (done): `monthGrid` returns rows (`CalendarDay[][]`), so the grid uses `grid.flat()`. The quick chips use `dateChoices(today)`; `ComposerChips` types `popupClass` as `string | undefined` (CSS module keys are optional) and has the «Crea «X»» line.
- Check `monthGrid`'s return type in `calendar.ts` (`CalendarDay`): the code assumes `{ date, inMonth }`. Use the
  real fields. Check the `FirstWeekday` value (`'monday'`).

- [x] **Step 2: Write `WhereField`**

```tsx
// apps/web/src/ui/composer/WhereField.tsx
'use client';

import type { PayeeSuggestion } from '@saldo/core';
import { type KeyboardEvent, useId, useState } from 'react';
import styles from './composer.module.css';

/**
 * «Dove — es. Esselunga» with its suggestions under it (a combobox). ↑ ↓ move, Enter picks the highlighted
 * one, Escape closes the list. With the list closed, Enter submits the composer's form.
 */
export function WhereField({
  value,
  onChange,
  onPick,
  suggest,
  placeholder,
  label,
  autoFocus = false,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onPick: (payee: PayeeSuggestion) => void;
  suggest: (query: string) => readonly PayeeSuggestion[];
  placeholder: string;
  label: string;
  autoFocus?: boolean;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const list = open ? suggest(value) : [];

  const pick = (payee: PayeeSuggestion) => {
    onPick(payee);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (list.length === 0) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const by = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => (current + by + list.length) % list.length);
    } else if (event.key === 'Enter') {
      const payee = list[active];
      if (payee === undefined) return;
      event.preventDefault();
      pick(payee);
    } else if (event.key === 'Escape') {
      // Close the list only: the composer must not see this Escape.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <>
      <input
        className={className ?? styles.where}
        value={value}
        placeholder={placeholder}
        aria-label={label}
        role="combobox"
        aria-expanded={list.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={list.length > 0 ? `${id}-${active}` : undefined}
        autoComplete="off"
        // biome-ignore lint/a11y/noAutofocus: the composer opens on a click or a key and the user types at once
        autoFocus={autoFocus}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {list.length === 0 ? null : (
        <div className={styles.suggestions} id={`${id}-list`} role="listbox" aria-label={label}>
          {list.map((payee, index) => (
            <button
              key={payee.description}
              id={`${id}-${index}`}
              type="button"
              role="option"
              aria-selected={index === active}
              className={styles.suggestion}
              // Before the input's blur closes the list.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(payee);
              }}
            >
              {payee.description}
              <span className={styles.suggestionMeta}>{payee.count}×</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
```

- [x] **Step 3: Write `ComposerChips`**

```tsx
// apps/web/src/ui/composer/ComposerChips.tsx
'use client';

import { Popover } from '@base-ui/react';
import { canCreateTag, type LocalDate, tagSuggestions } from '@saldo/core';
import { type ReactNode, useState } from 'react';
import { CategoryGrid } from '../form/CategoryGrid';
import { Icon } from '../Icon';
import styles from './composer.module.css';
import { DatePicker } from './DatePicker';
import type { ComposerProps } from './types';
import type { ComposerState } from './useComposer';

/**
 * The chips under the composer line: Categoria, Conto (with balances), Data, Tag (many, «Nuovo tag»), Nota.
 * Each opens a popover with one click (docs/redesign.md 2.3). Choosing closes it.
 */
export function ComposerChips({
  state,
  props,
  dateRange,
  showNote,
  onToggleNote,
}: {
  state: ComposerState;
  props: ComposerProps;
  dateRange: { min: LocalDate; max: LocalDate };
  showNote: boolean;
  onToggleNote: () => void;
}) {
  const { values } = state;
  const { strings } = props;
  const category = props.categories.find((item) => item.id === values.categoryId);
  const account = props.accounts.find((item) => item.id === values.accountId);
  const [open, setOpen] = useState<'category' | 'account' | 'date' | 'tag' | null>(null);
  const [tagQuery, setTagQuery] = useState('');

  const chip = (
    key: 'category' | 'account' | 'date' | 'tag',
    label: ReactNode,
    set: boolean,
    popupClass: string,
    body: ReactNode,
  ) => (
    <Popover.Root open={open === key} onOpenChange={(next) => setOpen(next ? key : null)}>
      <Popover.Trigger className={`${styles.chip} ${set ? styles.chipSet : ''}`}>
        {label}
        <Icon name="chevD" size={12} className={styles.chipCaret} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="start">
          <Popover.Popup className={`${styles.popup} ${popupClass}`}>{body}</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );

  const createTag = async () => {
    const id = await props.onCreateTag(tagQuery.trim());
    if (id !== null) state.toggleTag(id);
    setTagQuery('');
  };

  const tagLabel =
    values.tagIds.length === 0
      ? `# ${strings.tag}`
      : values.tagIds
          .map((id) => props.tags.find((tag) => tag.id === id)?.name)
          .filter((name): name is string => name !== undefined)
          .map((name) => `#${name}`)
          .join(' ');

  return (
    <>
      {chip(
        'category',
        category?.name ?? strings.category,
        category !== undefined,
        styles.popupCategories,
        <CategoryGrid
          label={strings.category}
          columns={3}
          categories={props.categories}
          selected={values.categoryId}
          onSelect={(id) => {
            state.set({ categoryId: id });
            setOpen(null);
          }}
        />,
      )}
      {chip(
        'account',
        <>
          <Icon name="card" size={14} />
          {account?.name ?? strings.account}
        </>,
        account !== undefined,
        styles.popupList,
        // biome-ignore lint/a11y/useSemanticElements: a list of choices drawn as buttons
        <div role="radiogroup" aria-label={strings.account}>
          {props.accounts.map((item) => (
            // biome-ignore lint/a11y/useSemanticElements: one choice of the radio group above
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={item.id === values.accountId}
              className={styles.item}
              onClick={() => {
                state.set({ accountId: item.id });
                setOpen(null);
              }}
            >
              <span className={styles.check}>
                {item.id === values.accountId ? <Icon name="check" size={14} /> : null}
              </span>
              {item.name}
              <span className={styles.itemMeta}>{item.balanceLabel}</span>
            </button>
          ))}
        </div>,
      )}
      {chip(
        'date',
        <>
          <Icon name="cal" size={14} />
          {values.date === props.today ? strings.today : strings.shortDate(values.date)}
        </>,
        values.date !== props.today,
        styles.popupDate,
        <DatePicker
          value={values.date}
          onChange={(date) => {
            state.set({ date });
            setOpen(null);
          }}
          today={props.today}
          def={props.def}
          min={dateRange.min}
          max={dateRange.max}
          strings={strings}
        />,
      )}
      {chip(
        'tag',
        tagLabel,
        values.tagIds.length > 0,
        styles.popupList,
        <div>
          {tagSuggestions(props.tags, [], tagQuery, [], 8)
            .concat(props.tags.filter((tag) => values.tagIds.includes(tag.id)))
            .filter((tag, index, all) => all.findIndex((other) => other.id === tag.id) === index)
            .map((tag) => (
              <button
                key={tag.id}
                type="button"
                role="checkbox"
                aria-checked={values.tagIds.includes(tag.id)}
                className={styles.item}
                onClick={() => state.toggleTag(tag.id)}
              >
                <span className={styles.check}>
                  {values.tagIds.includes(tag.id) ? <Icon name="check" size={14} /> : null}
                </span>
                #{tag.name}
              </button>
            ))}
          <div className={styles.newTag}>
            <Icon name="plus" size={14} />
            <input
              className={styles.newTagInput}
              value={tagQuery}
              placeholder={strings.newTagPlaceholder}
              aria-label={strings.newTagPlaceholder}
              onChange={(event) => setTagQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && canCreateTag(props.tags, tagQuery)) {
                  event.preventDefault();
                  void createTag();
                }
              }}
            />
          </div>
        </div>,
      )}
      <button
        type="button"
        className={`${styles.chip} ${showNote || state.note !== '' ? styles.chipSet : ''}`}
        aria-expanded={showNote}
        onClick={onToggleNote}
      >
        <Icon name="pencil" size={14} />
        {strings.note}
      </button>
    </>
  );
}
```

Before you save, check: the Base UI `Popover` parts and props (`Root open onOpenChange`, `Trigger`, `Portal`,
`Positioner sideOffset align`, `Popup`) in `node_modules/@base-ui/react`; the `tagSuggestions` signature
(`tags, transactions, query, selected, limit`) — the call above passes no transactions on purpose, so the order is
by name match only; the icon names `chevD`, `card`, `cal`, `plus`, `pencil`, `check` in `packages/ui/src/icons.ts`
(use the nearest existing ones). `createTag` must show the «Crea «X»» line: add one more `.item` button above the
input when `canCreateTag(props.tags, tagQuery)` is true, with `strings.createTag(tagQuery.trim())`, that calls
`createTag`.

- [x] **Step 4: Typecheck, lint, test, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui`
Expected: no errors, no `lint/…` lines, tests pass.

```bash
git add apps/web/src/ui/composer
git commit -m "feat(web): date picker, «Dove» suggestions and the composer's chip popovers"
```

---

### Task 7: Web — `Composer` (desktop)

**Files:**
- Create: `apps/web/src/ui/composer/Composer.tsx`

- [x] **Step 1: Write the composer**

```tsx
// apps/web/src/ui/composer/Composer.tsx
'use client';

import { composerDateRange } from '@saldo/core';
import { formatMoneyParts } from '@saldo/i18n/format';
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { ignoresShortcut } from '../isEditable';
import styles from './composer.module.css';
import { ComposerChips } from './ComposerChips';
import type { ComposerProps } from './types';
import { useComposer } from './useComposer';
import { WhereField } from './WhereField';

/**
 * The desktop composer of Home and Transazioni (docs/redesign.md 2.3). Closed, it is the bar «Aggiungi una
 * spesa…» with the recent payees. A click, `N` or a digit opens it in place. Enter adds, Escape closes.
 */
export function Composer(props: ComposerProps) {
  const { strings } = props;
  const state = useComposer(props);
  const [open, setOpen] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const firstKey = useRef<string | null>(null);
  const range = composerDateRange(props.def, props.today);
  const parts = formatMoneyParts(0, props.currency, props.locale);
  const income = state.values.kind === 'income';

  // `N` or a digit anywhere on the page opens the composer. The digit becomes the first of the amount.
  useEffect(() => {
    if (open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (ignoresShortcut(event)) return;
      const digit = /^[0-9]$/.test(event.key);
      if (!digit && event.key !== 'n' && event.key !== 'N') return;
      event.preventDefault();
      firstKey.current = digit ? event.key : null;
      setOpen(true);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    amountRef.current?.focus();
    if (firstKey.current !== null) {
      state.setAmountText(firstKey.current);
      firstKey.current = null;
    }
  }, [open, state.setAmountText]);

  const close = () => {
    setOpen(false);
    setShowNote(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (state.missing !== null || busy) return;
    setBusy(true);
    const saved = await props.onSubmit(state.values, state.note);
    setBusy(false);
    if (!saved) return;
    state.reset();
    setShowNote(false);
    amountRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    close();
  };

  if (!open) {
    return (
      <button type="button" className={styles.bar} onClick={() => setOpen(true)}>
        <span className={styles.barIcon}>
          <Icon name="plus" size={18} />
        </span>
        {strings.bar}
        <span className={styles.recent}>
          {props.recent.map((payee) => (
            <span key={payee.description} className={styles.recentChip}>
              {payee.description}
            </span>
          ))}
          <kbd className={styles.kbd}>N</kbd>
        </span>
      </button>
    );
  }

  const missingText = state.missing === null ? null : missingLabel(state.missing, strings);

  return (
    <form className={styles.open} onSubmit={submit} onKeyDown={onKeyDown} noValidate>
      <div className={styles.line}>
        <button
          type="button"
          className={`${styles.sign} ${income ? styles.signIncome : ''}`}
          onClick={state.toggleSign}
          aria-label={income ? strings.switchToExpense : strings.switchToIncome}
        >
          {income ? '+' : '−'}
        </button>
        <input
          ref={amountRef}
          className={styles.amount}
          inputMode="decimal"
          placeholder={`0${parts.decimalSeparator}00`}
          aria-label={strings.amount}
          value={state.values.buffer.replace('.', parts.decimalSeparator)}
          onChange={(event) => state.setAmountText(event.target.value)}
        />
        <span className={styles.currency}>{parts.symbol}</span>
        <span className={styles.separator} aria-hidden="true" />
        <WhereField
          value={state.values.description}
          onChange={(description) => state.set({ description })}
          onPick={(payee) => state.choosePayee(payee, props.accounts.map((account) => account.id))}
          suggest={props.suggest}
          placeholder={strings.where}
          label={strings.whereShort}
        />
      </div>
      {showNote ? (
        <div className={styles.note}>
          <input
            className={styles.noteInput}
            value={state.note}
            placeholder={strings.notePlaceholder}
            aria-label={strings.note}
            onChange={(event) => state.setNote(event.target.value)}
          />
        </div>
      ) : null}
      <div className={styles.chips}>
        <ComposerChips
          state={state}
          props={props}
          dateRange={range}
          showNote={showNote}
          onToggleNote={() => setShowNote((current) => !current)}
        />
        {missingText === null ? null : <span className={styles.hint}>{missingText}</span>}
        <Button type="submit" disabled={state.missing !== null} busy={busy}>
          {strings.add} <span className={styles.kbd}>↵</span>
        </Button>
      </div>
    </form>
  );
}

function missingLabel(missing: NonNullable<ReturnType<typeof useComposer>['missing']>, strings: ComposerProps['strings']): string {
  if (missing === 'amount') return strings.missing.amount;
  if (missing === 'account') return strings.missing.account;
  return strings.missing.category;
}
```

Before you save:
- `ignoresShortcut` in `isEditable.ts` must skip events with a modifier key and events typed in an editable
  element. Read it; if it does not check `event.defaultPrevented`, leave it — the composer runs first (capture).
- The `useEffect` that consumes `firstKey` lists `state.setAmountText` as a dependency; Biome's
  `useExhaustiveDependencies` may ask for `state`. Follow Biome, but make sure the effect still runs only when
  `open` turns true (the callbacks of `useComposer` are stable).
- `Button` must accept `type="submit"`, `busy` and `disabled`.

- [x] **Step 2: Typecheck, lint, test, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui`
Expected: no errors, no `lint/…` lines, tests pass.

```bash
git add apps/web/src/ui/composer/Composer.tsx
git commit -m "feat(web): the inline transaction composer"
```

---

### Task 8: Web — `AddSheet` (mobile browser)

**Files:**
- Create: `apps/web/src/ui/composer/AddSheet.tsx`

- [x] **Step 1: Write the add bar and the sheet**

```tsx
// apps/web/src/ui/composer/AddSheet.tsx
'use client';

import { Dialog } from '@base-ui/react';
import { composerDateRange } from '@saldo/core';
import { formatMoneyParts } from '@saldo/i18n/format';
import { type CSSProperties, useEffect, useState } from 'react';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Segmented } from '../Segmented';
import styles from './composer.module.css';
import { DatePicker } from './DatePicker';
import type { ComposerProps } from './types';
import { useComposer } from './useComposer';
import { WhereField } from './WhereField';

/**
 * The mobile browser's way to add (docs/redesign.md 2.3): a bar above the tab bar that becomes the floating
 * button while the page scrolls down and comes back when it scrolls up; it opens a sheet. In the sheet, the
 * Conto and Data chips open their choice in place. The amount uses the system keyboard.
 */
export function AddSheet(props: ComposerProps) {
  const { strings } = props;
  const state = useComposer(props);
  const [open, setOpen] = useState(false);
  const [mini, setMini] = useState(false);
  const [pick, setPick] = useState<'account' | 'date' | null>(null);
  const [busy, setBusy] = useState(false);
  const range = composerDateRange(props.def, props.today);
  const parts = formatMoneyParts(0, props.currency, props.locale);
  const account = props.accounts.find((item) => item.id === state.values.accountId);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      // A few pixels of slack, so a finger resting on the screen does not flip it back and forth.
      if (Math.abs(y - last) < 6) return;
      setMini(y > last && y > 40);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const submit = async () => {
    if (state.missing !== null || busy) return;
    setBusy(true);
    const saved = await props.onSubmit(state.values, state.note);
    setBusy(false);
    if (!saved) return;
    state.reset();
    setPick(null);
    setOpen(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={`${styles.addBar} ${mini ? styles.addBarMini : ''}`} aria-label={strings.bar}>
        <span className={styles.addBarIcon}>
          <Icon name="plus" size={20} />
        </span>
        <span className={styles.addBarText} aria-hidden="true">
          {strings.bar}
          <span className={styles.recent}>
            {props.recent.slice(0, 2).map((payee) => (
              <span key={payee.description} className={styles.recentChip}>
                {payee.description}
              </span>
            ))}
          </span>
        </span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup className={styles.sheet}>
          <Dialog.Title className="visually-hidden">{strings.bar}</Dialog.Title>
          <div className={styles.sheetHead}>
            <Dialog.Close className={styles.sheetCancel}>{strings.cancel}</Dialog.Close>
            <Segmented
              label={strings.amount}
              value={state.values.kind === 'income' ? 'income' : 'expense'}
              options={[
                { value: 'expense', label: strings.expense },
                { value: 'income', label: strings.income },
              ]}
              onChange={(kind) => {
                if (kind !== state.values.kind) state.toggleSign();
              }}
            />
          </div>
          <div className={styles.sheetAmount}>
            <span className={styles.sheetSign}>{state.values.kind === 'income' ? '+' : '−'}</span>
            <input
              className={styles.sheetValue}
              inputMode="decimal"
              placeholder="0"
              aria-label={strings.amount}
              value={state.values.buffer.replace('.', parts.decimalSeparator)}
              onChange={(event) => state.setAmountText(event.target.value)}
            />
            <span className={styles.currency}>{parts.symbol}</span>
          </div>
          <div className={styles.sheetSection} style={{ position: 'relative' }}>
            <WhereField
              value={state.values.description}
              onChange={(description) => state.set({ description })}
              onPick={(payee) => state.choosePayee(payee, props.accounts.map((item) => item.id))}
              suggest={props.suggest}
              placeholder={strings.whereShort}
              label={strings.whereShort}
            />
          </div>
          <div className={`${styles.sheetSection} ${styles.scrollRow}`}>
            {props.recent.map((payee) => (
              <button
                key={payee.description}
                type="button"
                className={styles.chip}
                onClick={() => state.choosePayee(payee, props.accounts.map((item) => item.id))}
              >
                {payee.description}
              </button>
            ))}
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: a row of choices drawn as buttons */}
          <div className={`${styles.sheetSection} ${styles.scrollRow}`} role="radiogroup" aria-label={strings.category}>
            {props.categories.map((category) => (
              // biome-ignore lint/a11y/useSemanticElements: one choice of the radio group above
              <button
                key={category.id}
                type="button"
                role="radio"
                aria-checked={category.id === state.values.categoryId}
                disabled={category.disabled === true}
                className={styles.categoryTile}
                style={{ '--chip-colour': category.colour } as CSSProperties}
                onClick={() => state.set({ categoryId: category.id })}
              >
                <span className={styles.categoryCircle}>
                  <Icon name={category.icon} size={16} />
                </span>
                {category.name}
              </button>
            ))}
          </div>
          <div className={styles.sheetSection} style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={styles.chip}
              aria-expanded={pick === 'account'}
              onClick={() => setPick(pick === 'account' ? null : 'account')}
            >
              <Icon name="card" size={14} />
              {account?.name ?? strings.account}
              <Icon name="chevD" size={12} className={styles.chipCaret} />
            </button>
            <button
              type="button"
              className={styles.chip}
              aria-expanded={pick === 'date'}
              onClick={() => setPick(pick === 'date' ? null : 'date')}
            >
              <Icon name="cal" size={14} />
              {state.values.date === props.today ? strings.today : strings.shortDate(state.values.date)}
              <Icon name="chevD" size={12} className={styles.chipCaret} />
            </button>
          </div>
          {pick === 'account' ? (
            <div className={styles.inlinePick}>
              {props.accounts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.item}
                  aria-pressed={item.id === state.values.accountId}
                  onClick={() => {
                    state.set({ accountId: item.id });
                    setPick(null);
                  }}
                >
                  {item.name}
                  <span className={styles.itemMeta}>{item.balanceLabel}</span>
                </button>
              ))}
            </div>
          ) : null}
          {pick === 'date' ? (
            <div className={styles.inlinePick}>
              <DatePicker
                value={state.values.date}
                onChange={(date) => {
                  state.set({ date });
                  setPick(null);
                }}
                today={props.today}
                def={props.def}
                min={range.min}
                max={range.max}
                strings={strings}
              />
            </div>
          ) : null}
          <div className={styles.sheetFoot}>
            {state.missing === null ? null : (
              <span className={styles.hint}>
                {state.missing === 'amount'
                  ? strings.missing.amount
                  : state.missing === 'account'
                    ? strings.missing.account
                    : strings.missing.category}
              </span>
            )}
            <Button disabled={state.missing !== null} busy={busy} onClick={() => void submit()}>
              {strings.add}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
```

Before you save:
- Replace the two inline `style` attributes (`position: 'relative'`, the flex row) with classes in
  `composer.module.css` (`.sheetWhere { position: relative }`, `.sheetChips { display: flex; gap: 6px }`).
- Use the codebase's visually-hidden helper (`apps/web/src/ui/VisuallyHidden.tsx`) for the dialog title instead
  of the `visually-hidden` class, if Base UI's `Dialog.Title` accepts a `render` prop or children that way;
  otherwise wrap the text in `<VisuallyHidden>`.
- Check the Base UI `Dialog` parts (`Root`, `Trigger`, `Portal`, `Backdrop`, `Popup`, `Title`, `Close`) and the
  web `Segmented` props (`label`, `value`, `options`, `onChange`).
- The add bar is only for the phone layout: add to `composer.module.css`
  `@media (min-width: 760px) { .addBar { display: none; } }`, and to `.bar` / `.open`
  `@media (max-width: 759px) { display: none; }` so a page can render both.

- [x] **Step 2: Typecheck, lint, test, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui`
Expected: no errors, no `lint/…` lines, tests pass.

```bash
git add apps/web/src/ui/composer
git commit -m "feat(web): the add bar and the add sheet of the mobile browser"
```

---

### Task 9: Preview and visual check

**Files:**
- Create: `apps/web/app/dev/components/ComposerPreview.tsx`
- Modify: `apps/web/app/dev/components/Preview.tsx`

- [x] **Step 1: Write the preview**

```tsx
// apps/web/app/dev/components/ComposerPreview.tsx
'use client';

import { type PayeeSuggestion, payeeSuggestions, type TransactionFormValues } from '@saldo/core';
import { useState } from 'react';
import { AddSheet } from '../../../src/ui/composer/AddSheet';
import { Composer } from '../../../src/ui/composer/Composer';
import type { ComposerProps } from '../../../src/ui/composer/types';

/* Sample data only: a development tool, so its strings are not in i18n. */
const SEG = (index: number) => `var(--color-segments-${index})`;
const HISTORY = [
  { kind: 'expense', date: '2026-11-18', description: 'Mercato rionale', accountId: 'cash', categoryId: 'spesa' },
  { kind: 'expense', date: '2026-11-17', description: 'Bar Centrale', accountId: 'cash', categoryId: 'ristoranti' },
  { kind: 'expense', date: '2026-11-16', description: 'Esselunga', accountId: 'card', categoryId: 'spesa' },
] as const;
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

export function ComposerPreview() {
  const [last, setLast] = useState<string>('');
  const props: ComposerProps = {
    today: '2026-11-19',
    def: { kind: 'cycle', startDay: 27 },
    currency: 'EUR',
    minorDigits: 2,
    locale: 'it',
    accounts: [
      { id: 'main', name: 'Conto principale', icon: 'landmark', colour: SEG(0), balanceLabel: '4620,15 €' },
      { id: 'card', name: 'Carta', icon: 'card', colour: SEG(1), balanceLabel: '−791,69 €' },
      { id: 'cash', name: 'Contanti', icon: 'wallet', colour: SEG(2), balanceLabel: '85,00 €' },
    ],
    categories: [
      { id: 'spesa', name: 'Spesa', icon: 'cart', colour: SEG(0) },
      { id: 'ristoranti', name: 'Ristoranti', icon: 'utensils', colour: SEG(1) },
      { id: 'trasporti', name: 'Trasporti', icon: 'car', colour: SEG(2) },
      { id: 'casa', name: 'Casa', icon: 'house', colour: SEG(3) },
      { id: 'shopping', name: 'Shopping', icon: 'bag', colour: SEG(4) },
    ],
    tags: [
      { id: 't1', name: 'vacanza' },
      { id: 't2', name: 'lavoro' },
    ],
    defaultAccountId: 'card',
    suggest: (query) => payeeSuggestions(HISTORY, query),
    recent: HISTORY.slice(0, 2).map(
      (tx): PayeeSuggestion => ({ ...tx, count: 1, lastDate: tx.date }),
    ),
    onCreateTag: async (name) => `new-${name}`,
    onSubmit: async (values: TransactionFormValues, note: string) => {
      setLast(JSON.stringify({ ...values, note }));
      return true;
    },
    strings: {
      bar: 'Aggiungi una spesa…',
      amount: 'Importo',
      expense: 'Uscita',
      income: 'Entrata',
      switchToIncome: 'Rendi entrata',
      switchToExpense: 'Rendi uscita',
      where: 'Dove — es. Esselunga',
      whereShort: 'Dove',
      category: 'Categoria',
      account: 'Conto',
      tag: 'Tag',
      note: 'Nota',
      notePlaceholder: 'Aggiungi una nota',
      add: 'Aggiungi',
      cancel: 'Annulla',
      today: 'Oggi',
      yesterday: 'Ieri',
      previousMonth: 'Mese precedente',
      nextMonth: 'Mese successivo',
      periodLine: (date) => (date >= '2026-10-27' ? 'Periodo in corso, 27 ott – 26 nov.' : 'Va nel periodo precedente.'),
      newTagPlaceholder: 'Nuovo tag',
      createTag: (name) => `Crea «${name}»`,
      missing: { amount: 'Inserisci un importo.', account: 'Scegli il conto.', category: 'Scegli la categoria.' },
      shortDate: (date) => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]?.slice(0, 3) ?? ''}`,
      monthTitle: (year, month) => `${MONTHS[month - 1] ?? ''} ${year}`,
      weekdays: ['L', 'M', 'M', 'G', 'V', 'S', 'D'],
    },
  };
  return (
    <section>
      <Composer {...props} />
      <AddSheet {...props} />
      <pre style={{ whiteSpace: 'pre-wrap' }}>{last}</pre>
    </section>
  );
}
```

Mount it in `Preview.tsx` above `<FormPreview />`.

- [x] **Step 2: Screenshots**

Start the e2e PGlite server and `next dev` as in 2A Task 11. At 1280 (light and dark): screenshot the bar; press
`N`; type `12,50`; type `Merc` in «Dove» and screenshot the suggestions; pick one; open each chip (Categoria,
Conto, Data, Tag) and screenshot each popover; open Nota; press Enter and check the `<pre>` shows the values with
`buffer: "12.50"`, the payee's category and account, and the note. At 390 (light and dark): scroll down and check
the bar becomes the 56 px floating button; scroll up and check it comes back; tap it, fill the sheet, open the
Conto and Data choices in place, press «Aggiungi».

> Note (2026-11-20): checked at 1280 and 390, light and dark, with the e2e database and `next dev`. Fixes made: the «Aggiungi» button sat full width in the chips row (it is now in a 128 px `.submit` wrapper); the recent chips and the `N` key hint align on the centre; the amount field is 110 px wide; the sheet children do not shrink (`.sheet > * { flex: none }`), or the category row collapsed when the date picker opened. The shell's `N` is not mounted on the preview page, so «no navigation» rests on `event.defaultPrevented` in `Shortcuts.tsx`.

Check also: Escape inside the open composer closes it; Escape while the «Dove» list is open closes only the list;
`N` on the page opens the composer and does not navigate to «Nuova transazione»; a disabled day (after 26 nov or
before 1 may) cannot be chosen. Fix what is wrong. Put scripts and images in the scratchpad, never in the
repository. Stop the servers.

- [x] **Step 3: Commit**

```bash
git add apps/web/app/dev/components apps/web/src/ui/composer
git commit -m "chore(web): the composer on the development preview"
```

---

### Task 10: Gates and docs

- [x] **Step 1: Run every gate and read the output**

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` lines; typecheck clean except the known mobile `app/profile.tsx` error; no failed tests.

> Note: the whole-app test `src/styles/cssTokens.test.ts` (not only `src/ui`) rejected `border-radius: 1px` on the period-start mark of a day. The 2 px mark has no radius now.

- [x] **Step 2: Note the progress of 2.3**

In `docs/redesign.md`, leave 2.3 unticked (the Expo half is plan 2B-3) and add after its text: «(Web done:
`apps/web/src/ui/composer/`, core `payeeSuggestions`, `recentPayees`, `composerDateRange`. Expo: plan 2B-3.)»

- [x] **Step 3: Commit**

```bash
git add docs/redesign.md docs/superpowers/plans/2026-11-20-redesign-2b2-add-transaction-web.md
git commit -m "docs: the web half of the transaction composer is done"
```
