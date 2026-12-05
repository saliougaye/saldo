# Redesign v2 — 3.6f Profile and settings on the phone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Profilo, Preferenze, Categorie and Tag of the phone to the redesign v2 (`docs/redesign.md` 3.6): one
grouped list with a hint under each item, one Preferenze page, a category list with the subcategories under their
parent, the category and tag forms as sheets, and «Annulla» after a category archive, a tag merge and a tag delete.

**Architecture:** The screens read the core views of plan 3.6a (`categoryListView`, `tagListView`,
`recurrenceListView`, `categoryLook`, `shownCycleStartDay`). The writes go through `src/db/adminService.ts`. Each
write runs in one SQLite transaction and applies a core plan (`categoryBudgetPlan`, `planArchiveCategory`,
`planMergeTags`, `planDeleteTag`). Each undo reads the stored rows and asks the core rule (`canUndoArchiveCategory`,
`canUndoMergeTags`, `canUndoDeleteTag`) before it writes. The forms are modal routes with the `SheetRoute` chrome of
plan 3.5c.

**Tech Stack:** Expo Router (typed routes), React Native, drizzle SQLite, Jest, Maestro, `@saldo/core`,
`@saldo/i18n`, `@saldo/ui`.

**Branch:** `redesign/3-6-profile`. Do not push.

**Order:** Run this plan after plans 3.6a and 3.6b are committed. Plans 3.6c, 3.6d, 3.6e (web) and 3.6g (phone
Ricorrenti and CSV import) run at the same time in the same checkout. Keep to the paths below.

## Read first

- `AGENTS.md`, then this plan.
- Plan 3.6a, sections «Decisions», «Decisions made while writing this plan», «New core exports» and «Reused keys»:
  `docs/superpowers/plans/2026-12-05-redesign-3-6a-profile-core-strings.md`.
- Plan 3.6b, section «File ownership»: `docs/superpowers/plans/2026-12-05-redesign-3-6b-profile-web-frame.md`.
- Plan 3.5c (the `SheetRoute` forms, the toasts with «Annulla», the services with real SQLite tests):
  `docs/superpowers/plans/2026-12-05-redesign-3-5c-forms-expo.md`.
- The mockup, if you have it: `docs/design/redesign-v2/profilo.html` (the phone frames) and
  `docs/design/redesign-v2/.src-profilo/{profilo,catform,app}.js`.
- The memory notes on the simulator and Maestro (UDID, `--device`, Node 22, Metro) before Task 10.

## Rules for this plan

- **Allowed paths.** Change only these paths. If a step needs another path, stop and report.
  - `apps/mobile/app/_layout.tsx`
  - `apps/mobile/app/profile.tsx`
  - `apps/mobile/app/profile/{period,currency,language,theme,timezone,preferences}.tsx`
  - `apps/mobile/app/{settings,category,tag}/**`
  - `apps/mobile/src/features/{profile,categories,tags}/**`
  - `apps/mobile/src/db/adminService.ts`, `apps/mobile/src/db/adminService.test.ts`
  - `apps/mobile/src/db/repositories/{categories,tags}.ts`
  - `apps/mobile/maestro/{settings,categories,tags,guide}.yaml`
  - this plan file (tick the boxes, fill «Report»)
- **Never change** these paths of plan 3.6g: `apps/mobile/app/{recurrences.tsx,recurrence/**,profile/import.tsx}`,
  `apps/mobile/src/features/{recurrences,import}/**`, `apps/mobile/src/db/recurrenceService.ts`,
  `apps/mobile/src/io/**`, `apps/site/**`. Never change `packages/**` (plan 3.6a) or `apps/web/**` (3.6b–3.6e).
- **Do not edit the locale files** (A11). If a key that this plan names is missing, stop and report.
- **Commits.** Commit with a pathspec only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
  <noreply@anthropic.com>" -- <paths>`. Before the first commit of a new file, run `git add <that exact path>`.
  Remove a file with `git rm <that exact path>`. Never use `git add -A`, `git add .`, `git commit -a`, `git stash`,
  `git reset`, `git checkout` or `git restore`. Do not push.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run each gate without the `rtk`
  filter: `rtk proxy pnpm lint`, `rtk proxy pnpm --filter mobile typecheck`, `rtk proxy pnpm --filter mobile test`.
  Run one test file with `rtk proxy pnpm --filter mobile test -- <path>`. If you do not have `rtk`, drop the
  `rtk proxy` prefix.
- **Typed routes.** `typedRoutes` is on (`app.config.ts`). A new route file types only after Expo writes
  `.expo/types/router.d.ts` again. To do that: from `apps/mobile`, start Metro in the background
  (`npx expo start --port 8090`), wait until `grep -c "tag/new" .expo/types/router.d.ts` prints a number above 0,
  then stop Metro. Do not set `CI=1`: it stops Metro before it writes the file.

## Decisions

The planner took these decisions on 2026-12-05. **The user has not confirmed them.** If the user changes one, this
plan changes with it.

- **D1** Web CSV import and web recurrence editing are in scope (redesign 3.6 says so). Amend spec §17.1.7 and
  §17.1.9.
- **D2** After a web recurrence edit, the server creates the future occurrences with the fixed
  `${recurrenceId}:${date}` ids, so the phone never creates twins. One core rule decides which occurrences exist;
  both apps call it.
- **D3** Edit scopes of the mockup: «Le prossime» = this-and-following from the next date; «Anche quelle già
  registrate» = all.
- **D4** «Annulla» after a category archive with move, a tag merge, a tag delete and a recurrence «Interrompi» is a
  full revert. It works inside the core `UNDO_WINDOW_MS`. It is refused if anything changed the rows since. The web
  server signs each undo payload that the client sends back (HMAC, as `closeToken` in 3.5). The phone checks against
  its own stored rows. One core rule for each undo (`canUndo…`).
- **D5** A subcategory takes the icon and the colour of its parent.
- **D6** Category budget: one optional amount field. Empty means no budget.
- **D7** The phone leaves out Passkey, Connettori and Admin (web only).
- **D8** Language is a picker (seven languages and «Sistema»), not a switch with two options.
- **D9** Cycle start day: the stepper, 1–28.
- **D10** Tags: names as typed. Counts over all dates (spec).
- **D11** Invite expiry choices: the server's 1, 7, 30 and 90 days.
- **D12** The registration mode saves on tap.
- **D13** Admin URLs stay `/admin/*`, inside the Profile frame.
- **D14** The phone recurrence detail becomes the edit sheet.
- **D15** CSV import matches categories and accounts. The user can map each value of the file to an existing row or
  to «Crea nuovo». Tags stay automatic.
- **D16** Web `/profile` opens on Preferenze.
- **D17** SMTP test email: only to the admin's own address, with a small server rate limit. Transport errors show to
  the admin only.
- **D18** Invite mint response: never cached in the TanStack Query cache. The code shows once.
- **D19** Web CSV import plans again on the server, from the uploaded file and the mapping. The server never trusts
  a client plan. The input has a size limit.
- **D20** Fix `docs/redesign.md` 3.6 phone paths: `apps/mobile/app/profile.tsx`, `apps/mobile/app/recurrences.tsx`.
- **D21** §1.6: after 3.6, remove `readPage`, `PanelSwitch`, `sharedProps`, `actionApplied`, `refreshAfterWrite` and
  the unused Server Actions. `NavPending` stays.

This plan applies D4, D5, D6, D7, D8, D9 and D10. D14 and D15 are plan 3.6g.

The decisions of plan 3.6a that shape this plan (also not confirmed): **A1** an undo compares the fields that it
writes back, not `updatedAt`; **A3** category uses count live transactions of every date, children folded into the
parent; **A4** a new category budget has period `period`, alert 90, no rollover, and `sortOrder` = count of live
budgets; **A10** a stored cycle day above 28 shows as 28; **A11** later plans never edit the locale files; **A12** the
menu groups read `profile.groupAccount`, `profile.groupOrganise`, `profile.groupConnections`. «Reused keys» of 3.6a:
the «Aspetto» card title reads `common.appearance` (there is no `profile.appearanceSection`).

**Lessons from the 3.3–3.5 reviews, as rules of this plan** (the table at the end says where each one is):

- Every write checks what it changes. An undo reads the stored rows and is refused when they changed.
- An undo never trusts a field that the caller chooses: the service checks the token against the stored rows.
- A route param is lenient: a bad value is ignored, not an error.
- Hidden mode covers every money string of the new screens.
- Back labels name the real screen behind.
- Destructive actions go through a confirm and a toast with «Annulla».
- No money, grouping, ranking or matching rule in the app: each one is a core call.
- List the i18n keys that stop being read. Do not delete them: plan 3.6h does.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **F1 Route names.** This plan registers six modal routes in `app/_layout.tsx`: `category/new`,
  `category/edit/[id]`, `tag/new`, `tag/edit/[id]` (its own), and `recurrence/[id]`, `profile/import` (plan 3.6g's
  screens). Plan 3.6g keeps these two route names and never edits `_layout.tsx`. The pushes that already exist to
  `/recurrence/[id]` (`app/transaction/[id].tsx`, `TransactionForm.tsx`) and to `/profile/import`
  (`app/(tabs)/stats.tsx`) then open the sheets with no change to those files.
- **F2 The phone menu** (D7): no Passkey, Connettori or Admin. Groups and items:
  - «Account»: «Server e sincronizzazione» (hint: the account name or «Non collegato»), «Preferenze» (hint:
    language · theme · currency), «Permessi», «Blocco con biometria» (the switch, as today).
  - «Organizza»: Categorie, Tag, Budget, Ricorrenti (hint `profile.hintRecurrences`), Obiettivi, Conti archiviati.
    Each with its count on the trailing edge.
  - «Connessioni e dati»: «Importa transazioni (CSV)», «Esporta i dati», «Ripristina backup» (hint
    `io.restoreHint`), «Elimina tutti i dati».
  - A card with no title: «Guida» and «Rivedi la configurazione iniziale».
  - The «who» card (initials, name, email) shows only when the phone is signed in to a server. Without an account the
    phone has no name to show.
