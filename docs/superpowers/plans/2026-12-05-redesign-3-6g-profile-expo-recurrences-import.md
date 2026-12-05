# Redesign v2 — 3.6g Ricorrenti and CSV import on the phone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Ricorrenti and the CSV import of the phone to the redesign v2 (`docs/redesign.md` 3.6): the list with
the monthly average, one card for each cadence and «Finite»; the recurrence detail as the edit sheet with the scopes,
the next dates, the end and «Interrompi» with «Annulla» (D14); the import with the limits and the matching of
categories and accounts (D15). The site's Recurring screen follows.

**Architecture:** The list reads core `recurrenceListView`. The sheet calls core `planRecurrenceFormSave` through a
new `saveRecurrenceForm` in `src/db/recurrenceService.ts`. «Interrompi» returns the core `StopRecurrenceUndo`, and
`undoStopRecurrence` asks `canUndoStopRecurrence` before it writes. The materialiser uses core `pendingOccurrences`,
the rule the web server also calls (D2). The import wizard checks `checkImportLimits`, shows `importFileValues` with
`importMatchCandidates`, and plans with the user's `ImportValueMatches`. `writeImport` writes the planned
`accountId` and `categoryId`.

**Tech Stack:** Expo Router, React Native, drizzle SQLite, Jest, Maestro, Astro (the site), `@saldo/core`,
`@saldo/i18n`, `@saldo/ui`.

**Branch:** `redesign/3-6-profile`. Do not push.

**Order:** Run this plan after plans 3.6a and 3.6b are committed. Plans 3.6c, 3.6d, 3.6e (web) and 3.6f (phone
Profilo, Preferenze, Categorie, Tag) run at the same time in the same checkout. Keep to the paths below.

## Read first

- `AGENTS.md`, then this plan.
- Plan 3.6a, sections «Decisions», «Decisions made while writing this plan», «New core exports» and «Reused keys»:
  `docs/superpowers/plans/2026-12-05-redesign-3-6a-profile-core-strings.md`.
- Plan 3.6b, section «File ownership»: `docs/superpowers/plans/2026-12-05-redesign-3-6b-profile-web-frame.md`.
- Plan 3.6f, decision F1 (the route names that it registers for this plan):
  `docs/superpowers/plans/2026-12-05-redesign-3-6f-profile-expo-settings.md`.
- Plan 3.5c (the `SheetRoute` forms, the toasts with «Annulla»): `docs/superpowers/plans/2026-12-05-redesign-3-5c-forms-expo.md`.
- Spec 0.8a §04 (the screens that the site shows) and AGENTS.md on the site.
- The mockup, if you have it: `docs/design/redesign-v2/profilo.html` and `.src-profilo/{rec,imp}.js`.
- The memory notes on the simulator and Maestro before Task 8.

## Rules for this plan

- **Allowed paths.** Change only these paths. If a step needs another path, stop and report.
  - `apps/mobile/app/recurrences.tsx`, `apps/mobile/app/recurrence/**`, `apps/mobile/app/profile/import.tsx`
  - `apps/mobile/src/features/recurrences/**`, `apps/mobile/src/features/import/**`
  - `apps/mobile/src/features/transactions/RecurrenceSheet*`, `apps/mobile/src/features/transactions/recurrenceCopy.ts`
  - `apps/mobile/src/db/recurrenceService.ts`, `apps/mobile/src/db/recurrenceService.test.ts`
  - `apps/mobile/src/db/goalService.test.ts` (only its closed-goal recurrence test: it called `changeRecurrenceRule`,
    G9)
  - `apps/mobile/src/io/importService.ts`, `apps/mobile/src/io/importService.test.ts`
  - `apps/mobile/maestro/edit-recurring-following.yaml`
  - `apps/site/**` (the Recurring screen and its sample helper only)
  - this plan file (tick the boxes, fill «Report»)
- **Never change `apps/mobile/app/_layout.tsx`.** Plan 3.6f registers `recurrence/[id]` and `profile/import` as modal
  routes (F1). Keep these two route names. Until 3.6f lands, the two screens open as pushed screens: they work the
  same, with the sheet header on top.
- **Never change** the files of plan 3.6f (`app/profile.tsx`, `app/profile/{period,currency,language,theme,timezone,
  preferences}.tsx`, `app/{settings,category,tag}/**`, `src/features/{profile,categories,tags}/**`,
  `src/db/adminService.ts`, `src/db/repositories/{categories,tags}.ts`), `src/db/hooks.ts`,
  `src/navigation/**`, `src/components/**`, `app/(onboarding)/**`, `src/features/onboarding/**`, `packages/**` or
  `apps/web/**`.
- **Keep two contracts that other files read:** `runMaterialiser(db, repos, today, def): number` (read by
  `MaterialiserGate`, `SyncProvider`, `DevTools`, `profile.tsx`), and `writeImport(repos, plan, options?)` plus the
  `ImportWizard` props (read by onboarding). New arguments are optional.
- **Do not edit the locale files** (A11). If a key that this plan names is missing, stop and report.
- **Commits.** Commit with a pathspec only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
  <noreply@anthropic.com>" -- <paths>`. Before the first commit of a new file, run `git add <that exact path>`.
  Remove a file with `git rm <that exact path>`. Never use `git add -A`, `git add .`, `git commit -a`, `git stash`,
  `git reset`, `git checkout` or `git restore`. Do not push.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run each gate without the `rtk`
  filter: `rtk proxy pnpm lint`, `rtk proxy pnpm --filter mobile typecheck`, `rtk proxy pnpm --filter mobile test`,
  and for the site `fnm exec --using=22.23.3 rtk proxy pnpm --filter site build` (the site needs Node 22.22 or
  later). Run one test file with `rtk proxy pnpm --filter mobile test -- <path>`. If you do not have `rtk`, drop
  the `rtk proxy` prefix.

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

This plan applies D2, D3, D4, D14 and D15.

The decisions of plan 3.6a that shape this plan (also not confirmed): **A1** an undo compares the fields that it
writes back, not `updatedAt`; **A5** amount and name follow the scope; «Le prossime» splits the series at the next
date; cadence and end follow the rule change; the account, the category and the tags do not change in this form;
**A6** a series with no date after today is read-only; **A7** groups monthly, weekly, yearly, daily, then by
interval; «Finite» by end date, the last first; transfers show but count in no total; **A8** a value with the choice
`existing` resolves to that row only when it is live (a non-pocket account, a category of the same direction); `new`
makes a new row even when one has that name; **A9** the limits: 2 000 000 bytes, 20 000 data rows, 40 columns, 1 000
characters in a cell; **A11** later plans never edit the locale files.

**Lessons from the 3.3–3.5 reviews, as rules of this plan** (the table at the end says where each one is):

- Every write checks what it changes. An undo reads the stored rows and is refused when they changed.
- An undo never trusts a field that the caller chooses.
- A route param is lenient: a bad value is ignored, not an error.
- Hidden mode covers every money string of the new screens.
- Back labels name the real screen behind.
- Destructive actions go through a confirm and a toast with «Annulla».
- No money, grouping, ranking or matching rule in the app: each one is a core call.
- List the i18n keys that stop being read. Do not delete them: plan 3.6h does.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **G1 Back label of Ricorrenti.** The callers pass `back`: Profilo pushes `{ back: 'profile' }` (plan 3.6f), the
  Transazioni card pushes `{ back: 'transactions' }`. The screen shows «‹ Profilo» or «‹ Transazioni». Any other value
  gives the plain disc (lenient). The helper lives in `src/features/recurrences/`: `src/features/accounts/backTo.ts`
  is not this plan's file.
- **G2 The edit sheet keeps the existing `RecurrenceSheet`** for «Personalizzato…» and for «Fine» (the end chips, the
  date and the count). The sheet shows the four preset chips of core `RECURRENCE_PRESETS` and a row «Fine» with the
  current end. `RecurrenceSheet` and `recurrenceCopy.ts` do not change: the transaction form reads them.
- **G3 «Mai» in `RecurrenceSheet`** means «stop» here, as in the old detail: it opens the «Interrompi» confirm.
- **G4 «Le modifiche valgono per»** shows only when the amount or the name changed and the series has rows already
  recorded (date up to today). Otherwise the scope is «Le prossime» and nothing asks.
