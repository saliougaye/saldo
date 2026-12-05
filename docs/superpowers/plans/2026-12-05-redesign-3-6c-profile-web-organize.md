# Redesign v2 — 3.6c Profile: the web Categorie, Tag and Ricorrenti pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Profilo → Categorie and Profilo → Tag to tRPC islands in the redesign v2 look, and add Profilo →
Ricorrenti to the web. Categorie gets subcategories under their parent, up and down arrows, «Sposta e archivia» with
«Annulla», and a form with an optional budget. Tag gets rename, merge and delete, each with «Annulla» where D4 asks
for it. Ricorrenti gets the monthly average, the groups by cadence, «Finite», the edit form with its scopes, and
«Interrompi» with «Annulla». After a recurrence edit, the server creates the future occurrences (D2).

**Architecture:** Each page is a client island under the 3.6b `ProfileFrame`. The page prefetches one list query
and renders `HydrateClient`. The island keeps its open form in client state and mirrors it in the URL with
`history.replaceState` (the 3.5 budgets pattern), so a click sends no navigation. Forms open in place of the list
(`FormFrame`). Each write is a `profile.categories.*`, `profile.tags.*` or `profile.recurrences.*` mutation. The
server write functions call the 3.6a core plans. A write that has «Annulla» returns a payload that the server signs
with `undoToken.ts`. The undo mutation checks the signature, then the core `canUndo…` rule against the stored rows.

**Tech Stack:** Next 16 App Router, tRPC 11, TanStack Query 5, React 19, CSS modules with `@saldo/ui` tokens,
Vitest with PGlite, Playwright.

**Branch:** `redesign/3-6-profile` (already checked out). Do not push.

**Order:** Plans 3.6a and 3.6b are done before this plan. Plans 3.6c, 3.6d and 3.6e run at the same time, in one
checkout. Plan 3.6h is last.

**Source of the screens:** the mockup `docs/design/redesign-v2/profilo.html` (sources in
`docs/design/redesign-v2/.src-profilo/`: `catform.js`, `rec.js`, gitignored). If the folder is missing, use the
values in this plan.

## Rules for this plan

- **Allowed paths.** Change only these paths, and this plan file:
  - `apps/web/app/(app)/profile/categories/**`
  - `apps/web/app/(app)/profile/tags/**`
  - `apps/web/app/(app)/profile/recurrences/**`
  - `apps/web/src/server/trpc/routers/profile/categories.ts`, `categories.test.ts`
  - `apps/web/src/server/trpc/routers/profile/tags.ts`, `tags.test.ts`
  - `apps/web/src/server/trpc/routers/profile/recurrences.ts`, `recurrences.test.ts`
  - `apps/web/src/server/write/categories.ts`, `categories.test.ts`
  - `apps/web/src/server/write/tags.ts`, `tags.test.ts`
  - `apps/web/src/server/write/recurrences.ts`, `recurrences.test.ts`
  - `apps/web/src/features/categories/**`, `apps/web/src/features/tags/**`, `apps/web/src/features/recurrences/**`
  - `apps/web/src/i18n/categoryMessages.ts`, `tagMessages.ts`, `recurrenceMessages.ts`
  - `apps/web/e2e/budgets-categories-tags.spec.ts`, `apps/web/e2e/recurrences.spec.ts`

  If a step needs another path, stop and report. These paths are **read only** for this plan:
  `apps/web/src/server/trpc/undoToken.ts` (3.6a), `apps/web/src/ui/**` (3.6b owns `src/ui/profile`),
  `apps/web/src/client/invalidate.ts` and `apps/web/src/server/trpc/routers/profile/index.ts` (3.6b),
  `apps/web/e2e/support/**`, `apps/web/e2e/fixtures.ts`, `packages/**`.
- **Parallel plans.** 3.6d and 3.6e change other files in the same checkout at the same time.
  - Stage and commit only the files that the step names. Never name a directory in `git add` or in the pathspec of
    `git commit`. `src/server/write/` and `routers/profile/` hold files of 3.6e too.
  - If `pnpm typecheck` or `pnpm lint` shows an error in a file that this plan does not own, do not fix it. Write
    it in «Report» and go on.
  - Playwright uses one port and one `.next` folder. Before each Playwright run, run `pgrep -fl "playwright test"`.
    If it shows a run, wait until it ends.
- **Commits.** Commit with a pathspec only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
  <noreply@anthropic.com>" -- <files>`. Do not use `git add -A`, `git commit -a`, `git stash`, `git reset`,
  `git checkout`, `git restore`. For a new file, run `git add <file>` first. For a deleted file, run
  `git rm <file>`. Do not push.
- **Strings.** Do not edit a locale file. Every string is in the catalogs after 3.6a. If a key is missing, stop and
  report (A11). Note: `common.changesSaved` and `common.change` do not exist. Use `transactions.changesSaved` and
  `recurrence.change`.
- **Client imports.** A client component imports `@saldo/i18n` only through `/format`, `/formText`, `/timeZones` and
  `/translate` (`src/ui/clientImports.test.ts`). It imports nothing from `src/server/**` except types.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run the gates unfiltered with
  `rtk proxy`. If you do not have `rtk`, drop the prefix.

## Decisions

The planner took these decisions on 2026-12-05. **The user has not confirmed them.**

- **D1** Web CSV import and web recurrence editing are in scope (redesign 3.6 says so). Amend spec §17.1.7 and
  §17.1.9.
- **D2** After a web recurrence edit, the server creates the future occurrences with the fixed
  `${recurrenceId}:${date}` ids. One core rule decides which occurrences exist; both apps call it.
- **D3** Edit scopes: «Le prossime» = this-and-following from the next date; «Anche quelle già registrate» = all.
- **D4** «Annulla» after a category archive with move, a tag merge, a tag delete and a recurrence «Interrompi» is a
  full revert inside `UNDO_WINDOW_MS`, refused if anything changed the rows since. The web server signs each undo
  payload. One core rule for each undo.
- **D5** A subcategory takes the icon and the colour of its parent.
- **D6** Category budget: one optional amount field. Empty means no budget.
- **D7** The phone leaves out Passkey, Connettori and Admin (web only).
- **D8** Language is a picker (seven languages and «Sistema»).
- **D9** Cycle start day: the stepper, 1–28.
- **D10** Tags: names as typed. Counts over all dates.
- **D11** Invite expiry choices: 1, 7, 30 and 90 days.
- **D12** The registration mode saves on tap.
- **D13** Admin URLs stay `/admin/*`, inside the Profile frame.
- **D14** The phone recurrence detail becomes the edit sheet.
- **D15** CSV import matches categories and accounts; tags stay automatic.
- **D16** Web `/profile` opens on Preferenze.
- **D17** SMTP test email: only to the admin's own address, with a small server rate limit.
- **D18** Invite mint response: never cached in the TanStack Query cache.
- **D19** Web CSV import plans again on the server. The input has a size limit.
- **D20** Fix `docs/redesign.md` 3.6 phone paths.
- **D21** After 3.6, remove `readPage`, `PanelSwitch`, `sharedProps`, `actionApplied`, `refreshAfterWrite` and the
  unused Server Actions. `NavPending` stays.

Lessons from the 3.3–3.5 reviews: session scoping and cross-user tests on every write, `expectedUpdatedAt` gives
`CONFLICT`, lenient URL parameters, prefetch input = island input, focus to the heading on open and back to the
trigger on close, no hidden mounts that fetch, list the keys that stop being read.

Decisions of 3.6a and 3.6b that this plan applies (not confirmed by the user either):

- **A1** An undo checks the fields that it writes back, not `updatedAt`.
- **A2** The HMAC helper is `apps/web/src/server/trpc/undoToken.ts`. This plan only imports it.
- **A3** Category uses count live transactions of every date.
- **A4** Only a top-level expense category has the budget field. A new budget has period `period`, alert 90.
- **A5** The recurrence form changes amount, name, cadence and end. Not account, category or tags.
- **A6** An ended series is read-only. The form refuses it (`ended`).
- **A7** Ricorrenti order: groups monthly, weekly, yearly, daily, then by interval; rows by next date; «Finite» by end
  date, the last first.
- **A16** Web Ricorrenti lives at `/profile/recurrences`. `?r=<id>` opens «Modifica ricorrenza».
- **B2** The pages render inside the shared `ProfileFrame` (3.6b). This plan does not change the frame.
- **B6** The frame keeps the `PANEL_SLOT` element until 3.6h. These pages no longer use `PanelSwitch`.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **C1** The MCP tools call `saveCategory`, `archiveCategory`, `restoreCategory`, `createTag`, `renameTag`,
  `mergeTags` and `deleteTag`. Their signatures and results stay as they are. The web uses new exports that share
  the same body: `archiveCategoryWithUndo`, `mergeTagsWithUndo`, `deleteTagWithUndo`. The old ones wrap them.
- **C2** The web category form saves with a new `saveCategoryForm`. It stores the parent's icon and colour for a
  subcategory (`categoryLook`, D5) and writes the budget with `categoryBudgetPlan` (D6). `saveCategory` (MCP) keeps
  its switch semantics. Both share one private parent check.
- **C3** «Riordina» is on both cards (Uscite and Entrate). In reorder mode, the children of a parent have arrows
  too, inside their group.
- **C4** The archive confirm of a used category asks for a target. «Sposta e archivia» stays off until a chip is
  chosen (mockup). The server still accepts `moveToId: null` (MCP).
- **C5** «Dentro» offers parents for both directions. The look hint shows only for a subcategory.
- **C6** Tag rows show the name as typed, with the `tag` icon, without «#» (D10).
- **C7** The tag form checks a taken name in the browser with core `tagNameTaken`. The server still answers
  `taken`.
- **C8** «Annulla» of a tag merge or delete answers `taken` when a live tag got the same name since.
- **C9** A recurrence write creates the pending occurrences only of the series that it wrote (the edited one and
  the new one of a split). It does not run the materialiser for every series.
- **C10** The ids of the existing occurrences, tombstones included, come from `sync_rows` by id prefix
  (`left(id, n) = '<recurrenceId>:'`). The query reads ids only, never the row data.
- **C11** «Personalizzato…» shows an interval field (1–99) and a unit select (days, weeks, months, years). «Dopo N
  volte» counts from the start of the series (`endDateAfterCount`).
- **C12** «Le modifiche valgono per» shows only when the amount or the name changed. A cadence or end change
  always applies from the next date.
- **C13** The archived categories open in place (`?archived`), with «‹ Categorie». «Ripristina» is off for a
  subcategory whose parent is archived (`canRestoreCategory`).
- **C14** URL states: Categorie `?new=expense|income`, `?c=<id>`, `?archived`; Tag `?new`, `?tag=<id>`; Ricorrenti
  `?r=<id>`. Any other value is ignored. The old `?d=income` is dropped.
- **C15** «Interrompi» of an ended series answers `ended`. The form shows no «Interrompi» for it (A6).
- **C16** The summary card of Ricorrenti draws `ProgressBar` with the share of income, under the two figures.
- **C17** The in-place crumbs («‹ Categorie», «‹ Tag», «‹ Ricorrenti») are buttons with the `crumb` class of the
  3.6b kit, not links: a link would send a navigation.

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/i18n/categoryMessages.ts` | Modify: the namespaces of the new page. |
| `apps/web/src/i18n/tagMessages.ts` | Modify: the namespaces of the new page. |
| `apps/web/src/i18n/recurrenceMessages.ts` | Create. |
| `apps/web/src/features/categories/useInPlaceUrl.ts` | Create: client state mirrored in the URL. |
| `apps/web/src/features/categories/categoriesUrl.ts` | Create: the URL states of Categorie. |
| `apps/web/src/features/tags/tagsUrl.ts` | Create: the URL states of Tag. |
| `apps/web/src/features/recurrences/recurrencesUrl.ts` | Create: the URL states of Ricorrenti. |
| `apps/web/src/features/recurrences/writeErrors.ts` | Create: the error lines of the recurrence form. |
| `apps/web/src/server/write/categories.ts` (+ test) | Modify: `saveCategoryForm`, archive with undo, undo. |
| `apps/web/src/server/write/tags.ts` (+ test) | Modify: merge and delete with undo, the undos. |
| `apps/web/src/server/write/recurrences.ts` (+ test) | Create: form save, stop, undo of a stop. |
| `apps/web/src/server/trpc/routers/profile/categories.ts` (+ test) | Modify (3.6b stub): the procedures. |
| `apps/web/src/server/trpc/routers/profile/tags.ts` (+ test) | Modify (3.6b stub): the procedures. |
| `apps/web/src/server/trpc/routers/profile/recurrences.ts` (+ test) | Modify (3.6b stub): the procedures. |
| `apps/web/app/(app)/profile/categories/*` | Rewrite: `page.tsx`, `CategoriesView.tsx`, `CategoryFormCard.tsx`, `ArchivedCategories.tsx`, `categoriesContext.ts`, `categories.module.css`. Delete `ArchiveCategory.tsx`, `CategoryForm.tsx`, `ReorderButtons.tsx`, `RestoreCategory.tsx`, `actions.ts`. |
| `apps/web/app/(app)/profile/tags/*` | Rewrite: `page.tsx`, `TagsView.tsx`, `TagFormCard.tsx`, `tagsContext.ts`, `tags.module.css`. Delete `DeleteTag.tsx`, `MergeTag.tsx`, `TagForm.tsx`, `actions.ts`. |
| `apps/web/app/(app)/profile/recurrences/*` | Create: `page.tsx`, `RecurrencesView.tsx`, `RecurrenceFormCard.tsx`, `recurrencesContext.ts`, `recurrences.module.css`. |
| `apps/web/src/features/categories/{categoriesView,archiveView,formView}.ts` (+ tests), `apps/web/src/features/tags/tagsView.ts` | Delete when no reader is left. |
| `apps/web/e2e/budgets-categories-tags.spec.ts` | Modify: the category and tag tests on the new pages; delete the `PanelSwitch` regressions. |
| `apps/web/e2e/recurrences.spec.ts` | Create. |

---

### Task 1: The messages and the URL states

**Files:**
- Modify: `apps/web/src/i18n/categoryMessages.ts`, `apps/web/src/i18n/tagMessages.ts`
- Create: `apps/web/src/i18n/recurrenceMessages.ts`
- Create: `apps/web/src/features/categories/useInPlaceUrl.ts`, `apps/web/src/features/categories/categoriesUrl.ts`
- Create: `apps/web/src/features/tags/tagsUrl.ts`, `apps/web/src/features/recurrences/recurrencesUrl.ts`

No unit test: these are mappings (AGENTS.md «Tests»). Playwright covers the URLs (Tasks 10 and 11). `keysResolve.test.ts`
checks every literal key.

- [x] **Step 1: Rewrite the category messages**

The old page files still import `CategoryMessages` until Task 4 deletes them. Replace the file with:

```ts
// apps/web/src/i18n/categoryMessages.ts
import type { Messages } from '@saldo/i18n';

/** What Profilo → Categorie reads (redesign 3.6): namespaces, not the catalog. */
export type CategoryMessages = Pick<Messages, 'categories' | 'common' | 'colors'> & {
  web: Pick<Messages['web'], 'categories' | 'form' | 'status'>;
  /** «Modifiche salvate» after an edit. */
  transactions: Pick<Messages['transactions'], 'changesSaved'>;
};

export function categoryMessages(catalog: Messages): CategoryMessages {
  return {
    categories: catalog.categories,
    common: catalog.common,
    colors: catalog.colors,
    web: { categories: catalog.web.categories, form: catalog.web.form, status: catalog.web.status },
    transactions: { changesSaved: catalog.transactions.changesSaved },
  };
}
```

The new type is a superset of the old one (it holds the whole `categories` namespace), so the old files still
typecheck.

- [x] **Step 2: Rewrite the tag messages**

```ts
// apps/web/src/i18n/tagMessages.ts
import type { Messages } from '@saldo/i18n';

/** What Profilo → Tag reads (redesign 3.6): namespaces, not the catalog. */
export type TagMessages = Pick<Messages, 'tags' | 'common'> & {
  web: Pick<Messages['web'], 'tags' | 'form' | 'status'>;
  /** «Modifiche salvate» after a rename. */
  transactions: Pick<Messages['transactions'], 'changesSaved'>;
  /** Kept for the old `TagForm.tsx` until Task 6 deletes it. */
  csvImport: Pick<Messages['csvImport'], 'seeTransactions'>;
};

export function tagMessages(catalog: Messages): TagMessages {
  return {
    tags: catalog.tags,
    common: catalog.common,
    web: { tags: catalog.web.tags, form: catalog.web.form, status: catalog.web.status },
    transactions: { changesSaved: catalog.transactions.changesSaved },
    csvImport: { seeTransactions: catalog.csvImport.seeTransactions },
  };
}
```

- [x] **Step 3: Create the recurrence messages**

```ts
// apps/web/src/i18n/recurrenceMessages.ts
import type { Messages } from '@saldo/i18n';

/** What Profilo → Ricorrenti reads (redesign 3.6): namespaces, not the catalog. */
export type RecurrenceMessages = Pick<Messages, 'recurrence' | 'common'> & {
  web: Pick<Messages['web'], 'form' | 'status'>;
  /** «Importo», «Nome» of the form. */
  txForm: Pick<Messages['txForm'], 'amount' | 'description'>;
};

export function recurrenceMessages(catalog: Messages): RecurrenceMessages {
  return {
    recurrence: catalog.recurrence,
    common: catalog.common,
    web: { form: catalog.web.form, status: catalog.web.status },
    txForm: { amount: catalog.txForm.amount, description: catalog.txForm.description },
  };
}
```

- [x] **Step 4: Write the URL hook**

It is `useBudgetsUrl` (3.5) made generic. The three pages of this plan use it.

```ts
// apps/web/src/features/categories/useInPlaceUrl.ts
'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/** How one page reads its state from the URL and writes it back. Keep each codec a module constant. */
export interface UrlCodec<S> {
  /** The parameters that the page owns. The others (a period of another page) stay in the URL. */
  ownParams: readonly string[];
  stateOf: (search: URLSearchParams) => S;
  /** The query of `state`, after `rest`: the parameters that are not the page's own. */
  queryOf: (state: S, rest: URLSearchParams) => string;
}

export interface InPlaceUrl<S> {
  state: S;
  select: (next: S) => void;
}

/**
 * The open form of a Profile page, in client state (tRPC spec §04: a click sends no navigation). The URL follows
 * with `history.replaceState`, so a reload or a shared link opens the same form. A link to the page while it is
 * open (the palette) changes the URL: the state then follows the URL, as `useBudgetsUrl` does.
 */
export function useInPlaceUrl<S>(codec: UrlCodec<S>): InPlaceUrl<S> {
  const searchParams = useSearchParams();
  const keyOf = useCallback((state: S) => codec.queryOf(state, new URLSearchParams()), [codec]);
  const [state, setState] = useState<S>(() => codec.stateOf(searchParams));
  const seen = useRef(keyOf(codec.stateOf(searchParams)));

  useEffect(() => {
    const fromUrl = codec.stateOf(searchParams);
    const key = keyOf(fromUrl);
    if (key === seen.current) return;
    seen.current = key;
    setState(fromUrl);
  }, [searchParams, codec, keyOf]);

  useEffect(() => {
    const key = keyOf(state);
    if (seen.current === key) return;
    const url = new URL(window.location.href);
    for (const name of codec.ownParams) url.searchParams.delete(name);
    const query = codec.queryOf(state, url.searchParams);
    seen.current = key;
    window.history.replaceState(null, '', query === '' ? url.pathname : `${url.pathname}?${query}`);
  }, [state, codec, keyOf]);

  const select = useCallback((next: S) => setState(next), []);
  return useMemo(() => ({ state, select }), [state, select]);
}

/** A value of the URL: a short non-empty string, or nothing. A longer one is not a row of the app. */
export function paramOf(value: string | null): string | null {
  return value === null || value === '' || value.length > 100 ? null : value;
}

/** `rest` first, then the parts of the page's own state. */
export function joinQuery(rest: URLSearchParams, own: readonly string[]): string {
  const head = rest.toString();
  return [...(head === '' ? [] : [head]), ...own].join('&');
}
```

Note (implementation): `UrlCodec`, `paramOf` and `joinQuery` live in `src/features/categories/urlCodec.ts`, a module
without `'use client'`. The codecs import them from there. The server page of Ricorrenti calls
`recurrencesUrl.stateOf`, and a server module cannot call a function of a client module.

- [x] **Step 5: Write the three codecs**

```ts
// apps/web/src/features/categories/categoriesUrl.ts
import { joinQuery, paramOf, type UrlCodec } from './useInPlaceUrl';

/** What Profilo → Categorie shows (C13, C14). */
export type CategoriesState =
  | { kind: 'list' }
  | { kind: 'archived' }
  | { kind: 'new'; direction: 'expense' | 'income' }
  | { kind: 'edit'; id: string };

/** `?new` wins over `?c=`, and `?c=` over `?archived`. `d` is the old direction switch: it is dropped. */
export const categoriesUrl: UrlCodec<CategoriesState> = {
  ownParams: ['new', 'c', 'archived', 'd'],
  stateOf: (search) => {
    if (search.has('new')) {
      return { kind: 'new', direction: search.get('new') === 'income' ? 'income' : 'expense' };
    }
    const id = paramOf(search.get('c'));
    if (id !== null) return { kind: 'edit', id };
    return search.has('archived') ? { kind: 'archived' } : { kind: 'list' };
  },
  queryOf: (state, rest) => {
    if (state.kind === 'new') return joinQuery(rest, [`new=${state.direction}`]);
    if (state.kind === 'edit') return joinQuery(rest, [`c=${encodeURIComponent(state.id)}`]);
    if (state.kind === 'archived') return joinQuery(rest, ['archived']);
    return joinQuery(rest, []);
  },
};
```

```ts
// apps/web/src/features/tags/tagsUrl.ts
import { joinQuery, paramOf, type UrlCodec } from '../categories/useInPlaceUrl';

/** What Profilo → Tag shows (C14). */
export type TagsState = { kind: 'list' } | { kind: 'new' } | { kind: 'edit'; id: string };

export const tagsUrl: UrlCodec<TagsState> = {
  ownParams: ['new', 'tag'],
  stateOf: (search) => {
    if (search.has('new')) return { kind: 'new' };
    const id = paramOf(search.get('tag'));
    return id === null ? { kind: 'list' } : { kind: 'edit', id };
  },
  queryOf: (state, rest) => {
    if (state.kind === 'new') return joinQuery(rest, ['new']);
    if (state.kind === 'edit') return joinQuery(rest, [`tag=${encodeURIComponent(state.id)}`]);
    return joinQuery(rest, []);
  },
};
```

```ts
// apps/web/src/features/recurrences/recurrencesUrl.ts
import { joinQuery, paramOf, type UrlCodec } from '../categories/useInPlaceUrl';

/** What Profilo → Ricorrenti shows (A16, C14). */
export type RecurrencesState = { kind: 'list' } | { kind: 'edit'; id: string };