- **F3 Profilo keeps the plain back disc.** `PeriodHeader` (not this plan's file) opens Profilo from Home, Transazioni
  and Statistiche. The screen cannot know which one is behind it (lesson «back labels name the real screen»). The
  pages that Profilo opens show «‹ Profilo»; the pickers that Preferenze opens show «‹ Preferenze»; «Categorie
  archiviate» shows «‹ Categorie».
- **F4 One Preferenze page** (`app/profile/preferences.tsx`) holds the theme, the language row, the period, the
  currency row and the time zone row. `app/profile/period.tsx` and `app/profile/theme.tsx` are deleted. The language,
  currency and time zone pickers stay as pushed pages. The theme applies at once (Segmented). The phone does not show
  `settings.appliesToPhone`: that note is for the web.
- **F5 The list rows open the form.** A tap on a category row opens `category/edit/[id]`. A tap on a tag row opens
  `tag/edit/[id]` (mockup). The category detail (`app/category/[id].tsx`) and the tag detail (`app/tag/[id].tsx`)
  stay for Statistiche and the transaction detail. The tag detail has one «Modifica» button now, which opens the tag
  sheet. The merge and delete buttons move into the sheet.
- **F6 Counts read all live transactions.** The category list and the tag list load every live transaction with
  `useTransactionsInRangeQuery(ALL_DATES_START, ALL_DATES_END)`, as the tag detail already does, and pass them to
  core `categoryListView` and `tagListView`. This keeps one rule for the counts and the tag order in both apps. The
  Profilo counts pass `transactions: []`: a row count does not depend on transactions.
- **F7 D5 on the stored rows.** When a subcategory is saved, the service stores its parent's icon and colour
  (`categoryLook`). When a top-level category changes its look, the service writes the new look to its children.
  Screens that read `category.icon` directly then agree with D5 without a change.
- **F8 Reorder** works on the siblings of one level: the top-level categories of one direction, or the children of
  one parent. «Riordina» is a toggle on each card. In that mode each row shows only the arrows «Sposta su» and
  «Sposta giù», off at the ends. Each tap writes at once (`reorderCategory`, one transaction).
- **F9 The archive confirm** is a `ConfirmDialog`. For a category with transactions: title
  `categories.archiveTitle`, body `categories.archiveMoveBody`, the targets as a `ChipGroup` (core `movableTargets`),
  confirm `categories.moveAndArchive`, off until a target is chosen. For a category without transactions: title
  `categories.archiveUnusedTitle`, body `categories.archiveUnusedBody`, confirm `common.archive`. A category with
  transactions cannot be archived without a move (mockup). The toast is `categories.movedArchivedToast` or
  `categories.archivedToast`, with «Annulla».
- **F10 Tag names** keep what the user typed (D10): no «#», no lower case, no hyphen. Only the spaces at the ends go.
  The service refuses a name that another live tag has (core `tagNameTaken`), ignoring case.
- **F11 A merge or a delete** of a tag also rewrites the tags of the recurrence templates (core `RetagPlan`). The old
  `mergeTags` left them pointing at a tombstone.
- **F12 A route param is read leniently.** `category/new?direction=income` opens the form on «Entrate». Any other
  value opens it on «Uscite».

---

## File structure

| Path | Change |
| --- | --- |
| `apps/mobile/app/_layout.tsx` | Modify: six modal routes (F1). |
| `apps/mobile/src/db/repositories/tags.ts` | Modify: `restore(id)`. |
| `apps/mobile/src/db/adminService.ts`, `adminService.test.ts` | Modify: category form, archive with undo, restore, reorder; tag create, rename, merge and delete with undo. Remove `categoryUsage`, `reorderCategories`. |
| `apps/mobile/src/features/profile/SettingScreen.tsx` | Modify: `backLabel` prop. |
| `apps/mobile/src/features/profile/allDates.ts` | Create: `ALL_DATES_START`, `ALL_DATES_END`. |
| `apps/mobile/src/features/profile/useProfileMenu.ts` | Create: the counts and hints of Profilo. |
| `apps/mobile/app/profile/preferences.tsx` | Create (F4). |
| `apps/mobile/app/profile/{language,currency,timezone}.tsx` | Modify: «‹ Preferenze». |
| `apps/mobile/app/profile/{period,theme}.tsx` | Delete (F4). |
| `apps/mobile/app/profile.tsx` | Modify: the grouped list (F2). |
| `apps/mobile/src/features/categories/useCategoryList.ts` | Create. |
| `apps/mobile/app/settings/categories.tsx`, `archived-categories.tsx` | Modify. |
| `apps/mobile/src/features/categories/CategorySheet.tsx`, `ArchiveCategoryConfirm.tsx` | Create. |
| `apps/mobile/app/category/new.tsx`, `app/category/edit/[id].tsx` | Modify: the sheet. |
| `apps/mobile/src/features/categories/{CategoryForm,ArchiveCategorySheet,ParentPickerSheet}.tsx` | Delete. |
| `apps/mobile/src/features/tags/useTagList.ts`, `TagSheet.tsx` | Create. |
| `apps/mobile/app/settings/tags.tsx`, `app/tag/[id].tsx` | Modify. |
| `apps/mobile/app/tag/new.tsx`, `app/tag/edit/[id].tsx` | Create. |
| `apps/mobile/src/features/tags/{NewTagSheet,TagEditSheet,MergeTagSheet,DeleteTagSheet}.tsx`, `tagName.ts` | Delete. |
| `apps/mobile/maestro/{settings,categories,tags,guide}.yaml` | Modify. |

---

### Task 1: The modal routes of 3.6

**Files:**
- Modify: `apps/mobile/app/_layout.tsx`

- [x] **Step 1: Register the six routes**

In `apps/mobile/app/_layout.tsx`, after the `budget/[id]` screen, add:

```tsx
        {/* Redesign 3.6 (F1): the category and tag forms, the recurrence edit sheet (D14) and the CSV import are
            sheets. Plan 3.6g owns `recurrence/[id]` and `profile/import`; this file registers them for it. */}
        <Stack.Screen name="category/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="category/edit/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="tag/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="tag/edit/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="recurrence/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="profile/import" options={{ presentation: 'modal' }} />
```

Copy the exact `options` of the 3.5 routes above them if they set more than `presentation` (for example
`headerShown`). `tag/new` and `tag/edit/[id]` do not exist until Task 9: Expo Router logs a warning for them in
development until then. That is expected.

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

```bash
git commit -m "feat(mobile): the modal routes of redesign 3.6" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/app/_layout.tsx
```

---

### Task 2: Restore on the tag repository

**Files:**
- Modify: `apps/mobile/src/db/repositories/tags.ts`

The services of Task 4 test it through the real database. A repository method alone gets no test (AGENTS.md
«Tests»).

- [x] **Step 1: Add `restore`**

In `TagsRepository`, under `remove`, add:

```ts
  /** Undoes `remove`: «Annulla» after a merge or a delete (redesign 3.6, D4). */
  restore(id: string): void;
```

In `createTagsRepository`, under `remove`, add:

```ts
    restore(id) {
      db.update(tags)
        .set({ deletedAt: null, ...updateStamp(context) })
        .where(eq(tags.id, id))
        .run();
    },
```

Search `apps/mobile` for other implementations of `TagsRepository` (test fakes). Add `restore` there too, and name
those files in the commit.

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

```bash
git commit -m "feat(mobile): restore a tag" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/db/repositories/tags.ts
```

---

### Task 3: The category services

**Files:**
- Modify: `apps/mobile/src/db/adminService.ts`
- Modify: `apps/mobile/src/db/adminService.test.ts`

- [x] **Step 1: Write the failing tests**

In `adminService.test.ts`, make the clock of `setup()` movable and return it. Add a recurrence helper. Replace the
import line.

```ts
import {
  archiveCategory,
  reorderCategory,
  restoreCategory,
  saveCategoryForm,
  undoArchiveCategory,
} from './adminService';
import { createRepositories } from './repositories';
import { createTestDatabase } from './testing';

const NOW = '2026-04-18T10:00:00.000Z';
const NOW_MS = Date.parse(NOW);

function setup() {
  const db = createTestDatabase();
  const clock = { now: NOW };
  const repos = createRepositories(db, () => clock.now);
  // … cat-food, cat-market (child of cat-food) and cat-other, as today …
  return { db, repos, clock, food, market, other };
}

function recurrence(
  repos: ReturnType<typeof createRepositories>,
  id: string,
  categoryId: string,
  tagIds: string[] = [],
) {
  return repos.recurrences.create({
    id,
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-04-01',
    endDate: null,
    template: {
      kind: 'expense',
      amount: 1000,
      accountId: 'acc-1',
      toAccountId: null,
      categoryId,
      description: id,
      tagIds,
      excludeFromTotals: false,
    },
  });
}
```

Change the existing `archiveCategory` tests to the new input: `{ categoryId, moveToId, nowIso: NOW }`, with
`moveToId: null` where the test passed no target. They keep their expectations. Then add:

```ts
describe('saveCategoryForm (redesign 3.6)', () => {
  const form = {
    id: null,
    name: '  Palestra ',
    direction: 'expense' as const,
    icon: 'dumbbell',
    colorIndex: 4,
    parentId: null,
    budget: null,
  };

  it('creates a top-level category last among its siblings, with its own budget (D6, A4)', () => {
    const { db, repos } = setup();
    const saved = saveCategoryForm(db, repos, { ...form, budget: 5000 });
    expect(saved.name).toBe('Palestra');
    // cat-food (0) and cat-other (2) are the live top-level expense categories.
    expect(saved.sortOrder).toBe(2);
    const [budget] = repos.budgets.list();
    expect(budget?.categoryIds).toEqual([saved.id]);
    expect(budget?.amount).toBe(5000);
    expect(budget?.period).toBe('period');
    expect(budget?.alertThreshold).toBe(90);
  });

  it('removes the own budget when the amount is cleared', () => {
    const { db, repos } = setup();
    const saved = saveCategoryForm(db, repos, { ...form, budget: 5000 });
    saveCategoryForm(db, repos, { ...form, id: saved.id, budget: null });
    expect(repos.budgets.list()).toEqual([]);
  });

  it('stores the look of the parent on a subcategory, and gives it no budget (D5, F7)', () => {
    const { db, repos } = setup();
    const saved = saveCategoryForm(db, repos, { ...form, parentId: 'cat-food', budget: 5000 });
    expect(saved.icon).toBe('cart');
    expect(saved.colorIndex).toBe(0);
    expect(repos.budgets.list()).toEqual([]);
  });

  it('gives a new look of a parent to its children (F7)', () => {
    const { db, repos } = setup();
    saveCategoryForm(db, repos, {
      ...form,
      id: 'cat-food',
      name: 'Spesa',
      icon: 'basket',
      colorIndex: 7,
    });
    expect(repos.categories.byId('cat-market')?.icon).toBe('basket');
    expect(repos.categories.byId('cat-market')?.colorIndex).toBe(7);
  });

  it('refuses a parent that is not a candidate, and an empty name', () => {
    const { db, repos } = setup();
    // cat-market is a child: a child cannot have children.
    expect(() => saveCategoryForm(db, repos, { ...form, parentId: 'cat-market' })).toThrow();
    // cat-food has children: it cannot get a parent.
    expect(() =>
      saveCategoryForm(db, repos, { ...form, id: 'cat-food', parentId: 'cat-other' }),
    ).toThrow();
    expect(() => saveCategoryForm(db, repos, { ...form, name: '   ' })).toThrow();
  });

  it('keeps the stored direction on an edit', () => {
    const { db, repos } = setup();
    const saved = saveCategoryForm(db, repos, {
      ...form,
      id: 'cat-other',
      name: 'Altro',
      direction: 'income',
    });
    expect(saved.direction).toBe('expense');
  });
});

describe('archiveCategory with «Annulla» (redesign 3.6, D4)', () => {
  const LATER_MS = NOW_MS + 60_000;

  it('moves the recurrence templates too, and returns the undo', () => {
    const { db, repos } = setup();
    recurrence(repos, 'rec-1', 'cat-food');
    const undo = archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    expect(repos.recurrences.byId('rec-1')?.template.categoryId).toBe('cat-other');
    expect(undo?.archivedCategoryIds).toEqual(['cat-market', 'cat-food']);
    expect(undo?.movedRecurrenceIds).toEqual(['rec-1']);
  });

  it('returns null for a category that is archived already', () => {
    const { db, repos } = setup();
    archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: null, nowIso: NOW });
    expect(
      archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: null, nowIso: NOW }),
    ).toBeNull();
  });

  it('refuses a target that is a child of the category', () => {
    const { db, repos } = setup();
    expect(() =>
      archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: 'cat-market', nowIso: NOW }),
    ).toThrow();
  });

  it('reverts the whole archive', () => {
    const { db, repos, clock } = setup();
    expense(repos, 't1', 'cat-food');
    recurrence(repos, 'rec-1', 'cat-food');
    repos.budgets.create({
      id: 'b1',
      name: 'Due',
      categoryIds: ['cat-food', 'cat-other'],
      amount: 40000,
      period: 'period',
      alertThreshold: null,
      rollover: false,
      icon: 'cart',
      sortOrder: 0,
    });
    const undo = archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    if (undo === null) throw new Error('expected an undo');
    clock.now = '2026-04-18T10:01:00.000Z';
    expect(undoArchiveCategory(db, repos, undo, LATER_MS)).toBe(true);
    expect(repos.categories.byId('cat-food')?.archivedAt).toBeNull();
    expect(repos.categories.byId('cat-market')?.archivedAt).toBeNull();
    expect(repos.transactions.byId('t1')?.categoryId).toBe('cat-food');
    expect(repos.recurrences.byId('rec-1')?.template.categoryId).toBe('cat-food');
    expect(repos.budgets.byId('b1')?.categoryIds).toEqual(['cat-food', 'cat-other']);
  });

  it('is refused after a change to a moved row, and after the window', () => {
    const { db, repos } = setup();
    expense(repos, 't1', 'cat-food');
    const undo = archiveCategory(db, repos, {
      categoryId: 'cat-food',
      moveToId: 'cat-other',
      nowIso: NOW,
    });
    if (undo === null) throw new Error('expected an undo');
    expect(undoArchiveCategory(db, repos, undo, NOW_MS + 11 * 60_000)).toBe(false);
    repos.transactions.update('t1', { categoryId: 'cat-market' });
    expect(undoArchiveCategory(db, repos, undo, LATER_MS)).toBe(false);
    expect(repos.categories.byId('cat-food')?.archivedAt).toBe(NOW);
  });
});

describe('restoreCategory', () => {
  it('refuses a child while its parent is archived', () => {
    const { db, repos } = setup();
    archiveCategory(db, repos, { categoryId: 'cat-food', moveToId: null, nowIso: NOW });
    expect(restoreCategory(repos, 'cat-market')).toBe(false);
    expect(restoreCategory(repos, 'cat-food')).toBe(true);
    expect(restoreCategory(repos, 'cat-market')).toBe(true);
    expect(repos.categories.byId('cat-market')?.archivedAt).toBeNull();
  });
});

describe('reorderCategory (F8)', () => {
  it('moves a category among its siblings only', () => {
    const { db, repos } = setup();
    reorderCategory(db, repos, 'cat-other', -1);
    expect(repos.categories.byId('cat-other')?.sortOrder).toBe(0);
    expect(repos.categories.byId('cat-food')?.sortOrder).toBe(1);
    // The child is not a sibling of the top level: it keeps its place.
    expect(repos.categories.byId('cat-market')?.sortOrder).toBe(1);
  });

  it('does nothing at the end of the list', () => {
    const { db, repos } = setup();
    reorderCategory(db, repos, 'cat-food', -1);
    expect(repos.categories.byId('cat-food')?.sortOrder).toBe(0);
    expect(repos.categories.byId('cat-other')?.sortOrder).toBe(2);
  });
});
```

The `undoArchiveCategory` test of the budget expects `['cat-food', 'cat-other']`: the archive wrote
`['cat-other']` (the de-duplicated replacement), and the undo writes back the ids before.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter mobile test -- src/db/adminService.test.ts`
Expected: FAIL: `saveCategoryForm`, `undoArchiveCategory` and `reorderCategory` are not exported.

- [x] **Step 3: Write the services**

In `apps/mobile/src/db/adminService.ts`:

1. Replace the imports of `@saldo/core` and `drizzle-orm`. Remove `eq` and `transactions` (the new code reads
   through the repositories):

```ts
import {
  type ArchiveCategoryUndo,
  archiveCategoryUndo,
  type Category,
  type CategoryBudgetPlan,
  canArchiveAccount,
  canRestoreCategory,
  canUndoArchiveCategory,
  categoryBudgetPlan,
  categoryLook,
  categoryParentCandidates,
  childCategories,
  type MinorUnits,
  newId,
  planArchiveCategory,
  reorderSiblings,
  type Tag,
  topLevelCategories,
} from '@saldo/core';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';

function present<T>(row: T | null): row is T {
  return row !== null;
}
```

2. Replace `ArchiveCategoryInput`, `archiveCategory`, `restoreCategory`, `categoryUsage` and `reorderCategories`
   with:

```ts
export interface CategoryFormInput {
  /** Null creates a category. */
  id: string | null;
  name: string;
  /** Read on a create only: a category keeps its direction (§6.19). */
  direction: Category['direction'];
  icon: string;
  colorIndex: number;
  parentId: string | null;
  /** «Budget (facoltativo)» (D6): null or 0 removes the category's own budget. */
  budget: MinorUnits | null;
}

function applyBudgetPlan(repos: Repositories, plan: CategoryBudgetPlan): void {
  if (plan.kind === 'create') repos.budgets.create(plan.budget);
  else if (plan.kind === 'update') repos.budgets.update(plan.id, { amount: plan.amount });
  else if (plan.kind === 'delete') repos.budgets.remove(plan.id);
}

/**
 * «Crea» / «Salva» of the category sheet (§6.19, redesign 3.6). The parent must be a core candidate. A subcategory
 * stores its parent's look, and a parent gives a new look to its children (D5, F7). The budget follows core
 * `categoryBudgetPlan` (D6, A4). Throws on a value that the sheet cannot send: a race or a bug.
 */
export function saveCategoryForm(
  db: RepositoryDatabase,
  repos: Repositories,
  input: CategoryFormInput,
): Category {
  const name = input.name.trim();
  if (name === '') throw new Error('A category needs a name');
  return db.transaction(() => {
    const categories = repos.categories.list();
    const existing =
      input.id === null ? null : (categories.find((row) => row.id === input.id) ?? null);
    if (input.id !== null && (existing === null || existing.archivedAt !== null)) {
      throw new Error(`No live category ${input.id}`);
    }
    const direction = existing?.direction ?? input.direction;
    const { parentId } = input;
    if (
      parentId !== null &&
      !categoryParentCandidates(categories, direction, existing?.id ?? null).some(
        (row) => row.id === parentId,
      )
    ) {
      throw new Error(`Category ${parentId} cannot be the parent here`);
    }
    const look = categoryLook(
      { parentId, icon: input.icon, colorIndex: input.colorIndex },
      categories,
    );
    const siblings =
      parentId === null
        ? topLevelCategories(categories, direction)
        : childCategories(categories, parentId);
    const saved =
      existing === null
        ? repos.categories.create({
            name,
            direction,
            parentId,
            icon: look.icon,
            colorIndex: look.colorIndex,
            archivedAt: null,
            sortOrder: siblings.length,
          })
        : repos.categories.update(existing.id, {
            name,
            parentId,
            icon: look.icon,
            colorIndex: look.colorIndex,
          });
    if (existing !== null && saved.parentId === null) {
      for (const child of categories) {
        if (child.parentId !== saved.id) continue;
        if (child.icon === saved.icon && child.colorIndex === saved.colorIndex) continue;
        repos.categories.update(child.id, { icon: saved.icon, colorIndex: saved.colorIndex });
      }
    }
    applyBudgetPlan(
      repos,
      categoryBudgetPlan({
        categoryId: saved.id,
        parentId: saved.parentId,
        direction,
        name,
        icon: saved.icon,
        amount: input.budget,
        budgets: repos.budgets.list(),
        newId: newId(),
      }),
    );
    return saved;
  });
}

export interface ArchiveCategoryInput {
  categoryId: string;
  /** Where the transactions, the recurrence templates and the budgets of the category go (§5.11). */
  moveToId: string | null;
  /** Written into `archivedAt` of every archived row: the undo compares it (A1). */
  nowIso: string;
}

/**
 * «Archivia» (§5.11, redesign 3.6): applies core `planArchiveCategory` in one transaction and returns the undo
 * token (D4). Null when the category is archived already. Throws when the plan is refused: the sheet offers only
 * valid targets, so this is a race.
 */
export function archiveCategory(
  db: RepositoryDatabase,
  repos: Repositories,
  input: ArchiveCategoryInput,
): ArchiveCategoryUndo | null {
  return db.transaction(() => {
    const result = planArchiveCategory({
      categoryId: input.categoryId,
      moveToId: input.moveToId,
      categories: repos.categories.list(),
      transactions: repos.transactions.list(),
      recurrences: repos.recurrences.list(),
      budgets: repos.budgets.list(),
    });
    if (!result.ok) throw new Error(`Cannot archive ${input.categoryId}: ${result.reason}`);
    const { plan } = result;
    if (plan === null) return null;
    const { moveToId } = input;
    if (moveToId !== null) {
      for (const id of plan.moveTransactionIds) {
        repos.transactions.update(id, { categoryId: moveToId });
      }
      for (const row of plan.moveRecurrenceIds.map((id) => repos.recurrences.byId(id))) {
        if (row === null) continue;
        repos.recurrences.update(row.id, { template: { ...row.template, categoryId: moveToId } });
      }
    }
    for (const edit of plan.budgetEdits) {
      repos.budgets.update(edit.id, { categoryIds: edit.categoryIds });
    }
    for (const id of plan.archiveCategoryIds) {
      repos.categories.update(id, { archivedAt: input.nowIso });
    }
    return archiveCategoryUndo({
      categoryId: input.categoryId,
      moveToId,
      plan,
      archivedAt: input.nowIso,
    });
  });
}

/**
 * «Annulla» after «Archivia» (D4). Reads the rows of the token and asks core `canUndoArchiveCategory`. Writes back
 * only the values of the token, and only when every row is as the archive left it. Returns false when refused.
 */
export function undoArchiveCategory(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: ArchiveCategoryUndo,
  nowMs: number,
): boolean {
  return db.transaction(() => {
    const recurrences = undo.movedRecurrenceIds
      .map((id) => repos.recurrences.byId(id))
      .filter(present);
    const state = {
      categories: repos.categories.list(),
      transactions: undo.movedTransactionIds
        .map((id) => repos.transactions.byId(id))
        .filter(present),
      recurrences,
      budgets: undo.budgets.map((edit) => repos.budgets.byId(edit.id)).filter(present),
    };
    if (!canUndoArchiveCategory(undo, state, nowMs)) return false;
    for (const id of undo.archivedCategoryIds) {
      repos.categories.update(id, { archivedAt: null });
    }
    for (const id of undo.movedTransactionIds) {
      repos.transactions.update(id, { categoryId: undo.categoryId });
    }
    for (const row of recurrences) {
      repos.recurrences.update(row.id, {
        template: { ...row.template, categoryId: undo.categoryId },
      });
    }
    for (const edit of undo.budgets) {
      repos.budgets.update(edit.id, { categoryIds: edit.categoryIdsBefore });
    }
    return true;
  });
}

/** «Ripristina» (§5.11): a subcategory comes back only under a live parent (core `canRestoreCategory`). */
export function restoreCategory(repos: Repositories, categoryId: string): boolean {
  const category = repos.categories.byId(categoryId);
  if (category === null || category.deletedAt !== null) return false;
  if (!canRestoreCategory(category, repos.categories.list())) return false;
  repos.categories.update(categoryId, { archivedAt: null });
  return true;
}

/** «Sposta su» / «Sposta giù» (F8): one category among its siblings, in one transaction. */
export function reorderCategory(
  db: RepositoryDatabase,
  repos: Repositories,
  categoryId: string,
  step: -1 | 1,
): void {
  db.transaction(() => {
    const categories = repos.categories.list();
    const category = categories.find((row) => row.id === categoryId);
    if (category === undefined || category.archivedAt !== null) return;
    const siblings =
      category.parentId === null
        ? topLevelCategories(categories, category.direction)
        : childCategories(categories, category.parentId);
    for (const change of reorderSiblings(siblings, categoryId, step)) {
      if (siblings.find((row) => row.id === change.id)?.sortOrder === change.sortOrder) continue;
      repos.categories.update(change.id, { sortOrder: change.sortOrder });
    }
  });
}
```

Keep `archiveAccount` and `restoreAccount` as they are: the accounts screens use them. Keep `mergeTags`,
`deleteTag` and `renameTag` until Task 4.

`repos.recurrences.byId`, `repos.budgets.byId` and `repos.transactions.byId` read a row by id, tombstones included.
If one of them does not exist, stop and report: the undo cannot read a moved row without it.

- [x] **Step 4: Fix the callers**

Search `apps/mobile` for `archiveCategory(`, `restoreCategory(`, `categoryUsage(` and `reorderCategories(`. The
callers are files of this plan (`ArchiveCategorySheet.tsx`, `app/settings/archived-categories.tsx`). Tasks 6 and 7
replace them. For now, change only what the compiler needs: `archiveCategory(db, repos, { categoryId, moveToId:
<target or null>, nowIso })` and a `restoreCategory` that returns a boolean.

- [x] **Step 5: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter mobile test -- src/db/adminService.test.ts`
Expected: PASS.

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(mobile): category form, archive with undo and reorder services" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/db/adminService.ts apps/mobile/src/db/adminService.test.ts apps/mobile/src/features/categories apps/mobile/app/settings
```

---

### Task 4: The tag services

**Files:**
- Modify: `apps/mobile/src/db/adminService.ts`
- Modify: `apps/mobile/src/db/adminService.test.ts`

- [x] **Step 1: Write the failing tests**

Add `createTag`, `renameTag`, `mergeTags`, `undoMergeTags`, `deleteTag` and `undoDeleteTag` to the import. Replace
the blocks `describe('mergeTags')` and `describe('deleteTag')` with:

```ts
describe('createTag and renameTag (F10)', () => {
  it('keeps the name as typed, without the spaces at the ends', () => {
    const { repos } = setup();
    expect(createTag(repos, '  Vacanza Grecia ').name).toBe('Vacanza Grecia');
  });

  it('refuses a name that another live tag has, ignoring case', () => {
    const { repos } = setup();
    createTag(repos, 'Regalo');
    const other = createTag(repos, 'Lavoro');
    expect(() => createTag(repos, 'regalo')).toThrow();
    expect(() => renameTag(repos, other.id, 'REGALO')).toThrow();
    expect(() => createTag(repos, '  ')).toThrow();
  });

  it('lets a tag change the case of its own name', () => {
    const { repos } = setup();
    const tag = createTag(repos, 'regalo');
    expect(renameTag(repos, tag.id, 'Regalo').name).toBe('Regalo');
  });
});

describe('mergeTags with «Annulla» (redesign 3.6, D4, F11)', () => {
  it('replaces the source on transactions and recurrence templates, once', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'Vacanza' });
    repos.tags.create({ id: 'tag-b', name: 'Viaggi' });
    expense(repos, 't1', 'cat-food', ['tag-a', 'tag-b']);
    recurrence(repos, 'rec-1', 'cat-food', ['tag-a']);
    const undo = mergeTags(db, repos, 'tag-a', 'tag-b');
    expect(repos.transactions.byId('t1')?.tagIds).toEqual(['tag-b']);
    expect(repos.recurrences.byId('rec-1')?.template.tagIds).toEqual(['tag-b']);
    expect(repos.tags.byId('tag-a')?.deletedAt).toBe(NOW);
    expect(undo.mergedAt).toBe(NOW);
  });

  it('refuses to merge a tag into itself', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'A' });
    expect(() => mergeTags(db, repos, 'tag-a', 'tag-a')).toThrow();
    expect(repos.tags.byId('tag-a')?.deletedAt).toBeNull();
  });

  it('reverts the whole merge', () => {
    const { db, repos, clock } = setup();
    repos.tags.create({ id: 'tag-a', name: 'Vacanza' });
    repos.tags.create({ id: 'tag-b', name: 'Viaggi' });
    expense(repos, 't1', 'cat-food', ['tag-a', 'tag-b']);
    recurrence(repos, 'rec-1', 'cat-food', ['tag-a']);
    const undo = mergeTags(db, repos, 'tag-a', 'tag-b');
    clock.now = '2026-04-18T10:01:00.000Z';
    expect(undoMergeTags(db, repos, undo, NOW_MS + 60_000)).toBe(true);
    expect(repos.tags.byId('tag-a')?.deletedAt).toBeNull();
    expect(repos.transactions.byId('t1')?.tagIds).toEqual(['tag-a', 'tag-b']);
    expect(repos.recurrences.byId('rec-1')?.template.tagIds).toEqual(['tag-a']);
  });

  it('is refused when a live tag took the name since, or a row changed', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'Vacanza' });
    repos.tags.create({ id: 'tag-b', name: 'Viaggi' });
    expense(repos, 't1', 'cat-food', ['tag-a']);
    const undo = mergeTags(db, repos, 'tag-a', 'tag-b');
    repos.tags.create({ id: 'tag-c', name: 'vacanza' });
    expect(undoMergeTags(db, repos, undo, NOW_MS + 60_000)).toBe(false);
    repos.tags.remove('tag-c');
    repos.transactions.update('t1', { tagIds: [] });
    expect(undoMergeTags(db, repos, undo, NOW_MS + 60_000)).toBe(false);
    expect(repos.tags.byId('tag-a')?.deletedAt).not.toBeNull();
  });
});