- **G5 «Ultime registrate»** lists the last three recorded rows. They are not buttons: a pushed screen over a modal
  sheet would open behind it.
- **G6 An ended series, and a contribution to a closed goal,** open the sheet read-only: the name as the title,
  `recurrence.endedNote`, and «Ultime registrate». Both header buttons close it.
- **G7 A save that core refuses** (`ended`, `closedGoal`, or a series that went away) closes the sheet: the list shows
  the state now. `invalid` shows `recurrence.missing_amount` and keeps the sheet open.
- **G8 The «Nome» label** reads `categories.name` («Nome»). There is no recurrence key for it.
- **G9 `changeRecurrenceRule` is removed** from `recurrenceService.ts`. Its two tests move to `saveRecurrenceForm`
  with the same expectations. `applyRecurrenceEdit` calls `runMaterialiser` for the new series, so every occurrence
  of the phone comes from `pendingOccurrences` (D2).
- **G10 The stop instant** is the caller's `nowIso`, taken before the writes. The repositories stamp the tombstones at
  the same instant or later, so `canUndoStopRecurrence` finds them.
- **G11 The import wizard** is shared with onboarding (`app/(onboarding)/import-file.tsx`, not this plan's file). The
  step header shows only when the caller passes `steps`. «Valori nel file» shows only when there is something to
  match (`importMatchCandidates` is not empty): onboarding has no rows yet, so it does not see it.
- **G12 `writeImport` with `matches`:** a row uses its planned `accountId` / `categoryId` when that row is still
  live. A name with the choice `new` is created even when a row has that name. Without `matches` (onboarding), a
  planned name is created only when it is still missing, as today.
- **G13 The site's Recurring screen** follows the mockup with the sample data: «Uscite fisse» and «Entrate fisse» in
  the summary, one card for each cadence with «{x} al mese in uscita», the next date in each row, and the creation
  hint. The sample has no ended series, so the site shows no «Finite».

---

## File structure

| Path | Change |
| --- | --- |
| `apps/mobile/src/db/recurrenceService.ts`, `recurrenceService.test.ts` | Modify: `runMaterialiser` on `pendingOccurrences`; `saveRecurrenceForm`; `stopRecurrence` returns the undo; `undoStopRecurrence`; remove `changeRecurrenceRule`. |
| `apps/mobile/src/features/recurrences/recurrenceViews.ts` | Modify: keep the title helper, remove `byNext`. |
| `apps/mobile/src/features/recurrences/backLabel.ts` | Create (G1). |
| `apps/mobile/src/features/recurrences/RecurrencesCard.tsx` | Modify: `back: 'transactions'`. |
| `apps/mobile/app/recurrences.tsx` | Modify: the list of the mockup. |
| `apps/mobile/src/features/recurrences/RecurrenceEditSheet.tsx` | Create. |
| `apps/mobile/app/recurrence/[id].tsx` | Modify: the edit sheet (D14). |
| `apps/mobile/src/io/importService.ts`, `importService.test.ts` | Modify: planned ids, `matches` (G12). |
| `apps/mobile/src/features/import/ImportWizard.tsx` | Modify: limits, steps, file row, «Valori nel file». |
| `apps/mobile/src/features/import/ImportValueMatches.tsx` | Create. |
| `apps/mobile/app/profile/import.tsx` | Modify: the import sheet and its result. |
| `apps/mobile/maestro/edit-recurring-following.yaml` | Modify. |
| `apps/site/src/lib/sample.ts`, `apps/site/src/components/phone/screens/Recurring.astro` | Modify (G13). |

---

### Task 1: The recurrence services

**Files:**
- Modify: `apps/mobile/src/db/recurrenceService.ts`
- Modify: `apps/mobile/src/db/recurrenceService.test.ts`

- [x] **Step 1: Write the failing tests**

In `recurrenceService.test.ts`, change the import:

```ts
import type { PeriodDef, RecurrenceFormValues, Transaction } from '@saldo/core';
import {
  applyRecurrenceEdit,
  type RecurrenceEditValues,
  runMaterialiser,
  saveRecurrenceForm,
  startRecurrence,
  stopRecurrence,
  undoStopRecurrence,
} from './recurrenceService';
```

Add `const NOW = '2026-04-18T09:00:00.000Z';` and use it in `setup()` (`createRepositories(db, () => NOW)`). In the
two `stopRecurrence` tests, pass `NOW` as the fifth argument. Replace `describe('changeRecurrenceRule')` with:

```ts
function rentSeries() {
  const { db, repos } = setup();
  const recurrence = repos.recurrences.create({
    id: 'rec-rent',
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-02-27',
    endDate: null,
    template: TEMPLATE,
  });
  runMaterialiser(db, repos, TODAY, CYCLE_DEF);
  return { db, repos, recurrence };
}

const SAME: RecurrenceFormValues = {
  amount: 78000,
  description: 'Affitto',
  rule: MONTHLY_RULE,
  scope: 'following',
};

function descriptions(repos: ReturnType<typeof createRepositories>): string[] {
  return [...repos.transactions.list()]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((tx) => `${tx.date} ${tx.description}`);
}

describe('saveRecurrenceForm (redesign 3.6, D3, A5)', () => {
  const save = (
    db: ReturnType<typeof setup>['db'],
    repos: ReturnType<typeof createRepositories>,
    values: RecurrenceFormValues,
  ) =>
    saveRecurrenceForm(db, repos, { recurrenceId: 'rec-rent', values, today: TODAY, def: CYCLE_DEF });

  it('writes nothing when nothing changed', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, SAME);
    expect(result).toMatchObject({ ok: true, changed: false });
    expect(repos.recurrences.list()).toHaveLength(1);
  });

  it('«Le prossime» splits the series at the next date and keeps the rows already recorded', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, { ...SAME, description: 'Affitto nuovo' });
    if (!result.ok || result.carriedOn === null) throw new Error('expected a new series');
    expect(result.carriedOn.id).not.toBe('rec-rent');
    expect(result.carriedOn.startDate).toBe('2026-04-27');
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBe(TODAY);
    expect(descriptions(repos)).toEqual([
      '2026-02-27 Affitto',
      '2026-03-27 Affitto',
      '2026-04-27 Affitto nuovo',
    ]);
  });

  it('«Anche quelle già registrate» rewrites every row of the same series', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, {
      ...SAME,
      amount: 80000,
      description: 'Affitto nuovo',
      scope: 'all',
    });
    expect(result).toMatchObject({ ok: true, changed: true });
    expect(repos.recurrences.list().map((row) => row.id)).toEqual(['rec-rent']);
    expect(repos.recurrences.byId('rec-rent')?.template.amount).toBe(80000);
    expect(repos.transactions.list().every((tx) => tx.amount === 80000)).toBe(true);
    expect(descriptions(repos)).toEqual([
      '2026-02-27 Affitto nuovo',
      '2026-03-27 Affitto nuovo',
      '2026-04-27 Affitto nuovo',
    ]);
  });

  it('a new end keeps the same series and removes the rows after it', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, {
      ...SAME,
      rule: { frequency: 'monthly', interval: 1, endDate: '2026-03-31' },
    });
    if (!result.ok) throw new Error('expected ok');
    expect(result.carriedOn?.id).toBe('rec-rent');
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27']);
  });

  it('a new cadence closes the series today and starts a new one after today', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, {
      ...SAME,
      rule: { frequency: 'weekly', interval: 1, endDate: null },
    });
    if (!result.ok || result.carriedOn === null) throw new Error('expected a new series');
    expect(result.carriedOn.frequency).toBe('weekly');
    // 2026-02-27 is a Friday; the first Friday after 2026-04-18 is 2026-04-24.
    expect(result.carriedOn.startDate).toBe('2026-04-24');
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBe(TODAY);
    expect(dates(repos)).toEqual([
      '2026-02-27',
      '2026-03-27',
      '2026-04-24',
      '2026-05-01',
      '2026-05-08',
      '2026-05-15',
      '2026-05-22',
    ]);
  });

  it('refuses an amount of zero and an ended series (A6)', () => {
    const { db, repos } = rentSeries();
    expect(save(db, repos, { ...SAME, amount: 0 })).toEqual({ ok: false, reason: 'invalid' });
    repos.recurrences.update('rec-rent', { endDate: '2026-03-31' });
    expect(save(db, repos, { ...SAME, description: 'Altro' })).toEqual({
      ok: false,
      reason: 'ended',
    });
  });

  it('answers notFound for a series that went away', () => {
    const { db, repos } = rentSeries();
    repos.recurrences.remove('rec-rent');
    expect(save(db, repos, SAME)).toEqual({ ok: false, reason: 'notFound' });
  });
});

describe('undoStopRecurrence (redesign 3.6, D4)', () => {
  const LATER_MS = Date.parse(NOW) + 60_000;

  it('brings back the end and the upcoming rows', () => {
    const { db, repos, recurrence } = rentSeries();
    const undo = stopRecurrence(db, repos, recurrence, TODAY, NOW);
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27']);
    expect(undoStopRecurrence(db, repos, undo, LATER_MS)).toBe(true);
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBeNull();
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27', '2026-04-27']);
  });

  it('brings back a series that the stop deleted', () => {
    const { db, repos } = setup();
    const recurrence = repos.recurrences.create({
      id: 'rec-future',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-05-01',
      endDate: null,
      template: TEMPLATE,
    });
    runMaterialiser(db, repos, TODAY, CYCLE_DEF);
    const undo = stopRecurrence(db, repos, recurrence, TODAY, NOW);
    expect(undo.deleted).toBe(true);
    expect(undoStopRecurrence(db, repos, undo, LATER_MS)).toBe(true);
    expect(repos.recurrences.byId('rec-future')?.deletedAt).toBeNull();
    expect(dates(repos)).toEqual(['2026-05-01']);
  });

  it('is refused after the window, and after a new end', () => {
    const { db, repos, recurrence } = rentSeries();
    const undo = stopRecurrence(db, repos, recurrence, TODAY, NOW);
    expect(undoStopRecurrence(db, repos, undo, Date.parse(NOW) + 11 * 60_000)).toBe(false);
    repos.recurrences.update('rec-rent', { endDate: '2026-04-10' });
    expect(undoStopRecurrence(db, repos, undo, LATER_MS)).toBe(false);
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27']);
  });
});
```

Keep the `runMaterialiser`, `startRecurrence` and `applyRecurrenceEdit` tests as they are: the new materialiser must
give the same rows.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter mobile test -- src/db/recurrenceService.test.ts`
Expected: FAIL: `saveRecurrenceForm` and `undoStopRecurrence` are not exported.

- [x] **Step 3: Write the services**

In `apps/mobile/src/db/recurrenceService.ts`:

1. Replace the imports:

```ts
import {
  canUndoStopRecurrence,
  type LocalDate,
  newId,
  occurrenceId,
  type PeriodDef,
  pendingOccurrences,
  planRecurrenceEdit,
  planRecurrenceFormSave,
  planStopRecurrence,
  type Recurrence,
  type RecurrenceChangePlan,
  type RecurrenceEditScope,
  type RecurrenceFormValues,
  type RecurrenceRule,
  type StopRecurrenceUndo,
  stopRecurrenceUndo,
  type Transaction,
} from '@saldo/core';
import { isNotNull } from 'drizzle-orm';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';
import { transactions } from './schema';

function present<T>(row: T | null): row is T {
  return row !== null;
}
```

2. Replace `existingOccurrenceIds` and `runMaterialiser` with:

```ts
/**
 * Runs the materialiser for every live recurrence (§5.9): on app start, on foreground, after a sync pull and after
 * any recurrence write. Core `pendingOccurrences` decides what must exist: the web server calls the same rule, so
 * the two apps never make two rows for one date (D2). The ids hold tombstones too, so a deleted occurrence does not
 * come back. Returns how many occurrences it created.
 */
export function runMaterialiser(
  db: RepositoryDatabase,
  repos: Repositories,
  today: LocalDate,
  def: PeriodDef,
): number {
  const existingIds = new Set(
    db
      .select({ id: transactions.id })
      .from(transactions)
      .where(isNotNull(transactions.recurrenceId))
      .all()
      .map((row) => row.id),
  );
  const pending = pendingOccurrences({
    recurrences: repos.recurrences.list(),
    existingIds,
    def,
    today,
  });
  for (const occurrence of pending) repos.transactions.create(occurrence);
  return pending.length;
}
```

3. In `applyRecurrenceEdit`, replace the materialise loop of the new series (`materializeOccurrences(created, new
   Set(), horizonEnd)`) with `runMaterialiser(db, repos, today, def);` after `repos.recurrences.create(...)` (G9).
   Keep the variable `created` only if a line still reads it.

4. Replace `stopRecurrence` and `changeRecurrenceRule` with:

```ts
/**
 * «Interrompi» (§5.9, redesign 3.6): applies `planStopRecurrence` in one transaction and returns the undo token
 * (D4). `nowIso` is taken before the writes, so every tombstone carries it or a later instant (G10).
 */
export function stopRecurrence(
  db: RepositoryDatabase,
  repos: Repositories,
  recurrence: Recurrence,
  today: LocalDate,
  nowIso: string,
): StopRecurrenceUndo {
  return db.transaction(() => {
    const plan = planStopRecurrence(recurrence, occurrencesOf(repos, recurrence.id), today);
    for (const id of plan.tombstoneOccurrenceIds) repos.transactions.remove(id);
    if (plan.deleteRecurrence) repos.recurrences.remove(recurrence.id);
    else if (plan.endDate !== null) {
      repos.recurrences.update(recurrence.id, { endDate: plan.endDate });
    }
    return stopRecurrenceUndo({ recurrence, plan, stoppedAt: nowIso });
  });
}

/**
 * «Annulla» after «Interrompi» (D4). Reads the series and the removed rows, asks core `canUndoStopRecurrence`, then
 * writes back only what the token holds. Returns false when refused.
 */
export function undoStopRecurrence(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: StopRecurrenceUndo,
  nowMs: number,
): boolean {
  return db.transaction(() => {
    const state = {
      recurrence: repos.recurrences.byId(undo.recurrenceId),
      occurrences: undo.tombstonedOccurrenceIds
        .map((id) => repos.transactions.byId(id))
        .filter(present),
    };
    if (!canUndoStopRecurrence(undo, state, nowMs)) return false;
    if (undo.deleted) repos.recurrences.restore(undo.recurrenceId);
    else repos.recurrences.update(undo.recurrenceId, { endDate: undo.endDateBefore });
    for (const id of undo.tombstonedOccurrenceIds) repos.transactions.restore(id);
    return true;
  });
}

/** Writes a core change plan. Returns the series that carries on, or null when none does. */
function applyChangePlan(
  repos: Repositories,
  recurrence: Recurrence,
  plan: RecurrenceChangePlan,
): Recurrence | null {
  const { amount, description } = plan.current.template;
  for (const id of plan.updateOccurrenceIds) {
    repos.transactions.update(id, { amount, description });
  }
  for (const id of plan.tombstoneOccurrenceIds) repos.transactions.remove(id);
  if (plan.current.delete) repos.recurrences.remove(recurrence.id);
  else {
    repos.recurrences.update(recurrence.id, {
      endDate: plan.current.endDate,
      template: plan.current.template,
    });
  }
  if (plan.create !== null) return repos.recurrences.create(plan.create);
  return plan.current.delete ? null : repos.recurrences.byId(recurrence.id);
}

export type RecurrenceSaveResult =
  | { ok: true; changed: boolean; carriedOn: Recurrence | null }
  | { ok: false; reason: 'notFound' | 'closedGoal' | 'ended' | 'invalid' };

/**
 * «Salva» of «Modifica ricorrenza» (redesign 3.6, D3, A5): core `planRecurrenceFormSave` on the stored rows, in one
 * transaction, then the materialiser. `carriedOn` is the series that goes on: the same one, a new one after a
 * split, or null when the new rule never fires again.
 */
export function saveRecurrenceForm(
  db: RepositoryDatabase,
  repos: Repositories,
  input: { recurrenceId: string; values: RecurrenceFormValues; today: LocalDate; def: PeriodDef },
): RecurrenceSaveResult {
  return db.transaction(() => {
    const recurrence = repos.recurrences.byId(input.recurrenceId);
    if (recurrence === null || recurrence.deletedAt !== null) {
      return { ok: false, reason: 'notFound' };
    }
    const result = planRecurrenceFormSave({
      recurrence,
      occurrences: occurrencesOf(repos, recurrence.id),
      accounts: repos.accounts.list(),
      today: input.today,
      newId: newId(),
      values: input.values,
    });
    if (!result.ok) return result;
    if (!result.plan.changed) return { ok: true, changed: false, carriedOn: recurrence };
    const carriedOn = applyChangePlan(repos, recurrence, result.plan);
    runMaterialiser(db, repos, input.today, input.def);
    return { ok: true, changed: true, carriedOn };
  });
}
```

`repos.accounts.list()` must include the archived accounts: core `touchesClosedGoal` looks for archived pockets.
Check it. If it leaves them out, read them the way `app/recurrence/[id].tsx` reads `useAccounts()` today, and say so
in the report.

5. Remove the imports that no line reads any more (`materializeOccurrences`, `nextOccurrence`,
   `recurrenceHorizonEnd`, `touchesClosedGoal`, `eq`), and keep `occurrenceId` for `startRecurrence`.

- [x] **Step 4: Fix the callers**

`app/recurrence/[id].tsx` calls `stopRecurrence` and `changeRecurrenceRule`. Task 4 rewrites it. For now, make it
compile with the smallest change: pass `new Date().toISOString()` to `stopRecurrence`, and replace the
`changeRecurrenceRule` call with `saveRecurrenceForm`, with the template's amount and description and
`scope: 'following'`.

`src/db/goalService.test.ts` («a closed goal's recurrence») calls `changeRecurrenceRule` and expects a throw. Call
`saveRecurrenceForm` with the template's values and expect `{ ok: false, reason: 'closedGoal' }`.

- [x] **Step 5: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter mobile test -- src/db/recurrenceService.test.ts`
Expected: PASS, the old `runMaterialiser`, `startRecurrence` and `applyRecurrenceEdit` tests included.

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(mobile): recurrence form save, stop with undo, materialiser on pendingOccurrences" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/db/recurrenceService.ts apps/mobile/src/db/recurrenceService.test.ts apps/mobile/src/db/goalService.test.ts "apps/mobile/app/recurrence/[id].tsx"
```

---

### Task 2: The import write with the matches

**Files:**
- Modify: `apps/mobile/src/io/importService.ts`
- Modify: `apps/mobile/src/io/importService.test.ts`

- [x] **Step 1: Write the failing tests**

In `importService.test.ts`, import `normalizeText`, `type ImportMatchTarget` and `type ImportValueMatches` from
`@saldo/core`. Give `plan()` an
optional second argument and pass it to `planImport` as `matches`:

```ts
function plan(repos: Repositories, matches?: ImportValueMatches) {
  const { rows } = parseCsv(FIXTURE);
  const headers = rows[0] ?? [];
  return planImport(rows.slice(1), mappingFor(headers, 'spendee'), {
    currency: 'EUR',
    accounts: repos.accounts.list(),
    categories: repos.categories.list(),
    tags: repos.tags.list(),
    existingFingerprints: existingFingerprints(repos),
    matches,
  });
}

function account(repos: Repositories, name: string) {
  return repos.accounts.create({
    name,
    type: 'checking',
    institution: null,
    openingBalance: 0,
    includeInSpendable: true,
    colorIndex: 0,
    icon: 'landmark',
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
    archivedAt: null,
    sortOrder: 0,
  });
}

const noMatches = (): ImportValueMatches => ({
  accounts: new Map(),
  categories: { expense: new Map(), income: new Map() },
});
```

Add to `describe('applyImport')`:

```ts
  it('writes the planned account and category of a value matched to an existing row (D15)', () => {
    const { db, repos } = setup();
    const checking = account(repos, 'Conto corrente');
    const travel = repos.categories.create({
      name: 'Viaggi',
      direction: 'expense',
      parentId: null,
      colorIndex: 2,
      icon: 'plane',
      archivedAt: null,
      sortOrder: 0,
    });
    const matches = noMatches();
    matches.accounts = new Map<string, ImportMatchTarget>([
      [normalizeText('My Money'), { kind: 'existing', id: checking.id }],
    ]);
    matches.categories.expense = new Map<string, ImportMatchTarget>([
      [normalizeText('Travel'), { kind: 'existing', id: travel.id }],
    ]);
    applyImport(db, repos, plan(repos, matches), { matches });

    expect(repos.accounts.list()).toHaveLength(1);
    const aperitivo = repos.transactions.list().find((tx) => tx.description === 'aperitivo');
    expect(aperitivo?.accountId).toBe(checking.id);
    expect(aperitivo?.categoryId).toBe(travel.id);
    expect(repos.categories.list().some((row) => row.name === 'Travel')).toBe(false);
  });

  it('creates a new account for «Crea nuovo» even when one has the name (A8)', () => {
    const { db, repos } = setup();
    const existing = account(repos, 'My Money');
    const matches = noMatches();
    matches.accounts = new Map<string, ImportMatchTarget>([[normalizeText('My Money'), { kind: 'new' }]]);
    applyImport(db, repos, plan(repos, matches), { matches });

    const named = repos.accounts.list().filter((row) => row.name === 'My Money');
    expect(named).toHaveLength(2);
    const created = named.find((row) => row.id !== existing.id);
    expect(repos.transactions.list().every((tx) => tx.accountId === created?.id)).toBe(true);
  });
```

The two tests «reuses an account that already exists under another casing» and «creates a name the plan listed
only if it is still missing when it writes» stay: without `matches`, the old rules hold (G12).

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter mobile test -- src/io/importService.test.ts`
Expected: FAIL: the new account test finds one «My Money»; the option `matches` does not exist.

- [x] **Step 3: Write the import**

In `apps/mobile/src/io/importService.ts`:

1. Import `type ImportedKind`, `type ImportMatchTarget` and `type ImportValueMatches` from `@saldo/core`.
2. Add to `ImportWriteOptions`:

```ts
  /**
   * The choices of «Valori nel file» (D15) that the plan was made with. A name with the choice `new` is created even
   * when a row already has it (A8). Absent (onboarding): a planned name is created only when it is still missing.
   */
  matches?: ImportValueMatches;
```

3. In `writeImport`, keep the existing maps of names. Create the new names into separate maps, so a forced new row
   does not replace the existing one with the same name:

```ts
  const forcedNew = (map: ReadonlyMap<string, ImportMatchTarget> | undefined, name: string) =>
    map?.get(normalizeText(name))?.kind === 'new';

  const createdAccounts = new Map<string, string>();
  for (const name of plan.newAccounts) {
    const key = normalizeText(name);
    if (!forcedNew(options.matches?.accounts, name) && accounts.has(key)) continue;
    const created = repos.accounts.create({
      name,
      type: 'checking',
      institution: null,
      openingBalance: options.openingBalances?.get(name) ?? 0,
      includeInSpendable: true,
      colorIndex: 0,
      icon: 'landmark',
      creditCloseDay: null,
      creditChargeDay: null,
      creditPaymentAccountId: null,
      archivedAt: null,
      sortOrder: accounts.size + createdAccounts.size,
    });
    createdAccounts.set(key, created.id);
  }

  const createdCategories = new Map<string, string>();
  const categoryKey = (direction: ImportedKind, name: string) =>
    `${direction}:${normalizeText(name)}`;
  for (const { name, direction } of plan.newCategories) {
    const key = categoryKey(direction, name);
    if (!forcedNew(options.matches?.categories[direction], name) && categories.has(key)) continue;
    const created = repos.categories.create({
      name,
      direction,
      parentId: null,
      colorIndex: IMPORTED_CATEGORY_COLOR,
      icon: IMPORTED_CATEGORY_ICON,
      archivedAt: null,
      sortOrder: categories.size + createdCategories.size,
    });
    createdCategories.set(key, created.id);
  }
```

4. In the loop over `plan.transactions`, resolve the ids in this order: the planned id when that row is still live,
   then a row that this import created, then an existing row by name:

```ts
    const liveAccount =
      planned.accountId === null ? null : repos.accounts.byId(planned.accountId);
    const accountId =
      liveAccount !== null && liveAccount.deletedAt === null
        ? liveAccount.id
        : (createdAccounts.get(normalizeText(planned.accountName)) ??
          accounts.get(normalizeText(planned.accountName)));
    if (accountId === undefined) continue;
    const liveCategory =
      planned.categoryId === null ? null : repos.categories.byId(planned.categoryId);
    const key = categoryKey(planned.kind, planned.categoryName);
    const categoryId =
      liveCategory !== null && liveCategory.deletedAt === null
        ? liveCategory.id
        : (createdCategories.get(key) ?? categories.get(key));
    if (categoryId === undefined) continue;
```

Keep the comments that explain why a missing id skips the row. Update the doc comment of `writeImport`: it names the
planned ids and `matches`.

`repos.accounts.byId` and `repos.categories.byId` read a row by id. If `accounts.byId` does not exist, stop and
report.

- [x] **Step 4: Run the tests, typecheck and commit**

Run: `rtk proxy pnpm --filter mobile test -- src/io/importService.test.ts`
Expected: PASS.

Run: `rtk proxy pnpm --filter mobile test -- src/features/onboarding`
Expected: PASS (onboarding calls `writeImport` without `matches`).

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

```bash
git commit -m "feat(mobile): the import writes the matched accounts and categories" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/io/importService.ts apps/mobile/src/io/importService.test.ts
```

---

### Task 3: Ricorrenti, the list

**Files:**
- Create: `apps/mobile/src/features/recurrences/backLabel.ts`
- Modify: `apps/mobile/src/features/recurrences/recurrenceViews.ts`
- Modify: `apps/mobile/src/features/recurrences/RecurrencesCard.tsx`
- Modify: `apps/mobile/app/recurrences.tsx`

No unit test: the grouping, the totals and the order are core `recurrenceListView` (3.6a tests them). Task 8 covers
the screen with Maestro.

- [x] **Step 1: The back label (G1)**

Create `apps/mobile/src/features/recurrences/backLabel.ts`:

```ts
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

/** The screens that open Ricorrenti and say so with the `back` param (redesign 3.6, G1). */
export type RecurrencesBack = 'profile' | 'transactions';

export function recurrencesBack(screen: RecurrencesBack): { back: RecurrencesBack } {
  return { back: screen };
}

/** «‹ Profilo» or «‹ Transazioni»; the plain disc for any other way in (lenient). */
export function useRecurrencesBackLabel(): string | undefined {
  const { t } = useTranslation();
  const { back } = useLocalSearchParams<{ back?: string }>();
  if (back === 'profile') return t('profile.title');
  if (back === 'transactions') return t('tabs.transactions');
  return undefined;
}
```

Plan 3.6f pushes `{ pathname: '/recurrences', params: { back: 'profile' } }` from Profilo. In
`RecurrencesCard.tsx`, push `{ pathname: '/recurrences', params: recurrencesBack('transactions') }`.

- [x] **Step 2: The title helper**

In `recurrenceViews.ts`, keep only a title helper and remove `RecurrenceView`, `recurrenceViews` and `byNext` once
no file reads them (`RecurrencesCard` and the list read the title):

```ts
import type { Recurrence } from '@saldo/core';

/** The description, or the category's name when there is none, as a transaction row does. */
export function recurrenceTitle(
  recurrence: Recurrence,
  categoryName: (id: string | null) => string,
  transferLabel: string,
): string {
  const { template } = recurrence;
  if (template.description.length > 0) return template.description;
  return template.kind === 'transfer' ? transferLabel : categoryName(template.categoryId);
}
```

`RecurrencesCard` picks the next live series for its subtitle. Make it read `recurrenceListView(recurrences, today)`:
the first row of the group with the soonest `next` gives the name and the date, and `activeCount` gives the count.
If the card reads a rule that core does not have, keep its current code and say so in the report.

- [x] **Step 3: The list screen**

Rewrite `app/recurrences.tsx` on `const view = useMemo(() => recurrenceListView(recurrences, today), [...])`:

- Header: `BackButton` with `label={useRecurrencesBackLabel()}`, then the `display` title `recurrence.title`.
- Loading: the `SkeletonList` after `useDelayed`, as today. Empty (`view.activeCount === 0` and
  `view.ended.length === 0`): the existing `EmptyState`.
- The summary `Card`: a line with `recurrence.monthlyAverage` and `recurrence.count` (`count` = `activeCount`). Then
  two lines, each a label and an `AmountText` (not `plain`: hidden mode): `recurrence.fixedExpenses` with
  `-view.summary.expense`, and `recurrence.fixedIncome` with `view.summary.income` (`signDisplay="always"`,
  `color="positive"`), only when it is above 0. When `sharePercent !== null`: a `ProgressBar` with
  `ratio={view.summary.sharePercent / 100}` and `hideable`, and the caption `recurrence.shareOfIncome`
  (`percent`).
- One `Card` for each group of `view.groups`, in core order (A7). Its header: the cadence
  (`t('recurrence.every_<frequency>', { count: interval })`) and, when `expensePerMonth > 0`, the meta
  `recurrence.groupMeta` with `amount` = `useHiddenMoney().format(expensePerMonth, currency, locale)`.
- A row: `ListRow` with the category's `IconBox` and `badge="repeat"` (the swap icon for a transfer, as today), the
  title (`recurrenceTitle`), the subtitle `recurrence.next` (`date` = `formatDayMonth(next, locale)`) and the account
  name joined with « · », chevron, testID `recurrence-<id>`. The trailing edge: the signed amount as an `AmountText`
  (not `plain`), and under it, for a cadence other than one month, the caption `recurrence.perMonth` with the hidden
  formatter. A tap pushes `{ pathname: '/recurrence/[id]', params: { id } }`.
- «Finite», when `view.ended` is not empty: a pressable header with `recurrence.endedSection` and the count
  (testID `recurrences-ended-toggle`), closed by default. Open, it shows the ended rows with the subtitle
  `recurrence.ended` (`date` = the end date) and the amount in `textMuted`.
- Under everything, the caption `recurrence.createHint`.

Every amount and every money string uses hidden mode (the old rows used `plain`: remove it).

- [x] **Step 4: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

Run: `rtk proxy pnpm --filter mobile test`
Expected: every suite passes.

```bash
git add apps/mobile/src/features/recurrences/backLabel.ts
git commit -m "feat(mobile): Ricorrenti on recurrenceListView" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/app/recurrences.tsx apps/mobile/src/features/recurrences
```

---

### Task 4: The recurrence edit sheet (D14)

**Files:**
- Create: `apps/mobile/src/features/recurrences/RecurrenceEditSheet.tsx`
- Modify: `apps/mobile/app/recurrence/[id].tsx`

No unit test: the rules are core calls and the writes are the services of Task 1. Task 8 covers the sheet with
Maestro.

- [x] **Step 1: The route**

Rewrite `app/recurrence/[id].tsx`. Read `id` leniently. Read `useRecurrenceQuery(id ?? '')`. While it loads, show the
`DetailSkeleton` after `useDelayed`, as today. A missing series shows `NotFoundScreen`. Else render
`<RecurrenceEditSheet recurrence={recurrence} />`.

The pushes from `app/transaction/[id].tsx` and `TransactionForm.tsx` keep the route name: they open the sheet now
(F1 of plan 3.6f). Do not change those files.

- [x] **Step 2: `RecurrenceEditSheet`, the read-only case (G6)**

`const ended = nextOccurrence(recurrence, today) === null || touchesClosedGoal(recurrence.template, accounts);`

When `ended`: `SheetRoute` with `title` = the series title (`recurrenceTitle`), `cancelLabel` `common.close`,
`submitLabel` `common.done`, both `router.back()`. The body: the preview row (Step 3, item 1), the note
`recurrence.endedNote`, and «Ultime registrate» (Step 3, item 8).

- [x] **Step 3: `RecurrenceEditSheet`, the form**

State: `amountBuffer` (from `minorToAmountBuffer(template.amount, minorDigits)`), `description`, `rule`
(`{ frequency, interval, endDate }` of the series), `scope` (`'following'`), `ruleOpen`, `stopOpen`, `error`.

`SheetRoute`: `title` `recurrence.editTitle`; `cancelLabel` `common.cancel` (`router.back()`); `submitLabel`
`common.save`; `submitTestID` `recurrence-save`; `submitDisabled` while nothing changed or the amount is 0 or less.

Fields, top to bottom:

1. The preview: the category's `IconBox` with `badge="repeat"`, the title, and `«{categoria} · {conto}»` (or
   `«{da} → {a}»` for a transfer), as the old detail built `where`.