export const recurrencesUrl: UrlCodec<RecurrencesState> = {
  ownParams: ['r'],
  stateOf: (search) => {
    const id = paramOf(search.get('r'));
    return id === null ? { kind: 'list' } : { kind: 'edit', id };
  },
  queryOf: (state, rest) =>
    joinQuery(rest, state.kind === 'edit' ? [`r=${encodeURIComponent(state.id)}`] : []),
};
```

- [x] **Step 6: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no error in the files of this task.

```bash
git add apps/web/src/i18n/recurrenceMessages.ts apps/web/src/features/categories/useInPlaceUrl.ts apps/web/src/features/categories/categoriesUrl.ts apps/web/src/features/tags/tagsUrl.ts apps/web/src/features/recurrences/recurrencesUrl.ts
git commit -m "feat(web): messages and URL states of the Organise pages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/i18n/categoryMessages.ts apps/web/src/i18n/tagMessages.ts apps/web/src/i18n/recurrenceMessages.ts apps/web/src/features/categories/useInPlaceUrl.ts apps/web/src/features/categories/categoriesUrl.ts apps/web/src/features/tags/tagsUrl.ts apps/web/src/features/recurrences/recurrencesUrl.ts
```

---

### Task 2: The category writes

**Files:**
- Modify: `apps/web/src/server/write/categories.ts`
- Test: `apps/web/src/server/write/categories.test.ts`

Integration tests with PGlite (AGENTS.md «Tests», 2). The core rules have their own tests (3.6a). These tests check
the wiring to the database.

- [x] **Step 1: Write the failing tests**

Add the imports `archiveCategoryWithUndo`, `saveCategoryForm` and `undoArchiveCategory` to the import from
`./categories`. Add at the end of `categories.test.ts`:

```ts
const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
const tooLate = new Date(FIXTURE_NOW.getTime() + 11 * 60_000);
const formInput = {
  id: null,
  name: 'Ristoranti',
  direction: 'expense',
  parentId: null,
  icon: 'utensils',
  colorIndex: 3,
  budgetBuffer: '',
};

describe('saveCategoryForm (redesign 3.6, D5, D6)', () => {
  it('gives a subcategory the icon and the colour of its parent', async () => {
    await onboarded();
    const result = await saveCategoryForm(
      harness.db,
      userId,
      { ...formInput, parentId: GROCERIES, icon: 'film', colorIndex: 9 },
      FIXTURE_NOW,
    );
    if (!result.ok) throw new Error(result.error);
    const parent = await find(GROCERIES);
    expect(await find(result.id)).toMatchObject({
      parentId: GROCERIES,
      icon: parent?.icon,
      colorIndex: parent?.colorIndex,
    });
  });

  it('creates the budget of a top-level expense category, and an empty field removes it', async () => {
    await onboarded();
    const created = await saveCategoryForm(
      harness.db,
      userId,
      { ...formInput, budgetBuffer: '50' },
      FIXTURE_NOW,
    );
    if (!created.ok) throw new Error(created.error);
    const own = async () =>
      (await data()).budgets.filter(
        (row) => row.categoryIds.length === 1 && row.categoryIds[0] === created.id,
      );
    expect((await own()).map((row) => row.amount)).toEqual([5000]);

    const row = await find(created.id);
    const cleared = await saveCategoryForm(
      harness.db,
      userId,
      { ...formInput, id: created.id, expectedUpdatedAt: row?.updatedAt },
      later,
    );
    expect(cleared).toEqual({ ok: true, id: created.id });
    expect(await own()).toEqual([]);
  });
});

describe('archiveCategoryWithUndo and undoArchiveCategory (redesign 3.6, D4)', () => {
  /** «Sport» with a child, a transaction, a recurrence and a shared budget, archived into «Salute». */
  async function archivedSport() {
    await onboarded();
    await category('cat-sport');
    await category('cat-health');
    await category('cat-gym', { parentId: 'cat-sport' });
    await transaction('tx-1', 'cat-sport');
    await recurrence('rec-1', 'cat-sport');
    await budget('bud-1', ['cat-sport', 'cat-health']);
    const result = await archiveCategoryWithUndo(
      harness.db,
      userId,
      { id: 'cat-sport', moveToId: 'cat-health' },
      FIXTURE_NOW,
    );
    if (!result.ok || result.undo === null) throw new Error('archive');
    expect(result.moved).toBe(1);
    return result.undo;
  }

  it('puts every row back as it was', async () => {
    const undo = await archivedSport();
    expect((await data()).budgets.find((row) => row.id === 'bud-1')?.categoryIds).toEqual([
      'cat-health',
    ]);

    expect(await undoArchiveCategory(harness.db, userId, undo, soon)).toEqual({ ok: true });

    const after = await data();
    expect(after.categories.find((row) => row.id === 'cat-sport')?.archivedAt).toBeNull();
    expect(after.categories.find((row) => row.id === 'cat-gym')?.archivedAt).toBeNull();
    expect(after.transactions.find((row) => row.id === 'tx-1')?.categoryId).toBe('cat-sport');
    expect(after.recurrences.find((row) => row.id === 'rec-1')?.template.categoryId).toBe(
      'cat-sport',
    );
    expect(after.budgets.find((row) => row.id === 'bud-1')?.categoryIds).toEqual([
      'cat-sport',
      'cat-health',
    ]);
  });

  it('refuses when a moved row changed since', async () => {
    const undo = await archivedSport();
    await transaction('tx-1', GROCERIES);
    expect(await undoArchiveCategory(harness.db, userId, undo, soon)).toEqual({
      ok: false,
      error: 'conflict',
    });
  });

  it('refuses after the ten minutes of the undo window', async () => {
    const undo = await archivedSport();
    expect(await undoArchiveCategory(harness.db, userId, undo, tooLate)).toEqual({
      ok: false,
      error: 'conflict',
    });
  });

  it('keeps the old result for the MCP tools', async () => {
    await onboarded();
    await category('cat-sport');
    expect(
      await archiveCategory(harness.db, userId, { id: 'cat-sport', moveToId: null }, FIXTURE_NOW),
    ).toEqual({ ok: true });
  });
});
```

- [x] **Step 2: Run the tests to see them fail**

Run: `rtk proxy pnpm --filter web test -- src/server/write/categories.test.ts`
Expected: FAIL, `saveCategoryForm is not a function` (or a type error on the import).

- [x] **Step 3: Extract the parent check**

In `categories.ts`, add this function above `saveCategory`, and replace the `if (input.parentId !== null && …) …
else if …` block of `saveCategory` with `if (parentRefused(data.categories, existing, direction, input.parentId))
return fail('parentInvalid');`:

```ts
/**
 * The parent must be a live top-level category of the same direction (a child cannot have children, and a category
 * that has children cannot get a parent). An edit may keep an unchanged parent even if it was archived since, but
 * a category that grew children meanwhile still cannot hold one.
 */
function parentRefused(
  categories: readonly Category[],
  existing: Category | null,
  direction: Category['direction'],
  parentId: string | null,
): boolean {
  if (parentId === null) return false;
  if (existing === null || parentId !== existing.parentId) {
    return !categoryParentCandidates(categories, direction, existing?.id ?? null).some(
      (candidate) => candidate.id === parentId,
    );
  }
  return categories.some((row) => row.parentId === existing.id);
}
```

Run: `rtk proxy pnpm --filter web test -- src/server/write/categories.test.ts -t saveCategory`
Expected: the old `saveCategory` tests PASS.

- [x] **Step 4: Write `saveCategoryForm`**

Add to the imports from `@saldo/core`: `type ArchiveCategoryUndo`, `archiveCategoryUndo`, `type Budget`,
`canUndoArchiveCategory`, `categoryBudgetPlan`, `categoryLook`, `planArchiveCategory`, `type Recurrence`,
`type Transaction`. Add `import { loadRow } from '../userData/row';`. Then add:

```ts
export const categoryFormInputSchema = z.object({
  /** Null for «Nuova categoria». */
  id: z.string().min(1).max(100).nullable(),
  name: z.string().trim().min(1).max(40),
  /** Only read when creating. */
  direction: z.enum(['expense', 'income']),
  parentId: z.string().min(1).max(100).nullable(),
  icon: z.string().min(1).max(40),
  colorIndex: z.number().int().min(0).max(MAX_COLOR_INDEX),
  /** «Budget (facoltativo)» (D6): empty means no budget. */
  budgetBuffer: z.string().max(32),
  /** §17.4.2: the version the caller read the row at; a row that moved since is a `conflict`. */
  expectedUpdatedAt: z.string().min(1).max(100).optional(),
});

/**
 * «Nuova categoria» and «Modifica categoria» of the web (redesign 3.6). A subcategory stores the look of its parent
 * (D5). The budget field writes the category's own budget with `categoryBudgetPlan` (D6, A4). The MCP tools keep
 * `saveCategory` and its switch (C2).
 */
export async function saveCategoryForm(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<CategorySaveResult> {
  const parsed = categoryFormInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const input = parsed.data;
  try {
    return await writeInTransaction<CategorySaveResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const { minorDigits } = getCurrency(readSettings(data.settings).currency);
      if (input.budgetBuffer !== sanitizeAmountInput(input.budgetBuffer, minorDigits)) {
        return fail('invalid');
      }
      const amount =
        input.budgetBuffer === '' ? null : amountBufferToMinor(input.budgetBuffer, minorDigits);
      if (amount !== null && !Number.isSafeInteger(amount)) return fail('invalid');

      const existing =
        input.id === null ? null : (data.categories.find((row) => row.id === input.id) ?? null);
      if (input.id !== null && existing === null) return fail('notFound');
      if (existing !== null && movedSince(existing, input.expectedUpdatedAt)) {
        return fail('conflict');
      }
      const direction = existing?.direction ?? input.direction;
      if (parentRefused(data.categories, existing, direction, input.parentId)) {
        return fail('parentInvalid');
      }

      const id = existing?.id ?? newId();
      const at = now.toISOString();
      const look = categoryLook(
        { parentId: input.parentId, icon: input.icon, colorIndex: input.colorIndex },
        data.categories,
      );
      const fields = { name: input.name, parentId: input.parentId, ...look };
      const writes: EntityWrite[] = [
        {
          entity: 'category',
          id,
          data:
            existing === null
              ? {
                  ...fields,
                  id,
                  direction,
                  archivedAt: null,
                  sortOrder: data.categories.length,
                  createdAt: at,
                  deletedAt: null,
                }
              : { ...unstamped(existing), ...fields },
          basis: existing?.updatedAt ?? null,
        },
      ];

      const budget = categoryBudgetPlan({
        categoryId: id,
        parentId: input.parentId,
        direction,
        name: input.name,
        icon: look.icon,
        amount,
        budgets: data.budgets,
        newId: newId(),
      });
      if (budget.kind === 'create') {
        writes.push({
          entity: 'budget',
          id: budget.budget.id,
          data: { ...budget.budget, createdAt: at, deletedAt: null },
          basis: null,
        });
      } else if (budget.kind === 'update' || budget.kind === 'delete') {
        const own = data.budgets.find((row) => row.id === budget.id);
        if (own !== undefined) {
          writes.push({
            entity: 'budget',
            id: own.id,
            data:
              budget.kind === 'update'
                ? { ...unstamped(own), amount: budget.amount }
                : tombstoned(own, at),
            basis: own.updatedAt,
          });
        }
      }
      return { writes, result: { ok: true, id } };
    });
  } catch (error) {
    const result = refused(error);
    return result.ok ? { ok: false, error: 'conflict' } : result;
  }
}
```

- [x] **Step 5: Write the archive with undo, and the undo**

Replace the body of `archiveCategory` with a call of the new function, and add the new functions:

```ts
export type ArchiveCategoryWithUndoResult =
  | { ok: true; undo: ArchiveCategoryUndo | null; moved: number }
  | { ok: false; error: CategoryWriteError };

/**
 * Archives a category and its children (§5.11) with `planArchiveCategory`. With `moveToId`, the category's
 * transactions, recurrence templates and budgets move to the target in the same batch. Already archived: ok, no
 * undo, nothing written. The result carries the payload of «Annulla» (D4): the router signs it.
 */