describe('deleteTag with «Annulla» (redesign 3.6, D4, F11)', () => {
  it('removes the tag from every row and keeps the rows', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'A' });
    repos.tags.create({ id: 'tag-b', name: 'B' });
    expense(repos, 't1', 'cat-food', ['tag-a', 'tag-b']);
    recurrence(repos, 'rec-1', 'cat-food', ['tag-a']);
    deleteTag(db, repos, 'tag-a');
    expect(repos.transactions.byId('t1')?.tagIds).toEqual(['tag-b']);
    expect(repos.transactions.byId('t1')?.deletedAt).toBeNull();
    expect(repos.recurrences.byId('rec-1')?.template.tagIds).toEqual([]);
    expect(repos.tags.byId('tag-a')?.deletedAt).toBe(NOW);
  });

  it('reverts the whole delete, and refuses it after the window', () => {
    const { db, repos } = setup();
    repos.tags.create({ id: 'tag-a', name: 'A' });
    expense(repos, 't1', 'cat-food', ['tag-a']);
    const undo = deleteTag(db, repos, 'tag-a');
    expect(undoDeleteTag(db, repos, undo, NOW_MS + 11 * 60_000)).toBe(false);
    expect(undoDeleteTag(db, repos, undo, NOW_MS + 60_000)).toBe(true);
    expect(repos.tags.byId('tag-a')?.deletedAt).toBeNull();
    expect(repos.transactions.byId('t1')?.tagIds).toEqual(['tag-a']);
  });
});
```

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter mobile test -- src/db/adminService.test.ts`
Expected: FAIL: `createTag`, `undoMergeTags` and `undoDeleteTag` are not exported; `mergeTags` returns `undefined`.