2. «Importo» (`txForm.amount`): an `AmountInput` (`doneLabel` `common.done`, testID `recurrence-amount`). The
   typed value stays visible in hidden mode, as the other phone forms do (3.5c). While the amount is 0, the caption
   `recurrence.missing_amount`.
3. «Nome» (`categories.name`, G8): a `TextField`, placeholder = the title, testID `recurrence-name`.
4. «Si ripete» (`recurrence.repeats`): one `Chip` for each of `RECURRENCE_PRESETS`, labels `monthly` →
   `recurrence.everyMonth`, `bimonthly` → `recurrence.everyTwoMonths`, `weekly` → `recurrence.everyWeek`,
   `yearly` → `recurrence.everyYear`; testIDs `recurrence-preset-<key>`. The chip of
   `recurrencePresetOf(rule)` is active. A tap sets `{ ...rule, ...recurrencePresetCadence(key) }`. A fifth chip
   «Personalizzato…» (`recurrence.customMore`, testID `recurrence-preset-custom`, active when the preset is
   `custom`) opens `RecurrenceSheet` (G2). Under the chips, the caption `recurrence.nextDates` with
   `dates` = `nextOccurrences({ ...rule, startDate: recurrence.startDate }, today, 3)` formatted with
   `formatDayMonth` and joined with «, ». Core anchors a new cadence on the old start date, so these are the dates
   that the save makes.