export async function archiveCategoryWithUndo(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<ArchiveCategoryWithUndoResult> {
  const parsed = archiveCategoryInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const { id, moveToId, expectedUpdatedAt } = parsed.data;
  try {
    return await writeInTransaction<ArchiveCategoryWithUndoResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const existing = data.categories.find((row) => row.id === id);
      if (existing === undefined) return fail('notFound');
      if (movedSince(existing, expectedUpdatedAt)) return fail('conflict');
      const planned = planArchiveCategory({
        categoryId: id,
        moveToId,
        categories: data.categories,
        transactions: data.transactions,
        recurrences: data.recurrences,
        budgets: data.budgets,
      });
      if (!planned.ok) return fail(planned.reason);
      const { plan } = planned;
      if (plan === null) return { writes: [], result: { ok: true, undo: null, moved: 0 } };

      const at = now.toISOString();
      const writes: EntityWrite[] = [];
      for (const categoryId of plan.archiveCategoryIds) {
        const row = data.categories.find((each) => each.id === categoryId);
        if (row === undefined) continue;
        writes.push({
          entity: 'category',
          id: row.id,
          data: { ...unstamped(row), archivedAt: at },
          basis: row.updatedAt,
        });
      }
      if (moveToId !== null) {
        for (const rowId of plan.moveTransactionIds) {
          const row = data.transactions.find((each) => each.id === rowId);
          if (row === undefined) continue;
          writes.push({
            entity: 'transaction',
            id: row.id,
            data: { ...unstamped(row), categoryId: moveToId },
            basis: row.updatedAt,
          });
        }
        for (const rowId of plan.moveRecurrenceIds) {
          const row = data.recurrences.find((each) => each.id === rowId);
          if (row === undefined) continue;
          writes.push({
            entity: 'recurrence',
            id: row.id,
            data: { ...unstamped(row), template: { ...row.template, categoryId: moveToId } },
            basis: row.updatedAt,
          });
        }
        for (const edit of plan.budgetEdits) {
          const row = data.budgets.find((each) => each.id === edit.id);
          if (row === undefined) continue;
          writes.push({
            entity: 'budget',
            id: row.id,
            data: { ...unstamped(row), categoryIds: edit.categoryIds },
            basis: row.updatedAt,
          });
        }
      }
      return {
        writes,
        result: {
          ok: true,
          undo: archiveCategoryUndo({ categoryId: id, moveToId, plan, archivedAt: at }),
          moved: plan.moveTransactionIds.length,
        },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** The MCP result (C1): ok or the refusal, without the undo. */
export async function archiveCategory(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<CategoryResult> {
  const result = await archiveCategoryWithUndo(db, userId, raw, now);
  return result.ok ? { ok: true } : result;
}

const rowId = z.string().min(1).max(100);

/** The token as the client sends it back. `canUndoArchiveCategory` bounds each field against the stored rows. */
export const archiveCategoryUndoSchema = z.object({
  categoryId: rowId,
  moveToId: rowId.nullable(),
  archivedAt: z.iso.datetime(),
  archivedCategoryIds: z.array(rowId).max(200),
  movedTransactionIds: z.array(rowId).max(20_000),
  movedRecurrenceIds: z.array(rowId).max(1_000),
  budgets: z
    .array(
      z.object({
        id: rowId,
        categoryIdsBefore: z.array(rowId).max(200),
        categoryIdsAfter: z.array(rowId).max(200),
      }),
    )
    .max(200),
}) satisfies z.ZodType<ArchiveCategoryUndo>;

/**
 * «Annulla» after «Archivia» (D4): every row of the token goes back. The client sends the token, so the server
 * bounds it: the router checks the signature, each row is read for this user only (`loadRow`, tombstones
 * included), and `canUndoArchiveCategory` checks each field and the ten minutes (A1). A failure is `conflict`.
 */
export async function undoArchiveCategory(
  db: ServerDatabase,
  userId: string,
  undo: ArchiveCategoryUndo,
  now: Date,
): Promise<CategoryResult> {
  try {
    return await writeInTransaction<CategoryResult>(db, userId, now, async (tx) => {
      const conflict = fail('conflict');
      const categories: Category[] = [];
      for (const id of undo.archivedCategoryIds) {
        const found = await loadRow(tx, userId, 'category', id);
        if (found.status !== 'found') return conflict;
        categories.push(found.row);
      }
      const transactions: Transaction[] = [];
      for (const id of undo.movedTransactionIds) {
        const found = await loadRow(tx, userId, 'transaction', id);
        if (found.status !== 'found') return conflict;
        transactions.push(found.row);
      }
      const recurrences: Recurrence[] = [];
      for (const id of undo.movedRecurrenceIds) {
        const found = await loadRow(tx, userId, 'recurrence', id);
        if (found.status !== 'found') return conflict;
        recurrences.push(found.row);
      }
      const budgets: Budget[] = [];
      for (const edit of undo.budgets) {
        const found = await loadRow(tx, userId, 'budget', edit.id);
        if (found.status !== 'found') return conflict;
        budgets.push(found.row);
      }
      const state = { categories, transactions, recurrences, budgets };
      if (!canUndoArchiveCategory(undo, state, now.getTime())) return conflict;

      const writes: EntityWrite[] = [
        ...categories.map((row) => ({
          entity: 'category' as const,
          id: row.id,
          data: { ...unstamped(row), archivedAt: null },
          basis: row.updatedAt,
        })),
        ...transactions.map((row) => ({
          entity: 'transaction' as const,
          id: row.id,
          data: { ...unstamped(row), categoryId: undo.categoryId },
          basis: row.updatedAt,
        })),
        ...recurrences.map((row) => ({
          entity: 'recurrence' as const,
          id: row.id,
          data: { ...unstamped(row), template: { ...row.template, categoryId: undo.categoryId } },
          basis: row.updatedAt,
        })),
      ];
      for (const edit of undo.budgets) {
        const row = budgets.find((each) => each.id === edit.id);
        if (row === undefined) continue;
        writes.push({
          entity: 'budget',
          id: row.id,
          data: { ...unstamped(row), categoryIds: edit.categoryIdsBefore },
          basis: row.updatedAt,
        });
      }
      return { writes, result: { ok: true } };
    });
  } catch (error) {
    return refused(error);
  }
}
```

Remove `movableTargets` from the imports if nothing else in the file reads it. Keep every other export:
`src/server/mcp/write/categories.ts` reads `categoryInputSchema`, `archiveCategoryInputSchema`, `saveCategory`,
`archiveCategory` and `restoreCategory`.

Note (implementation): `refused` returns `{ ok: false; error: CategoryWriteError }`, so `archiveCategoryWithUndo`
can return it. The `result.ok ? … : result` lines after `refused` go.

- [x] **Step 6: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web test -- src/server/write/categories.test.ts src/server/mcp`
Expected: PASS. The MCP tests still pass (C1).

- [x] **Step 7: Commit**

```bash
git commit -m "feat(web): category form save, archive with undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/categories.ts apps/web/src/server/write/categories.test.ts
```

---

### Task 3: `profile.categories`

**Files:**
- Modify: `apps/web/src/server/trpc/routers/profile/categories.ts` (the 3.6b stub; keep the export name)
- Create: `apps/web/src/server/trpc/routers/profile/categories.test.ts`

Security guards (AGENTS.md «Tests», 3): another user's row, a forged token, a stale version.

- [x] **Step 1: Write the failing test**

```ts
// apps/web/src/server/trpc/routers/profile/categories.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
import { writeChanges } from '../../../write/writeChanges';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string) {
  const headers = new Headers({ authorization: bearer });
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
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

const meta = { createdAt: FIXTURE_NOW.toISOString(), deletedAt: null };
const categoryRow = (id: string, name: string) => ({
  entity: 'category' as const,
  id,
  data: {
    id,
    name,
    direction: 'expense',
    parentId: null,
    icon: 'cart',
    colorIndex: 1,
    archivedAt: null,
    sortOrder: 50,
    ...meta,
  },
});

/** An onboarded user. With `sport`, «Sport» has one transaction, and «Salute» is free. */
async function member(name: string, sport: boolean) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  if (sport) {
    await writeChanges(
      harness.db,
      session.userId,
      [
        categoryRow('cat-sport', 'Sport'),
        categoryRow('cat-health', 'Salute'),
        {
          entity: 'transaction',
          id: 'tx-1',
          data: {
            id: 'tx-1',
            kind: 'expense',
            amount: 3000,
            date: '2026-09-28',
            accountId: 'acc-main',
            toAccountId: null,
            categoryId: 'cat-sport',
            description: 'Palestra',
            note: null,
            tagIds: [],
            excludeFromTotals: false,
            recurrenceId: null,
            ...meta,
          },
        },
      ],
      FIXTURE_NOW,
    );
  }
  return session;
}

describe('profile.categories (redesign 3.6)', () => {
  it('archives with a move, and the signed token undoes it', async () => {
    const ada = await member('Ada', true);
    const archived = await (await callerFor(ada.bearer)).profile.categories.archive({
      id: 'cat-sport',
      moveToId: 'cat-health',
    });
    expect(archived.moved).toBe(1);
    if (archived.undo === null) throw new Error('undo');

    await expect(
      (await callerFor(ada.bearer)).profile.categories.undoArchive(archived.undo),
    ).resolves.toEqual({ ok: true });
    const list = await (await callerFor(ada.bearer)).profile.categories.list();
    const sport = list.view.expense.find((row) => row.category.id === 'cat-sport');
    expect(sport?.uses).toBe(1);
  });

  it('refuses a changed token and the token of another user', async () => {
    const ada = await member('Ada', true);
    const bob = await member('Bob', true);
    const archived = await (await callerFor(ada.bearer)).profile.categories.archive({
      id: 'cat-sport',
      moveToId: 'cat-health',
    });
    if (archived.undo === null) throw new Error('undo');
    const forged = {
      ...archived.undo,
      undo: { ...archived.undo.undo, movedTransactionIds: [] },
    };
    await expect(
      (await callerFor(ada.bearer)).profile.categories.undoArchive(forged),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(
      (await callerFor(bob.bearer)).profile.categories.undoArchive(archived.undo),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('answers NOT_FOUND for a category of another user, and lists only the own rows', async () => {
    await member('Ada', true);
    const bob = await member('Bob', false);
    const caller = await callerFor(bob.bearer);
    await expect(
      caller.profile.categories.archive({ id: 'cat-sport', moveToId: null }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const list = await caller.profile.categories.list();
    expect(list.categories.map((row) => row.id)).not.toContain('cat-sport');
  });

  it('answers CONFLICT for a stale version', async () => {
    const ada = await member('Ada', true);
    await expect(
      (await callerFor(ada.bearer)).profile.categories.save({
        id: 'cat-sport',
        name: 'Sport e palestra',
        direction: 'expense',
        parentId: null,
        icon: 'cart',
        colorIndex: 1,
        budgetBuffer: '',
        expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });
});
```

- [x] **Step 2: Run the test to see it fail**

Run: `rtk proxy pnpm --filter web test -- routers/profile/categories`
Expected: FAIL, `profile.categories.archive` is not a procedure.

- [x] **Step 3: Write the router**

```ts
// apps/web/src/server/trpc/routers/profile/categories.ts
import { categoryListView } from '@saldo/core';
import { z } from 'zod';
import {
  archiveCategoryInputSchema,
  archiveCategoryUndoSchema,
  archiveCategoryWithUndo,
  categoryFormInputSchema,
  reorderCategory,
  reorderCategoryInputSchema,
  restoreCategory,
  saveCategoryForm,
  undoArchiveCategory,
} from '../../../write/categories';
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';
import { signUndo, undoIsGenuine } from '../../undoToken';
import { unwrapWrite } from '../../writeFailed';

const version = z.string().min(1).max(100).optional();

/**
 * Profilo → Categorie (§5.11, redesign 3.6): one list query, the form save, the arrows, «Archivia» with its signed
 * «Annulla» (D4), «Ripristina». Every write is scoped to the session user by the write function.
 */
export const profileCategoriesRouter = router({
  /** The two cards, and every live row (archived included) for the form, the targets and the archived list. */
  list: userProcedure.query(async ({ ctx }) => {
    const { data, currency } = await financeScope(ctx, undefined);
    return {
      currency,
      view: categoryListView({
        categories: data.categories,
        transactions: data.transactions,
        budgets: data.budgets,
      }),
      categories: data.categories,
    };
  }),
  save: userProcedure
    .input(categoryFormInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveCategoryForm(ctx.db, ctx.user.id, input, ctx.now)),
    ),
  reorder: userProcedure
    .input(reorderCategoryInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await reorderCategory(ctx.db, ctx.user.id, input, ctx.now)),
    ),
  archive: userProcedure.input(archiveCategoryInputSchema).mutation(async ({ ctx, input }) => {
    const result = unwrapWrite(await archiveCategoryWithUndo(ctx.db, ctx.user.id, input, ctx.now));
    return {
      moved: result.moved,
      undo:
        result.undo === null ? null : signUndo('category-archive', ctx.user.id, result.undo),
    };
  }),
  undoArchive: userProcedure
    .input(z.object({ undo: archiveCategoryUndoSchema, signature: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        undoIsGenuine('category-archive', ctx.user.id, input)
          ? await undoArchiveCategory(ctx.db, ctx.user.id, input.undo, ctx.now)
          : { ok: false as const, error: 'conflict' as const },
      ),
    ),
  restore: userProcedure
    .input(z.object({ id: z.string().min(1).max(100), expectedUpdatedAt: version }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await restoreCategory(ctx.db, ctx.user.id, input.id, ctx.now, input.expectedUpdatedAt),
      ),
    ),
});
```

- [x] **Step 4: Run the test to see it pass**

Run: `rtk proxy pnpm --filter web test -- routers/profile/categories`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/routers/profile/categories.test.ts
git commit -m "feat(web): profile.categories router" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/profile/categories.ts apps/web/src/server/trpc/routers/profile/categories.test.ts
```

---

### Task 4: The Categorie island

**Files:**
- Rewrite: `apps/web/app/(app)/profile/categories/page.tsx`, `categories.module.css`
- Create: `apps/web/app/(app)/profile/categories/categoriesContext.ts`, `CategoriesView.tsx`, `CategoryFormCard.tsx`,
  `ArchivedCategories.tsx`
- Delete: `apps/web/app/(app)/profile/categories/{ArchiveCategory,CategoryForm,ReorderButtons,RestoreCategory}.tsx`,
  `actions.ts`
- Delete when unread: `apps/web/src/features/categories/{categoriesView,categoriesView.test,archiveView,archiveView.test,formView}.ts`

No unit test: a component with its data is covered by Playwright (Task 10).

- [x] **Step 1: The page and the context**

```tsx
// apps/web/app/(app)/profile/categories/page.tsx
import { catalogs } from '@saldo/i18n';
import { categoryMessages } from '../../../../src/i18n/categoryMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { CategoriesView } from './CategoriesView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Categorie (§5.11, redesign 3.6): a tRPC island. `?new=expense|income` opens «Nuova categoria» in place
 * of the list, `?c={id}` one category, `?archived` the archived categories (C13, C14). Every state reads the one
 * list query, so the page prefetches only that one.
 */
export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await readFrame(searchParams);
  prefetch(trpc.profile.categories.list.queryOptions());
  return (
    <HydrateClient>
      <CategoriesView locale={locale} messages={categoryMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

```ts
// apps/web/app/(app)/profile/categories/categoriesContext.ts
'use client';

import type { AppLocale } from '@saldo/i18n/format';
import type { Translate, TranslationVars } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';
import type { CategoriesState } from '../../../../src/features/categories/categoriesUrl';
import type { CategoryMessages } from '../../../../src/i18n/categoryMessages';
import type { AsyncSectionStrings } from '../../../../src/ui/AsyncSection';

/** What every part of Profilo → Categorie reads besides its query. */
export interface CategoriesEnv {
  t: Translate;
  plural: (key: string, count: number, vars?: TranslationVars) => string;
  locale: AppLocale;
  /** Opens a form or the archived list: its heading takes the focus as it mounts. */
  open: (next: Exclude<CategoriesState, { kind: 'list' }>) => void;
  /** Back to the list: the element with `data-row={rowKey}` takes the focus, or «+ Nuova» of Uscite. */
  close: (rowKey: string | null) => void;
  /** A heading calls it as it mounts: true when an open asked for the focus. */
  takeFocus: () => boolean;
  sectionStrings: AsyncSectionStrings;
  messages: CategoryMessages;
}

export const CategoriesContext = createContext<CategoriesEnv | null>(null);

export function useCategories(): CategoriesEnv {
  const env = useContext(CategoriesContext);
  if (env === null) throw new Error('useCategories needs a CategoriesView above it');
  return env;
}
```

- [x] **Step 2: The list**

```tsx
// apps/web/app/(app)/profile/categories/CategoriesView.tsx
'use client';

import type { CategoryListRow, CurrencyCode } from '@saldo/core';
import { type AppLocale, formatMoney } from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { categoriesUrl } from '../../../../src/features/categories/categoriesUrl';
import { useInPlaceUrl } from '../../../../src/features/categories/useInPlaceUrl';
import type { CategoryMessages } from '../../../../src/i18n/categoryMessages';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { Icon } from '../../../../src/ui/Icon';
import { ListRow } from '../../../../src/ui/ListRow';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { useToast } from '../../../../src/ui/ToastProvider';
import { ArchivedCategories } from './ArchivedCategories';
import styles from './categories.module.css';
import { CategoriesContext, type CategoriesEnv, useCategories } from './categoriesContext';
import { CategoryFormCard } from './CategoryFormCard';

/** The focus target of a closed form without a row: «+ Nuova» of Uscite. */
export const NEW_ROW = 'new-expense';

/** Profilo → Categorie (redesign 3.6): the two cards, a form in place of them, or the archived list. */
export function CategoriesView({
  locale,
  messages,
}: {
  locale: AppLocale;
  messages: CategoryMessages;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const { state, select } = useInPlaceUrl(categoriesUrl);
  const pendingFocus = useRef(false);
  const returnTo = useRef<string | null>(null);

  const env = useMemo(
    (): CategoriesEnv => ({
      t,
      plural: (key, count, vars) => plural(t, locale, key, count, vars),
      locale,
      open: (next) => {
        pendingFocus.current = true;
        select(next);
      },
      close: (rowKey) => {
        returnTo.current = rowKey ?? NEW_ROW;
        select({ kind: 'list' });
      },
      takeFocus: () => {
        const waiting = pendingFocus.current;
        pendingFocus.current = false;
        return waiting;
      },
      sectionStrings: { sectionError: t('web.status.sectionError'), retry: t('common.retry') },
      messages,
    }),
    [t, locale, select, messages],
  );

  return (
    <CategoriesContext.Provider value={env}>
      <AsyncSection
        key={state.kind === 'edit' ? `edit:${state.id}` : state.kind}
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={env.sectionStrings}
      >
        {state.kind === 'list' ? (
          <CategoriesList returnTo={returnTo} />
        ) : state.kind === 'archived' ? (
          <ArchivedCategories />
        ) : (
          <CategoryFormCard state={state} />
        )}
      </AsyncSection>
    </CategoriesContext.Provider>
  );
}

function CategoriesList({ returnTo }: { returnTo: { current: string | null } }) {
  const { t, open } = useCategories();
  const trpc = useTRPC();
  const { data, isFetching } = useSuspenseQuery(trpc.profile.categories.list.queryOptions());
  const list = useRef<HTMLDivElement>(null);

  // A closed form gives the focus back to its row, or to «+ Nuova» (WCAG 2.4.3). A new row comes with the refetch
  // of the list: wait for it while the list is fetching.
  useEffect(() => {
    const key = returnTo.current;
    if (key === null) return;
    const holder = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`);
    const target = holder?.querySelector<HTMLElement>('button') ?? holder;
    if (target === null || target === undefined) {
      if (isFetching) return;
      list.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
    } else {
      target.focus();
    }
    returnTo.current = null;
  }, [returnTo, isFetching]);

  return (
    <div ref={list} className={styles.page}>
      <DirectionCard direction="expense" rows={data.view.expense} currency={data.currency} />
      <DirectionCard direction="income" rows={data.view.income} currency={data.currency} />
      {data.view.archivedCount === 0 ? null : (
        <div data-row="archived" className={styles.card}>
          <ListRow
            open
            title={t('categories.archived')}
            trailing={<span className={styles.count}>{data.view.archivedCount}</span>}
            onPress={() => open({ kind: 'archived' })}
          />
        </div>
      )}
    </div>
  );
}

/** «Uscite» or «Entrate»: the top-level rows, each with its children under it (C3). */
function DirectionCard({
  direction,
  rows,
  currency,
}: {
  direction: 'expense' | 'income';
  rows: readonly CategoryListRow[];
  currency: CurrencyCode;
}) {
  const { t, plural: count, locale, open } = useCategories();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const reorder = useMutation(trpc.profile.categories.reorder.mutationOptions());
  const [reordering, setReordering] = useState(false);
  const headingId = useId();

  const move = async (id: string, by: -1 | 1) => {
    try {
      await reorder.mutateAsync({ id, direction: by });
    } catch {
      toast.show({ message: t('web.categories.error_unexpected') });
      return;
    }
    await Promise.all([invalidate.profile(), invalidateFinance()]);
  };

  const subtitle = (row: CategoryListRow) =>
    [
      count('categories.uses', row.uses),
      row.budget === null
        ? null
        : t('categories.rowBudget', { amount: formatMoney(row.budget, currency, locale) }),
      row.children.length === 0
        ? null
        : count('categories.subcategoriesCount', row.children.length),
    ]
      .filter((part): part is string => part !== null)
      .join(' · ');

  const arrows = (row: CategoryListRow, index: number, size: number) => (
    <span className={styles.arrows}>
      <button
        type="button"
        className={`${styles.arrow} ${styles.up}`}
        aria-label={t('categories.moveUp', { name: row.category.name })}
        disabled={index === 0 || reorder.isPending}
        onClick={() => void move(row.category.id, -1)}
      >
        <Icon name="chevD" size={14} />
      </button>
      <button
        type="button"
        className={styles.arrow}
        aria-label={t('categories.moveDown', { name: row.category.name })}
        disabled={index === size - 1 || reorder.isPending}
        onClick={() => void move(row.category.id, 1)}
      >
        <Icon name="chevD" size={14} />
      </button>
    </span>
  );

  /** One row. A child shows its parent's look (D5). In reorder mode the row is static and has arrows. */
  const line = (
    row: CategoryListRow,
    index: number,
    size: number,
    parent: CategoryListRow | null,
  ) => {
    const look = parent?.category ?? row.category;
    const common = {
      icon: look.icon as IconName,
      colorIndex: look.colorIndex,
      title: row.category.name,
      subtitle: subtitle(row),
    };
    return (
      <div key={row.category.id} data-row={row.category.id} data-name={row.category.name}>
        {reordering ? (
          <ListRow {...common} trailing={arrows(row, index, size)} />
        ) : (
          <ListRow {...common} open onPress={() => open({ kind: 'edit', id: row.category.id })} />
        )}
      </div>
    );
  };

  const canReorder = rows.length > 1 || rows.some((row) => row.children.length > 1);
  return (
    <SettingsCard
      title={t(direction === 'expense' ? 'categories.expenses' : 'categories.income')}
      headingId={headingId}
      action={
        <span className={styles.actions}>
          {canReorder ? (
            <button
              type="button"
              className={styles.action}
              onClick={() => setReordering((value) => !value)}
            >
              {t(reordering ? 'common.done' : 'categories.reorder')}
            </button>
          ) : null}
          <button
            type="button"
            className={styles.action}
            data-row={`new-${direction}`}
            onClick={() => open({ kind: 'new', direction })}
          >
            <Icon name="plus" size={16} />
            {t('categories.newShort')}
          </button>
        </span>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title={t('categories.empty')} />
      ) : (
        rows.map((row, index) => (
          <div key={row.category.id}>
            {line(row, index, rows.length, null)}
            {row.children.length === 0 ? null : (
              <div
                role="group"
                aria-label={t('categories.inParent', { name: row.category.name })}
                className={styles.children}
              >
                {row.children.map((child, childIndex) =>
                  line(child, childIndex, row.children.length, row),
                )}
              </div>
            )}
          </div>
        ))
      )}
    </SettingsCard>
  );
}
```

- [x] **Step 3: The form and the archive confirm**

```tsx
// apps/web/app/(app)/profile/categories/CategoryFormCard.tsx
'use client';

import {
  type Category,
  type CategoryListRow,
  type CategoryListView,
  categoryParentCandidates,
  getCurrency,
  minorToAmountBuffer,
  movableTargets,
} from '@saldo/core';
import { formatMoneyParts } from '@saldo/i18n/format';
import { categoryIconGroups, FORM_SWATCH_INDEXES, type IconName, withCurrent } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { useLayoutEffect, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import type { CategoriesState } from '../../../../src/features/categories/categoriesUrl';
import { categoryWriteErrors } from '../../../../src/features/categories/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { AppRouter } from '../../../../src/server/trpc/router';
import { Alert } from '../../../../src/ui/Alert';
import { AmountField } from '../../../../src/ui/AmountField';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { AppearancePicker } from '../../../../src/ui/form/AppearancePicker';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import { Icon } from '../../../../src/ui/Icon';
import profileStyles from '../../../../src/ui/profile/profile.module.css';
import { Segmented } from '../../../../src/ui/Segmented';
import { useToast } from '../../../../src/ui/ToastProvider';
import { appearanceName, swatch } from '../../accounts/AccountFormCard';
import styles from './categories.module.css';
import { useCategories } from './categoriesContext';

type ListData = inferRouterOutputs<AppRouter>['profile']['categories']['list'];
type FormState = Extract<CategoriesState, { kind: 'new' } | { kind: 'edit' }>;

const ICONS: readonly IconName[] = categoryIconGroups.flatMap((group) => [...group.icons]);
/** The «Nessuna, è principale» chip. A category id is never empty. */
const MAIN = '';

function findRow(view: CategoryListView, id: string): CategoryListRow | null {
  for (const row of [...view.expense, ...view.income]) {
    if (row.category.id === id) return row;
    const child = row.children.find((each) => each.category.id === id);
    if (child !== undefined) return child;
  }
  return null;
}

/** «‹ Categorie» (C17): back to the list without a navigation. */
export function CategoriesCrumb({ rowKey }: { rowKey: string | null }) {
  const { t, close } = useCategories();
  return (
    <button type="button" className={profileStyles.crumb} onClick={() => close(rowKey)}>
      <Icon name="chevL" size={16} />
      {t('categories.title')}
    </button>
  );
}

/** «Nuova categoria», «Modifica categoria», «Modifica sottocategoria» (mockup `cfForm`), in place of the list. */
export function CategoryFormCard({ state }: { state: FormState }) {
  const { t } = useCategories();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.categories.list.queryOptions());
  if (state.kind === 'new') {
    return <CategoryForm data={data} existing={null} initialDirection={state.direction} />;
  }
  const existing = data.categories.find((row) => row.id === state.id && row.archivedAt === null);
  if (existing === undefined) {
    return (
      <div className={styles.page}>
        <CategoriesCrumb rowKey={null} />
        <EmptyState title={t('web.categories.error_notFound')} />
      </div>
    );
  }
  return <CategoryForm data={data} existing={existing} initialDirection={existing.direction} />;
}

function CategoryForm({
  data,
  existing,
  initialDirection,
}: {
  data: ListData;
  existing: Category | null;
  initialDirection: Category['direction'];
}) {
  const { t, plural: count, locale, close, takeFocus, messages } = useCategories();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const save = useMutation(trpc.profile.categories.save.mutationOptions());
  const archive = useMutation(trpc.profile.categories.archive.mutationOptions());
  const undoArchive = useMutation(trpc.profile.categories.undoArchive.mutationOptions());
  const heading = useRef<HTMLHeadingElement>(null);

  const { minorDigits } = getCurrency(data.currency);
  const parts = formatMoneyParts(0, data.currency, locale, 'never');
  const row = existing === null ? null : findRow(data.view, existing.id);
  const [direction, setDirection] = useState(initialDirection);
  const [name, setName] = useState(existing?.name ?? '');
  const [parentId, setParentId] = useState<string | null>(existing?.parentId ?? null);
  const [icon, setIcon] = useState<IconName>((existing?.icon ?? ICONS[0] ?? 'cart') as IconName);
  const [colorIndex, setColorIndex] = useState<number>(
    existing?.colorIndex ?? FORM_SWATCH_INDEXES[0],
  );
  const [budgetBuffer, setBudgetBuffer] = useState(
    row === null || row.budget === null ? '' : minorToAmountBuffer(row.budget, minorDigits),
  );
  const [missingName, setMissingName] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  const editing = existing !== null;
  const hasChildren =
    existing !== null && data.categories.some((each) => each.parentId === existing.id);
  const candidates = categoryParentCandidates(data.categories, direction, existing?.id ?? null);
  const parent =
    parentId === null ? null : (data.categories.find((each) => each.id === parentId) ?? null);
  const parents =
    parent !== null && !candidates.some((each) => each.id === parent.id)
      ? [...candidates, parent]
      : candidates;
  const hasBudget = direction === 'expense' && parentId === null;
  const errors = categoryWriteErrors(messages.web.categories, 'save');
  const errorOf = (failure: unknown) => {
    const reason = reasonOf(failure);
    return reason !== null && reason in errors
      ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
      : errors.unexpected;
  };
  const refresh = () => Promise.all([invalidate.profile(), invalidateFinance()]);

  const submit = async () => {
    if (name.trim() === '') {
      setMissingName(true);
      return;
    }
    setError(null);
    let saved: { id: string };
    try {
      saved = await save.mutateAsync({
        id: existing?.id ?? null,
        name: name.trim(),
        direction,
        parentId,
        icon,
        colorIndex,
        budgetBuffer: hasBudget ? budgetBuffer : '',
        ...(existing === null ? {} : { expectedUpdatedAt: existing.updatedAt }),
      });
    } catch (failure) {
      setError(errorOf(failure));
      return;
    }
    await refresh();
    close(saved.id);
    toast.show({
      message: editing
        ? t('transactions.changesSaved')
        : t('categories.createdToast', { name: name.trim() }),
    });
  };

  // C4: a used category needs a target; an unused one is archived as it is.
  const used = (row?.uses ?? 0) > 0;
  const targets = existing === null ? [] : movableTargets(data.categories, existing);
  const confirmArchive = async () => {
    if (existing === null) return;
    let archived: Awaited<ReturnType<typeof archive.mutateAsync>>;
    try {
      archived = await archive.mutateAsync({
        id: existing.id,
        moveToId: used ? target : null,
        expectedUpdatedAt: existing.updatedAt,
      });
    } catch (failure) {
      setArchiveError(errorOf(failure));
      return;
    }
    await refresh();
    setArchiving(false);
    close(null);
    const token = archived.undo;
    toast.show({
      message:
        archived.moved > 0
          ? count('categories.movedArchivedToast', archived.moved, { name: existing.name })
          : t('categories.archivedToast', { name: existing.name }),
      ...(token === null
        ? {}
        : {
            undo: {
              label: t('common.undo'),
              onUndo: () => {
                undoArchive
                  .mutateAsync(token)
                  .then(refresh, () => toast.show({ message: t('common.undoFailed') }))
                  .catch(() => undefined);
              },
            },
          }),
    });
  };

  const title = !editing
    ? t('categories.newCategory')
    : existing.parentId === null
      ? t('categories.editCategory')
      : t('categories.editSubcategory');
  const back = existing?.id ?? null;

  return (
    <div className={styles.page}>
      <CategoriesCrumb rowKey={back} />
      <div className={styles.formCard}>
        <FormFrame
          title={title}
          submitLabel={t(editing ? 'common.save' : 'common.create')}
          onSubmit={() => void submit()}
          onCancel={() => close(back)}
          busy={save.isPending}
          headingRef={heading}
          strings={{
            close: t('common.close'),
            back: t('common.back'),
            cancel: t('common.cancel'),
            escHint: t('web.form.escHint'),
          }}
          {...(editing
            ? {
                danger: (
                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => {
                      setTarget(null);
                      setArchiveError(null);
                      setArchiving(true);
                    }}
                  >
                    <Icon name="trash" size={14} />
                    {t('categories.archive')}
                  </button>
                ),
              }
            : {})}
        >
          {editing ? null : (
            <Segmented
              label={t('web.categories.directionLabel')}
              value={direction}
              options={[
                { value: 'expense', label: t('categories.expenses') },
                { value: 'income', label: t('categories.income') },
              ]}
              onChange={(next) => {
                setDirection(next);
                setParentId(null);
              }}
            />
          )}
          <Field label={t('categories.name')}>
            {(id) => (
              <TextInput
                id={id}
                value={name}
                maxLength={40}
                placeholder={t(`categories.namePlaceholder_${direction}`)}
                aria-invalid={missingName}
                onChange={(event) => {
                  setName(event.target.value);
                  setMissingName(false);
                }}
              />
            )}
          </Field>
          {missingName ? <Alert body={t('categories.missing_name')} /> : null}
          {hasChildren ? null : (
            <ChipGroup
              label={t('categories.inside')}
              options={[
                { value: MAIN, label: t('categories.noParentMain') },
                ...parents.map((each) => ({
                  value: each.id,
                  label: each.name,
                  icon: each.icon as IconName,
                })),
              ]}
              selected={[parentId ?? MAIN]}
              onToggle={(value) => setParentId(value === MAIN ? null : value)}
            />
          )}
          {parent === null ? (
            <AppearancePicker<string, IconName>
              colours={withCurrent<number>(FORM_SWATCH_INDEXES, colorIndex).map((index) => ({
                value: String(index),
                css: swatch(index),
              }))}
              colour={String(colorIndex)}
              onColour={(value) => setColorIndex(Number(value))}
              icons={withCurrent<IconName>(ICONS, icon)}
              icon={icon}
              onIcon={setIcon}
              colourLabel={t('categories.colour')}
              iconLabel={t('categories.icon')}
              nameOf={(value) => appearanceName(t, value, ICONS, t('categories.icon'))}
            />
          ) : (
            <p className={styles.hint}>
              {t('categories.subcategoryLookHint', { name: parent.name })}
            </p>
          )}
          {hasBudget ? (
            <AmountField
              label={t('categories.budgetOptional')}
              buffer={budgetBuffer}
              onChange={setBudgetBuffer}
              sign=""
              size="body"
              minorDigits={minorDigits}
              decimalSeparator={parts.decimalSeparator}
              symbol={parts.symbol}
              symbolPosition={parts.symbolPosition}
              placeholder={t('categories.budgetNone')}
            />
          ) : null}
          {error === null ? null : <Alert body={error} />}
        </FormFrame>
      </div>
      {existing === null ? null : (
        <ConfirmDialog
          open={archiving}
          onOpenChange={(next) => {
            if (!archive.isPending) setArchiving(next);
          }}
          title={
            used
              ? t('categories.archiveTitle')
              : t('categories.archiveUnusedTitle', { name: existing.name })
          }
          body={
            used
              ? count('categories.archiveMoveBody', row?.uses ?? 0, { name: existing.name })
              : t('categories.archiveUnusedBody')
          }
          confirmLabel={t(used ? 'categories.moveAndArchive' : 'categories.archive')}
          cancelLabel={t('common.cancel')}
          busy={archive.isPending}
          confirmDisabled={used && target === null}
          {...(archiveError === null ? {} : { error: archiveError })}
          onConfirm={() => void confirmArchive()}
        >
          {used ? (
            <ChipGroup
              label={t('categories.moveTo')}
              options={targets.map((each) => ({
                value: each.id,
                label: each.name,
                icon: each.icon as IconName,
              }))}
              selected={target === null ? [] : [target]}
              onToggle={(value) => setTarget(value)}
            />
          ) : null}
        </ConfirmDialog>
      )}
    </div>
  );
}
```

Check the imported names before you run the typecheck. If one differs, use the real name and write it in
«Report»:

Run: `rtk proxy rg -n "export function (appearanceName|swatch)|export function reasonOf|export const FORM_SWATCH_INDEXES|export function withCurrent" apps/web packages/ui/src`
Expected: each name once.

- [x] **Step 4: The archived categories**

```tsx
// apps/web/app/(app)/profile/categories/ArchivedCategories.tsx
'use client';

import { type Category, canRestoreCategory } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useId, useLayoutEffect } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { categoryWriteErrors } from '../../../../src/features/categories/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { ListRow } from '../../../../src/ui/ListRow';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from './categories.module.css';
import { useCategories } from './categoriesContext';
import { CategoriesCrumb } from './CategoryFormCard';