- [x] **Step 3: Write the services**

Add to the `@saldo/core` import: `canUndoDeleteTag`, `canUndoMergeTags`, `type DeleteTagUndo`, `deleteTagUndo`,
`type MergeTagsUndo`, `mergeTagsUndo`, `planDeleteTag`, `planMergeTags`, `type RetagPlan`, `type RetagUndoRow`,
`type RetagUndoState`, `tagNameTaken`. Replace `mergeTags`, `deleteTag` and `renameTag` with:

```ts
/** «Crea» of the tag sheet (§5.10): the name as typed (F10), unique among live tags ignoring case. */
export function createTag(repos: Repositories, name: string): Tag {
  const trimmed = name.trim();
  if (trimmed === '') throw new Error('A tag needs a name');
  if (tagNameTaken(repos.tags.list(), trimmed, null)) {
    throw new Error(`Tag "${trimmed}" already exists`);
  }
  return repos.tags.create({ name: trimmed });
}

/** «Salva» of the tag sheet: every row that carries the tag shows the new name. */
export function renameTag(repos: Repositories, tagId: string, name: string): Tag {
  const trimmed = name.trim();
  if (trimmed === '') throw new Error('A tag needs a name');
  if (tagNameTaken(repos.tags.list(), trimmed, tagId)) {
    throw new Error(`Tag "${trimmed}" already exists`);
  }
  return repos.tags.rename(tagId, trimmed);
}

function applyRetag(repos: Repositories, plan: RetagPlan): void {
  for (const edit of plan.transactions) {
    repos.transactions.update(edit.id, { tagIds: edit.tagIds });
  }
  for (const edit of plan.recurrences) {
    const row = repos.recurrences.byId(edit.id);
    if (row === null) continue;
    repos.recurrences.update(edit.id, { template: { ...row.template, tagIds: edit.tagIds } });
  }
}

/** The instant of the tombstone that this change wrote: the undo compares it (A1). */
function tombstoneOf(repos: Repositories, tagId: string): string {
  const deletedAt = repos.tags.byId(tagId)?.deletedAt ?? null;
  if (deletedAt === null) throw new Error(`Tag ${tagId} was not removed`);
  return deletedAt;
}

interface RetagUndo {
  transactions: readonly RetagUndoRow[];
  recurrences: readonly RetagUndoRow[];
}

/** The rows that the undo reads: the live tags, the tombstone of `tagId`, the rows of the token by id. */
function retagState(repos: Repositories, tagId: string, undo: RetagUndo): RetagUndoState {
  const tombstone = repos.tags.byId(tagId);
  const live = repos.tags.list();
  return {
    tags: tombstone === null || tombstone.deletedAt === null ? live : [...live, tombstone],
    transactions: undo.transactions.map((row) => repos.transactions.byId(row.id)).filter(present),
    recurrences: undo.recurrences.map((row) => repos.recurrences.byId(row.id)).filter(present),
  };
}

function revertRetag(repos: Repositories, tagId: string, undo: RetagUndo): void {
  repos.tags.restore(tagId);
  for (const row of undo.transactions) {
    repos.transactions.update(row.id, { tagIds: row.tagIdsBefore });
  }
  for (const row of undo.recurrences) {
    const current = repos.recurrences.byId(row.id);
    if (current === null) continue;
    repos.recurrences.update(row.id, {
      template: { ...current.template, tagIds: row.tagIdsBefore },
    });
  }
}

/**
 * «Unisci» (§5.10): core `planMergeTags` on the transactions and the recurrence templates (F11), then the source
 * becomes a tombstone. Returns the undo token (D4). Throws when the plan is refused.
 */
export function mergeTags(
  db: RepositoryDatabase,
  repos: Repositories,
  sourceId: string,
  targetId: string,
): MergeTagsUndo {
  return db.transaction(() => {
    const result = planMergeTags({
      sourceId,
      targetId,
      tags: repos.tags.list(),
      transactions: repos.transactions.list(),
      recurrences: repos.recurrences.list(),
    });
    if (!result.ok) throw new Error(`Cannot merge ${sourceId} into ${targetId}: ${result.reason}`);
    applyRetag(repos, result.plan);
    repos.tags.remove(sourceId);
    return mergeTagsUndo({
      sourceId,
      targetId,
      plan: result.plan,
      mergedAt: tombstoneOf(repos, sourceId),
    });
  });
}

/** «Annulla» after «Unisci» (D4): core `canUndoMergeTags` on the stored rows, then a full revert. */
export function undoMergeTags(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: MergeTagsUndo,
  nowMs: number,
): boolean {
  return db.transaction(() => {
    if (!canUndoMergeTags(undo, retagState(repos, undo.sourceId, undo), nowMs)) return false;
    revertRetag(repos, undo.sourceId, undo);
    return true;
  });
}

/** «Elimina» (§5.10): the tag leaves every row, then it becomes a tombstone. Returns the undo token (D4). */
export function deleteTag(
  db: RepositoryDatabase,
  repos: Repositories,
  tagId: string,
): DeleteTagUndo {
  return db.transaction(() => {
    const result = planDeleteTag({
      tagId,
      tags: repos.tags.list(),
      transactions: repos.transactions.list(),
      recurrences: repos.recurrences.list(),
    });
    if (!result.ok) throw new Error(`Cannot delete ${tagId}: ${result.reason}`);
    applyRetag(repos, result.plan);
    repos.tags.remove(tagId);
    return deleteTagUndo({ tagId, plan: result.plan, deletedAt: tombstoneOf(repos, tagId) });
  });
}

/** «Annulla» after «Elimina» (D4). */
export function undoDeleteTag(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: DeleteTagUndo,
  nowMs: number,
): boolean {
  return db.transaction(() => {
    if (!canUndoDeleteTag(undo, retagState(repos, undo.tagId, undo), nowMs)) return false;
    revertRetag(repos, undo.tagId, undo);
    return true;
  });
}
```