5. «Fine» (`recurrence.end`): a `ListRow` with the subtitle `recurrence.noEnd` or `recurrence.untilDate` (`date`),
   chevron, testID `recurrence-end`. A tap opens `RecurrenceSheet` (G2).
6. `RecurrenceSheet` (one instance): `visible={ruleOpen}`, `value={rule}`, `startDate={recurrence.startDate}`,
   `today`, `onChange`: a rule sets `rule`; `null` («Mai», G3) closes the sheet and opens the stop confirm.
   `anchorFor`: copy it from the old detail. `onClose` closes it.
7. «Le modifiche valgono per» (`recurrence.scopeLabel`), only when G4 holds: `ChoiceTiles` with
   `following` (`recurrence.scopeFollowing`, note `recurrence.scopeFollowingNote` with `date` = the next date of the
   series, testID `recurrence-scope-following`) and `all` (`recurrence.scopeAll`, note `recurrence.scopeAllNote`,
   testID `recurrence-scope-all`).
8. «Ultime registrate» (`recurrence.recent`): the last three rows of `useOccurrences(recurrence.id)` with a date up
   to today (the hook gives the newest first). Each is a `ListRow` with the date and an `AmountText` (not `plain`).
   Not buttons (G5). Hide the section when there is no row.
9. A `SecondaryButton` «Smetti di ripetere» (`recurrence.stop`, testID `recurrence-stop`). It opens the confirm.