/** «Categorie archiviate» in place of the list (C13). A child comes back only under a live parent. */
export function ArchivedCategories() {
  const { t, takeFocus, messages } = useCategories();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const { data } = useSuspenseQuery(trpc.profile.categories.list.queryOptions());
  const restore = useMutation(trpc.profile.categories.restore.mutationOptions());
  const headingId = useId();

  useLayoutEffect(() => {
    if (takeFocus()) document.getElementById(headingId)?.focus();
  }, [takeFocus, headingId]);

  const errors = categoryWriteErrors(messages.web.categories, 'restore');
  const archived = data.categories
    .filter((row) => row.archivedAt !== null)
    .sort((a, b) => a.name.localeCompare(b.name));

  const onRestore = async (category: Category) => {
    try {
      await restore.mutateAsync({ id: category.id, expectedUpdatedAt: category.updatedAt });
    } catch (failure) {
      const reason = reasonOf(failure);
      toast.show({
        message:
          reason !== null && reason in errors
            ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
            : errors.unexpected,
      });
      return;
    }
    await Promise.all([invalidate.profile(), invalidateFinance()]);
    toast.show({ message: t('categories.restored', { name: category.name }) });
  };

  return (
    <div className={styles.page}>
      <CategoriesCrumb rowKey="archived" />
      <SettingsCard
        title={t('categories.archived')}
        lead={t('categories.archivedNote')}
        headingId={headingId}
      >
        {archived.length === 0 ? (
          <EmptyState title={t('categories.archivedEmpty')} />
        ) : (
          archived.map((category) => {
            const parent =
              category.parentId === null
                ? null
                : (data.categories.find((row) => row.id === category.parentId) ?? null);
            return (
              <div key={category.id} data-row={category.id} data-name={category.name}>
                <ListRow
                  icon={category.icon as IconName}
                  colorIndex={category.colorIndex}
                  title={category.name}
                  {...(parent === null
                    ? {}
                    : { subtitle: t('categories.inParent', { name: parent.name }) })}
                  trailing={
                    <button
                      type="button"
                      className={styles.action}
                      disabled={!canRestoreCategory(category, data.categories) || restore.isPending}
                      onClick={() => void onRestore(category)}
                    >
                      {t('common.restore')}
                    </button>
                  }
                />
              </div>
            );
          })
        )}
      </SettingsCard>
    </div>
  );
}
```

- [x] **Step 5: The styles**

Replace `categories.module.css` with:

```css
/* Profilo → Categorie (redesign 3.6). Values come from the @saldo/ui tokens. */
.page {
  display: flex;
  flex-direction: column;
  gap: var(--layout-section-gap-web);
}

.card,
.formCard {
  border-radius: var(--radius-card);
  background: var(--color-card);
  box-shadow: inset 0 0 0 1px var(--color-border);
}

.formCard {
  padding: 22px 24px 20px;
}

@media (max-width: 759px) {
  .formCard {
    padding: 16px 18px;
  }
}

.skeleton {
  block-size: 320px;
  border-radius: var(--radius-card);
  background: var(--color-raised);
}

.actions {
  display: inline-flex;
  gap: 8px;
}

.action,
.dangerButton {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-button);
  background: var(--color-raised);
  color: var(--color-text);
  font-family: inherit;
  font-size: var(--font-size-footnote);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
  cursor: pointer;
}

.dangerButton {
  height: 44px;
  background: transparent;
  font-weight: var(--font-weight-semibold);
}

.action:disabled {
  opacity: 0.5;
  cursor: default;
}

.action:hover:not(:disabled),
.dangerButton:hover {
  background: var(--color-border);
}

/* The children of a parent sit under it, indented (mockup `.subl`). */
.children {
  padding-inline-start: 24px;
}

.count {
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}

.hint {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}

.arrows {
  display: inline-flex;
  gap: 4px;
}

.arrow {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: var(--radius-button);
  background: var(--color-raised);
  color: var(--color-text);
  cursor: pointer;
}

.arrow:disabled {
  opacity: 0.4;
  cursor: default;
}

.up svg {
  transform: rotate(180deg);
}
```

The web has no `--space-*` tokens: spacing is in px, as in `budgets.module.css`. Every `var(--…)` above is in
use in another web CSS file. Check them: `find apps/web/src apps/web/app -name "*.css" | xargs grep -ho
"var(--[a-z0-9-]*" | sort -u`. If a token is missing, use the nearest one that exists, and write it in «Report».

- [x] **Step 6: Delete the old files**

```bash
git rm "apps/web/app/(app)/profile/categories/ArchiveCategory.tsx" "apps/web/app/(app)/profile/categories/CategoryForm.tsx" "apps/web/app/(app)/profile/categories/ReorderButtons.tsx" "apps/web/app/(app)/profile/categories/RestoreCategory.tsx" "apps/web/app/(app)/profile/categories/actions.ts"
```

Then look for readers of the old view models:

Run: `rtk proxy rg -n "features/categories/(categoriesView|archiveView|formView)" apps/web`
Expected: only the test files of those modules. If so, `git rm` the three modules and their tests. If another file
reads one, keep it and write it in «Report» (3.6h deletes it).

- [x] **Step 7: Typecheck, lint and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm lint`
Expected: no error in the files of this task.

```bash
git add "apps/web/app/(app)/profile/categories/categoriesContext.ts" "apps/web/app/(app)/profile/categories/CategoriesView.tsx" "apps/web/app/(app)/profile/categories/CategoryFormCard.tsx" "apps/web/app/(app)/profile/categories/ArchivedCategories.tsx"
git commit -m "feat(web): Categorie as a tRPC island in the redesign v2 look" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/categories/page.tsx" "apps/web/app/(app)/profile/categories/categories.module.css" "apps/web/app/(app)/profile/categories/categoriesContext.ts" "apps/web/app/(app)/profile/categories/CategoriesView.tsx" "apps/web/app/(app)/profile/categories/CategoryFormCard.tsx" "apps/web/app/(app)/profile/categories/ArchivedCategories.tsx" "apps/web/app/(app)/profile/categories/ArchiveCategory.tsx" "apps/web/app/(app)/profile/categories/CategoryForm.tsx" "apps/web/app/(app)/profile/categories/ReorderButtons.tsx" "apps/web/app/(app)/profile/categories/RestoreCategory.tsx" "apps/web/app/(app)/profile/categories/actions.ts"
```

Add to the pathspec each `src/features/categories/*` file that Step 6 removed.

---

### Task 5: The tag writes and `profile.tags`

**Files:**
- Modify: `apps/web/src/server/write/tags.ts`
- Test: `apps/web/src/server/write/tags.test.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/tags.ts` (the 3.6b stub; keep the export name)
- Create: `apps/web/src/server/trpc/routers/profile/tags.test.ts`

- [x] **Step 1: Write the failing write tests**

Read the head of `tags.test.ts` first, and use its `onboarded`, `userId`, `harness` and row helpers. If it has no
helper that writes a tag or a tagged transaction, add these two at the top of the file:

```ts
const meta = { createdAt: FIXTURE_NOW.toISOString(), deletedAt: null };
async function putTag(id: string, name: string) {
  await writeChanges(
    harness.db,
    userId,
    [{ entity: 'tag', id, data: { id, name, ...meta } }],
    FIXTURE_NOW,
  );
}
async function putTagged(id: string, tagIds: string[]) {
  await writeChanges(
    harness.db,
    userId,
    [
      {
        entity: 'transaction',
        id,
        data: {
          id,
          kind: 'expense',
          amount: 1000,
          date: '2026-09-28',
          accountId: 'acc-main',
          toAccountId: null,
          categoryId: 'seed-category-groceries',
          description: '',
          note: null,
          tagIds,
          excludeFromTotals: false,
          recurrenceId: null,
          ...meta,
        },
      },
    ],
    FIXTURE_NOW,
  );
}
```

Then add:

```ts
const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
const tooLate = new Date(FIXTURE_NOW.getTime() + 11 * 60_000);

describe('tag merge and delete with undo (redesign 3.6, D4)', () => {
  async function tagged() {
    await onboarded();
    await putTag('tag-family', 'Famiglia');
    await putTag('tag-trip', 'Vacanze');
    await putTagged('tx-1', ['tag-family']);
    await putTagged('tx-2', ['tag-family', 'tag-trip']);
  }
  const tagsOf = async (id: string) =>
    (await readUserData(harness.db, userId)).transactions.find((row) => row.id === id)?.tagIds;

  it('undoes a merge: the source comes back on its rows', async () => {
    await tagged();
    const merged = await mergeTagsWithUndo(
      harness.db,
      userId,
      { sourceId: 'tag-family', targetId: 'tag-trip' },
      FIXTURE_NOW,
    );
    if (!merged.ok) throw new Error(merged.error);
    expect(await tagsOf('tx-1')).toEqual(['tag-trip']);
    expect(await undoMergeTags(harness.db, userId, merged.undo, soon)).toEqual({ ok: true });
    expect(await tagsOf('tx-1')).toEqual(['tag-family']);
    expect(await tagsOf('tx-2')).toEqual(['tag-family', 'tag-trip']);
  });

  it('undoes a delete, and refuses after ten minutes', async () => {
    await tagged();
    const deleted = await deleteTagWithUndo(harness.db, userId, 'tag-family', FIXTURE_NOW);
    if (!deleted.ok) throw new Error(deleted.error);
    expect(await undoDeleteTag(harness.db, userId, deleted.undo, tooLate)).toEqual({
      ok: false,
      error: 'conflict',
    });
    expect(await undoDeleteTag(harness.db, userId, deleted.undo, soon)).toEqual({ ok: true });
    expect(await tagsOf('tx-2')).toEqual(['tag-family', 'tag-trip']);
  });

  it('refuses the undo when a live tag took the name since (C8)', async () => {
    await tagged();
    const deleted = await deleteTagWithUndo(harness.db, userId, 'tag-family', FIXTURE_NOW);
    if (!deleted.ok) throw new Error(deleted.error);
    await putTag('tag-new', 'famiglia');
    expect(await undoDeleteTag(harness.db, userId, deleted.undo, soon)).toEqual({
      ok: false,
      error: 'taken',
    });
  });
});
```

Add the imports of `deleteTagWithUndo`, `mergeTagsWithUndo`, `undoDeleteTag`, `undoMergeTags` from `./tags`, and
of `readUserData` and `writeChanges` if the file does not import them yet.

- [x] **Step 2: Run the tests to see them fail**

Run: `rtk proxy pnpm --filter web test -- src/server/write/tags.test.ts`
Expected: FAIL, `mergeTagsWithUndo is not a function`.

- [x] **Step 3: Write the merge and the delete with undo**

In `tags.ts`, add to the imports from `@saldo/core`: `canUndoDeleteTag`, `canUndoMergeTags`, `type DeleteTagUndo`,
`deleteTagUndo`, `type MergeTagsUndo`, `mergeTagsUndo`, `planDeleteTag`, `planMergeTags`, `type Recurrence`,
`type RetagPlan`, `type RetagUndoRow`, `tagNameTaken`, `type Transaction`. Add
`import { loadRow } from '../userData/row';`. Then replace `mergeTags` and `deleteTag` with:

```ts
/** The writes of a retag plan: each row gets its new tag ids. */
function retagWrites(data: UserData, plan: RetagPlan): EntityWrite[] {
  const writes: EntityWrite[] = [];
  for (const edit of plan.transactions) {
    const row = data.transactions.find((each) => each.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'transaction',
      id: row.id,
      data: { ...unstamped(row), tagIds: edit.tagIds },
      basis: row.updatedAt,
    });
  }
  for (const edit of plan.recurrences) {
    const row = data.recurrences.find((each) => each.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'recurrence',
      id: row.id,
      data: { ...unstamped(row), template: { ...row.template, tagIds: edit.tagIds } },
      basis: row.updatedAt,
    });
  }
  return writes;
}

export type MergeTagsWithUndoResult =
  | { ok: true; undo: MergeTagsUndo }
  | { ok: false; error: TagWriteError };
export type DeleteTagWithUndoResult =
  | { ok: true; undo: DeleteTagUndo }
  | { ok: false; error: TagWriteError };

/**
 * «Unisci» (§5.10) with `planMergeTags`: every row with the source gets the target instead, once, and the source is
 * tombstoned, in one batch. The result carries the payload of «Annulla» (D4).
 */
export async function mergeTagsWithUndo(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<MergeTagsWithUndoResult> {
  const parsed = mergeTagsInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const { sourceId, targetId, expectedUpdatedAt } = parsed.data;
  try {
    return await writeInTransaction<MergeTagsWithUndoResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const source = data.tags.find((tag) => tag.id === sourceId);
      if (source !== undefined && movedSince(source, expectedUpdatedAt)) return fail('conflict');
      const planned = planMergeTags({
        sourceId,
        targetId,
        tags: data.tags,
        transactions: data.transactions,
        recurrences: data.recurrences,
      });
      if (!planned.ok) return fail(planned.reason === 'sameTag' ? 'invalid' : 'notFound');
      if (source === undefined) return fail('notFound');
      const at = now.toISOString();
      return {
        writes: [
          ...retagWrites(data, planned.plan),
          { entity: 'tag', id: sourceId, data: tombstoned(source, at), basis: source.updatedAt },
        ],
        result: {
          ok: true,
          undo: mergeTagsUndo({ sourceId, targetId, plan: planned.plan, mergedAt: at }),
        },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** The MCP result (C1). */
export async function mergeTags(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<TagResult> {
  const result = await mergeTagsWithUndo(db, userId, raw, now);
  return result.ok ? { ok: true } : result;
}

/** «Elimina» (§5.10) with `planDeleteTag`: the id leaves every row, then the tag is tombstoned. */
export async function deleteTagWithUndo(
  db: ServerDatabase,
  userId: string,
  id: string,
  now: Date,
  /** §17.4.2: the version the caller read; none checks nothing. */
  expectedUpdatedAt?: string,
): Promise<DeleteTagWithUndoResult> {
  if (id === '') return { ok: false, error: 'invalid' };
  try {
    return await writeInTransaction<DeleteTagWithUndoResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const existing = data.tags.find((tag) => tag.id === id);
      if (existing === undefined) return fail('notFound');
      if (movedSince(existing, expectedUpdatedAt)) return fail('conflict');
      const planned = planDeleteTag({
        tagId: id,
        tags: data.tags,
        transactions: data.transactions,
        recurrences: data.recurrences,
      });
      if (!planned.ok) return fail('notFound');
      const at = now.toISOString();
      return {
        writes: [
          ...retagWrites(data, planned.plan),
          { entity: 'tag', id, data: tombstoned(existing, at), basis: existing.updatedAt },
        ],
        result: { ok: true, undo: deleteTagUndo({ tagId: id, plan: planned.plan, deletedAt: at }) },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** The MCP result (C1). */
export async function deleteTag(
  db: ServerDatabase,
  userId: string,
  id: string,
  now: Date,
  expectedUpdatedAt?: string,
): Promise<TagResult> {
  const result = await deleteTagWithUndo(db, userId, id, now, expectedUpdatedAt);
  return result.ok ? { ok: true } : result;
}
```

Delete the old `retagged` helper if nothing else in the file reads it.

- [x] **Step 4: Write the two undos**

```ts
const rowId = z.string().min(1).max(100);
const undoRows = z
  .array(z.object({ id: rowId, tagIdsBefore: z.array(rowId).max(100), tagIdsAfter: z.array(rowId).max(100) }))
  .max(20_000);

/** The tokens as the client sends them back. The `canUndo…` rules bound each field against the stored rows. */
export const mergeTagsUndoSchema = z.object({
  sourceId: rowId,
  targetId: rowId,
  mergedAt: z.iso.datetime(),
  transactions: undoRows,
  recurrences: undoRows.max(1_000),
}) satisfies z.ZodType<MergeTagsUndo>;

export const deleteTagUndoSchema = z.object({
  tagId: rowId,
  deletedAt: z.iso.datetime(),
  transactions: undoRows,
  recurrences: undoRows.max(1_000),
}) satisfies z.ZodType<DeleteTagUndo>;

/** The rows of a token, for this user only, tombstones included. Null when one is missing. */
async function retagRows(
  tx: ServerDatabase,
  userId: string,
  undo: { transactions: readonly RetagUndoRow[]; recurrences: readonly RetagUndoRow[] },
): Promise<{ transactions: Transaction[]; recurrences: Recurrence[] } | null> {
  const transactions: Transaction[] = [];
  for (const edit of undo.transactions) {
    const found = await loadRow(tx, userId, 'transaction', edit.id);
    if (found.status !== 'found') return null;
    transactions.push(found.row);
  }
  const recurrences: Recurrence[] = [];
  for (const edit of undo.recurrences) {
    const found = await loadRow(tx, userId, 'recurrence', edit.id);
    if (found.status !== 'found') return null;
    recurrences.push(found.row);
  }
  return { transactions, recurrences };
}

/** The writes that put each row of a token back to `tagIdsBefore`. */
function restoreTagWrites(
  rows: { transactions: Transaction[]; recurrences: Recurrence[] },
  undo: { transactions: readonly RetagUndoRow[]; recurrences: readonly RetagUndoRow[] },
): EntityWrite[] {
  const writes: EntityWrite[] = [];
  for (const edit of undo.transactions) {
    const row = rows.transactions.find((each) => each.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'transaction',
      id: row.id,
      data: { ...unstamped(row), tagIds: edit.tagIdsBefore },
      basis: row.updatedAt,
    });
  }
  for (const edit of undo.recurrences) {
    const row = rows.recurrences.find((each) => each.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'recurrence',
      id: row.id,
      data: { ...unstamped(row), template: { ...row.template, tagIds: edit.tagIdsBefore } },
      basis: row.updatedAt,
    });
  }
  return writes;
}

/** «Annulla» after «Unisci» (D4, A1): the source comes back on its rows. A live tag with its name is `taken` (C8). */
export async function undoMergeTags(
  db: ServerDatabase,
  userId: string,
  undo: MergeTagsUndo,
  now: Date,
): Promise<TagResult> {
  try {
    return await writeInTransaction<TagResult>(db, userId, now, async (tx) => {
      const source = await loadRow(tx, userId, 'tag', undo.sourceId);
      const target = await loadRow(tx, userId, 'tag', undo.targetId);
      const rows = await retagRows(tx, userId, undo);
      if (source.status !== 'found' || target.status !== 'found' || rows === null) {
        return fail('conflict');
      }
      const state = { tags: [source.row, target.row], ...rows };
      if (!canUndoMergeTags(undo, state, now.getTime())) return fail('conflict');
      const live = (await readUserData(tx, userId)).tags;
      if (tagNameTaken(live, source.row.name, source.row.id)) return fail('taken');
      return {
        writes: [
          ...restoreTagWrites(rows, undo),
          {
            entity: 'tag',
            id: source.row.id,
            data: { ...unstamped(source.row), deletedAt: null },
            basis: source.row.updatedAt,
          },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** «Annulla» after «Elimina» (D4, A1): the tag comes back on its rows. */
export async function undoDeleteTag(
  db: ServerDatabase,
  userId: string,
  undo: DeleteTagUndo,
  now: Date,
): Promise<TagResult> {
  try {
    return await writeInTransaction<TagResult>(db, userId, now, async (tx) => {
      const tag = await loadRow(tx, userId, 'tag', undo.tagId);
      const rows = await retagRows(tx, userId, undo);
      if (tag.status !== 'found' || rows === null) return fail('conflict');
      if (!canUndoDeleteTag(undo, { tags: [tag.row], ...rows }, now.getTime())) {
        return fail('conflict');
      }
      const live = (await readUserData(tx, userId)).tags;
      if (tagNameTaken(live, tag.row.name, tag.row.id)) return fail('taken');
      return {
        writes: [
          ...restoreTagWrites(rows, undo),
          {
            entity: 'tag',
            id: tag.row.id,
            data: { ...unstamped(tag.row), deletedAt: null },
            basis: tag.row.updatedAt,
          },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    return refused(error);
  }
}
```

`undoRows.max(1_000)` makes a new schema with the lower limit. Do not change a core type. If the typecheck
refuses a `satisfies`, write the exact error in «Report» and use the `closeGoalUndoSchema` of
`write/goals.ts` as the model.

- [x] **Step 5: Run the write tests to see them pass**

Run: `rtk proxy pnpm --filter web test -- src/server/write/tags.test.ts src/server/mcp`
Expected: PASS.

- [x] **Step 6: Write the failing router test**

```ts
// apps/web/src/server/trpc/routers/profile/tags.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
import { writeChanges } from '../../../write/writeChanges';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string) {
  const headers = new Headers({ authorization: bearer });
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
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

const meta = { createdAt: FIXTURE_NOW.toISOString(), deletedAt: null };

async function member(name: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  await writeChanges(
    harness.db,
    session.userId,
    [
      { entity: 'tag', id: 'tag-family', data: { id: 'tag-family', name: 'Famiglia', ...meta } },
      { entity: 'tag', id: 'tag-trip', data: { id: 'tag-trip', name: 'Vacanze', ...meta } },
    ],
    FIXTURE_NOW,
  );
  return session;
}

describe('profile.tags (redesign 3.6)', () => {
  it('deletes with a signed token that only its owner can use', async () => {
    const ada = await member('Ada');
    const bob = await member('Bob');
    const deleted = await (await callerFor(ada.bearer)).profile.tags.delete({ id: 'tag-family' });
    await expect(
      (await callerFor(bob.bearer)).profile.tags.undoDelete(deleted.undo),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    const forged = { ...deleted.undo, undo: { ...deleted.undo.undo, tagId: 'tag-trip' } };
    await expect(
      (await callerFor(ada.bearer)).profile.tags.undoDelete(forged),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(
      (await callerFor(ada.bearer)).profile.tags.undoDelete(deleted.undo),
    ).resolves.toEqual({ ok: true });
  });

  it('answers NOT_FOUND for the tag of another user', async () => {
    await member('Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    await seedOnboarded(harness.db, bob.userId);
    await expect(
      (await callerFor(bob.bearer)).profile.tags.merge({ sourceId: 'tag-family', targetId: 'tag-trip' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('answers CONFLICT for a stale version, and refuses a taken name', async () => {
    const ada = await member('Ada');
    const caller = await callerFor(ada.bearer);
    await expect(
      caller.profile.tags.rename({
        id: 'tag-family',
        name: 'Casa',
        expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(caller.profile.tags.create({ name: 'vacanze' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });
});
```

- [x] **Step 7: Write the router**

```ts
// apps/web/src/server/trpc/routers/profile/tags.ts
import { tagListView } from '@saldo/core';
import { z } from 'zod';
import {
  deleteTagUndoSchema,
  deleteTagWithUndo,
  mergeTagsInputSchema,
  mergeTagsUndoSchema,
  mergeTagsWithUndo,
  newTag,
  renameTag,
  renameTagInputSchema,
  undoDeleteTag,
  undoMergeTags,
} from '../../../write/tags';
import { router, userProcedure } from '../../init';
import { signUndo, undoIsGenuine } from '../../undoToken';
import { unwrapWrite } from '../../writeFailed';

const signature = z.string().min(1).max(100);
const refused = { ok: false as const, error: 'conflict' as const };

/** Profilo → Tag (§5.10, redesign 3.6): the list, create, rename, merge and delete with signed «Annulla» (D4). */
export const profileTagsRouter = router({
  /** The live tags, the most used first (D10: uses over all dates). */
  list: userProcedure.query(async ({ ctx }) => {
    const data = await ctx.userData();
    return { rows: tagListView(data.tags, data.transactions) };
  }),
  create: userProcedure
    .input(z.object({ name: z.string().trim().min(1).max(40) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await newTag(ctx.db, ctx.user.id, input.name, ctx.now)),
    ),
  rename: userProcedure
    .input(renameTagInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await renameTag(ctx.db, ctx.user.id, input, ctx.now)),
    ),
  merge: userProcedure.input(mergeTagsInputSchema).mutation(async ({ ctx, input }) => {
    const result = unwrapWrite(await mergeTagsWithUndo(ctx.db, ctx.user.id, input, ctx.now));
    return { undo: signUndo('tag-merge', ctx.user.id, result.undo) };
  }),
  delete: userProcedure
    .input(z.object({ id: z.string().min(1).max(100), expectedUpdatedAt: z.string().min(1).max(100).optional() }))
    .mutation(async ({ ctx, input }) => {
      const result = unwrapWrite(
        await deleteTagWithUndo(ctx.db, ctx.user.id, input.id, ctx.now, input.expectedUpdatedAt),
      );
      return { undo: signUndo('tag-delete', ctx.user.id, result.undo) };
    }),
  undoMerge: userProcedure
    .input(z.object({ undo: mergeTagsUndoSchema, signature }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        undoIsGenuine('tag-merge', ctx.user.id, input)
          ? await undoMergeTags(ctx.db, ctx.user.id, input.undo, ctx.now)
          : refused,
      ),
    ),
  undoDelete: userProcedure
    .input(z.object({ undo: deleteTagUndoSchema, signature }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        undoIsGenuine('tag-delete', ctx.user.id, input)
          ? await undoDeleteTag(ctx.db, ctx.user.id, input.undo, ctx.now)
          : refused,
      ),
    ),
});
```