Update the header comment of the file: it describes category and tag maintenance with undo (D4).

- [x] **Step 4: Run the tests, typecheck and commit**

Run: `rtk proxy pnpm --filter mobile test -- src/db/adminService.test.ts`
Expected: PASS.

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors. The old tag sheets (`TagEditSheet`, `MergeTagSheet`, `DeleteTagSheet`) still call `renameTag`,
`mergeTags` and `deleteTag`. If a call fails to compile, change only that call. Task 9 deletes these files.

```bash
git commit -m "feat(mobile): tag create, rename, merge and delete with undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/db/adminService.ts apps/mobile/src/db/adminService.test.ts apps/mobile/src/features/tags
```

---

### Task 5: Preferenze

**Files:**
- Modify: `apps/mobile/src/features/profile/SettingScreen.tsx`
- Create: `apps/mobile/app/profile/preferences.tsx`
- Modify: `apps/mobile/app/profile/language.tsx`, `currency.tsx`, `timezone.tsx`
- Delete: `apps/mobile/app/profile/period.tsx`, `apps/mobile/app/profile/theme.tsx`

No unit test: this task is layout over existing writes (`repos.settings.update`, `resetToCurrent`). Task 10 covers it
with Maestro.

- [x] **Step 1: A back label on `SettingScreen`**

Add an optional prop `backLabel?: string` to `SettingScreen` and pass it to `BackButton` as `label`. Write a doc
comment: «The screen behind, when the caller knows it (lesson: back labels name the real screen).» Screens that do
not pass it keep the plain disc. `app/profile/{permissions,delete-data,server,export,restore}.tsx` are not this
plan's files: do not change them.

- [x] **Step 2: The Preferenze page**

Create `apps/mobile/app/profile/preferences.tsx`. Use `SettingScreen` with `title={t('settings.preferences')}`,
`backLabel={t('profile.title')}`, `card={false}`. Read `useSettings()`, `useRepositories()`, `usePeriod()` (`today`,
`resetToCurrent`), `useAppLocale()`. Three cards, each under a `SectionLabel`:

1. `common.appearance`:
   - A `Segmented` with the options `system`, `light`, `dark` (labels `profile.system`, `profile.light`,
     `profile.dark`; testIDs `prefs-theme-system`, `prefs-theme-light`, `prefs-theme-dark`). `onChange` calls
     `repos.settings.update({ theme })` at once. Under it, a caption: `profile.systemFollows`.
   - A `ListRow` «Lingua» (`profile.language`) with the language name as subtitle (`LANGUAGE_NAMES[language]`, or
     `profile.system` for `system`), chevron, testID `prefs-language`. It pushes `/profile/language` (D8).
2. `period.title`, with `<InfoButton concept="period" />` on the trailing edge of the label row (testID
   `info-period`, as today):
   - `ChoiceTiles` of `PERIOD_KINDS`: `title` `period.kind_<kind>`, `note` `period.kindBody_<kind>`, testID
     `prefs-period-<kind>`. `onSelect` writes `repos.settings.update({ periodKind })`, then calls
     `resetToCurrent()`, as `period.tsx` did.
   - Only for `cycle`: a `FormField` labelled `period.cycleStartDay` with a `DayStepper`: `value` =
     `shownCycleStartDay(settings.cycleStartDay)` (A10), `min` 1, `max` `CYCLE_START_DAY_MAX` (D9),
     `decreaseLabel` `accounts.dayDecrease`, `increaseLabel` `accounts.dayIncrease`. `onChange` writes
     `repos.settings.update({ cycleStartDay })` and calls `resetToCurrent()`. Show the value with
     `profile.cycleDay` if the stepper does not show it already.
   - A box «Il periodo in corso» (`profile.periodPreview`) with
     `formatCycleRange(periodContaining(def, today), locale, today)`, as `period.tsx` did. Build `def` from the
     stored kind and `shownCycleStartDay(...)`.
   - A caption: `settings.cycleFootnote`.
3. `profile.currencyZoneSection`:
   - A `ListRow` «Valuta» (`profile.currency`), trailing the currency code, subtitle `profile.currencyConfirmBody`,
     chevron, testID `prefs-currency`. It pushes `/profile/currency`.
   - A `ListRow` «Fuso orario» (`profile.timeZone`), trailing the city (`timeZoneCity`, as the old Profilo row),
     subtitle `profile.zoneSameAsDevice` when the saved zone is the device zone (`canonicalTimeZone`), else
     `profile.zoneOtherThanDevice` with `zone` = the device city. Chevron, testID `prefs-timezone`. It pushes
     `/profile/timezone`.

Copy the language, theme and time zone labels from the current `app/profile.tsx` (`languageLabel`, `themeLabel`,
`zone`): Task 6 removes them from there.

- [x] **Step 3: The pickers show «‹ Preferenze»**

In `language.tsx`, `currency.tsx` and `timezone.tsx`, pass `backLabel={t('settings.preferences')}` to
`SettingScreen`.

- [x] **Step 4: Delete the old period and theme pages**

```bash
git rm apps/mobile/app/profile/period.tsx apps/mobile/app/profile/theme.tsx
```

Search `apps/mobile` for `/profile/period` and `/profile/theme`. Only `app/profile.tsx` pushes them; Task 6 replaces
those rows. Until then, point the two rows of `app/profile.tsx` at `/profile/preferences`.

- [x] **Step 5: Regenerate the typed routes, typecheck and commit**

Regenerate `.expo/types/router.d.ts` («Typed routes» above; check for `profile/preferences`).

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

```bash
git add apps/mobile/app/profile/preferences.tsx
git commit -m "feat(mobile): one Preferenze page" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/app/profile apps/mobile/app/profile.tsx apps/mobile/src/features/profile/SettingScreen.tsx
```

---

### Task 6: Profilo, one grouped list

**Files:**
- Create: `apps/mobile/src/features/profile/allDates.ts`
- Create: `apps/mobile/src/features/profile/useProfileMenu.ts`
- Modify: `apps/mobile/app/profile.tsx`

- [x] **Step 1: The shared date range**

Create `apps/mobile/src/features/profile/allDates.ts`:

```ts
/**
 * Every date that a transaction can have. The lists of Categorie and Tag count over all dates (D10, A3), and the
 * tag detail lists every row of a tag (F6).
 */
export const ALL_DATES_START = '1970-01-01';
export const ALL_DATES_END = '2999-12-31';
```

- [x] **Step 2: The counts and hints**

Create `apps/mobile/src/features/profile/useProfileMenu.ts`. It returns the trailing counts of «Organizza» and the
hint of «Preferenze». Every count is a core call (lesson «no rule in an app», F6):

```ts
import { categoryListView, recurrenceListView, tagListView } from '@saldo/core';
import { LANGUAGE_NAMES } from '@saldo/i18n';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useBudgetsQuery,
  useCategoriesQuery,
  useRecurrencesQuery,
  useSettings,
  useTagsQuery,
} from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useGoalViews } from '../goals/useGoalViews';
import { usePeriod } from '../period/PeriodProvider';

export interface ProfileMenu {
  categories: number;
  tags: number;
  budgets: number;
  /** The live series (`recurrenceListView(...).activeCount`): the count and the hint «{n} attive». */
  recurrences: number;
  goals: number;
  /** «Italiano · Sistema · EUR». */
  preferencesHint: string;
}

/** Profilo (redesign 3.6, F2): the counts of «Organizza» and the hint of «Preferenze». */
export function useProfileMenu(): ProfileMenu {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const settings = useSettings();
  const { today } = usePeriod();
  const { rows: categories } = useCategoriesQuery();
  const { rows: tags } = useTagsQuery();
  const { rows: budgets } = useBudgetsQuery();
  const { rows: recurrences } = useRecurrencesQuery();
  const { views: goals } = useGoalViews();
  return useMemo(() => {
    const list = categoryListView({ categories, transactions: [], budgets });
    const rows = [...list.expense, ...list.income];
    const language = settings?.language ?? 'system';
    return {
      categories: rows.reduce((sum, row) => sum + 1 + row.children.length, 0),
      tags: tagListView(tags, []).length,
      budgets: budgets.length,
      recurrences: recurrenceListView(recurrences, today).activeCount,
      goals: goals.length,
      preferencesHint: [
        LANGUAGE_NAMES[language === 'system' ? locale : language],
        t(`profile.${settings?.theme ?? 'system'}`),
        settings?.currency ?? 'EUR',
      ].join(' · '),
    };
  }, [categories, tags, budgets, recurrences, goals, today, settings, locale, t]);
}
```

Check that `useGoalViews().views` holds the open goals that the Obiettivi page lists. If it holds closed goals too,
count what `app/goals.tsx` lists, and say so in the report. Check that `LANGUAGE_NAMES` takes an `AppLocale` key.

- [x] **Step 3: The grouped list**

Rewrite the body of `app/profile.tsx` (F2):

- Keep: the plain `BackButton` (F3), the `display` title `profile.title`, the `__DEV__` card, the reset
  `ConfirmDialog`, the version caption, `Screen refreshable`.
- The «who» card, only when `useServer().user !== null`: a `Card` with a large initials disc
  (`initialsFrom(user.displayName)`), the name, and the email (`textMuted`).
- Four cards. The first three have a `SectionLabel` above them: `profile.groupAccount`, `profile.groupOrganise`,
  `profile.groupConnections`. Each item is a `ListRow` with the `lead(icon)` box of today, `subtitle` = the hint,
  `trailing` = the count as `textMuted` text, `chevron`, and a testID:

| Group | Item (key) | Hint | Count | Push | testID |
| --- | --- | --- | --- | --- | --- |
| Account | `profile.server` | `user.displayName` or `sync.notConnected` | | `/profile/server` | `profile-server` |
| Account | `settings.preferences` | `preferencesHint` | | `/profile/preferences` | `profile-preferences` |
| Account | `profile.permissions` | | | `/profile/permissions` | `profile-permissions` |
| Account | `profile.appLock` | | (the `Toggle`, as today) | | `profile-app-lock` |
| Organizza | `categories.title` | | `categories` | `/settings/categories` | `profile-categories` |
| Organizza | `tags.title` | | `tags` | `/settings/tags` | `profile-tags` |
| Organizza | `budgets.title` | | `budgets` | `/budgets` | `profile-budgets` |
| Organizza | `recurrence.title` | `profile.hintRecurrences` (`count`) | `recurrences` | `{ pathname: '/recurrences', params: { back: 'profile' } }` | `profile-recurrences` |
| Organizza | `goals.title` | | `goals` | `/goals` | `profile-goals` |
| Organizza | `profile.archivedAccounts` | | archived accounts (as today) | `/settings/archived-accounts` | `profile-archived-accounts` |
| Connessioni e dati | `profile.importCsv` | | | `/profile/import` | `profile-import` |
| Connessioni e dati | `profile.exportData` | | | `/profile/export` | `profile-export` |
| Connessioni e dati | `profile.restoreBackup` | `io.restoreHint` | | `/profile/restore` | `profile-restore` |
| Connessioni e dati | `profile.deleteAllData` | | | `/profile/delete-data` | `profile-delete-data` |
| (no title) | `guide.title` | | | `/guide` | `profile-guide` |
| (no title) | `settings.reviewOnboarding` | | | `/period` | `profile-review-setup` |

Keep the icons of today for the existing rows. Use `cal` for Preferenze, `repeat` for Ricorrenti (if `repeat` is not
an `IconName`, use the icon of the recurrence badge) and `tag` for Tag.