Save:

```ts
const amount = amountBufferToMinor(amountBuffer, minorDigits);
const result = saveRecurrenceForm(db, repos, {
  recurrenceId: recurrence.id,
  values: { amount, description, rule, scope },
  today,
  def,
});
if (!result.ok && result.reason === 'invalid') {
  setError(t('recurrence.missing_amount'));
  return;
}
router.back();
if (result.ok && result.changed) toast.show(t('recurrence.updatedToast'));
```

(G7: the other refusals close the sheet.)

- [x] **Step 4: «Interrompi» with «Annulla» (D4)**

A `ConfirmDialog`: `title` `recurrence.stopTitle` (`name` = the title), `body` `recurrence.stopBody` (`count` = the
upcoming rows) or `recurrence.stopBodyNone`, `confirmLabel` `recurrence.stopShort`, `cancelLabel` `common.cancel`,
`confirmTestID` `recurrence-stop-confirm`. On confirm:

```ts
const undo = stopRecurrence(db, repos, recurrence, today, new Date().toISOString());
setStopOpen(false);
router.back();
toast.show(t('recurrence.stopped'), {
  label: t('common.undo'),
  onPress: () => {
    if (!undoStopRecurrence(db, repos, undo, Date.now())) toast.show(t('common.undoFailed'));
  },
});
```