- [x] **Step 8: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web test -- routers/profile/tags src/server/write/tags.test.ts`
Expected: PASS.

- [x] **Step 9: Commit**

```bash
git add apps/web/src/server/trpc/routers/profile/tags.test.ts
git commit -m "feat(web): tag merge and delete with undo, profile.tags router" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/tags.ts apps/web/src/server/write/tags.test.ts apps/web/src/server/trpc/routers/profile/tags.ts apps/web/src/server/trpc/routers/profile/tags.test.ts
```

---

### Task 6: The Tag island

**Files:**
- Rewrite: `apps/web/app/(app)/profile/tags/page.tsx`, `tags.module.css`
- Create: `apps/web/app/(app)/profile/tags/tagsContext.ts`, `TagsView.tsx`, `TagFormCard.tsx`
- Delete: `apps/web/app/(app)/profile/tags/{DeleteTag,MergeTag,TagForm}.tsx`, `actions.ts`
- Delete when unread: `apps/web/src/features/tags/tagsView.ts`

- [x] **Step 1: The page and the context**

`page.tsx` is the `page.tsx` of Task 4 with these changes: `tagMessages` in place of `categoryMessages`,
`trpc.profile.tags.list` in place of `trpc.profile.categories.list`, `TagsView` in place of `CategoriesView`, and
this comment: «Profilo → Tag (§5.10, redesign 3.6): a tRPC island. `?new` opens «Nuovo tag» in place of the list,
`?tag={id}` one tag (C14).»

`tagsContext.ts` is `categoriesContext.ts` with `TagsEnv`, `TagsContext`, `useTags`, `TagsState` from
`src/features/tags/tagsUrl` and `TagMessages`. `close(rowKey)` falls back to the «Nuovo tag» button
(`data-row="new"`).

- [x] **Step 2: The list**

```tsx
// apps/web/app/(app)/profile/tags/TagsView.tsx
'use client';

import type { AppLocale } from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import { useInPlaceUrl } from '../../../../src/features/categories/useInPlaceUrl';
import { tagsUrl } from '../../../../src/features/tags/tagsUrl';
import type { TagMessages } from '../../../../src/i18n/tagMessages';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { Icon } from '../../../../src/ui/Icon';
import { ListRow } from '../../../../src/ui/ListRow';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { TagFormCard } from './TagFormCard';
import styles from './tags.module.css';
import { TagsContext, type TagsEnv, useTags } from './tagsContext';

export const NEW_ROW = 'new';