`app/recurrences.tsx` is plan 3.6g's file. It reads the `back` param (3.6g decision): `profile` gives «‹ Profilo». Do
not change it here. Until 3.6g lands, the param is ignored.

Remove the rows «Periodo», «Valuta», «Lingua», «Tema» and «Fuso orario» and their helpers: they live in Preferenze
now. Remove the imports that no line reads any more.

- [x] **Step 4: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

Run: `rtk proxy pnpm --filter mobile test`
Expected: every suite passes.

```bash
git add apps/mobile/src/features/profile/allDates.ts apps/mobile/src/features/profile/useProfileMenu.ts
git commit -m "feat(mobile): Profilo as one grouped list" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/app/profile.tsx apps/mobile/src/features/profile
```

---

### Task 7: Categorie, the list

**Files:**
- Create: `apps/mobile/src/features/categories/useCategoryList.ts`
- Modify: `apps/mobile/app/settings/categories.tsx`
- Modify: `apps/mobile/app/settings/archived-categories.tsx`

- [x] **Step 1: The list hook**

Create `apps/mobile/src/features/categories/useCategoryList.ts`:

```ts
import { type CategoryListView, categoryListView } from '@saldo/core';
import { useMemo } from 'react';
import {
  useBudgetsQuery,
  useCategoriesQuery,
  useTransactionsInRangeQuery,
} from '../../db/hooks';
import { ALL_DATES_END, ALL_DATES_START } from '../profile/allDates';

/** Categorie (redesign 3.6, F6): core `categoryListView` over every live transaction. */
export function useCategoryList(): { view: CategoryListView; loaded: boolean } {
  const categories = useCategoriesQuery();
  const budgets = useBudgetsQuery();
  const transactions = useTransactionsInRangeQuery(ALL_DATES_START, ALL_DATES_END);
  const view = useMemo(
    () =>
      categoryListView({
        categories: categories.rows,
        transactions: transactions.rows,
        budgets: budgets.rows,
      }),
    [categories.rows, transactions.rows, budgets.rows],
  );
  return { view, loaded: categories.loaded && transactions.loaded && budgets.loaded };
}
```

- [x] **Step 2: The list screen**

Rewrite `app/settings/categories.tsx`:

- `SettingScreen` with `title={t('categories.title')}`, `backLabel={t('profile.title')}`, `card={false}`.
- While `!loaded`, the `SkeletonList` after `useDelayed`, as other lists do.
- Two cards, «Uscite» (`categories.expenses`, rows `view.expense`) and «Entrate» (`categories.income`, rows
  `view.income`). Each card has a header line: the title, the count of its rows (top level plus children), a
  `SmallButton` «Riordina» / «Fine» (`categories.reorder` / `common.done`, testID `categories-reorder-<direction>`,
  only on a card with two rows or more), and a `SmallButton` «+ Nuova» (`categories.newShort`, icon `plus`, testID
  `categories-new-<direction>`). «+ Nuova» pushes `{ pathname: '/category/new', params: { direction } }`.
- A top-level row: `ListRow` with the category's `IconBox` (`theme.categoryColor(colorIndex)`), the name, a subtitle
  that joins with « · » the parts that apply: `categories.uses` (`count`), `categories.rowBudget` (`amount` =
  `useHiddenMoney().format(row.budget, currency, locale)`) when `row.budget !== null`, and
  `categories.subcategoriesCount` when the row has children. Chevron. testID `category-row-<id>`. A tap pushes
  `{ pathname: '/category/edit/[id]', params: { id } }` (F5).
- The children of a row: indented `ListRow`s under it (mockup `.subl`), with the parent's look (D5:
  `categoryLook(child.category, categories)`), the name and `categories.uses`. Same tap and testID pattern.
- Reorder mode (F8) on one card: each row shows only two `HeaderIconButton`s, `chevU` and `chevD` (or the arrow icons
  that `@saldo/ui` has), labels `categories.moveUp` / `categories.moveDown` with `name`, testIDs
  `category-up-<id>` / `category-down-<id>`. The first button of the first sibling and the last button of the last
  sibling are off. A tap calls `reorderCategory(db, repos, id, -1 | 1)`. Children reorder among their siblings.
- Under the cards, when `view.archivedCount > 0`: a `ListRow` «Categorie archiviate» (`categories.archived`) with the
  count, chevron, testID `categories-archived`. It pushes `/settings/archived-categories`.
- An empty direction shows the card with one muted line, `categories.empty`.

Use `useHiddenMoney` for every amount (lesson «hidden mode»). Read `currency` from `useSettings()`.

- [x] **Step 3: The archived list**

In `app/settings/archived-categories.tsx`:

- Pass `backLabel={t('categories.title')}` to its frame (`SettingScreen`, or the `BackButton` it uses).
- «Ripristina» calls the new `restoreCategory(repos, id)`. It returns false for a child under an archived parent: the
  screen restores the parent first, as it does today, then the child. Keep that order. When the call returns false,
  show `common.undoFailed` in a toast.

- [x] **Step 4: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

```bash
git add apps/mobile/src/features/categories/useCategoryList.ts
git commit -m "feat(mobile): Categorie with subcategories and reorder" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/app/settings apps/mobile/src/features/categories
```

---

### Task 8: The category sheet and the archive confirm

**Files:**
- Create: `apps/mobile/src/features/categories/CategorySheet.tsx`
- Create: `apps/mobile/src/features/categories/ArchiveCategoryConfirm.tsx`
- Modify: `apps/mobile/app/category/new.tsx`, `apps/mobile/app/category/edit/[id].tsx`
- Delete: `apps/mobile/src/features/categories/{CategoryForm,ArchiveCategorySheet,ParentPickerSheet}.tsx`

No unit test: the rules are core calls and the writes are the services of Task 3. Task 10 covers the sheet with
Maestro.

- [x] **Step 1: `CategorySheet`**

Create `CategorySheet.tsx`. Props:

```ts
export interface CategorySheetProps {
  /** Null for «Nuova categoria». */
  category: Category | null;
  /** The direction of a new category (F12); ignored on an edit. */
  direction: Category['direction'];
  /** Every stored category: the candidates, the look of a parent, the targets of a move. */
  categories: readonly Category[];
  /** The row of `categoryListView` for an edit. The route waits until the list is loaded. */
  row: CategoryListRow | null;
  /** «Archivia» of an edit (F9). */
  onArchived?: (undo: ArchiveCategoryUndo | null) => void;
}
```

(Changed while implementing: a live query in the sheet starts empty when the sheet mounts, so the sheet cannot
start its budget field from its own `useCategoryList()`. The edit route waits for the list and passes the row.)

It renders `SheetRoute`:

- `title`: `categories.newCategory` for a new one, `categories.editSubcategory` for a subcategory,
  `categories.editCategory` otherwise.
- `cancelLabel` `common.cancel`, `onCancel` `router.back()`.
- `submitLabel` `common.create` (new) or `common.save` (edit), `submitTestID` `category-save`, `submitDisabled` while
  the name is empty after a trim.

The state holds `name`, `direction` (new only), `parentId`, `icon`, `colorIndex` and `budgetBuffer` (a string). Start
an edit from the category and from its own budget. Do not look for the budget in the app (lesson «no rule in an
app»): read `useCategoryList().view`, find the row (or the child row) with this id, and take `row.budget`. Convert
it with `minorToAmountBuffer(amount, minorDigits)`. Keep the row: the archive confirm needs its counts.

Fields, top to bottom (`FormField` for each label):

1. The preview tile: an `IconBox` with the look (`categoryLook({ parentId, icon, colorIndex }, categories)`), the name
   or the placeholder, and a line `categories.inParent` (`name` = parent) or `categories.expenses` /
   `categories.income`. On a top-level category the tile is a button (testID `category-appearance`,
   accessibilityLabel `common.appearance`): it opens the existing `AppearanceSheet` (`src/components/
   AppearanceSheet.tsx`) with `groups={categoryIconGroups}` and `searchable`. On a subcategory the tile is not a
   button (D5).
2. New only: a `Segmented` «Uscite» / «Entrate» (`categories.expenses`, `categories.income`). A change of direction
   clears `parentId`.
3. «Nome» (`categories.name`): a `TextField`, `autoFocus` on new, placeholder
   `categories.namePlaceholder_<direction>`, testID `category-name`. Under it, while the name is empty, a muted line
   `categories.missing_name`.
4. «Dentro» (`categories.inside`): a `ChipGroup` with `categories.noParentMain` (value `''`) and the names of
   `categoryParentCandidates(categories, direction, category?.id ?? null)`. One chip is selected. Hide the field when
   the candidates list is empty (a category with children). Under it, when a parent is chosen, a caption
   `categories.subcategoryLookHint` with `name` = the parent.
5. «Budget (facoltativo)» (`categories.budgetOptional`), only for a top-level expense category (A4): an
   `AmountInput` (`buffer`, `currency`, `locale`, `label`, `doneLabel` `common.done`, testID `category-budget`).
   While the buffer is empty, a caption `categories.budgetNone`. The typed value stays visible in hidden mode, as the
   other phone forms do (3.5c).
6. Edit only: a `SecondaryButton` «Archivia» (`categories.archive`, testID `category-archive`) at the bottom. It opens
   `ArchiveCategoryConfirm`.

On submit:

```ts
const amount = budgetBuffer.trim() === '' ? null : amountBufferToMinor(budgetBuffer, minorDigits);
const saved = saveCategoryForm(db, repos, {
  id: category?.id ?? null,
  name,
  direction,
  icon,
  colorIndex,
  parentId,
  budget: amount,
});
router.back();
toast.show(
  category === null
    ? t('categories.createdToast', { name: saved.name })
    : t('transactions.changesSaved'),
);
```

`common.changesSaved` does not exist: use `transactions.changesSaved`. If the service throws, show the error with
`ErrorNote` in the sheet and keep it open.

- [x] **Step 2: `ArchiveCategoryConfirm`**

Create `ArchiveCategoryConfirm.tsx` (F9). Props: `visible`, `category: Category`, `uses: number`, `onCancel`,
`onArchived(undo: ArchiveCategoryUndo | null)`. `uses` is the count of rows that the move takes: the category's own
transactions. `row.uses` folds the children in (A3), and `planArchiveCategory` moves only the category's own rows
(the children are archived with theirs). So the sheet passes
`row.uses - row.children.reduce((sum, child) => sum + child.uses, 0)`. It renders `ConfirmDialog`:

- With `uses > 0`: `title` `categories.archiveTitle`, `body` `categories.archiveMoveBody` (`count` = `uses`, `name`),
  children = a `ChipGroup` of `movableTargets(categories, category)` (one selected), `confirmLabel`
  `categories.moveAndArchive`, `confirmDisabled` until a target is chosen, `confirmTestID` `category-archive-confirm`.
- With `uses === 0`: `title` `categories.archiveUnusedTitle` (`name`), `body` `categories.archiveUnusedBody`,
  `confirmLabel` `common.archive`, the same `confirmTestID`.
- `cancelLabel` `common.cancel`.
- On confirm: `archiveCategory(db, repos, { categoryId: category.id, moveToId, nowIso: new Date().toISOString() })`,
  then `onArchived(undo)`.

`movableTargets` keeps archived rows out with `archivedAt === null`. Use the live categories from
`useCategoriesQuery()`.

- [x] **Step 3: The edit route**

Rewrite `app/category/edit/[id].tsx`: read `id` (lenient: a missing or unknown id shows `NotFoundScreen`), read the
category from `useCategoriesQuery()`, and render `CategorySheet`. Wire the archive:

```ts
const onArchived = (undo: ArchiveCategoryUndo | null) => {
  setArchiveOpen(false);
  if (undo === null) return;
  // The children are archived with it: their screens go too.
  leaveGone({ kind: 'category', ids: undo.archivedCategoryIds });
  const target = categories.find((row) => row.id === undo.moveToId);
  toast.show(
    target === undefined
      ? t('categories.archivedToast', { name: category.name })
      : t('categories.movedArchivedToast', {
          name: category.name,
          count: undo.movedTransactionIds.length,
        }),
    {
      label: t('common.undo'),
      onPress: () => {
        if (!undoArchiveCategory(db, repos, undo, Date.now())) {
          toast.show(t('common.undoFailed'));
        }
      },
    },
  );
};
```

`leaveGone` removes the sheet and any `category/[id]` behind it (`src/navigation/leave.ts`). If the sheet is still
open after it, call `router.back()` first.

- [x] **Step 4: The new route**

Rewrite `app/category/new.tsx`: read `direction` from the params leniently (F12):

```ts
const { direction: raw } = useLocalSearchParams<{ direction?: string }>();
const direction = raw === 'income' ? 'income' : 'expense';
```

and render `<CategorySheet category={null} direction={direction} />`.

- [x] **Step 5: Delete the old form**

Search `apps/mobile` for `CategoryForm`, `ArchiveCategorySheet` and `ParentPickerSheet`. When only the deleted files
read them:

```bash
git rm apps/mobile/src/features/categories/CategoryForm.tsx apps/mobile/src/features/categories/ArchiveCategorySheet.tsx apps/mobile/src/features/categories/ParentPickerSheet.tsx
```

`app/category/[id].tsx` keeps its «Modifica» button: it pushes `/category/edit/[id]`, which is a sheet now.

- [x] **Step 6: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

Run: `rtk proxy pnpm --filter mobile test`
Expected: every suite passes.

```bash
git add apps/mobile/src/features/categories/CategorySheet.tsx apps/mobile/src/features/categories/ArchiveCategoryConfirm.tsx
git commit -m "feat(mobile): the category sheet and the archive with undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/app/category apps/mobile/src/features/categories
```

---

### Task 9: Tag, the list and the sheet

**Files:**
- Create: `apps/mobile/src/features/tags/useTagList.ts`, `apps/mobile/src/features/tags/TagSheet.tsx`
- Create: `apps/mobile/app/tag/new.tsx`, `apps/mobile/app/tag/edit/[id].tsx`
- Modify: `apps/mobile/app/settings/tags.tsx`, `apps/mobile/app/tag/[id].tsx`
- Delete: `apps/mobile/src/features/tags/{NewTagSheet,TagEditSheet,MergeTagSheet,DeleteTagSheet}.tsx`, `tagName.ts`

- [x] **Step 1: The list hook**

Create `apps/mobile/src/features/tags/useTagList.ts`:

```ts
import { type TagListRow, tagListView } from '@saldo/core';
import { useMemo } from 'react';
import { useTagsQuery, useTransactionsInRangeQuery } from '../../db/hooks';
import { ALL_DATES_END, ALL_DATES_START } from '../profile/allDates';

/** Tag (redesign 3.6, F6): core `tagListView` over every live transaction, the most used first. */
export function useTagList(): { rows: TagListRow[]; loaded: boolean } {
  const tags = useTagsQuery();
  const transactions = useTransactionsInRangeQuery(ALL_DATES_START, ALL_DATES_END);
  const rows = useMemo(
    () => tagListView(tags.rows, transactions.rows),
    [tags.rows, transactions.rows],
  );
  return { rows, loaded: tags.loaded && transactions.loaded };
}
```

- [x] **Step 2: The list screen**