- [x] **Step 5: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

Run: `rtk proxy pnpm --filter mobile test`
Expected: every suite passes. `RecurrenceSheet.test.tsx` passes unchanged.

```bash
git add apps/mobile/src/features/recurrences/RecurrenceEditSheet.tsx
git commit -m "feat(mobile): the recurrence edit sheet with scopes and stop with undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/mobile/app/recurrence/[id].tsx" apps/mobile/src/features/recurrences
```

---

### Task 5: The import wizard

**Files:**
- Create: `apps/mobile/src/features/import/ImportValueMatches.tsx`
- Modify: `apps/mobile/src/features/import/ImportWizard.tsx`

No unit test: the limits, the values, the candidates and the plan are core calls (3.6a tests them). Task 2 tests the
write. The Maestro flows do not drive the document picker.

- [x] **Step 1: The limits (A9)**

In `pick`, before the file is read: when `asset.size` is known and above `IMPORT_LIMITS.bytes`, set the error
`csvImport.limit_bytes` and stop. After `parseCsv`, call `checkImportLimits(parsed, size)` with
`size = asset.size ?? text.length`. When it returns a limit, set the error `csvImport.limit_<limit>` and stop. The
error shows where the wizard shows `csvImport.empty` today.

- [x] **Step 2: The step header (G11)**

Add an optional prop `steps?: boolean` (default false). When true, show over each step a row of three labels:
`csvImport.stepFile`, `csvImport.columns`, `csvImport.preview`. The current one is `text`, the others are
`textMuted`, and a done step has a `check` icon.

- [x] **Step 3: The file row**

On the «map» step, over the columns, a `Card` with the file name and rows (`csvImport.fileMeta`, `name`, `count` =
data rows), the format line `csvImport.recognised_<preset>` (`spendee`, `saldo`, `generic`), and a `SmallButton`
«Cambia file» (`csvImport.changeFile`) that calls `pick` again. The fields `date` and `amount` show the aside
`csvImport.required` (the `aside` of `FormField`, or a muted caption).

- [x] **Step 4: «Valori nel file» (D15)**

Create `ImportValueMatches.tsx`:

```ts
export interface ImportValueMatchesProps {
  values: ImportFileValues;
  candidates: ImportMatchCandidates;
  matches: ImportValueMatches;
  onChange: (matches: ImportValueMatches) => void;
}
```

It renders a `SectionLabel` `csvImport.fileValues`, then up to three groups: `csvImport.fileCategories` (expense,
then income) and `csvImport.fileAccounts`. Leave out a group with no value. Each value is a `ListRow` with the value
name as the title, and the subtitle `tags.uses` with `count` = `value.rows` («{n} transazioni»: no `csvImport` key
counts rows of a value). The trailing edge is the chosen target: the name of the existing row, or
`csvImport.createNewCategory` / `csvImport.createNewAccount`. The current choice: `matches.<…>.get(value.key)`, else the automatic one
(`value.match` → that id, `null` → new). A tap opens a `Sheet` with one `ListRow` for «Crea nuova categoria» /
«Crea nuovo conto» and one for each candidate of the same kind (`candidates.categories[direction]`,
`candidates.accounts`), the chosen one with a check. A pick writes a new `Map` into `matches` and calls `onChange`.

In `ImportWizard`:

- Keep `matches` in state, empty at the start (`{ accounts: new Map(), categories: { expense: new Map(), income: new
  Map() } }`), and reset it when a new file is picked.