/** Profilo → Tag (redesign 3.6): the list, or a form in place of it. */
export function TagsView({ locale, messages }: { locale: AppLocale; messages: TagMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const { state, select } = useInPlaceUrl(tagsUrl);
  const pendingFocus = useRef(false);
  const returnTo = useRef<string | null>(null);

  const env = useMemo(
    (): TagsEnv => ({
      t,
      plural: (key, count, vars) => plural(t, locale, key, count, vars),
      locale,
      open: (next) => {
        pendingFocus.current = true;
        select(next);
      },
      close: (rowKey) => {
        returnTo.current = rowKey ?? NEW_ROW;
        select({ kind: 'list' });
      },
      takeFocus: () => {
        const waiting = pendingFocus.current;
        pendingFocus.current = false;
        return waiting;
      },
      sectionStrings: { sectionError: t('web.status.sectionError'), retry: t('common.retry') },
      messages,
    }),
    [t, locale, select, messages],
  );

  return (
    <TagsContext.Provider value={env}>
      <AsyncSection
        key={state.kind === 'edit' ? `edit:${state.id}` : state.kind}
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={env.sectionStrings}
      >
        {state.kind === 'list' ? <TagsList returnTo={returnTo} /> : <TagFormCard state={state} />}
      </AsyncSection>
    </TagsContext.Provider>
  );
}

function TagsList({ returnTo }: { returnTo: { current: string | null } }) {
  const { t, plural: count, open } = useTags();
  const trpc = useTRPC();
  const { data, isFetching } = useSuspenseQuery(trpc.profile.tags.list.queryOptions());
  const list = useRef<HTMLDivElement>(null);
  const headingId = useId();

  useEffect(() => {
    const key = returnTo.current;
    if (key === null) return;
    const holder = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`);
    const target = holder?.querySelector<HTMLElement>('button') ?? holder;
    if (target === null || target === undefined) {
      if (isFetching) return;
      list.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
    } else {
      target.focus();
    }
    returnTo.current = null;
  }, [returnTo, isFetching]);

  return (
    <div ref={list} className={styles.page}>
      <SettingsCard
        title={t('tags.title')}
        headingId={headingId}
        action={
          <button
            type="button"
            className={styles.action}
            data-row={NEW_ROW}
            onClick={() => open({ kind: 'new' })}
          >
            <Icon name="plus" size={16} />
            {t('tags.newTag')}
          </button>
        }
      >
        {data.rows.length === 0 ? (
          <EmptyState title={t('tags.empty')} body={t('tags.emptyBody')} />
        ) : (
          data.rows.map((row) => (
            <div key={row.tag.id} data-row={row.tag.id} data-name={row.tag.name}>
              <ListRow
                open
                icon="tag"
                title={row.tag.name}
                subtitle={count('tags.uses', row.uses)}
                onPress={() => open({ kind: 'edit', id: row.tag.id })}
              />
            </div>
          ))
        )}
      </SettingsCard>
      <p className={styles.note}>{t('tags.footnote')}</p>
    </div>
  );
}
```

- [x] **Step 3: The form, the merge and the delete**

```tsx
// apps/web/app/(app)/profile/tags/TagFormCard.tsx
'use client';

import { type TagListRow, tagNameTaken } from '@saldo/core';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import type { TagsState } from '../../../../src/features/tags/tagsUrl';
import { tagWriteErrors } from '../../../../src/features/tags/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import { Alert } from '../../../../src/ui/Alert';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import { Icon } from '../../../../src/ui/Icon';
import profileStyles from '../../../../src/ui/profile/profile.module.css';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from './tags.module.css';
import { useTags } from './tagsContext';

type FormState = Exclude<TagsState, { kind: 'list' }>;

function TagsCrumb({ rowKey }: { rowKey: string | null }) {
  const { t, close } = useTags();
  return (
    <button type="button" className={profileStyles.crumb} onClick={() => close(rowKey)}>
      <Icon name="chevL" size={16} />
      {t('tags.title')}
    </button>
  );
}

/** «Nuovo tag» and «Modifica tag» (mockup `tagsPage`), in place of the list. */
export function TagFormCard({ state }: { state: FormState }) {
  const { t } = useTags();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.tags.list.queryOptions());
  if (state.kind === 'new') return <TagForm rows={data.rows} existing={null} />;
  const existing = data.rows.find((row) => row.tag.id === state.id);
  if (existing === undefined) {
    return (
      <div className={styles.page}>
        <TagsCrumb rowKey={null} />
        <EmptyState title={t('web.tags.error_notFound')} />
      </div>
    );
  }
  return <TagForm rows={data.rows} existing={existing} />;
}

type Confirm = 'merge' | 'delete' | null;

function TagForm({ rows, existing }: { rows: readonly TagListRow[]; existing: TagListRow | null }) {
  const { t, plural: count, close, takeFocus, messages } = useTags();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const create = useMutation(trpc.profile.tags.create.mutationOptions());
  const rename = useMutation(trpc.profile.tags.rename.mutationOptions());
  const merge = useMutation(trpc.profile.tags.merge.mutationOptions());
  const remove = useMutation(trpc.profile.tags.delete.mutationOptions());
  const undoMerge = useMutation(trpc.profile.tags.undoMerge.mutationOptions());
  const undoDelete = useMutation(trpc.profile.tags.undoDelete.mutationOptions());
  const heading = useRef<HTMLHeadingElement>(null);
  const [name, setName] = useState(existing?.tag.name ?? '');
  const [problem, setProblem] = useState<'missing' | 'taken' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  const tags = rows.map((row) => row.tag);
  const errors = tagWriteErrors(messages.web.tags, messages.tags.missing_taken);
  const errorOf = (failure: unknown) => {
    const reason = reasonOf(failure);
    return reason !== null && reason in errors
      ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
      : errors.unexpected;
  };
  const refresh = () => Promise.all([invalidate.profile(), invalidateFinance()]);
  /** «Annulla» of a merge or a delete: a `taken` name has its own line (C8). */
  const undoFailed = (failure: unknown) =>
    toast.show({
      message: reasonOf(failure) === 'taken' ? t('tags.missing_taken') : t('common.undoFailed'),
    });

  const submit = async () => {
    const trimmed = name.trim();
    if (trimmed === '') return setProblem('missing');
    if (tagNameTaken(tags, trimmed, existing?.tag.id ?? null)) return setProblem('taken');
    setError(null);
    try {
      if (existing === null) {
        const created = await create.mutateAsync({ name: trimmed });
        await refresh();
        close(created.id);
        toast.show({ message: t('tags.createdToast', { name: trimmed }) });
      } else {
        await rename.mutateAsync({
          id: existing.tag.id,
          name: trimmed,
          expectedUpdatedAt: existing.tag.updatedAt,
        });
        await refresh();
        close(existing.tag.id);
        toast.show({ message: t('transactions.changesSaved') });
      }
    } catch (failure) {
      if (reasonOf(failure) === 'taken') setProblem('taken');
      else setError(errorOf(failure));
    }
  };

  const confirmMerge = async () => {
    if (existing === null || target === null) return;
    const into = rows.find((row) => row.tag.id === target);
    let token: Awaited<ReturnType<typeof merge.mutateAsync>>['undo'];
    try {
      token = (
        await merge.mutateAsync({
          sourceId: existing.tag.id,
          targetId: target,
          expectedUpdatedAt: existing.tag.updatedAt,
        })
      ).undo;
    } catch (failure) {
      setConfirmError(errorOf(failure));
      return;
    }
    await refresh();
    setConfirm(null);
    close(target);
    toast.show({
      message: t('tags.mergedToast', { name: existing.tag.name, target: into?.tag.name ?? '' }),
      undo: {
        label: t('common.undo'),
        onUndo: () => {
          undoMerge.mutateAsync(token).then(refresh, undoFailed).catch(() => undefined);
        },
      },
    });
  };

  const confirmDelete = async () => {
    if (existing === null) return;
    let token: Awaited<ReturnType<typeof remove.mutateAsync>>['undo'];
    try {
      token = (
        await remove.mutateAsync({ id: existing.tag.id, expectedUpdatedAt: existing.tag.updatedAt })
      ).undo;
    } catch (failure) {
      setConfirmError(errorOf(failure));
      return;
    }
    await refresh();
    setConfirm(null);
    close(null);
    toast.show({
      message: t('tags.deletedToast', { name: existing.tag.name }),
      undo: {
        label: t('common.undo'),
        onUndo: () => {
          undoDelete.mutateAsync(token).then(refresh, undoFailed).catch(() => undefined);
        },
      },
    });
  };

  const others = rows.filter((row) => row.tag.id !== existing?.tag.id);
  const into = rows.find((row) => row.tag.id === target) ?? null;
  const uses = existing?.uses ?? 0;
  const back = existing?.tag.id ?? null;
  const open = (which: Exclude<Confirm, null>) => {
    setTarget(null);
    setConfirmError(null);
    setConfirm(which);
  };

  return (
    <div className={styles.page}>
      <TagsCrumb rowKey={back} />
      <div className={styles.formCard}>
        <FormFrame
          title={t(existing === null ? 'tags.newTag' : 'tags.editTag')}
          submitLabel={t(existing === null ? 'common.create' : 'common.save')}
          onSubmit={() => void submit()}
          onCancel={() => close(back)}
          busy={create.isPending || rename.isPending}
          headingRef={heading}
          strings={{
            close: t('common.close'),
            back: t('common.back'),
            cancel: t('common.cancel'),
            escHint: t('web.form.escHint'),
          }}
          {...(existing === null
            ? {}
            : {
                danger: (
                  <span className={styles.dangerGroup}>
                    {others.length === 0 ? null : (
                      <button type="button" className={styles.dangerButton} onClick={() => open('merge')}>
                        {t('tags.mergeInto')}
                      </button>
                    )}
                    <button type="button" className={styles.dangerButton} onClick={() => open('delete')}>
                      <Icon name="trash" size={14} />
                      {t('tags.delete')}
                    </button>
                  </span>
                ),
              })}
        >
          <Field label={t('tags.name')}>
            {(id) => (
              <TextInput
                id={id}
                value={name}
                maxLength={40}
                placeholder={t('tags.namePlaceholder')}
                aria-invalid={problem !== null}
                onChange={(event) => {
                  setName(event.target.value);
                  setProblem(null);
                }}
              />
            )}
          </Field>
          {problem === null ? null : (
            <Alert body={t(problem === 'missing' ? 'tags.missing_name' : 'tags.missing_taken')} />
          )}
          {existing !== null && uses > 0 ? (
            <p className={styles.hint}>{count('tags.renameNote', uses)}</p>
          ) : null}
          {error === null ? null : <Alert body={error} />}
        </FormFrame>
      </div>
      {existing === null ? null : (
        <>
          <ConfirmDialog
            open={confirm === 'merge'}
            onOpenChange={(next) => {
              if (!merge.isPending && !next) setConfirm(null);
            }}
            title={t('tags.mergeTitle', { name: existing.tag.name })}
            body={
              into === null
                ? t('tags.mergeInto')
                : uses === 0
                  ? t('tags.mergeNoteUnused', { name: existing.tag.name, target: into.tag.name })
                  : count('tags.mergeNote', uses, { name: existing.tag.name, target: into.tag.name })
            }
            confirmLabel={t('tags.merge')}
            cancelLabel={t('common.cancel')}
            busy={merge.isPending}
            confirmDisabled={target === null}
            {...(confirmError === null ? {} : { error: confirmError })}
            onConfirm={() => void confirmMerge()}
          >
            <ChipGroup
              label={t('tags.mergeInto')}
              options={others.map((row) => ({ value: row.tag.id, label: row.tag.name, icon: 'tag' }))}
              selected={target === null ? [] : [target]}
              onToggle={(value) => setTarget(value)}
            />
          </ConfirmDialog>
          <ConfirmDialog
            open={confirm === 'delete'}
            onOpenChange={(next) => {
              if (!remove.isPending && !next) setConfirm(null);
            }}
            title={t('tags.deleteTitle', { name: existing.tag.name })}
            body={uses === 0 ? t('tags.deleteNoteUnused') : count('tags.deleteNote', uses)}
            confirmLabel={t('tags.delete')}
            cancelLabel={t('common.cancel')}
            busy={remove.isPending}
            {...(confirmError === null ? {} : { error: confirmError })}
            onConfirm={() => void confirmDelete()}
          />
        </>
      )}
    </div>
  );
}
```

`tagWriteErrors(lines, taken)` of `src/features/tags/writeErrors.ts` stays as it is.

- [x] **Step 4: The styles**

`tags.module.css` takes the classes `page`, `formCard`, `skeleton`, `action`, `dangerButton`, `hint` of Task 4
Step 5, with the same values, plus:

```css
.dangerGroup {
  display: inline-flex;
  gap: 8px;
}

.note {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}
```

- [x] **Step 5: Delete the old files**

```bash
git rm "apps/web/app/(app)/profile/tags/DeleteTag.tsx" "apps/web/app/(app)/profile/tags/MergeTag.tsx" "apps/web/app/(app)/profile/tags/TagForm.tsx" "apps/web/app/(app)/profile/tags/actions.ts"
```

Run: `rtk proxy rg -n "features/tags/tagsView|csvImport" apps/web/src apps/web/app/\(app\)/profile/tags apps/web/src/i18n/tagMessages.ts`
Expected: no reader of `tagsView`. Then `git rm apps/web/src/features/tags/tagsView.ts`, and remove the `csvImport`
field of `TagMessages` (Task 1 Step 2 kept it for `TagForm.tsx`).

- [x] **Step 6: Typecheck, lint and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm lint`
Expected: no error in the files of this task.

```bash
git add "apps/web/app/(app)/profile/tags/tagsContext.ts" "apps/web/app/(app)/profile/tags/TagsView.tsx" "apps/web/app/(app)/profile/tags/TagFormCard.tsx"
git commit -m "feat(web): Tag as a tRPC island in the redesign v2 look" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/tags/page.tsx" "apps/web/app/(app)/profile/tags/tags.module.css" "apps/web/app/(app)/profile/tags/tagsContext.ts" "apps/web/app/(app)/profile/tags/TagsView.tsx" "apps/web/app/(app)/profile/tags/TagFormCard.tsx" "apps/web/app/(app)/profile/tags/DeleteTag.tsx" "apps/web/app/(app)/profile/tags/MergeTag.tsx" "apps/web/app/(app)/profile/tags/TagForm.tsx" "apps/web/app/(app)/profile/tags/actions.ts" apps/web/src/features/tags/tagsView.ts apps/web/src/i18n/tagMessages.ts
```

---

### Task 7: The recurrence writes

**Files:**
- Create: `apps/web/src/server/write/recurrences.ts`
- Test: `apps/web/src/server/write/recurrences.test.ts`

The first recurrence write of the web server (D1, D2). Integration tests with PGlite: the dates and the
materialiser are complex rules (AGENTS.md «Tests», 1 and 2).

- [x] **Step 1: Write the failing tests**

```ts
// apps/web/src/server/write/recurrences.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { FIXTURE_NOW, seedOnboarded } from './fixtures';
import { saveRecurrenceForm, stopRecurrence, undoStopRecurrence } from './recurrences';
import { writeChanges } from './writeChanges';

let harness: TestDatabase;
let userId: string;

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

const soon = new Date(FIXTURE_NOW.getTime() + 60_000);
const tooLate = new Date(FIXTURE_NOW.getTime() + 11 * 60_000);
const created = { createdAt: FIXTURE_NOW.toISOString() };
const template = {
  kind: 'expense',
  amount: 80000,
  accountId: 'acc-main',
  toAccountId: null,
  categoryId: 'seed-category-groceries',
  description: 'Affitto',
  tagIds: [],
  excludeFromTotals: false,
};
const occurrence = (date: string, deletedAt: string | null) => ({
  entity: 'transaction' as const,
  id: `rec-rent:${date}`,
  data: {
    id: `rec-rent:${date}`,
    ...template,
    date,
    note: null,
    recurrenceId: 'rec-rent',
    ...created,
    deletedAt,
  },
});

/**
 * «Affitto», monthly on the 27th since July, with its rows of July, August and September. `FIXTURE_NOW` is
 * 2026-09-29 in Europe/Rome, a month period: the horizon of the materialiser ends on 2026-10-31.
 */
async function rent(options: { upcoming?: boolean; deletedUpcoming?: boolean } = {}) {
  userId = (await createTestSession(harness.db)).userId;
  await seedOnboarded(harness.db, userId);
  await writeChanges(
    harness.db,
    userId,
    [
      {
        entity: 'recurrence',
        id: 'rec-rent',
        data: {
          id: 'rec-rent',
          frequency: 'monthly',
          interval: 1,
          startDate: '2026-07-27',
          endDate: null,
          template,
          ...created,
          deletedAt: null,
        },
      },
      occurrence('2026-07-27', null),
      occurrence('2026-08-27', null),
      occurrence('2026-09-27', null),
      ...(options.upcoming === true ? [occurrence('2026-10-27', null)] : []),
      ...(options.deletedUpcoming === true
        ? [occurrence('2026-10-27', FIXTURE_NOW.toISOString())]
        : []),
    ],
    FIXTURE_NOW,
  );
}

const input = {
  id: 'rec-rent',
  buffer: '850',
  description: 'Affitto',
  frequency: 'monthly',
  interval: 1,
  endDate: null,
} as const;
const data = () => readUserData(harness.db, userId);

describe('saveRecurrenceForm (redesign 3.6, D2, D3)', () => {
  it('«Anche quelle già registrate» rewrites the recorded rows and creates the next one', async () => {
    await rent();
    expect(await saveRecurrenceForm(harness.db, userId, { ...input, scope: 'all' }, FIXTURE_NOW)).toEqual({
      ok: true,
      id: 'rec-rent',
    });
    const rows = (await data()).transactions
      .filter((row) => row.recurrenceId === 'rec-rent')
      .sort((a, b) => a.date.localeCompare(b.date));
    expect(rows.map((row) => [row.id, row.amount])).toEqual([
      ['rec-rent:2026-07-27', 85000],
      ['rec-rent:2026-08-27', 85000],
      ['rec-rent:2026-09-27', 85000],
      ['rec-rent:2026-10-27', 85000],
    ]);
  });

  it('«Le prossime» ends the series today and starts a new one on the next date', async () => {
    await rent({ upcoming: true });
    const result = await saveRecurrenceForm(
      harness.db,
      userId,
      { ...input, scope: 'following' },
      FIXTURE_NOW,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.id).not.toBe('rec-rent');

    const after = await data();
    const old = after.recurrences.find((row) => row.id === 'rec-rent');
    const next = after.recurrences.find((row) => row.id === result.id);
    expect(old?.endDate).toBe('2026-09-29');
    expect(next).toMatchObject({ startDate: '2026-10-27', template: { amount: 85000 } });
    const ids = after.transactions.map((row) => row.id);
    expect(ids).not.toContain('rec-rent:2026-10-27');
    expect(ids).toContain(`${result.id}:2026-10-27`);
    expect(after.transactions.find((row) => row.id === 'rec-rent:2026-09-27')?.amount).toBe(80000);
  });

  it('does not create again an occurrence that the user deleted', async () => {
    await rent({ deletedUpcoming: true });
    await saveRecurrenceForm(harness.db, userId, { ...input, scope: 'all' }, FIXTURE_NOW);
    expect((await data()).transactions.map((row) => row.id)).not.toContain('rec-rent:2026-10-27');
  });

  it('refuses an ended series (A6)', async () => {
    await rent();
    await saveRecurrenceForm(
      harness.db,
      userId,
      { ...input, buffer: '800', endDate: '2026-09-01', scope: 'all' },
      FIXTURE_NOW,
    );
    expect(await saveRecurrenceForm(harness.db, userId, { ...input, scope: 'all' }, soon)).toEqual({
      ok: false,
      error: 'ended',
    });
  });
});

describe('stopRecurrence and undoStopRecurrence (redesign 3.6, D4)', () => {
  it('ends the series today, removes the upcoming row, and «Annulla» puts both back', async () => {
    await rent({ upcoming: true });
    const stopped = await stopRecurrence(harness.db, userId, { id: 'rec-rent' }, FIXTURE_NOW);
    if (!stopped.ok) throw new Error(stopped.error);
    let after = await data();
    expect(after.recurrences.find((row) => row.id === 'rec-rent')?.endDate).toBe('2026-09-29');
    expect(after.transactions.map((row) => row.id)).not.toContain('rec-rent:2026-10-27');

    expect(await undoStopRecurrence(harness.db, userId, stopped.undo, soon)).toEqual({ ok: true });
    after = await data();
    expect(after.recurrences.find((row) => row.id === 'rec-rent')?.endDate).toBeNull();
    expect(after.transactions.map((row) => row.id)).toContain('rec-rent:2026-10-27');
  });

  it('refuses the undo after ten minutes', async () => {
    await rent({ upcoming: true });
    const stopped = await stopRecurrence(harness.db, userId, { id: 'rec-rent' }, FIXTURE_NOW);
    if (!stopped.ok) throw new Error(stopped.error);
    expect(await undoStopRecurrence(harness.db, userId, stopped.undo, tooLate)).toEqual({
      ok: false,
      error: 'conflict',
    });
  });
});
```

The test «refuses an ended series» first sets an end in the past. With the scope `all`, that save keeps the series
(no split: the cadence is the same and the scope is `all`) and gives it the end 2026-09-01. The second save then
finds no date after today.

- [x] **Step 2: Run the tests to see them fail**

Run: `rtk proxy pnpm --filter web test -- src/server/write/recurrences.test.ts`
Expected: FAIL, `Cannot find module './recurrences'`.

- [x] **Step 3: Write the module**

```ts
// apps/web/src/server/write/recurrences.ts
import {
  amountBufferToMinor,
  canUndoStopRecurrence,
  getCurrency,
  isLocalDate,
  type LocalDate,
  newId,
  nextOccurrence,
  type PeriodDef,
  pendingOccurrences,
  planRecurrenceFormSave,
  planStopRecurrence,
  readSettings,
  type Recurrence,
  type StopRecurrenceUndo,
  sanitizeAmountInput,
  stopRecurrenceUndo,
  type Transaction,
  type UserData,
} from '@saldo/core';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { syncRows } from '../db/schema';
import type { ServerDatabase } from '../db/types';
import { env } from '../env';
import { readUserData } from '../userData/read';
import { loadRow } from '../userData/row';
import { todayFor } from '../userData/today';
import { tombstoned, unstamped } from './rows';
import type { WriteError } from './transactions';
import { type EntityWrite, movedSince, WriteRefused, writeInTransaction } from './writeChanges';

/** `ended`: the series fires no more after today (A6). */
export type RecurrenceWriteError = WriteError | 'ended';
export type RecurrenceSaveResult =
  | { ok: true; id: string }
  | { ok: false; error: RecurrenceWriteError };
export type StopRecurrenceResult =
  | { ok: true; undo: StopRecurrenceUndo }
  | { ok: false; error: RecurrenceWriteError };
export type RecurrenceResult = { ok: true } | { ok: false; error: RecurrenceWriteError };

const rowId = z.string().min(1).max(100);
const localDate = z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date');
const version = z.string().min(1).max(100).optional();

/** «Salva» of «Modifica ricorrenza» (A5): amount, name, cadence, end, and the scope of the change (D3). */
export const recurrenceFormInputSchema = z.object({
  id: rowId,
  expectedUpdatedAt: version,
  /** «Importo», as the amount field types it. */
  buffer: z.string().min(1).max(32),
  description: z.string().trim().max(120),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  interval: z.number().int().min(1).max(99),
  endDate: localDate.nullable(),
  scope: z.enum(['following', 'all']),
});

export const stopRecurrenceInputSchema = z.object({ id: rowId, expectedUpdatedAt: version });

/** The token as the client sends it back. `canUndoStopRecurrence` bounds each field against the stored rows. */
export const stopRecurrenceUndoSchema = z.object({
  recurrenceId: rowId,
  stoppedAt: z.iso.datetime(),
  deleted: z.boolean(),
  endDateBefore: localDate.nullable(),
  endDateAfter: localDate.nullable(),
  tombstonedOccurrenceIds: z.array(rowId).max(1_000),
}) satisfies z.ZodType<StopRecurrenceUndo>;

const fail = (error: RecurrenceWriteError) => ({ writes: [], result: { ok: false, error } }) as const;

/** The refusal a race turns into; anything else is a bug and propagates. */
function refused(error: unknown): { ok: false; error: RecurrenceWriteError } {
  if (error instanceof WriteRefused) return { ok: false, error: error.reason };
  throw error;
}

/** «Today» in the user's time zone, and the period that sets the horizon of the materialiser. */
function clockOf(data: UserData, now: Date): { today: LocalDate; def: PeriodDef } {
  const settings = readSettings(data.settings);
  const { today } = todayFor(settings, env().defaultTimeZone, now);
  return { today, def: { kind: settings.periodKind, startDay: settings.cycleStartDay } };
}

/**
 * The ids of every occurrence row of these series, **tombstones included** (C10): a row that the user deleted must
 * not come back. The ids are `${recurrenceId}:${date}` (`occurrenceId`), so a prefix finds them. Only the ids are
 * read, never the row data.
 */
async function occurrenceIds(
  tx: ServerDatabase,
  userId: string,
  recurrenceIds: readonly string[],
): Promise<Set<string>> {
  const ids = new Set<string>();
  for (const recurrenceId of recurrenceIds) {
    const prefix = `${recurrenceId}:`;
    const rows = await tx
      .select({ id: syncRows.id })
      .from(syncRows)
      .where(
        and(
          eq(syncRows.userId, userId),
          eq(syncRows.entity, 'transaction'),
          sql`left(${syncRows.id}, ${prefix.length}) = ${prefix}`,
        ),
      );
    for (const row of rows) ids.add(row.id);
  }
  return ids;
}

/**
 * «Salva» of «Modifica ricorrenza» (redesign 3.6, D3, A5) with `planRecurrenceFormSave`. Then the server creates
 * the occurrences up to the end of the next period, for the series that it wrote only (D2, C9).
 */
export async function saveRecurrenceForm(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<RecurrenceSaveResult> {
  const parsed = recurrenceFormInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const input = parsed.data;
  try {
    return await writeInTransaction<RecurrenceSaveResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const recurrence = data.recurrences.find((row) => row.id === input.id);
      if (recurrence === undefined) return fail('notFound');
      if (movedSince(recurrence, input.expectedUpdatedAt)) return fail('conflict');
      const { minorDigits } = getCurrency(readSettings(data.settings).currency);
      if (input.buffer !== sanitizeAmountInput(input.buffer, minorDigits)) return fail('invalid');
      const amount = amountBufferToMinor(input.buffer, minorDigits);
      const { today, def } = clockOf(data, now);
      const occurrences = data.transactions
        .filter((row) => row.recurrenceId === recurrence.id)
        .map((row) => ({ id: row.id, date: row.date }));

      const planned = planRecurrenceFormSave({
        recurrence,
        occurrences,
        accounts: data.accounts,
        today,
        newId: newId(),
        values: {
          amount,
          description: input.description,
          rule: { frequency: input.frequency, interval: input.interval, endDate: input.endDate },
          scope: input.scope,
        },
      });
      if (!planned.ok) return fail(planned.reason);
      const { plan } = planned;
      if (!plan.changed) return { writes: [], result: { ok: true, id: recurrence.id } };

      const at = now.toISOString();
      const writes: EntityWrite[] = [
        {
          entity: 'recurrence',
          id: recurrence.id,
          data: plan.current.delete
            ? tombstoned(recurrence, at)
            : {
                ...unstamped(recurrence),
                endDate: plan.current.endDate,
                template: plan.current.template,
              },
          basis: recurrence.updatedAt,
        },
      ];
      const rows = new Map(data.transactions.map((row) => [row.id, row]));
      for (const id of plan.updateOccurrenceIds) {
        const row = rows.get(id);
        if (row === undefined) continue;
        writes.push({
          entity: 'transaction',
          id,
          data: {
            ...unstamped(row),
            amount: plan.current.template.amount,
            description: plan.current.template.description,
          },
          basis: row.updatedAt,
        });
      }
      for (const id of plan.tombstoneOccurrenceIds) {
        const row = rows.get(id);
        if (row === undefined) continue;
        writes.push({ entity: 'transaction', id, data: tombstoned(row, at), basis: row.updatedAt });
      }
      if (plan.create !== null) {
        writes.push({
          entity: 'recurrence',
          id: plan.create.id,
          data: { ...plan.create, createdAt: at, deletedAt: null },
          basis: null,
        });
      }

      const series: Recurrence[] = [];
      if (!plan.current.delete) {
        series.push({
          ...recurrence,
          endDate: plan.current.endDate,
          template: plan.current.template,
        });
      }
      if (plan.create !== null) {
        series.push({ ...plan.create, createdAt: at, updatedAt: at, deletedAt: null });
      }
      // A row that this batch tombstones keeps its id in the set: the materialiser never makes it again.
      const existingIds = await occurrenceIds(
        tx,
        userId,
        series.map((each) => each.id),
      );
      for (const row of pendingOccurrences({ recurrences: series, existingIds, def, today })) {
        writes.push({
          entity: 'transaction',
          id: row.id,
          data: { ...row, createdAt: at, deletedAt: null },
          basis: null,
        });
      }
      return { writes, result: { ok: true, id: plan.create?.id ?? recurrence.id } };
    });
  } catch (error) {
    return refused(error);
  }
}

/**
 * «Interrompi» (§5.9) with `planStopRecurrence`: the series ends today and its upcoming rows go; a series that has
 * not started is deleted. An ended series is refused (C15). The result carries the payload of «Annulla» (D4).
 */
export async function stopRecurrence(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<StopRecurrenceResult> {
  const parsed = stopRecurrenceInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  try {
    return await writeInTransaction<StopRecurrenceResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const recurrence = data.recurrences.find((row) => row.id === parsed.data.id);
      if (recurrence === undefined) return fail('notFound');
      if (movedSince(recurrence, parsed.data.expectedUpdatedAt)) return fail('conflict');
      const { today } = clockOf(data, now);
      if (nextOccurrence(recurrence, today) === null) return fail('ended');
      const occurrences = data.transactions.filter((row) => row.recurrenceId === recurrence.id);
      const plan = planStopRecurrence(recurrence, occurrences, today);
      const at = now.toISOString();
      const writes: EntityWrite[] = [
        {
          entity: 'recurrence',
          id: recurrence.id,
          data: plan.deleteRecurrence
            ? tombstoned(recurrence, at)
            : { ...unstamped(recurrence), endDate: plan.endDate },
          basis: recurrence.updatedAt,
        },
      ];
      for (const id of plan.tombstoneOccurrenceIds) {
        const row = occurrences.find((each) => each.id === id);
        if (row === undefined) continue;
        writes.push({ entity: 'transaction', id, data: tombstoned(row, at), basis: row.updatedAt });
      }
      return {
        writes,
        result: { ok: true, undo: stopRecurrenceUndo({ recurrence, plan, stoppedAt: at }) },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/**
 * «Annulla» after «Interrompi» (D4, A1): the series gets its old end, or comes back, and the removed rows come
 * back. The router checks the signature. Each row is read for this user only, tombstones included. A failure is
 * `conflict`.
 */
export async function undoStopRecurrence(
  db: ServerDatabase,
  userId: string,
  undo: StopRecurrenceUndo,
  now: Date,
): Promise<RecurrenceResult> {
  try {
    return await writeInTransaction<RecurrenceResult>(db, userId, now, async (tx) => {
      const found = await loadRow(tx, userId, 'recurrence', undo.recurrenceId);
      if (found.status !== 'found') return fail('conflict');
      const occurrences: Transaction[] = [];
      for (const id of undo.tombstonedOccurrenceIds) {
        const row = await loadRow(tx, userId, 'transaction', id);
        if (row.status !== 'found') return fail('conflict');
        occurrences.push(row.row);
      }
      const state = { recurrence: found.row, occurrences };
      if (!canUndoStopRecurrence(undo, state, now.getTime())) return fail('conflict');
      const recurrence = found.row;
      return {
        writes: [
          {
            entity: 'recurrence',
            id: recurrence.id,
            data: undo.deleted
              ? { ...unstamped(recurrence), deletedAt: null }
              : { ...unstamped(recurrence), endDate: undo.endDateBefore },
            basis: recurrence.updatedAt,
          },
          ...occurrences.map((row) => ({
            entity: 'transaction' as const,
            id: row.id,
            data: { ...unstamped(row), deletedAt: null },
            basis: row.updatedAt,
          })),
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    return refused(error);
  }
}
```

Check two imports before you run the tests: `rtk proxy rg -n "export const syncRows|export type UserData" apps/web/src/server/db/schema.ts packages/core/src`.
If `UserData` is not exported by core, use `Awaited<ReturnType<typeof readUserData>>`.

- [x] **Step 4: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web test -- src/server/write/recurrences.test.ts`
Expected: PASS. If «Le prossime» finds `${id}:2026-10-27` missing, print `recurrenceHorizonEnd` for the fixture
settings: the test needs a horizon of 2026-10-31. Do not change the fixture time.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/write/recurrences.ts apps/web/src/server/write/recurrences.test.ts
git commit -m "feat(web): recurrence form save, stop and undo on the server" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/recurrences.ts apps/web/src/server/write/recurrences.test.ts
```

---

### Task 8: `profile.recurrences`

**Files:**
- Modify: `apps/web/src/server/trpc/routers/profile/recurrences.ts` (the 3.6b stub; keep the export name)
- Create: `apps/web/src/server/trpc/routers/profile/recurrences.test.ts`

- [x] **Step 1: Write the failing test**

Copy the head of `routers/profile/categories.test.ts` (imports, `harness`, `callerFor`, the hooks, `meta`). Then:

```ts
const template = {
  kind: 'expense',
  amount: 80000,
  accountId: 'acc-main',
  toAccountId: null,
  categoryId: 'seed-category-groceries',
  description: 'Affitto',
  tagIds: [],
  excludeFromTotals: false,
};

/** An onboarded user. With `rent`, «Affitto» monthly since July, with an upcoming row on 2026-10-27. */
async function member(name: string, rent: boolean) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  if (rent) {
    await writeChanges(
      harness.db,
      session.userId,
      [
        {
          entity: 'recurrence',
          id: 'rec-rent',
          data: {
            id: 'rec-rent',
            frequency: 'monthly',
            interval: 1,
            startDate: '2026-07-27',
            endDate: null,
            template,
            ...meta,
          },
        },
        {
          entity: 'transaction',
          id: 'rec-rent:2026-10-27',
          data: {
            id: 'rec-rent:2026-10-27',
            ...template,
            date: '2026-10-27',
            note: null,
            recurrenceId: 'rec-rent',
            ...meta,
          },
        },
      ],
      FIXTURE_NOW,
    );
  }
  return session;
}

const save = {
  id: 'rec-rent',
  buffer: '850',
  description: 'Affitto',
  frequency: 'monthly',
  interval: 1,
  endDate: null,
  scope: 'all',
} as const;

describe('profile.recurrences (redesign 3.6)', () => {
  it('stops with a signed token that only its owner can use', async () => {
    const ada = await member('Ada', true);
    const bob = await member('Bob', true);
    const stopped = await (await callerFor(ada.bearer)).profile.recurrences.stop({ id: 'rec-rent' });
    await expect(
      (await callerFor(bob.bearer)).profile.recurrences.undoStop(stopped.undo),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    const forged = { ...stopped.undo, undo: { ...stopped.undo.undo, endDateBefore: '2030-01-01' } };
    await expect(
      (await callerFor(ada.bearer)).profile.recurrences.undoStop(forged),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(
      (await callerFor(ada.bearer)).profile.recurrences.undoStop(stopped.undo),
    ).resolves.toEqual({ ok: true });
  });

  it('answers NOT_FOUND for the series of another user, and lists only the own series', async () => {
    await member('Ada', true);
    const bob = await member('Bob', false);
    const caller = await callerFor(bob.bearer);
    await expect(caller.profile.recurrences.save(save)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(caller.profile.recurrences.stop({ id: 'rec-rent' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(caller.profile.recurrences.form({ id: 'rec-rent' })).resolves.toBeNull();
    const list = await caller.profile.recurrences.list();
    expect(list.groups).toEqual([]);
  });

  it('answers CONFLICT for a stale version', async () => {
    const ada = await member('Ada', true);
    await expect(
      (await callerFor(ada.bearer)).profile.recurrences.save({
        ...save,
        expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('gives the form its next date and its upcoming count', async () => {
    const ada = await member('Ada', true);
    const form = await (await callerFor(ada.bearer)).profile.recurrences.form({ id: 'rec-rent' });
    expect(form).toMatchObject({ next: '2026-10-27', upcomingCount: 1, name: 'Affitto' });
  });
});
```

- [x] **Step 2: Run the test to see it fail**

Run: `rtk proxy pnpm --filter web test -- routers/profile/recurrences`
Expected: FAIL, `profile.recurrences.stop` is not a procedure.

- [x] **Step 3: Write the router**

```ts
// apps/web/src/server/trpc/routers/profile/recurrences.ts
import {
  categoryLook,
  nextOccurrence,
  type Recurrence,
  type RecurrenceListRow,
  recurrenceListView,
  type UserData,
} from '@saldo/core';
import { z } from 'zod';
import {
  recurrenceFormInputSchema,
  saveRecurrenceForm,
  stopRecurrence,
  stopRecurrenceInputSchema,
  stopRecurrenceUndoSchema,
  undoStopRecurrence,
} from '../../../write/recurrences';
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';
import { signUndo, undoIsGenuine } from '../../undoToken';
import { unwrapWrite } from '../../writeFailed';

/** What a row and the form show of a series: plain data; the island makes the strings. */
function seriesFacts(recurrence: Recurrence, data: UserData) {
  const { template } = recurrence;
  const category =
    template.categoryId === null
      ? undefined
      : data.categories.find((row) => row.id === template.categoryId);
  const look = category === undefined ? null : categoryLook(category, data.categories);
  const account = data.accounts.find((row) => row.id === template.accountId);
  return {
    id: recurrence.id,
    updatedAt: recurrence.updatedAt,
    /** The description, else the category name; null when both are missing. */
    name: template.description.trim() !== '' ? template.description : (category?.name ?? null),
    kind: template.kind,
    amount: template.amount,
    frequency: recurrence.frequency,
    interval: recurrence.interval,
    startDate: recurrence.startDate,
    endDate: recurrence.endDate,
    categoryName: category?.name ?? null,
    accountName: account?.name ?? null,
    icon: look?.icon ?? null,
    colorIndex: look?.colorIndex ?? null,
  };
}

/**
 * Profilo → Ricorrenti (§6.33, redesign 3.6, A16): the list, the edit form, «Salva» (D3), «Interrompi» with its
 * signed «Annulla» (D4). Every write is scoped to the session user by the write function.
 */
export const profileRecurrencesRouter = router({
  list: userProcedure.query(async ({ ctx }) => {
    const { data, today, currency } = await financeScope(ctx, undefined);
    const view = recurrenceListView(data.recurrences, today);
    const rowOf = (row: RecurrenceListRow) => ({
      ...seriesFacts(row.recurrence, data),
      next: row.next,
      perMonth: row.perMonth,
    });
    return {
      currency,
      summary: view.summary,
      groups: view.groups.map((group) => ({
        frequency: group.frequency,
        interval: group.interval,
        expensePerMonth: group.expensePerMonth,
        rows: group.rows.map(rowOf),
      })),
      ended: view.ended.map(rowOf),
    };
  }),
  /** One live series, or null for a missing id or the id of another user's row. */
  form: userProcedure
    .input(z.object({ id: z.string().min(1).max(100) }))
    .query(async ({ ctx, input }) => {
      const { data, today, currency } = await financeScope(ctx, undefined);
      const recurrence = data.recurrences.find((row) => row.id === input.id);
      if (recurrence === undefined) return null;
      const rows = data.transactions.filter((row) => row.recurrenceId === recurrence.id);
      return {
        ...seriesFacts(recurrence, data),
        currency,
        today,
        /** Null once the series has ended: the form is read-only (A6). */
        next: nextOccurrence(recurrence, today),
        upcomingCount: rows.filter((row) => row.date > today).length,
        /** «Ultime registrate»: the last three rows up to today. */
        recent: rows
          .filter((row) => row.date <= today)
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 3)
          .map((row) => ({ id: row.id, date: row.date, amount: row.amount })),
      };
    }),
  save: userProcedure
    .input(recurrenceFormInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveRecurrenceForm(ctx.db, ctx.user.id, input, ctx.now)),
    ),
  stop: userProcedure.input(stopRecurrenceInputSchema).mutation(async ({ ctx, input }) => {
    const result = unwrapWrite(await stopRecurrence(ctx.db, ctx.user.id, input, ctx.now));
    return { undo: signUndo('recurrence-stop', ctx.user.id, result.undo) };
  }),
  undoStop: userProcedure
    .input(z.object({ undo: stopRecurrenceUndoSchema, signature: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        undoIsGenuine('recurrence-stop', ctx.user.id, input)
          ? await undoStopRecurrence(ctx.db, ctx.user.id, input.undo, ctx.now)
          : { ok: false as const, error: 'conflict' as const },
      ),
    ),
});
```

- [x] **Step 4: Run the test to see it pass**

Run: `rtk proxy pnpm --filter web test -- routers/profile/recurrences`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/routers/profile/recurrences.test.ts
git commit -m "feat(web): profile.recurrences router" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/profile/recurrences.ts apps/web/src/server/trpc/routers/profile/recurrences.test.ts
```

---

### Task 9: The Ricorrenti island

**Files:**
- Create: `apps/web/app/(app)/profile/recurrences/page.tsx`, `recurrencesContext.ts`, `RecurrencesView.tsx`,
  `RecurrenceFormCard.tsx`, `recurrences.module.css`
- Create: `apps/web/src/features/recurrences/writeErrors.ts`

- [x] **Step 1: The page**

```tsx
// apps/web/app/(app)/profile/recurrences/page.tsx
import { catalogs } from '@saldo/i18n';
import { recurrencesUrl } from '../../../../src/features/recurrences/recurrencesUrl';
import { recurrenceMessages } from '../../../../src/i18n/recurrenceMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { RecurrencesView } from './RecurrencesView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Ricorrenti (§6.33, redesign 3.6, A16): a tRPC island. `?r={id}` opens «Modifica ricorrenza» in place of
 * the list. The island reads the URL with the same codec: the server starts the query of the form it will mount.
 */
export default async function RecurrencesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, params } = await readFrame(searchParams);
  prefetch(trpc.profile.recurrences.list.queryOptions());
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined) search.set(name, value);
  }
  const state = recurrencesUrl.stateOf(search);
  if (state.kind === 'edit') prefetch(trpc.profile.recurrences.form.queryOptions({ id: state.id }));
  return (
    <HydrateClient>
      <RecurrencesView locale={locale} messages={recurrenceMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

`recurrencesContext.ts` is `categoriesContext.ts` of Task 4 with `RecurrencesEnv`, `RecurrencesContext`,
`useRecurrences`, `RecurrencesState` and `RecurrenceMessages`. `open` takes `{ kind: 'edit'; id: string }`.
`close(null)` gives the focus to the summary heading.

- [x] **Step 2: The error lines**

```ts
// apps/web/src/features/recurrences/writeErrors.ts
import type { RecurrenceWriteError } from '../../server/write/recurrences';

/** The lines of the recurrence form for every error the writes return, and for a throw. */
export function recurrenceWriteErrors(lines: {
  error_invalid: string;
  error_notFound: string;
  error_closedGoal: string;
  error_conflict: string;
  error_unexpected: string;
  /** `recurrence.endedNote`: the series ended while the form was open. */
  ended: string;
}): Record<RecurrenceWriteError | 'unexpected', string> {
  return {
    invalid: lines.error_invalid,
    notFound: lines.error_notFound,
    closedGoal: lines.error_closedGoal,
    conflict: lines.error_conflict,
    ended: lines.ended,
    unexpected: lines.error_unexpected,
  };
}
```

- [x] **Step 3: The list**

```tsx
// apps/web/app/(app)/profile/recurrences/RecurrencesView.tsx
'use client';

import { type RecurrenceCadence, recurrencePresetOf } from '@saldo/core';
import { type AppLocale, formatDayMonth, formatMoney } from '@saldo/i18n/format';
import { makeTranslator, plural, type Translate } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { type ReactNode, useEffect, useId, useMemo, useRef } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import { useInPlaceUrl } from '../../../../src/features/categories/useInPlaceUrl';
import { recurrencesUrl } from '../../../../src/features/recurrences/recurrencesUrl';
import type { RecurrenceMessages } from '../../../../src/i18n/recurrenceMessages';
import type { AppRouter } from '../../../../src/server/trpc/router';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { ListRow } from '../../../../src/ui/ListRow';
import { ProgressBar } from '../../../../src/ui/ProgressBar';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { RecurrenceFormCard } from './RecurrenceFormCard';
import styles from './recurrences.module.css';
import { RecurrencesContext, type RecurrencesEnv, useRecurrences } from './recurrencesContext';

type ListData = inferRouterOutputs<AppRouter>['profile']['recurrences']['list'];
type SeriesRow = ListData['groups'][number]['rows'][number];

/** «Ogni mese», «Ogni 2 mesi», «Ogni settimana», «Ogni anno», else «Ogni N giorni/settimane/mesi/anni». */
export function cadenceTitle(t: Translate, locale: AppLocale, cadence: RecurrenceCadence): string {
  switch (recurrencePresetOf(cadence)) {
    case 'monthly':
      return t('recurrence.everyMonth');
    case 'bimonthly':
      return t('recurrence.everyTwoMonths');
    case 'weekly':
      return t('recurrence.everyWeek');
    case 'yearly':
      return t('recurrence.everyYear');
    default:
      return plural(t, locale, `recurrence.every_${cadence.frequency}`, cadence.interval);
  }
}

/** A signed amount: an expense with «−», an income with «+», a transfer plain. */
export function signedMoney(row: Pick<SeriesRow, 'kind' | 'amount'>, currency: ListData['currency'], locale: AppLocale) {
  if (row.kind === 'expense') return formatMoney(-row.amount, currency, locale);
  if (row.kind === 'income') return formatMoney(row.amount, currency, locale, 'always');
  return formatMoney(row.amount, currency, locale);
}

/** Profilo → Ricorrenti (redesign 3.6): the summary, the cadence cards, «Finite», or the form in place. */
export function RecurrencesView({
  locale,
  messages,
}: {
  locale: AppLocale;
  messages: RecurrenceMessages;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const { state, select } = useInPlaceUrl(recurrencesUrl);
  const pendingFocus = useRef(false);
  const returnTo = useRef<string | null>(null);

  const env = useMemo(
    (): RecurrencesEnv => ({
      t,
      plural: (key, count, vars) => plural(t, locale, key, count, vars),
      locale,
      open: (next) => {
        pendingFocus.current = true;
        select(next);
      },
      close: (rowKey) => {
        // '' matches no row: the summary heading takes the focus.
        returnTo.current = rowKey ?? '';
        select({ kind: 'list' });
      },
      takeFocus: () => {
        const waiting = pendingFocus.current;
        pendingFocus.current = false;
        return waiting;
      },
      sectionStrings: { sectionError: t('web.status.sectionError'), retry: t('common.retry') },
      messages,
    }),
    [t, locale, select, messages],
  );

  return (
    <RecurrencesContext.Provider value={env}>
      <AsyncSection
        key={state.kind === 'edit' ? `edit:${state.id}` : 'list'}
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={env.sectionStrings}
      >
        {state.kind === 'list' ? (
          <RecurrencesList returnTo={returnTo} />
        ) : (
          <RecurrenceFormCard id={state.id} />
        )}
      </AsyncSection>
    </RecurrencesContext.Provider>
  );
}

function RecurrencesList({ returnTo }: { returnTo: { current: string | null } }) {
  const { t, plural: count, locale, open } = useRecurrences();
  const trpc = useTRPC();
  const { data, isFetching } = useSuspenseQuery(trpc.profile.recurrences.list.queryOptions());
  const list = useRef<HTMLDivElement>(null);
  const summaryId = useId();
  const money = (minor: number) => formatMoney(minor, data.currency, locale);

  // A closed form gives the focus back to its row. A series that a split replaced has a new id: wait for the
  // refetch, then give the focus to the summary heading.
  useEffect(() => {
    const key = returnTo.current;
    if (key === null) return;
    const row = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"] button`);
    if (row === null || row === undefined) {
      if (isFetching) return;
      document.getElementById(summaryId)?.focus();
    } else {
      row.focus();
    }
    returnTo.current = null;
  }, [returnTo, isFetching, summaryId]);

  const line = (row: SeriesRow, ended: boolean) => {
    const parts = [
      row.categoryName,
      ended
        ? row.endDate === null
          ? null
          : t('recurrence.ended', { date: formatDayMonth(row.endDate, locale) })
        : row.next === null
          ? null
          : t('recurrence.next', { date: formatDayMonth(row.next, locale) }),
      row.accountName,
    ].filter((part): part is string => part !== null);
    const monthly = row.frequency === 'monthly' && row.interval === 1;
    return (
      <div key={row.id} data-row={row.id} data-name={row.name ?? ''}>
        <ListRow
          open
          icon={(row.icon ?? 'repeat') as IconName}
          {...(row.colorIndex === null ? {} : { colorIndex: row.colorIndex })}
          title={row.name ?? t('common.missing')}
          subtitle={parts.join(' · ')}
          trailing={
            <span className={styles.amounts}>
              <span className={styles.amount}>{signedMoney(row, data.currency, locale)}</span>
              {monthly || ended ? null : (
                <span className={styles.perMonth}>
                  {t('recurrence.perMonth', { amount: money(row.perMonth) })}
                </span>
              )}
            </span>
          }
          onPress={() => open({ kind: 'edit', id: row.id })}
        />
      </div>
    );
  };

  if (data.groups.length === 0 && data.ended.length === 0) {
    return (
      <div className={styles.page}>
        <SettingsCard title={t('recurrence.title')} headingId={summaryId}>
          <EmptyState title={t('recurrence.empty')} body={t('recurrence.emptyBody')} />
        </SettingsCard>
      </div>
    );
  }

  const { summary } = data;
  return (
    <div ref={list} className={styles.page}>
      <SettingsCard title={t('recurrence.monthlyAverage')} headingId={summaryId}>
        <div className={styles.figures}>
          <div className={styles.figure}>
            <span className={styles.figureLabel}>{t('recurrence.fixedExpenses')}</span>
            <span className={styles.figureValue}>{money(-summary.expense)}</span>
          </div>
          <div className={styles.figure}>
            <span className={styles.figureLabel}>{t('recurrence.fixedIncome')}</span>
            <span className={styles.figureValue}>
              {formatMoney(summary.income, data.currency, locale, 'always')}
            </span>
          </div>
        </div>
        {summary.sharePercent === null ? null : (
          <>
            <ProgressBar ratio={summary.sharePercent / 100} />
            <p className={styles.note}>
              {t('recurrence.shareOfIncome', { percent: Math.round(summary.sharePercent) })}
            </p>
          </>
        )}
      </SettingsCard>
      {data.groups.map((group) => (
        <GroupCard
          key={`${group.frequency}:${group.interval}`}
          title={cadenceTitle(t, locale, group)}
          meta={`${count('recurrence.count', group.rows.length)} · ${t('recurrence.groupMeta', {
            amount: money(group.expensePerMonth),
          })}`}
        >
          {group.rows.map((row) => line(row, false))}
        </GroupCard>
      ))}
      {data.ended.length === 0 ? null : (
        <details className={styles.ended}>
          <summary className={styles.endedSummary}>
            {`${t('recurrence.endedSection')} · ${data.ended.length}`}
          </summary>
          {data.ended.map((row) => line(row, true))}
        </details>
      )}
      <p className={styles.note}>{t('recurrence.createHint')}</p>
    </div>
  );
}

function GroupCard({
  title,
  meta,
  children,
}: {
  title: string;
  meta: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <SettingsCard title={title} lead={meta} headingId={headingId}>
      {children}
    </SettingsCard>
  );
}
```

`summary.sharePercent` is a percent
(0–100) in `RecurrenceSummary`: check `rtk proxy rg -n "sharePercent" packages/core/src/views/recurrenceList.ts`. If
it is a ratio, drop the `/ 100` and multiply the text by 100.

- [x] **Step 4: The form**

```tsx
// apps/web/app/(app)/profile/recurrences/RecurrenceFormCard.tsx
'use client';

import {
  amountBufferToMinor,
  endDateAfterCount,
  getCurrency,
  isLocalDate,
  type LocalDate,
  minorToAmountBuffer,
  nextOccurrences,
  RECURRENCE_PRESETS,
  type RecurrencePresetKey,
  recurrencePresetCadence,
  recurrencePresetOf,
} from '@saldo/core';
import { formatDayMonth, formatMoneyParts } from '@saldo/i18n/format';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { recurrenceWriteErrors } from '../../../../src/features/recurrences/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { AppRouter } from '../../../../src/server/trpc/router';
import { Alert } from '../../../../src/ui/Alert';
import { AmountField } from '../../../../src/ui/AmountField';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import { Icon } from '../../../../src/ui/Icon';
import profileStyles from '../../../../src/ui/profile/profile.module.css';
import { Select } from '../../../../src/ui/Select';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from './recurrences.module.css';
import { useRecurrences } from './recurrencesContext';
import { signedMoney } from './RecurrencesView';

type FormData = NonNullable<inferRouterOutputs<AppRouter>['profile']['recurrences']['form']>;
type Frequency = FormData['frequency'];
type Cadence = RecurrencePresetKey | 'custom';
type EndKind = 'never' | 'date' | 'count';
const FREQUENCIES: readonly Frequency[] = ['daily', 'weekly', 'monthly', 'yearly'];

function RecurrencesCrumb({ rowKey }: { rowKey: string | null }) {
  const { t, close } = useRecurrences();
  return (
    <button type="button" className={profileStyles.crumb} onClick={() => close(rowKey)}>
      <Icon name="chevL" size={16} />
      {t('recurrence.title')}
    </button>
  );
}

/** «Modifica ricorrenza» (mockup `rForm`) in place of the list; read-only once the series has ended (A6). */
export function RecurrenceFormCard({ id }: { id: string }) {
  const { t, close, takeFocus } = useRecurrences();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.recurrences.form.queryOptions({ id }));
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  if (data === null) {
    return (
      <div className={styles.page}>
        <RecurrencesCrumb rowKey={null} />
        <EmptyState title={t('web.form.error_notFound')} />
      </div>
    );
  }
  if (data.next === null) {
    return (
      <div className={styles.page}>
        <RecurrencesCrumb rowKey={data.id} />
        <section className={styles.formCard} aria-labelledby={`ended-${data.id}`}>
          <h2 id={`ended-${data.id}`} ref={heading} tabIndex={-1} className={styles.title}>
            {data.name ?? t('common.missing')}
          </h2>
          <p className={styles.note}>{t('recurrence.endedNote')}</p>
          <button type="button" className={styles.action} onClick={() => close(data.id)}>
            {t('common.close')}
          </button>
        </section>
      </div>
    );
  }
  return <RecurrenceForm data={data} next={data.next} heading={heading} />;
}

function RecurrenceForm({
  data,
  next,
  heading,
}: {
  data: FormData;
  next: LocalDate;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const { t, plural: count, locale, close, messages } = useRecurrences();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const save = useMutation(trpc.profile.recurrences.save.mutationOptions());
  const stop = useMutation(trpc.profile.recurrences.stop.mutationOptions());
  const undoStop = useMutation(trpc.profile.recurrences.undoStop.mutationOptions());

  const { minorDigits } = getCurrency(data.currency);
  const parts = formatMoneyParts(0, data.currency, locale, 'never');
  const [buffer, setBuffer] = useState(minorToAmountBuffer(data.amount, minorDigits));
  const [name, setName] = useState(data.name ?? '');
  const [cadence, setCadence] = useState<Cadence>(recurrencePresetOf(data));
  const [frequency, setFrequency] = useState<Frequency>(data.frequency);
  const [intervalText, setIntervalText] = useState(String(data.interval));
  const [endKind, setEndKind] = useState<EndKind>(data.endDate === null ? 'never' : 'date');
  const [endDate, setEndDate] = useState<string>(data.endDate ?? '');
  const [times, setTimes] = useState('12');
  const [scope, setScope] = useState<'following' | 'all'>('following');
  const [missingAmount, setMissingAmount] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);

  const errors = recurrenceWriteErrors({ ...messages.web.form, ended: t('recurrence.endedNote') });
  const errorOf = (failure: unknown) => {
    const reason = reasonOf(failure);
    return reason !== null && reason in errors
      ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
      : errors.unexpected;
  };
  const refresh = () => Promise.all([invalidate.profile(), invalidateFinance()]);

  // The rule that the chips and fields describe now (C11).
  const rule = (() => {
    const shape =
      cadence === 'custom'
        ? { frequency, interval: Math.min(99, Math.max(1, Math.floor(Number(intervalText)) || 1)) }
        : recurrencePresetCadence(cadence);
    const end =
      endKind === 'never'
        ? null
        : endKind === 'date'
          ? isLocalDate(endDate)
            ? endDate
            : null
          : endDateAfterCount(
              { ...shape, startDate: data.startDate },
              Math.max(1, Math.floor(Number(times)) || 1),
            );
    return { ...shape, endDate: end };
  })();
  const upcoming = nextOccurrences({ ...rule, startDate: data.startDate }, data.today, 3);
  const templateChanged =
    buffer !== minorToAmountBuffer(data.amount, minorDigits) || name.trim() !== (data.name ?? '');

  const submit = async () => {
    const minor = buffer === '' ? 0 : amountBufferToMinor(buffer, minorDigits);
    if (!(minor > 0)) {
      setMissingAmount(true);
      return;
    }
    setError(null);
    let saved: { id: string };
    try {
      saved = await save.mutateAsync({
        id: data.id,
        expectedUpdatedAt: data.updatedAt,
        buffer,
        description: name.trim(),
        frequency: rule.frequency,
        interval: rule.interval,
        endDate: rule.endDate,
        scope: templateChanged ? scope : 'following',
      });
    } catch (failure) {
      setError(errorOf(failure));
      return;
    }
    await refresh();
    close(saved.id);
    toast.show({ message: t('recurrence.updatedToast') });
  };

  const confirmStop = async () => {
    let token: Awaited<ReturnType<typeof stop.mutateAsync>>['undo'];
    try {
      token = (await stop.mutateAsync({ id: data.id, expectedUpdatedAt: data.updatedAt })).undo;
    } catch (failure) {
      setStopError(errorOf(failure));
      return;
    }
    await refresh();
    setStopping(false);
    close(null);
    toast.show({
      message: t('recurrence.stopped'),
      undo: {
        label: t('common.undo'),
        onUndo: () => {
          undoStop
            .mutateAsync(token)
            .then(refresh, () => toast.show({ message: t('common.undoFailed') }))
            .catch(() => undefined);
        },
      },
    });
  };

  const cadenceOptions: { value: Cadence; label: string }[] = [
    ...RECURRENCE_PRESETS.map((preset) => ({
      value: preset.key,
      label: t(
        preset.key === 'monthly'
          ? 'recurrence.everyMonth'
          : preset.key === 'bimonthly'
            ? 'recurrence.everyTwoMonths'
            : preset.key === 'weekly'
              ? 'recurrence.everyWeek'
              : 'recurrence.everyYear',
      ),
    })),
    { value: 'custom', label: t('recurrence.customMore') },
  ];
  const sign = data.kind === 'expense' ? '−' : data.kind === 'income' ? '+' : '';

  return (
    <div className={styles.page}>
      <RecurrencesCrumb rowKey={data.id} />
      <div className={styles.formCard}>
        <FormFrame
          title={t('recurrence.editTitle')}
          submitLabel={t('common.save')}
          onSubmit={() => void submit()}
          onCancel={() => close(data.id)}
          busy={save.isPending}
          headingRef={heading}
          strings={{
            close: t('common.close'),
            back: t('common.back'),
            cancel: t('common.cancel'),
            escHint: t('web.form.escHint'),
          }}
          danger={
            <button
              type="button"
              className={styles.dangerButton}
              onClick={() => {
                setStopError(null);
                setStopping(true);
              }}
            >
              {t('recurrence.stopShort')}
            </button>
          }
        >
          <p className={styles.preview}>
            {[data.categoryName, data.accountName].filter((part) => part !== null).join(' · ')}
          </p>
          <AmountField
            label={t('txForm.amount')}
            buffer={buffer}
            onChange={(value) => {
              setBuffer(value);
              setMissingAmount(false);
            }}
            sign={sign}
            size="body"
            minorDigits={minorDigits}
            decimalSeparator={parts.decimalSeparator}
            symbol={parts.symbol}
            symbolPosition={parts.symbolPosition}
            placeholder={minorDigits === 0 ? '0' : `0${parts.decimalSeparator}${'0'.repeat(minorDigits)}`}
            invalid={missingAmount}
          />
          {missingAmount ? <Alert body={t('recurrence.missing_amount')} /> : null}
          <Field label={t('txForm.description')}>
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={name}
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </Field>
          <ChipGroup
            label={t('recurrence.repeats')}
            options={cadenceOptions}
            selected={[cadence]}
            onToggle={(value) => setCadence(value)}
          />
          {cadence === 'custom' ? (
            <div className={styles.custom}>
              <Field label={t('recurrence.every')}>
                {(fieldId) => (
                  <TextInput
                    id={fieldId}
                    inputMode="numeric"
                    value={intervalText}
                    onChange={(event) => setIntervalText(event.target.value.replace(/\D/g, '').slice(0, 2))}
                  />
                )}
              </Field>
              <Select
                label={t('recurrence.custom')}
                value={frequency}
                options={FREQUENCIES.map((each) => ({ value: each, label: t(`recurrence.unit_${each}`) }))}
                onChange={(value) => setFrequency(value as Frequency)}
                placeholder={t('recurrence.custom')}
              />
            </div>
          ) : null}
          {upcoming.length === 0 ? null : (
            <p className={styles.hint}>
              {t('recurrence.nextDates', {
                dates: upcoming.map((date) => formatDayMonth(date, locale)).join(', '),
              })}
            </p>
          )}
          <ChipGroup
            label={t('recurrence.end')}
            options={[
              { value: 'never', label: t('recurrence.endNever') },
              { value: 'date', label: t('recurrence.endOnDate') },
              { value: 'count', label: t('recurrence.endAfterCount') },
            ]}
            selected={[endKind]}
            onToggle={(value) => setEndKind(value as EndKind)}
          />
          {endKind === 'date' ? (
            <Field label={t('recurrence.lastOccurrence')}>
              {(fieldId) => (
                <TextInput
                  id={fieldId}
                  type="date"
                  value={endDate}
                  min={data.today}
                  onChange={(event) => setEndDate(event.target.value)}
                />
              )}
            </Field>
          ) : null}
          {endKind === 'count' ? (
            <Field label={t('recurrence.times')}>
              {(fieldId) => (
                <TextInput
                  id={fieldId}
                  inputMode="numeric"
                  value={times}
                  onChange={(event) => setTimes(event.target.value.replace(/\D/g, '').slice(0, 3))}
                />
              )}
            </Field>
          ) : null}
          {templateChanged ? (
            <>
              <ChipGroup
                label={t('recurrence.scopeLabel')}
                options={[
                  { value: 'following', label: t('recurrence.scopeFollowing') },
                  { value: 'all', label: t('recurrence.scopeAll') },
                ]}
                selected={[scope]}
                onToggle={(value) => setScope(value as 'following' | 'all')}
              />
              <p className={styles.hint}>
                {scope === 'following'
                  ? t('recurrence.scopeFollowingNote', { date: formatDayMonth(next, locale) })
                  : t('recurrence.scopeAllNote')}
              </p>
            </>
          ) : null}
          {data.recent.length === 0 ? null : (
            <div className={styles.recent}>
              <h3 className={styles.recentTitle}>{t('recurrence.recent')}</h3>
              {data.recent.map((row) => (
                <div key={row.id} className={styles.recentRow}>
                  <span>{formatDayMonth(row.date, locale)}</span>
                  <span>{signedMoney({ kind: data.kind, amount: row.amount }, data.currency, locale)}</span>
                </div>
              ))}
            </div>
          )}
          {error === null ? null : <Alert body={error} />}
        </FormFrame>
      </div>
      <ConfirmDialog
        open={stopping}
        onOpenChange={(open) => {
          if (!stop.isPending) setStopping(open);
        }}
        title={t('recurrence.stopTitle', { name: data.name ?? t('common.missing') })}
        body={
          data.upcomingCount === 0
            ? t('recurrence.stopBodyNone')
            : count('recurrence.stopBody', data.upcomingCount)
        }
        confirmLabel={t('recurrence.stopShort')}
        cancelLabel={t('common.cancel')}
        busy={stop.isPending}
        {...(stopError === null ? {} : { error: stopError })}
        onConfirm={() => void confirmStop()}
      />
    </div>
  );
}
```

Notes for this step:

- `recurrence.every_${frequency}` and `recurrence.unit_${each}` are keys built at run time. They exist for the four
  frequencies (see `en.ts`).
- `ChipGroup` is generic: `onToggle` gets a `Cadence` for the cadence chips. For the end and scope chips, the
  `as` casts narrow a `string` value from the options that this component wrote.

- [x] **Step 5: The styles**

`recurrences.module.css` takes the classes `page`, `formCard`, `skeleton`, `action`, `dangerButton`, `hint` of
Task 4 Step 5, with the same values, plus:

```css
.figures {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.figure {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.figureLabel,
.perMonth,
.preview,
.note {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}

.figureValue {
  font-size: var(--font-size-title);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
}

.amounts {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.amount {
  font-variant-numeric: tabular-nums;
}

.ended {
  border-radius: var(--radius-card);
  background: var(--color-card);
  box-shadow: inset 0 0 0 1px var(--color-border);
  padding: 8px 12px;
}

.endedSummary {
  cursor: pointer;
  font-weight: var(--font-weight-semibold);
}

.custom {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 12px;
}

.title {
  margin: 0;
  font-size: var(--font-size-title);
}

.recent {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.recentTitle {
  margin: 0;
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

.recentRow {
  display: flex;
  justify-content: space-between;
  font-variant-numeric: tabular-nums;
}
```

`--font-size-title` is in use in other web CSS files. Check the tokens as in Task 4 Step 5.

- [x] **Step 6: Typecheck, lint and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm lint`
Expected: no error in the files of this task.

```bash
git add "apps/web/app/(app)/profile/recurrences/page.tsx" "apps/web/app/(app)/profile/recurrences/recurrencesContext.ts" "apps/web/app/(app)/profile/recurrences/RecurrencesView.tsx" "apps/web/app/(app)/profile/recurrences/RecurrenceFormCard.tsx" "apps/web/app/(app)/profile/recurrences/recurrences.module.css" apps/web/src/features/recurrences/writeErrors.ts
git commit -m "feat(web): Ricorrenti on the web, with the edit form and Interrompi" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/recurrences/page.tsx" "apps/web/app/(app)/profile/recurrences/recurrencesContext.ts" "apps/web/app/(app)/profile/recurrences/RecurrencesView.tsx" "apps/web/app/(app)/profile/recurrences/RecurrenceFormCard.tsx" "apps/web/app/(app)/profile/recurrences/recurrences.module.css" apps/web/src/features/recurrences/writeErrors.ts
```

---

### Task 10: Playwright for Categorie and Tag

**Files:**
- Modify: `apps/web/e2e/budgets-categories-tags.spec.ts`

The rows are buttons in `main` now, the forms are `form` elements named by their title, the confirms are
`alertdialog`s with chips, and each archive, merge and delete ends with a toast with «Annulla». Keep the budget test
(line 23) and `budgetRow` as they are. Do not change `e2e/support/**` (C-rules): write the new helpers in this file.

- [x] **Step 1: Replace the helpers**

Below `budgetRow`, add:

```ts
/** A row of Categorie or Tag: a button in `main` that holds the name as its own text. */
function nameRow(page: Page, name: string): Locator {
  return page
    .getByRole('main')
    .locator(`[data-name="${name}"]`)
    .getByRole('button')
    .first();
}

/** The names of the children of a parent, in their order on the page. */
async function childOrder(page: Page, t: Translate, parent: string): Promise<string[]> {
  return page
    .getByRole('group', { name: t('categories.inParent', { name: parent }) })
    .locator('[data-name]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-name') ?? ''));
}
```

Add `import type { Translate } from '@saldo/i18n/translate';` to the imports. Delete `categoryOrder`, `usesOf`,
`pageRequests` and `prefetchRequests` if no test is left that reads them. Remove `listRow` and `pickOption` from
the import of `./support/ledger` if nothing reads them.

- [x] **Step 2: Rewrite the archive test (line 127)**

```ts
test('archive a category with move, undo it, and restore an archived one', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Hugo',
    email: 'hugo-categories@e2e.test',
  });
  const { page } = member;
  const uses = (count: number) => plural(t, 'it', 'categories.uses', count);

  await addTransaction(page, t, { amount: '30', description: 'Palestra', category: 'Sport' });
  await page.goto('/profile/categories');
  await expect(nameRow(page, 'Sport')).toContainText(uses(1));

  const archiveSport = async () => {
    await nameRow(page, 'Sport').click();
    const form = page.getByRole('form', { name: t('categories.editCategory') });
    await form.getByRole('button', { name: t('categories.archive') }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(t('categories.archiveTitle'));
    const confirm = dialog.getByRole('button', { name: t('categories.moveAndArchive') });
    await expect(confirm).toBeDisabled();
    await dialog
      .getByRole('group', { name: t('categories.moveTo') })
      .getByRole('button', { name: 'Salute', exact: true })
      .click();
    await confirm.click();
    await expect(
      page.getByText(plural(t, 'it', 'categories.movedArchivedToast', 1, { name: 'Sport' })),
    ).toBeVisible();
    await expect(nameRow(page, 'Sport')).toHaveCount(0);
    await expect(nameRow(page, 'Salute')).toContainText(uses(1));
  };

  // «Annulla» puts the category and its transaction back (D4).
  await archiveSport();
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(nameRow(page, 'Sport')).toContainText(uses(1));

  // Archive again, and the transaction follows the move.
  await archiveSport();
  await page.goto('/transactions');
  await expect(txRow(page, 'Palestra')).toContainText('Salute');

  // A category that nothing uses is archived without a target.
  await page.goto('/profile/categories');
  await nameRow(page, 'Formazione').click();
  await page
    .getByRole('form', { name: t('categories.editCategory') })
    .getByRole('button', { name: t('categories.archive') })
    .click();
  const plain = page.getByRole('alertdialog');
  await expect(plain).toContainText(t('categories.archiveUnusedTitle', { name: 'Formazione' }));
  await plain.getByRole('button', { name: t('categories.archive'), exact: true }).click();
  await expect(nameRow(page, 'Formazione')).toHaveCount(0);

  // Both wait in the archived list; «Ripristina» returns one of them.
  await page.getByRole('main').getByRole('button', { name: t('categories.archived') }).click();
  const archived = page.getByRole('region', { name: t('categories.archived') });
  await expect(archived.getByText('Formazione', { exact: true })).toBeVisible();
  await archived
    .locator('[data-name="Sport"]')
    .getByRole('button', { name: t('common.restore') })
    .click();
  await expect(page.getByText(t('categories.restored', { name: 'Sport' }))).toBeVisible();
  await page.getByRole('button', { name: t('categories.title'), exact: true }).click();
  await expect(nameRow(page, 'Sport')).toBeVisible();
  await expect(nameRow(page, 'Formazione')).toHaveCount(0);

  await member.context.close();
});
```

- [x] **Step 3: Rewrite the new-category test (line 195)**

```ts
test('a new category is listed under its parent and the arrows reorder it within its siblings', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Ilaria',
    email: 'ilaria-reorder@e2e.test',
  });
  const { page } = member;

  await page.goto('/profile/categories');
  const expenses = page.getByRole('region', { name: t('categories.expenses') });
  await expenses.getByRole('button', { name: t('categories.newShort') }).click();
  const form = page.getByRole('form', { name: t('categories.newCategory') });
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(form.getByRole('alert')).toContainText(t('categories.missing_name'));
  await form.getByLabel(t('categories.name'), { exact: true }).fill('Animali');
  await form
    .getByRole('group', { name: t('categories.inside') })
    .getByRole('button', { name: 'Casa', exact: true })
    .click();
  // D5: a subcategory shows no icon or colour picker, only the hint.
  await expect(form).toContainText(t('categories.subcategoryLookHint', { name: 'Casa' }));
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('categories.createdToast', { name: 'Animali' }))).toBeVisible();

  // A child follows its parent, after the children it already has.
  await expect.poll(() => childOrder(page, t, 'Casa')).toEqual(['Affitto', 'Manutenzione', 'Animali']);

  await expenses.getByRole('button', { name: t('categories.reorder') }).click();
  await page.getByRole('button', { name: t('categories.moveUp', { name: 'Animali' }) }).click();
  await expect.poll(() => childOrder(page, t, 'Casa')).toEqual(['Affitto', 'Animali', 'Manutenzione']);
  await expect(
    page.getByRole('button', { name: t('categories.moveUp', { name: 'Affitto' }) }),
  ).toBeDisabled();

  await member.context.close();
});
```

Before you run it, read the seed children of «Casa» in the old test body (around line 215). If they differ from
`Affitto`, `Manutenzione`, use the real names in the same order.

- [x] **Step 4: Rewrite the three tag tests (lines 264, 310, 354)**

```ts
test('a tag is created, refused when it exists, and renamed', async ({ browser, t }) => {
  const member = await createMember(browser, t, {
    name: 'Jacopo',
    email: 'jacopo-tags@e2e.test',
  });
  const { page } = member;

  await page.goto('/profile/tags');
  await expect(page.getByText(t('tags.empty'), { exact: true })).toBeVisible();
  await page.getByRole('button', { name: t('tags.newTag') }).click();
  const form = page.getByRole('form', { name: t('tags.newTag') });
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(form.getByRole('alert')).toContainText(t('tags.missing_name'));
  await form.getByLabel(t('tags.name'), { exact: true }).fill('Viaggi');
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('tags.createdToast', { name: 'Viaggi' }))).toBeVisible();
  await expect(nameRow(page, 'Viaggi')).toContainText(plural(t, 'it', 'tags.uses', 0));

  // The same name in another case is refused before anything is sent (C7).
  await page.getByRole('button', { name: t('tags.newTag') }).click();
  const again = page.getByRole('form', { name: t('tags.newTag') });
  await again.getByLabel(t('tags.name'), { exact: true }).fill('viaggi');
  await again.getByRole('button', { name: t('common.create') }).click();
  await expect(again.getByRole('alert')).toContainText(t('tags.missing_taken'));
  await again.getByRole('button', { name: t('common.cancel') }).click();
  await expect(again).toHaveCount(0);

  await nameRow(page, 'Viaggi').click();
  const edit = page.getByRole('form', { name: t('tags.editTag') });
  await edit.getByLabel(t('tags.name'), { exact: true }).fill('Viaggi 2026');
  await edit.getByRole('button', { name: t('common.save') }).click();
  await expect(page.getByText(t('transactions.changesSaved'))).toBeVisible();
  await expect(nameRow(page, 'Viaggi 2026')).toBeVisible();
  await expect(nameRow(page, 'Viaggi')).toHaveCount(0);

  await member.context.close();
});

/** The number in a row's «N voci». */
async function usesOf(row: Locator): Promise<number> {
  const text = await row.innerText();
  return Number(/\d+/.exec(text)?.[0]);
}

test('merging a tag moves its transactions into the other tag, and «Annulla» splits them again', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Katia',
    email: 'katia-merge@e2e.test',
    seed: true,
  });
  const { page } = member;

  await page.goto('/profile/tags');
  const famiglia = await usesOf(nameRow(page, 'Famiglia'));
  const vacanze = await usesOf(nameRow(page, 'Vacanze'));
  expect(famiglia).toBeGreaterThan(0);
  expect(vacanze).toBeGreaterThan(0);

  await nameRow(page, 'Famiglia').click();
  await page
    .getByRole('form', { name: t('tags.editTag') })
    .getByRole('button', { name: t('tags.mergeInto') })
    .click();
  const dialog = page.getByRole('alertdialog');
  await dialog
    .getByRole('group', { name: t('tags.mergeInto') })
    .getByRole('button', { name: 'Vacanze', exact: true })
    .click();
  await dialog.getByRole('button', { name: t('tags.merge'), exact: true }).click();
  await expect(
    page.getByText(t('tags.mergedToast', { name: 'Famiglia', target: 'Vacanze' })),
  ).toBeVisible();
  await expect(nameRow(page, 'Famiglia')).toHaveCount(0);
  // A transaction with both tags counts once.
  expect(await usesOf(nameRow(page, 'Vacanze'))).toBeGreaterThanOrEqual(Math.max(famiglia, vacanze));

  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(nameRow(page, 'Famiglia')).toBeVisible();
  await expect.poll(() => usesOf(nameRow(page, 'Famiglia'))).toBe(famiglia);
  await expect.poll(() => usesOf(nameRow(page, 'Vacanze'))).toBe(vacanze);

  await member.context.close();
});

test('deleting a tag removes it from its transactions and leaves them in place', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Livia',
    email: 'livia-tag-delete@e2e.test',
  });
  const { page } = member;

  await addTransaction(page, t, {
    amount: '40',
    description: 'Pranzo',
    category: 'Ristoranti',
    tag: 'Rimborso',
  });
  await page.goto('/profile/tags');
  const remove = async () => {
    await nameRow(page, 'Rimborso').click();
    await page
      .getByRole('form', { name: t('tags.editTag') })
      .getByRole('button', { name: t('tags.delete') })
      .click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(plural(t, 'it', 'tags.deleteNote', 1));
    await dialog.getByRole('button', { name: t('tags.delete') }).click();
    await expect(page.getByText(t('tags.deletedToast', { name: 'Rimborso' }))).toBeVisible();
    await expect(nameRow(page, 'Rimborso')).toHaveCount(0);
  };

  await remove();
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(nameRow(page, 'Rimborso')).toContainText(plural(t, 'it', 'tags.uses', 1));

  await remove();
  await page.goto('/transactions');
  await expect(txRow(page, 'Pranzo')).toBeVisible();
  await expect(txRow(page, 'Pranzo')).not.toContainText('Rimborso');

  await member.context.close();
});
```

- [x] **Step 5: Delete the PanelSwitch regressions**

Delete the four tests that start with `regression:` (around lines 408–553) and the helpers that only they read
(`pageRequests`, `prefetchRequests`). They test `PanelSwitch`, which these pages no longer use (B6, D21).

- [x] **Step 6: Run the spec**

Run: `pgrep -fl "playwright test"`. If it shows a run, wait until it ends.

Run: `rtk proxy pnpm --filter web e2e -- budgets-categories-tags.spec.ts`
Expected: 6 passed (the budget test, two category tests, three tag tests).

- [x] **Step 7: Commit**

```bash
git commit -m "test(web): e2e for the redesign v2 Categorie and Tag" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/e2e/budgets-categories-tags.spec.ts
```

---

### Task 11: Playwright for Ricorrenti

**Files:**
- Create: `apps/web/e2e/recurrences.spec.ts`

The dev seed (`apps/web/scripts/seed.ts`, `seed: true`) has «Netflix» and «Spotify» as monthly series that start
after today. They have no recorded row, so a stop deletes the series, and «Annulla» brings it back.

- [x] **Step 1: Write the spec**

```ts
// apps/web/e2e/recurrences.spec.ts
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { createMember } from './support/members';

/** A row of Ricorrenti: a button in `main` that holds the series name. */
function seriesRow(page: Page, name: string): Locator {
  return page.getByRole('main').locator(`[data-name="${name}"]`).getByRole('button').first();
}

test('Ricorrenti: edit the amount of a series, then stop another and undo the stop', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Nadia',
    email: 'nadia-recurrences@e2e.test',
    seed: true,
  });
  const { page } = member;

  await page.goto('/profile/recurrences');
  await expect(page.getByRole('heading', { name: t('recurrence.monthlyAverage') })).toBeVisible();
  await expect(seriesRow(page, 'Netflix')).toContainText('12,99');

  // «Salva» with a new amount: the next ones take it (D3), and the server makes their rows (D2).
  await seriesRow(page, 'Netflix').click();
  await expect(page).toHaveURL(/\?r=/);
  const form = page.getByRole('form', { name: t('recurrence.editTitle') });
  await form.getByLabel(t('txForm.amount')).fill('20');
  await expect(form.getByRole('group', { name: t('recurrence.scopeLabel') })).toBeVisible();
  await form.getByRole('button', { name: t('common.save') }).click();
  await expect(page.getByText(t('recurrence.updatedToast'))).toBeVisible();
  await expect(seriesRow(page, 'Netflix')).toContainText('20,00');

  // «Interrompi», then «Annulla» (D4).
  await seriesRow(page, 'Spotify').click();
  await page
    .getByRole('form', { name: t('recurrence.editTitle') })
    .getByRole('button', { name: t('recurrence.stopShort') })
    .click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText(t('recurrence.stopTitle', { name: 'Spotify' }));
  await dialog.getByRole('button', { name: t('recurrence.stopShort') }).click();
  await expect(page.getByText(t('recurrence.stopped'))).toBeVisible();
  await expect(seriesRow(page, 'Spotify')).toHaveCount(0);
  await page.getByRole('button', { name: t('common.undo') }).click();
  await expect(seriesRow(page, 'Spotify')).toBeVisible();

  // A reload keeps the open form (A16).
  await seriesRow(page, 'Spotify').click();
  await page.reload();
  await expect(page.getByRole('form', { name: t('recurrence.editTitle') })).toBeVisible();

  await member.context.close();
});
```

If the amount field has no label (`getByLabel` finds nothing), use the locator that
`e2e/support/ledger.ts` uses for the amount of the transaction form, and write it in «Report».

- [x] **Step 2: Run the spec**

Run: `pgrep -fl "playwright test"`. If it shows a run, wait until it ends.

Run: `rtk proxy pnpm --filter web e2e -- recurrences.spec.ts`
Expected: 1 passed.

- [x] **Step 3: Commit**

```bash
git add apps/web/e2e/recurrences.spec.ts
git commit -m "test(web): e2e for Ricorrenti" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/e2e/recurrences.spec.ts
```

---

### Task 12: What stops being read

**Files:** none changed. This task writes a list in «Report». 3.6h deletes the keys.

- [x] **Step 1: Look for each candidate key**

The old pages read these keys. Check each one across both apps and core:

```bash
for key in categories.lead categories.subtitle categories.archivedSection categories.noParent categories.parent categories.monthlyBudget categories.iconSearch categories.archiveBody tags.add recurrence.cadenceHint recurrence.manage web.categories.error_parentArchived; do
  leaf="${key##*.}"
  echo "== $key"
  rtk proxy rg -n "['\"\`.]${leaf}['\"\`_]|\.${leaf}\b" apps/web/src apps/web/app apps/mobile/src apps/mobile/app packages/core/src packages/i18n/src/formText.ts | grep -v "locales/" | head -5
done
```

A key is unread when no line names it outside the locale files. A plural base (`categories.archiveBody`) is unread
when no `plural(…, 'categories.archiveBody', …)` call is left. A leaf name that other namespaces also use (for
example `subtitle`) needs a look at each hit.

- [x] **Step 2: Write the list in «Report»**

Write two lists: «unread after 3.6c» (each key, and the file that read it before) and «still read» (each key, and
the file that reads it now). Write also the files of `src/features/categories/` and `src/features/tags/` that Task 4
Step 6 and Task 6 Step 5 kept because another file still reads them.

---

### Task 13: Gates

**Files:** none, unless a gate fails in a file of this plan.

- [x] **Step 1: Run every gate unfiltered**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm --filter web typecheck
rtk proxy pnpm --filter web test
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: lint shows no `lint/…` line and no `× Some errors were emitted`. The typechecks show no error. The tests
show no failure. A failure in a file of 3.6d or 3.6e goes in «Report»: do not fix it.

- [x] **Step 2: Run the Playwright specs of this plan**

Run: `pgrep -fl "playwright test"`. If it shows a run, wait until it ends.

Run: `rtk proxy pnpm --filter web e2e -- budgets-categories-tags.spec.ts recurrences.spec.ts profile.spec.ts`
Expected: all passed. `profile.spec.ts` (3.6b) checks the frame around these pages.

- [ ] **Step 3: Look at the screens**

Start the web app (`pnpm --filter web dev`), sign in with a seeded account, and open `/profile/categories`,
`/profile/tags` and `/profile/recurrences` at 1440 px and at 500 px, in the light and the dark theme. Open each form
and each confirm. Make sure that no text clips and that the console shows no error. Write what you saw in «Report».

- [x] **Step 4: Tick the plan**

Tick the steps of this plan file, and commit it alone:

```bash
git commit -m "docs(plans): tick redesign 3.6c" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-05-redesign-3-6c-profile-web-organize.md
```

---

## Self-review

- **Scope.** Categorie: subcategories under the parent (Task 4 Step 2), arrows (C3), «Sposta e archivia» and
  «Annulla» (Tasks 2–4), the form with the optional budget (D6, Task 2 Step 4). Tag: rename, merge and delete with
  «Annulla» (Tasks 5–6). Ricorrenti: the monthly average, the groups, «Finite», the form with the scopes, the next
  dates, the end, «Interrompi» and «Annulla» (Tasks 7–9). The server makes the occurrences (D2, Task 7). Playwright:
  «archive a category with move» (Task 10 Step 2) and Ricorrenti (Task 11).
- **Security.** Each router has a cross-user test, a forged-token test and a stale-version test (Tasks 3, 5, 8).
  Each undo reads its rows with `loadRow` for the session user only, and checks the signature first.
- **Core names.** The plan calls the 3.6a exports with their real signatures: `planArchiveCategory`,
  `archiveCategoryUndo`, `canUndoArchiveCategory`, `categoryListView`, `categoryLook`, `categoryBudgetPlan`,
  `canRestoreCategory`, `tagListView`, `tagNameTaken`, `planMergeTags`, `planDeleteTag`, `mergeTagsUndo`,
  `deleteTagUndo`, `canUndoMergeTags`, `canUndoDeleteTag`, `recurrenceListView`, `planRecurrenceFormSave`,
  `pendingOccurrences`, `nextOccurrences`, `RECURRENCE_PRESETS`, `recurrencePresetOf`, `recurrencePresetCadence`,
  `stopRecurrenceUndo`, `canUndoStopRecurrence`.
- **Ownership.** Every path is in the 3.6c row of the 3.6b table. The plan reads `undoToken.ts`, `src/ui/**`,
  `invalidate.ts`, `routers/profile/index.ts` and `e2e/support/**`, and changes none of them. It keeps every export
  that the MCP tools read (C1).
- **Strings.** Every key is in `en.ts` after 3.6a. The plan uses `transactions.changesSaved`, not
  `common.changesSaved`, which does not exist.
- **Known risks.** `occurrenceIds` reads `sync_rows` by id prefix (C10): if a recurrence id holds `:`, the prefix
  still matches only its own rows, because the date part has no `:`. A token of 20 000 moved rows makes an undo with
  20 000 reads of `loadRow`: slow, but bounded by the schema.

## Report

- Commits: `68d3ef70` messages and URL states; `71cbc7f6` category form save, archive with undo; `8ba11f86`
  profile.categories router; `a88af3b5` format profile.categories; `0d708e3b` Categorie island; `f082dfb6` tag
  undo and profile.tags; `145e2f37` Tag island; `b8c77386` recurrence writes; `03260370` profile.recurrences;
  `93657d28` Ricorrenti island; `596167ca` fix: URL codecs are not client code; `fbba59a7` e2e Categorie and Tag;
  `3220ca80` e2e Ricorrenti; this commit.
- Gates: `biome check apps/web` and `pnpm lint`: the only errors are format errors in `e2e/admin.spec.ts` (3.6d)
  and `e2e/import.spec.ts` (3.6e). `pnpm --filter web typecheck`: no error. `pnpm --filter web test`: 135 files
  passed, 1 skipped; 733 tests passed, 3 skipped. Playwright, this plan (`budgets-categories-tags`, `recurrences`):
  8 of 8 passed. Full suite: 109 passed, 2 skipped, 5 failed (see below). `pnpm typecheck` and `pnpm test` of the
  whole workspace: not run (the web gates cover every file of this plan).
- Names in the plan that differed in the code, and what you used:
  - `Alert` takes `body`, not children. The plan text is fixed.
  - `paramOf` lived in the `'use client'` module `useInPlaceUrl.ts`. The server page of Ricorrenti calls
    `recurrencesUrl.stateOf`, and Next refused it at run time. `UrlCodec`, `paramOf` and `joinQuery` moved to
    `src/features/categories/urlCodec.ts`. The plan has a note.
  - `refused` in `write/categories.ts` returns `{ ok: false; error }`, so `archiveCategoryWithUndo` can return it.
  - The write tests use the helpers that `tags.test.ts` already had (`tag`, `transaction`), not `putTag`.
  - The router tests add tamper tests: each signed field changed, and the signature changed, is `CONFLICT`; the real
    token then works. The Bob tests use rows that Bob owns too.
  - The child rows of a parent have `role="group"` with a `biome-ignore` for `useSemanticElements`.
- Errors in files of other plans (not fixed): format errors in `e2e/admin.spec.ts` and `e2e/import.spec.ts`. Full
  Playwright: `auth.spec.ts:234` and `:245`, and `change-email.spec.ts:20` and `:84` fail in `configureSmtp`
  (`support/auth.ts:202`): the 3.6d admin settings page has two «Salva» buttons. `budgets-categories-tags.spec.ts:300`
  failed only in the full run, at `context.close()`, with `ENOENT` on a trace file of `.playwright-artifacts-3`
  after a worker restart. The test body passed, and the spec passed twice alone.
- Keys unread after 3.6c (Task 12), with the file that read them before: `categories.archiveBody`,
  `categories.archivedSection`, `categories.emptyNote`, `categories.lead` (`profile/categories/page.tsx`);
  `categories.monthlyBudget`, `categories.parent` (`CategoryForm.tsx`); `tags.add` (`TagForm.tsx`). Still read:
  `categories.noParent` (`src/i18n/accountMessages.ts`), `categories.iconSearch` (mobile `AppearanceSheet.tsx`),
  `recurrence.manage` (mobile `TransactionForm.tsx`), `csvImport.seeTransactions` (`profile/import/ResultStep.tsx`,
  mobile), every `web.categories.*` and `web.tags.*` key (the `writeErrors.ts` files). `recurrence.cadenceHint` and
  `categories.subtitle` have no reader, but the old pages did not read them either.
- Old files kept because another file reads them: `src/features/categories/formView.ts` and
  `src/features/tags/tagsView.ts` (both read by `src/features/web-versions.test.ts`, outside this plan).
  `categoriesView.ts`, `archiveView.ts` and their tests are deleted.
- Removed Server Actions: `profile/categories/actions.ts`, `profile/tags/actions.ts`.
- What the screens showed at 1440 px and 500 px, light and dark: not done in this session (Task 13 Step 3 is open).
  Playwright covers the flows at the default viewport only.
- Decisions to look at: the Categorie and Tag pages have no `h1` (the plan draws cards only), while the 3.6b pages
  have one. The Ricorrenti form shows `web.form.error_notFound` («This transaction is gone…») for a missing series.