Rewrite `app/settings/tags.tsx`: `SettingScreen` with `title={t('tags.title')}`, `backLabel={t('profile.title')}`.
One `ListRow` for each row: the name as typed (D10, no «#»), subtitle `tags.uses` (`count`), chevron, testID
`tag-row-<id>`. A tap pushes `{ pathname: '/tag/edit/[id]', params: { id } }` (F5). Over the list, a `SmallButton`
«Nuovo tag» (`tags.newTag`, icon `plus`, testID `tags-new`) on the trailing edge of the title. It pushes `/tag/new`.
Under the list, the caption `tags.footnote`. The empty state: `tags.empty` and `tags.emptyBody`. No amount on a row
(D10: the count only).

- [x] **Step 3: `TagSheet`**

Create `TagSheet.tsx`. Props: `tag: Tag | null`, `uses: number`. It renders `SheetRoute`:

- `title` `tags.newTag` or `tags.editTag`; `cancelLabel` `common.cancel`; `submitLabel` `common.create` or
  `common.save`; `submitTestID` `tag-save`.
- «Nome» (`tags.name`): `TextField`, `autoFocus`, placeholder `tags.namePlaceholder`, testID `tag-edit-name` (the old
  flow's id). The error line under it: `tags.missing_name` when empty after a trim, `tags.missing_taken` when
  `tagNameTaken(liveTags, name, tag?.id ?? null)`. `submitDisabled` while either error shows, and on an edit while the
  name is unchanged.
- Edit only, when `uses > 0`: a live box (the `LiveSummary` or `RichLine` of the form kit) with
  `tags.renameNote` (`count` = `uses`).
- Edit only, at the bottom: `SecondaryButton` «Unisci a un altro tag» (`tags.mergeInto`, testID `tag-merge`), shown
  when another live tag exists, and `SecondaryButton` «Elimina tag» (`tags.delete`, testID `tag-delete`).
- The merge confirm: `ConfirmDialog` with `title` `tags.mergeTitle` (`name`), children = a `ChipGroup` of the other
  live tags (one selected), `body` = `tags.mergeNote` (`count` = `uses`, `name`, `target`) or `tags.mergeNoteUnused`
  once a target is chosen, `confirmLabel` `tags.merge`, `confirmDisabled` until a target, `confirmTestID`
  `tag-merge-confirm`.
- The delete confirm: `ConfirmDialog` with `title` `tags.deleteTitle` (`name`), `body` `tags.deleteNote` (`count`)
  or `tags.deleteNoteUnused`, `confirmLabel` `common.delete`, `confirmTestID` `tag-delete-confirm`.

Writes, with the toasts (D4):

```ts
// Create
const created = createTag(repos, name);
router.back();
toast.show(t('tags.createdToast', { name: created.name }));

// Save
renameTag(repos, tag.id, name);
router.back();
toast.show(t('transactions.changesSaved'));

// Merge
const undo = mergeTags(db, repos, tag.id, targetId);
leaveGone({ kind: 'tag', ids: [tag.id] });
toast.show(t('tags.mergedToast', { name: tag.name, target: targetName }), {
  label: t('common.undo'),
  onPress: () => {
    if (!undoMergeTags(db, repos, undo, Date.now())) toast.show(t('common.undoFailed'));
  },
});

// Delete
const undo = deleteTag(db, repos, tag.id);
leaveGone({ kind: 'tag', ids: [tag.id] });
toast.show(t('tags.deletedToast', { name: tag.name }), {
  label: t('common.undo'),
  onPress: () => {
    if (!undoDeleteTag(db, repos, undo, Date.now())) toast.show(t('common.undoFailed'));
  },
});
```

`leaveGone` with `kind: 'tag'` removes `tag/[id]` and `tag/edit/[id]` from the history. If a service throws (a
race), show the error with `ErrorNote` and keep the sheet open.

- [x] **Step 4: The routes**

Create `app/tag/new.tsx`: `<TagSheet tag={null} uses={0} />`.

Create `app/tag/edit/[id].tsx`: read `id` leniently, find the tag in `useTagList().rows` (it carries `uses`), render
`NotFoundScreen` when it is missing, else `<TagSheet tag={row.tag} uses={row.uses} />`.

- [x] **Step 5: The tag detail**

In `app/tag/[id].tsx`: replace the two header buttons (merge and pencil) and the three sheets with one
`HeaderIconButton` «Modifica» (`common.edit`, icon `pencil`, testID `tag-edit`). It pushes
`{ pathname: '/tag/edit/[id]', params: { id } }`. Replace the local `ALL_DATES_START` and `ALL_DATES_END` with the
import from `src/features/profile/allDates.ts`.

- [x] **Step 6: Delete the old sheets**

Search `apps/mobile` for `NewTagSheet`, `TagEditSheet`, `MergeTagSheet`, `DeleteTagSheet` and `tagMissingForSave`.
The memory notes say that `NewTagSheet` was also reachable from the transaction form on an older branch: if a file
of another plan imports one of them, keep that file and stop and report. When only this plan's files read them:

```bash
git rm apps/mobile/src/features/tags/NewTagSheet.tsx apps/mobile/src/features/tags/TagEditSheet.tsx apps/mobile/src/features/tags/MergeTagSheet.tsx apps/mobile/src/features/tags/DeleteTagSheet.tsx apps/mobile/src/features/tags/tagName.ts
```

Delete their test files too, if any exist (`*.test.tsx` next to them).

- [x] **Step 7: Regenerate the typed routes, typecheck, test and commit**

Regenerate `.expo/types/router.d.ts` («Typed routes» above; check for `tag/new` and `tag/edit`).

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

Run: `rtk proxy pnpm --filter mobile test`
Expected: every suite passes.

```bash
git add apps/mobile/src/features/tags/useTagList.ts apps/mobile/src/features/tags/TagSheet.tsx apps/mobile/app/tag/new.tsx "apps/mobile/app/tag/edit/[id].tsx"
git commit -m "feat(mobile): the tag list and sheet with undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/app/tag apps/mobile/app/settings/tags.tsx apps/mobile/src/features/tags
```

---

### Task 10: Maestro flows

**Files:**
- Modify: `apps/mobile/maestro/settings.yaml`, `categories.yaml`, `tags.yaml`, `guide.yaml`

The flows read English text. Use the English values of the keys (`packages/i18n/src/locales/en.ts`).

- [x] **Step 1: `settings.yaml`**

After «Profile», wait for `profile-preferences`. Then:

1. Tap `profile-preferences`. Check «Preferences», «Appearance» and «The current period». Tap `prefs-theme-dark`,
   then `prefs-theme-system` (the theme applies at once; take a screenshot between).
2. Tap `prefs-period-cycle`. Check «Cycle start day». Tap the «increase» button of the stepper (accessibility label
   of `accounts.dayIncrease`) once. Check that the period box changed (take a screenshot).
3. Tap `prefs-timezone`. Do the existing time zone steps (search «zzzz», then «Tokyo», tap «Tokyo, .*»). Tap
   `back-button`. Check `prefs-timezone` with the text «Time zone.*Tokyo.*».
4. Tap `back-button` to Profilo. Continue with «Permissions.*» and «Server and sync.*» as today (they are in the
   «Account» group now: the scroll steps can stay).

- [x] **Step 2: `guide.yaml`**

Replace the steps «Profile → Period.*» with: tap `profile-preferences`, wait for `info-period`, tap it. The rest of
the flow stays.

- [x] **Step 3: `categories.yaml`**

Rewrite after «Profile»:

1. Tap `profile-categories`. Wait for «Expenses». Check «Sport.*».
2. Create: tap `categories-new-expense`. Wait for `category-name`. Type «Maestro cat». Tap `category-appearance`,
   pick «Teal» and the «sailboat» icon with the existing search steps, tap «Close». Tap the chip «Sport» under
   «Inside», check «A subcategory uses the icon and colour of Sport.*», then tap «None · it is a main category».
   Type a budget: tap `category-budget`, keys `keypad-key-5`, `keypad-key-0`, `keypad-action`. Tap `category-save`.
   Check the toast «Category “Maestro cat” created». Check «Maestro cat.*Budget.*».
3. Edit: tap «Maestro cat.*». Check «Edit category». Tap `category-appearance`; check «Teal» and «sailboat»
   selected; tap «Close». Tap «Cancel».
4. Reorder: tap `categories-reorder-expense`. Tap the `category-up-.*` button of «Maestro cat» once (match the id with
   a pattern). Tap «Done». Take a screenshot.
5. Archive with a move: tap «Sport.*». Tap `category-archive`. Check «This category cannot be deleted» and «The 2
   transactions of “Sport” move to the category you choose.». Tap the chip «Health». Tap
   `category-archive-confirm`. Check the toast «“Sport” archived · 2 transactions moved». Check «Health.*5 entries.*»
   and that «Sport.*» is not visible.
6. Undo: tap «Undo» on the toast. Check «Sport.*2 entries.*» and «Health.*3 entries.*».
7. Archive again and keep it: repeat step 5 without the undo. Scroll to `categories-archived`, tap it, check
   «Sport.*».

Use the real English values of `categories.archiveMoveBody_other` and `categories.movedArchivedToast_other`: check
them in `en.ts` before you write the assertions.

- [x] **Step 4: `tags.yaml`**

Rewrite after «Profile»:

1. Tap `profile-tags`. Wait for «Vacanza Grecia.*». Check «Vacanza Grecia.*22 transactions.*».
2. Create: tap `tags-new`. Check «Enter a name to save.». Type «regalo»: check «A tag with this name already
   exists.». Erase, type «Maestro tag», tap `tag-save`. Check the toast «Tag “Maestro tag” created» and
   «Maestro tag.*0 transactions.*».
3. Rename: tap «Maestro tag.*». Check `tag-edit-name` focused. Erase, type «Rimborsabile»: check the taken error.
   Erase, type «Maestro renamed», tap `tag-save`. Check «Maestro renamed.*».
4. Merge with undo: tap «Regalo.*». Check «The 3 transactions of “Regalo” carry the new name.*» (the rename note;
   check the real `tags.renameNote_other` value). Tap `tag-merge`. Tap the chip «Rimborsabile». Tap
   `tag-merge-confirm`. Check the toast «“Regalo” merged into “Rimborsabile”» and «Rimborsabile.*7 transactions.*».
   Tap «Undo». Check «Regalo.*3 transactions.*» and «Rimborsabile.*4 transactions.*».
5. Delete: tap «Trasloco.*», tap `tag-delete`, check «Delete “Trasloco”?» and «The 7 transactions that carry it
   stay, without this tag.», tap `tag-delete-confirm`. Check the toast «Tag “Trasloco” deleted» and that
   «Trasloco.*» is not visible.
6. Delete an unused tag: «Maestro renamed» → `tag-delete` → check «No transaction uses it.» → `tag-delete-confirm`.

Check the seeded counts (22, 3, 4, 7) against the seed before you trust them: the old flow used them.

- [ ] **Step 5: Run the flows**

Build the Release app once (see the header of `run.sh`), then run each flow on the simulator:

```bash
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/settings.yaml --seed
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/guide.yaml --seed
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/categories.yaml --seed
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/tags.yaml --seed
```

Expected: each flow passes. If no simulator is available, say so in the report and leave this step open. Do not
mark it done.

- [x] **Step 6: Commit**

```bash
git commit -m "test(mobile): Maestro flows of the redesign v2 profile" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/maestro/settings.yaml apps/mobile/maestro/guide.yaml apps/mobile/maestro/categories.yaml apps/mobile/maestro/tags.yaml
```

---

### Task 11: The site, the unread keys, the gates

- [x] **Step 1: The site**

AGENTS.md: a change to a screen that the site shows needs the same change in
`apps/site/src/components/phone/screens/`. Spec 0.8a §04 lists the shown screens. Run:

```bash
ls apps/site/src/components/phone/screens
grep -rln "profile\.\|categories\.\|tags\.\|settings\." apps/site/src/components/phone/screens
```

Expected: no Profilo, Preferenze, Categorie or Tag screen. Plan 3.6g changes `Recurring.astro`. This plan does not
change `apps/site/**`. If a shown screen of this plan exists, stop and report.

- [x] **Step 2: List the i18n keys that no app reads any more**

Do not delete keys: plan 3.6h does that (A11). For each key below, search `apps` and `packages` (the catalogs
excluded). Write in «Report» the ones that no app reads:

`settings.manageTags`, `settings.cycleValue`, `categories.lead`, `categories.subtitle`, `categories.archivedSection`,
`categories.parent`, `categories.noParent`, `categories.moveTo`, `categories.monthlyBudget`,
`categories.archiveBody_one`, `categories.archiveBody_other`, `categories.iconSearch`, `tags.add`,
`tags.allDates`, `profile.cycleDay`, `period.title`, `timeZone.subtitle`, and every key that the deleted files read
(`CategoryForm`, `ArchiveCategorySheet`, `ParentPickerSheet`, `NewTagSheet`, `TagEditSheet`, `MergeTagSheet`,
`DeleteTagSheet`, `tagName.ts`, `profile/period.tsx`, `profile/theme.tsx`). The web (plans 3.6b–3.6e) may still read
some of them: a key with any reader stays off the list.

Also list the phone exports that no file reads any more: `useCategoryUsage` and `useTagUsage` of
`src/db/hooks.ts` (not this plan's file: do not change it), and core `tagUsage`, `rollUpCategoryUsage`,
`categoryFormFrom`, `emptyCategoryForm`, `categoryMissingForSave`, if nothing else reads them.

- [x] **Step 3: Run the gates, unfiltered**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm --filter mobile typecheck
rtk proxy pnpm --filter mobile test
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.` in the lint output; no
TypeScript error; every phone test passes. The other 3.6 plans run in the same checkout: a lint or test failure in
`apps/web/**`, `apps/site/**` or a file of plan 3.6g is not from this plan. Name it in the report.

- [x] **Step 4: Tick the steps of this plan, fill «Report» and commit**

```bash
git commit -m "docs: tick redesign 3.6f" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-05-redesign-3-6f-profile-expo-settings.md
```

---

## The 3.3–3.5 lessons, as steps of this plan

| Lesson | Where |
| --- | --- |
| Every write checks what it changes; a stale state refuses | Task 3 (`saveCategoryForm` checks the parent; `undoArchiveCategory`), Task 4 (`tagNameTaken`; `undoMergeTags`, `undoDeleteTag`) |
| An undo never trusts a field that the caller chooses | Tasks 3–4: each undo reads the stored rows and asks the core `canUndo…` (A1) |
| A route param is lenient | F12, Task 8 Step 4; Tasks 8–9: an unknown id shows `NotFoundScreen` |
| Hidden mode covers every money string | Task 7 Step 2 (the budget of a row) |
| Back labels name the real screen | F3, Task 5 Steps 1 and 3, Task 7 Steps 2–3, Task 9 Step 2 |
| Destructive actions: confirm and toast with «Annulla» | F9, Task 8 Steps 2–3, Task 9 Step 3 |
| No rule in the app | F6, F7, Task 6 Step 2 (core views for every count) |
| List the keys that stop being read; do not delete them | Task 11 Step 2 |

---

## Report

Fill this in at the end. Plan 3.6h reads it.

1. The commits, with their hashes.
2. The output of each gate: the last lines of lint, typecheck and test, and the result of each Maestro flow (or «not
   run: no simulator»).
3. The site check of Task 11 Step 1.
4. The i18n keys that no app reads any more, and the phone and core exports without a reader (Task 11 Step 2).
5. The tests and flows that you changed because the behaviour changed, and why.
6. Each place where you did not follow this plan, and why.
7. The decisions to confirm: D1–D21 and A1–A16 of plan 3.6a, and F1–F12 above.

### Report (filled on 2026-12-05)

**1. Commits.** `f76c3695` modal routes · `aedaada1` restore a tag · `809a8998` category services · `d3fc164e` tag
services · `620d7f96` Preferenze · `42610e30` Profilo · `9dc1618d` Categorie · `98d19b5e` category sheet · `5d7a0ee5`
tag list and sheet · `334822af` Maestro flows · this commit (ticks and report).

**2. Gates.**

- `rtk proxy pnpm lint`: fails, only in `apps/web/src/server/trpc/routers/profile/goals.ts` (format), a file of the
  web plans in progress. `rtk proxy pnpm exec biome check apps/mobile`: «Checked 397 files … No fixes applied.», no
  `lint/…` line, no error summary.
- `rtk proxy pnpm --filter mobile typecheck`: no error.
- `rtk proxy pnpm --filter mobile test`: «Test Suites: 39 passed, 39 total. Tests: 260 passed, 260 total».
- Maestro: not run: no simulator. Task 10 Step 5 stays open.

**3. Site.** `apps/site/src/components/phone/screens` has no Profilo, Preferenze, Categorie or Tag screen. The one
match of the grep (`Home.astro`) reads `cell.categories`, not an i18n key.

**4. Keys and exports without a reader.**

- No app reads these keys any more: `settings.manageTags`, `settings.budgets`, `categories.subtitle`,
  `timeZone.phoneIsIn`, `profile.cycleDay` (only `apps/web/e2e/profile.spec.ts` names it), `settings.categories`
  (only a test names the route `settings/categories`).
- Still read, so off the list: `settings.cycleValue` (`@saldo/i18n` `periodText`), `categories.lead`,
  `categories.archivedSection`, `categories.parent`, `categories.noParent`, `categories.moveTo`,
  `categories.monthlyBudget`, `categories.archiveBody`, `categories.emptyNote`, `tags.add` (the web pages),
  `categories.iconSearch` (`AppearanceSheet`), `tags.allDates` (the tag detail), `period.title`, `timeZone.subtitle`.
- Phone exports: `useCategoryUsage` (`src/db/hooks.ts`) has no reader. `useTagUsage` is still read by
  `app/(tabs)/transactions.tsx`. Core `tagUsage`, `rollUpCategoryUsage`, `categoryFormFrom`, `emptyCategoryForm`
  and `categoryMissingForSave` are still read (the web, the assistant, or `CategorySheet` for the default look).

**5. Tests and flows changed.** `adminService.test.ts`: the archive tests take `moveToId`; the old merge and delete
blocks became the undo blocks of Task 4; two tests added for the shared archive instant (one `archivedAt` on the
category and every child, the undo succeeds; a later «Ripristina» refuses the undo and writes nothing). Maestro
`settings`, `guide`, `categories`, `tags`: the rows moved into Preferenze and into the sheets (unrun).

**6. Deviations.**

- `CategorySheet` takes `categories`, `row` and `onArchived` (see Task 8 Step 1). The archive confirm lives in the
  sheet; the edit route owns the toast and the undo.
- The reorder arrows are a local `Pressable`: `HeaderIconButton` has no `testID` and no disabled state, and
  `src/components/**` is not in the allowlist. `@saldo/ui` has no `chevU`: the up arrow is `chevD` turned.
- The «Modifica» button of the tag detail has no `tag-edit` testID, for the same reason.
- «Riordina» shows when a sibling group has two rows or more, not when the card has two rows in all.
- The edit routes read the row once (`useState` for a category, a ref for a tag), so the sheet does not turn into
  `NotFoundScreen` while it leaves after an archive, a merge or a delete. An archived category id shows
  `NotFoundScreen`. The modal routes add `PrivacyOverlay` and wait with `LoadingScreen`, as the 3.5 routes do.
- Preferenze does not show `profile.cycleDay`: the `DayStepper` shows the day.
- The Maestro step of the reorder taps the arrow by its label: the id of a new category is random.
- `src/components/AppearanceSheet.tsx` still names `CategoryForm` in a comment (not this plan's file).

**7. Decisions to confirm.** D1–D21, A1–A16 and F1–F12 as written. To look at:

- F9: the count of the archive body is `row.uses` minus the live children's counts. An archived child with
  transactions still folds into `row.uses`, so the body can name more rows than the move takes. The toast reads
  the real count of the undo.
- F9: a category without transactions archives with no move, so its recurrence templates and budgets keep pointing
  at the archived category.
- F2: the Obiettivi count is the open goals (`useGoalViews().views`), as the Obiettivi page lists them above
  «Chiusi».