- `buildPlan` plans with `{ currency, ...context(), matches }`. Re-plan when `matches` changes on the preview step.
- On the preview step, under the summary and the error list, show `ImportValueMatches` with
  `importFileValues(file.body, mapping, ctx)` and `importMatchCandidates(ctx)`, only when the candidates have at
  least one account or one category (G11). Read `ctx` once per plan (`context()` is a function: call it once and keep
  the result for the plan, the values and the candidates).
- Under it, the caption `csvImport.nothingSaved`.
- The props: `onConfirm: (plan: ImportPlan, matches?: ImportValueMatches) => void`. Pass the matches. The onboarding
  caller passes a function with one argument: it still compiles.

- [x] **Step 5: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors (onboarding included).

Run: `rtk proxy pnpm --filter mobile test`
Expected: every suite passes.

```bash
git add apps/mobile/src/features/import/ImportValueMatches.tsx
git commit -m "feat(mobile): import limits and the matching of categories and accounts" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/features/import
```

---

### Task 6: The import sheet

**Files:**
- Modify: `apps/mobile/app/profile/import.tsx`

- [x] **Step 1: The sheet and its result**

In `app/profile/import.tsx`:

- The header: `ScreenHeader` with `title={t('csvImport.title')}` and `backIcon="x"` (a close button: the route is a
  modal after plan 3.6f).
- `ImportWizard` with `steps`, the same `context` as today, and
  `onConfirm={(plan, matches) => … applyImport(db, repos, plan, { matches }) …}`.
- The result (mockup): a `Card` with a `check` icon, the title `csvImport.resultTitle`, the body
  `csvImport.resultBody` (`count` = imported), and the line `csvImport.done` (imported, skipped, errors). Then a
  `PrimaryButton` `csvImport.seeTransactions` (`router.dismissTo('/(tabs)/transactions')`, as other sheets leave to a
  tab) and a `SecondaryButton` `common.close` (`router.back()`).

`app/(tabs)/stats.tsx` and Profilo push `/profile/import`: they open this sheet. Do not change them.

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no errors.

```bash
git commit -m "feat(mobile): the CSV import as a sheet with its result" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/app/profile/import.tsx
```

---

### Task 7: The site's Recurring screen (G13)

**Files:**
- Modify: `apps/site/src/lib/sample.ts`
- Modify: `apps/site/src/components/phone/screens/Recurring.astro`

AGENTS.md: a change to a screen that the site shows needs the same change in
`apps/site/src/components/phone/screens/`. Spec 0.8a §04 maps «Ricorrenti» (`app/recurrences.tsx`) to
`Recurring.astro`. The site has no automated tests (spec 0.8a D52): the gate is the build.

- [x] **Step 1: The groups of the sample**

In `apps/site/src/lib/sample.ts`, take the monthly amount of an entry out of `recurringPerMonth` and add the groups:

```ts
/** What a sample entry costs in an average month: weekly entries count 52/12 times. */
export function monthlyOf(entry: Sample['recurring'][number]): number {
  return entry.cadence === 'weekly' ? Math.round((entry.amount * 52) / 12) : entry.amount;
}

/** Recurring cost per month. */
export function recurringPerMonth(sample: Sample): {
  expenses: number;
  income: number;
  share: number;
} {
  let expenses = 0;
  let income = 0;
  for (const entry of sample.recurring) {
    const monthly = monthlyOf(entry);
    if (monthly < 0) expenses += monthly;
    else income += monthly;
  }
  return { expenses, income, share: income > 0 ? Math.round((-expenses / income) * 100) : 0 };
}

/** The cards of Ricorrenti (redesign 3.6): monthly first, as the app orders them (A7). */
export function recurringGroups(sample: Sample) {
  return (['monthly', 'weekly'] as const)
    .map((cadence) => {
      const entries = sample.recurring.filter((entry) => entry.cadence === cadence);
      const expensePerMonth = sum(entries.map(monthlyOf).filter((amount) => amount < 0));
      return { cadence, entries, expensePerMonth };
    })
    .filter((group) => group.entries.length > 0);
}
```

`recurringPerMonth` keeps its result: `Stats.astro` reads it too.

- [x] **Step 2: The screen**

Rewrite the body of `Recurring.astro` with the same components (`TitleHead`, `Row`, `Mib`, `Amount`, `Bar`):

- The summary card: the line `recurrence.monthlyAverage` with `recurrence.count`; a line `recurrence.fixedExpenses`
  with `perMonth.expenses`; a line `recurrence.fixedIncome` with `moneyText(content, perMonth.income, 'always')` in
  `pos-text`; the bar; `recurrence.shareOfIncome`.
- One card for each of `recurringGroups(sample)`: the label `recurrence.every_<cadence>` (count 1) and the meta
  `recurrence.groupMeta` with `amount` = `moneyText(content, -group.expensePerMonth)`. Rows: the title, the subtitle
  `recurrence.next` (`date` = `dayText(content, entry.next)`), and for a weekly entry the part
  `recurrence.perMonth` (`amount` = `moneyText(content, -monthlyOf(entry))`) joined with « · ». The trailing amount
  as today.
- Under the cards, the caption `recurrence.createHint` (class `mf`).

Use only classes that `apps/site/src/styles/phone.css` has. If the summary needs a new class, add it there, with the
`@saldo/ui` tokens.

- [x] **Step 3: Build and commit**

Run: `fnm exec --using=22.23.3 rtk proxy pnpm --filter site build`
Expected: the build passes. A missing app string fails it (`appText` throws).

Open the built page (`pnpm --filter site preview`, or the file in `apps/site/dist/`) at 1440 px and 500 px, light and
dark, and check that the Recurring phone screen shows no clipped text. Write the result in «Report».

```bash
git commit -m "feat(site): the Recurring screen of the redesign v2" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/site/src/lib/sample.ts apps/site/src/components/phone/screens/Recurring.astro
```

Add `apps/site/src/styles/phone.css` to the pathspec if you changed it.

---

### Task 8: Maestro flow

**Files:**
- Modify: `apps/mobile/maestro/edit-recurring-following.yaml`

The old flow reached the upcoming occurrence through the recurrence detail. The detail is the edit sheet now, with
no upcoming rows (G5). The flow reaches the occurrence through Transazioni, and then tests the sheet.

- [x] **Step 1: Rewrite the flow**

Keep the header comments (update «WHERE IT STARTS») and the creation of «Maestro rent» (the first block). Then:

1. Tap `tab-transactions`. Tap `period-next`. Wait for «Maestro rent.*», tap it. Then the existing edit steps:
   `transaction-edit`, description «Maestro moved», `txform-submit`, `recurrence-scope-this-and-following`.
2. Back on the list, check «Maestro moved.*». Tap `period-previous`, check «Maestro rent.*».
3. Tap `transactions-recurrences`. Check `back-button` with «Transactions» (the back label, G1). Check
   «Maestro moved.*». Tap `recurrences-ended-toggle`. Check «Maestro rent.*» and «ended on.*» (the English value of
   `recurrence.ended`: check it in `en.ts`).
4. Edit with the sheet: tap «Maestro moved.*». Check «Edit recurrence» and «Repeats». Tap `recurrence-name`, erase,
   type «Maestro gym», press Enter. Check that «The changes apply to» is not visible (the new series has no recorded
   row yet, G4). Tap `recurrence-save`. Check the toast «Recurrence updated» and «Maestro gym.*».
5. Stop with undo: tap «Maestro gym.*», tap `recurrence-stop`, tap `recurrence-stop-confirm`. Check the toast
   (English value of `recurrence.stopped`) and that «Maestro gym.*» is not in the live groups. Tap «Undo». Check
   «Maestro gym.*» again.
6. Take a screenshot after each step.

- [ ] **Step 2: Run the flow**

```bash
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/edit-recurring-following.yaml --seed
```

Expected: the flow passes. It needs plan 3.6f's modal routes only for the look, not for the steps. If no simulator
is available, say so in the report and leave this step open.

- [x] **Step 3: Commit**

```bash
git commit -m "test(mobile): Maestro flow of the recurrence edit sheet" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/maestro/edit-recurring-following.yaml
```

---

### Task 9: The unread keys and exports, the gates

- [x] **Step 1: List the i18n keys that no app reads any more**

Do not delete keys: plan 3.6h does that (A11). For each key below, search `apps` and `packages` (the catalogs
excluded). Write in «Report» the ones that no app reads:

`recurrence.cadence`, `recurrence.cadenceHint`, `recurrence.manage`, `recurrence.change`, `recurrence.occurrences`,
`recurrence.occurrencesTotal`, `recurrence.firstOccurrence`, `recurrence.lastOccurrence`, `recurrence.ruleChanged`,
`recurrence.endChanged`, `recurrence.recurringNote`, `csvImport.pickBody`, `csvImport.detected`,
`csvImport.preset_spendee`, `csvImport.preset_saldo`, `csvImport.preset_generic`, `csvImport.options`, and every key
that only the old `app/recurrence/[id].tsx` and `app/recurrences.tsx` read.

`recurrenceScope.*` stays read: `RecurrenceScopeSheet.tsx` (the transaction form) and the site's
`components/features/Recurring.astro` read it. Say so in the report.

- [x] **Step 2: List the exports that no file reads any more**

Search `apps` and `packages` for: `recurrenceViews`, `byNext`, `RecurrenceView` (phone); core
`materializeOccurrences`, `recurrenceHorizonEnd`, `recurringMonthlyTotals`, `occurrencesPerMonth` (core reads some of
them inside `pendingOccurrences` and `recurrenceListView`: list only those with no reader outside their own module);
`@saldo/i18n` `cadenceLabel`. Write them in «Report». Plan 3.6h deletes them.

- [x] **Step 3: Run the gates, unfiltered**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm --filter mobile typecheck
rtk proxy pnpm --filter mobile test
fnm exec --using=22.23.3 rtk proxy pnpm --filter site build
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.` in the lint output; no
TypeScript error; every phone test passes; the site builds. The other 3.6 plans run in the same checkout: a failure
in `apps/web/**` or in a file of plan 3.6f is not from this plan. Name it in the report.

- [x] **Step 4: Tick the steps of this plan, fill «Report» and commit**

```bash
git commit -m "docs: tick redesign 3.6g" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-05-redesign-3-6g-profile-expo-recurrences-import.md
```

---

## The 3.3–3.5 lessons, as steps of this plan

| Lesson | Where |
| --- | --- |
| Every write checks what it changes; a stale state refuses | Task 1 (`saveRecurrenceForm` plans on the stored rows; `undoStopRecurrence`), Task 2 (a planned id is used only while live) |
| An undo never trusts a field that the caller chooses | Task 1: `undoStopRecurrence` reads the stored rows and asks `canUndoStopRecurrence` (A1) |
| A route param is lenient | G1 (`back`), Task 4 Step 1 (an unknown id shows `NotFoundScreen`) |
| Hidden mode covers every money string | Task 3 Step 3 (no `plain`; the bar `hideable`), Task 4 Step 3 (recent rows) |
| Back labels name the real screen | G1, Task 3 Step 1, Task 8 Step 1 |
| Destructive actions: confirm and toast with «Annulla» | Task 4 Step 4 |
| No rule in the app | Task 1 (`planRecurrenceFormSave`, `pendingOccurrences`), Task 3 (`recurrenceListView`), Task 5 (`checkImportLimits`, `importFileValues`, `importMatchCandidates`) |
| List the keys that stop being read; do not delete them | Task 9 Steps 1–2 |

---

## Report

Filled on 2026-12-05 by the implementer.

1. **Commits.** `e5590280` recurrence services (Task 1); `db091151` import write with matches (Task 2); `849bab49`
   Ricorrenti list (Task 3); `006e108e` recurrence edit sheet (Task 4); `22d26019` import wizard (Task 5);
   `f3043ff6` import sheet (Task 6); `f681aad6` site Recurring screen (Task 7); `9f278487` Maestro flow (Task 8);
   the commit that holds this report (Task 9).
2. **Gates.**
   - `pnpm lint`: one error, `assist/source/organizeImports` in `apps/web/src/server/trpc/routers/profile/connectors.ts`
     (plan 3.6b, work in progress). `biome check apps/mobile apps/site`: «Checked 475 files», no error.
   - `pnpm --filter mobile typecheck`: no error.
   - `pnpm --filter mobile test`: 39 suites, 260 tests pass.
   - `pnpm --filter site build`: «10 page(s) built», «Complete!». `astro check`: 0 errors.
   - Maestro: not run, no simulator. Task 8 Step 2 stays open.
3. **Site check (Task 7 Step 3).** The built page at 1400 px dark and 500 px light: the Recurring phone screen
   shows no clipped text (no element of the screen overflows its box).
4. **Keys and exports that no app reads any more.**
   - Keys: `recurrence.cadenceHint`, `recurrence.occurrences`, `recurrence.occurrencesTotal`,
     `recurrence.firstOccurrence`, `recurrence.ruleChanged`, `recurrence.endChanged`, `csvImport.preset_saldo`,
     `csvImport.preset_generic`. Still read: `recurrence.cadence`, `recurrence.lastOccurrence`, `recurrence.endNever`
     (`RecurrenceSheet`), `recurrence.manage`, `recurrence.change` (`TransactionForm`, web, `AccountSheet`),
     `recurrence.recurringNote` (`app/transaction/[id].tsx`), `csvImport.pickBody` and `csvImport.options`
     (`ImportWizard`), `csvImport.detected` and `csvImport.preset_spendee` (site `components/features/Import.astro`).
     `recurrenceScope.*` stays read: `RecurrenceScopeSheet.tsx` and the site's `components/features/Recurring.astro`.
     The phone never read `csvImport.dropHere`, `csvImport.orPick` or `csvImport.seePreview`.
   - Exports: the phone's `recurrenceViews`, `byNext` and `RecurrenceView` are gone (Task 3). No app reads core
     `materializeOccurrences`, `recurrenceHorizonEnd` or `occurrencesPerMonth` now; core reads them in
     `recurrencePlans.ts`, `forecast.ts` and `views/recurrenceList.ts`. `recurringMonthlyTotals` is read by core
     `views/recurrenceList.ts` and `assistant/tools/listUpcoming.ts`. `@saldo/i18n` `cadenceLabel` stays read by
     the transaction form, its sheets and `app/transaction/[id].tsx`. No app reads core `planRecurrenceRuleChange`.
5. **Tests and flows changed.** `recurrenceService.test.ts`: the `changeRecurrenceRule` tests move to
   `saveRecurrenceForm` (G9); new tests for the D2 ids (no twins after an edit; no twin of a row that another device
   made with the fixed id) and for the undo (stop then undo; refused after the window, after a new end, after a
   later write that brought a row back). `goalService.test.ts`: the closed-goal test called `changeRecurrenceRule`;
   it calls `saveRecurrenceForm` and expects `closedGoal`. `importService.test.ts`: two tests for D15 and A8.
   `edit-recurring-following.yaml`: reaches the occurrence through Transazioni, then tests Ricorrenti and the sheet.
6. **Where this plan was not followed.**
   - `src/db/goalService.test.ts` was outside the allowlist; it read `changeRecurrenceRule` (Task 1 Step 4 now says
     so).
   - `app/recurrence/[id].tsx` keeps the series as it opened (a ref): read live, the closing sheet flipped to
     read-only after a save, or to «not found» after a stop that deleted the series. It also mounts
     `PrivacyOverlay`, as the other modal routes do. `app/profile/import.tsx` mounts it too.
   - The sheet shows a refused save (`invalid`) as a plain `accent` line, not `ErrorNote` (the mascot is for a
     failed import or restore).
   - «Valori nel file» puts the expense and the income categories in one card under `csvImport.fileCategories`.
     It shows under the preview rows, as the mockup does. A matched archived row, which is not a candidate, shows
     the file's name.
   - The list rows show the account (or `from → to`) after the next date, as the mockup does. The «Finite» rows
     show it after the end date. `recurrence.perMonth` shows only on live rows.
   - `RecurrencesCard` picks the soonest first row of the core groups.
7. **Decisions to confirm.** D1–D21, A1–A16 of plan 3.6a, G1–G13. A possible issue: G4 hides the scope for a
   series with no recorded row, so «Le prossime» of a new name splits a series that never fired; core deletes the
   old series and starts the new one on the next date. The result is right, but the series id changes.
