# Redesign v2 — 3.6i Decision fixes and review fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the five decisions that the user took on 2026-12-06 (net worth, account flows, the «Annulla» window,
the rename of a recurrence that has not started, the archive of a category that templates or budgets use). Then fix
the eight findings of the independent review of redesign 3.6.

**Architecture:** Every rule changes in `@saldo/core` first, with its tests. Then the web (`apps/web`) and the phone
(`apps/mobile`) call the new rules. Tasks 1–9 are core tasks: one executor runs them in order. Tasks 10–14 (web) and
15–17 (phone) can run in parallel after Task 9, in the same checkout, each with its own path allowlist. Task 18 runs
last.

**Tech Stack:** TypeScript strict, Vitest, Jest (phone), Playwright, Maestro (written, not run), `@saldo/core`,
`@saldo/i18n`, tRPC, Zod.

**Branch:** `redesign/3-6-profile` (already checked out). Do not push.

**Order:** Plans 3.6a–3.6g are done. This plan runs before 3.6h (cleanup), so the key sweep of 3.6h sees the final
catalogs.

**Sources:** the user's answers of 2026-12-06 (U1–U5 below), and the review
`/private/tmp/claude-501/-Users-saliougaye-sandbox-saldo/ac3e6294-7f64-4169-a510-1609990a89c2/scratchpad/3-6-review.md`
(R1–R8 below; probe scripts in `scratchpad/probe/`). The scratchpad is outside the repository: it can be missing on
your machine. This plan carries every value that you need.

## Rules for this plan

- **Executors and allowed paths.** Change only the paths of your executor. If a step needs another path, stop and
  report.
  - **Core executor (Tasks 1–9 and 18):** `packages/core/src/**`, `packages/i18n/src/locales/*.ts`,
    `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`, `docs/superpowers/specs/2026-11-19-web-client-trpc.html`,
    `docs/redesign.md`, this plan file, and the app files that a core task names in its «Files» list (a core change
    that breaks a caller fixes the caller in the same commit).
  - **Web executor (Tasks 10–14):** `apps/web/**`, and the boxes of Tasks 10–14 in this plan file.
  - **Phone executor (Tasks 15–17):** `apps/mobile/**`, and the boxes of Tasks 15–17 in this plan file.
- **One checkout.** The web and the phone executors work at the same time. Tick a box with one exact-string edit of
  that line. Never rewrite this plan file. Commit this plan file only in your last commit. Only the web executor runs
  Playwright, and only one Playwright run at a time.
- **Commits.** Commit with a pathspec only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
  <noreply@anthropic.com>" -- <paths>`. A new file needs `git add -- <path>` first. A deleted file needs
  `git rm -- <path>`. Do not use `git add -A`, `git commit -a`, `git stash`, `git reset`, `git checkout`,
  `git restore`. Do not push.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **One test file.** Core: `rtk proxy pnpm --filter @saldo/core exec vitest run <path>`. Web:
  `rtk proxy pnpm --filter web exec vitest run <path>`. Phone: `rtk proxy pnpm --filter mobile exec jest <path>`.
  (`pnpm --filter @saldo/core test -- <name>` runs the whole suite: see the report of 3.6a.)
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run the gates unfiltered with
  `rtk proxy`. If you do not have `rtk`, drop the prefix.
- **Searches.** Use `git grep -n` with the folders `apps`, `packages` and `docs`. It skips `node_modules`.
- **Docs.** Write new spec text in Simplified Technical English (AGENTS.md «Writing docs»).

## Decisions

### The user decided on 2026-12-06

- **U1 Net worth («Patrimonio complessivo») does not count archived accounts.** This reverts redesign 3.4 (commit
  `3cde8b7e`). `netWorth`, `netWorthSeries`, every view on them, the copy and the spec follow.
- **U2 The «Entrate» and «Uscite» of an account do not include transfers.** Only the income and expense rows of the
  account and of its pockets count. A move between an account and its pocket is still not a flow.
- **U3 The «Annulla» window is 60 seconds.** `UNDO_WINDOW_MS = 60 * 1000`.
- **U4 Bug: a rename (or a new amount) of a recurrence with no recorded row replaced it with a new series id.** A
  template change on a series with no occurrence dated up to today edits the series in place, whatever the scope.
- **U5 Bug: a category with 0 transactions archived without a move target, while recurrence templates or budgets
  still used it.** The archive treats templates and budgets as uses. The confirm shows the counts and offers «Sposta
  in» whenever anything uses the category. The confirm no longer overstates the moved count.

### The review of 3.6 found (source: `scratchpad/3-6-review.md`)

- **R1** Web «Salva» on a series without a description splits it: the form fills «Descrizione» with the category name.
- **R2** Web «Dopo N volte» counts from the old start, so a new cadence can stop the series and the toast says
  «aggiornata».
- **R3** A web edit of a main category does not give its new look to the subcategories (only the phone does).
- **R4** Import: «Crea nuovo» for a value with an existing account's name still drops rows as duplicates of that
  account.
- **R5** `/api/trpc` has no body cap, and the import input allows about 60 MB of choices.
- **R6** The recurrence title rule exists twice (web and phone), and the two versions differ for transfers.
- **R7** Web «Termina: Il giorno» with an empty date saves «Mai» without a word.
- **R8** Missing security-guard tests: `profile.passkeys.delete` (the last one, another user's id) and
  `profile.categories.reorder` across users.

## Decisions made while writing this plan

The planner took these decisions on 2026-12-06. **The user has not confirmed them.**

- **I1 The net-worth line** (`netWorthSeries`, «{±x} in 8 mesi») counts the live accounts that are not pockets, and
  every pocket they ever held (`bankAccountIds`). A closed goal holds zero today, so the last point still equals
  `netWorth`. Without the closed pockets, the money in a goal before its close would show as a dip.
- **I2 Copy of U1.** The key `accounts.stillInNetWorth` becomes `accounts.outOfNetWorth` («Non conta più nel
  patrimonio complessivo.»). `accounts.archivedNote` and `accounts.archiveConfirmBody` say that an archived account
  leaves the net worth. `accounts.zeroBalance` stays.
- **I3 Flows (U2).** An expense or an income on a pocket counts in the flows of its parent account. A transfer never
  counts, also a transfer to or from an account outside the group.
- **I4 Toasts and the window (U3).** The toast with «Annulla» lasts 5 s on both apps (`motion.undoToastMs = 5000`),
  so no toast outlives 60 s in the normal case. A phone toast can stay on screen while iOS pauses the app; a late tap
  then gets `common.undoFailed`, because core checks the window. No change. The phone restore of a deleted
  transaction (`repos.transactions.restore`) has no window check today; this plan does not change it.
- **I5 «Not started» (U4)** means: no live occurrence with `date <= today`. Then a new amount or name updates the
  series in place, and the plan **updates** the upcoming rows (same ids). It does not tombstone and recreate them:
  the ids are `${recurrenceId}:${date}`, and a tombstone blocks its id forever, so a recreated row would never come
  back.
- **I6 A new cadence on a series that has not started still splits** (old series deleted, new id). An in-place
  cadence change would tombstone the dates that leave the schedule, and a later change back to the old cadence could
  never make those dates again (the tombstones block the ids). The id change is only visible on a cadence change.
- **I7 The web asks «Le modifiche valgono per» only when the series has a recorded row**, as the phone does (3.6g
  G4). G4 stays correct with U4.
- **I8 Uses of a category (U5)** are counted over the category and its live subcategories: live transactions, live
  recurrences (ended ones too) and live budgets. With «Sposta in», the rows of the subcategories move too. This fixes
  the overstated count: the web confirm showed the rolled-up count (children included, archived children included),
  but the move took only the category's own rows. The undo token groups the moved rows by the category they left
  (`moves`), so «Annulla» puts each row back on its own category.
- **I9 The move target (U5).** Core refuses an archive without a target (`moveRequired`) when a recurrence template
  or a budget uses the category. A template would make new rows on an archived category, and a budget would count a
  category that nobody can pick. Without a target, transactions alone still keep the archived category (the MCP tool
  keeps this). The apps ask for a target whenever anything uses the category (C4 of 3.6c, F9 of 3.6f). An archive
  without a target does **not** remove the category from budgets: that would need a budget delete in the plan and in
  its undo. A user who wants the budget gone deletes it first.
- **I10 Copy of U5.** One body for every used category: «Tutto ciò che usa «{name}» passa nella categoria che scegli:
  {uses}.», where `{uses}` joins the counts with « · » (`transactions.periodCount`, `recurrence.count`, the new
  `categories.usesBudgets`). `categories.moveTo` becomes «Sposta in». `categories.archiveUnusedBody` names the three
  kinds of use. `categories.archiveMoveBody_*` goes after both apps stop reading it (Task 18).
- **I11 Title of a series (R1, R6).** One core rule, `recurrenceTitle(template, categoryName, transferLabel)`:
  description, else the transfer label for a transfer, else the category name, else `''`. The web form query sends
  the raw `description`. The «Descrizione» field edits it and shows the title as a placeholder.
- **I12 «Dopo N volte» (R2).** One core rule, `recurrenceCountAnchor`: the start of the series on the same cadence,
  else the first date of the new cadence after today (where `planRecurrenceFormSave` starts the new series).
- **I13 The look of the children (R3).** One core rule, `childLookUpdates`. It covers archived children too (they come
  back with the parent's look) and leaves out deleted ones.
- **I14 Import (R4).** The rows of a value forced to «Crea nuovo» are not compared with the stored fingerprints. They
  are still compared with each other inside the file.
- **I15 Body cap (R5).** `/api/trpc` refuses a declared `Content-Length` above `4 × IMPORT_LIMITS.bytes` (8 MB) with
  413. A body without `Content-Length` is not measured (a browser `fetch` with a string body always sends it). Each
  group of import choices takes at most 2 000 entries.
- **I16 Empty end date (R7).** «Salva» stops and shows `recurrence.missing_endDate` under the date field.

## File structure

| Path | Task | Change |
| --- | --- | --- |
| `packages/i18n/src/locales/*.ts` (7) | 1, 18 | Modify: new and changed keys; Task 18 deletes `categories.archiveMoveBody_*`. |
| `packages/core/src/accounts.ts`, `accountSeries.ts`, their tests, `views/accountViews.test.ts`, `assistant/tools/listAccounts.{ts,test.ts}` | 2, 3 | Modify: U1, U2. |
| `packages/core/src/undo.ts` and the tests that cross the window | 4 | Modify: U3. |
| `packages/core/src/recurrencePlans.ts`, `.test.ts` | 5, 7 | Modify: U4; add `recurrenceCountAnchor`. |
| `packages/core/src/categoryPlans.ts`, `.test.ts` | 6, 8 | Modify: U5; add `childLookUpdates`. |
| `packages/core/src/assistant/write/{shared,categories}.ts` | 6 | Modify: `moveRequired`. |
| `packages/core/src/views/recurrenceList.ts`, `.test.ts` | 7 | Add `recurrenceTitle`. |
| `packages/core/src/io/importPlan.ts`, `.test.ts` | 9 | Modify: R4. |
| `apps/web/src/server/write/categories.ts`, `.test.ts`, routers `profile/categories.ts`, `profile/menu.ts`, `profile/categories.test.ts`, `src/features/categories/writeErrors.ts` | 6, 12, 14 | Modify. |
| `apps/web/app/(app)/profile/categories/CategoryFormCard.tsx`, `apps/web/e2e/budgets-categories-tags.spec.ts` | 10 | Modify. |
| `apps/web/src/server/trpc/routers/profile/recurrences.{ts,test.ts}`, `apps/web/app/(app)/profile/recurrences/{RecurrenceFormCard,RecurrencesView}.tsx`, `apps/web/e2e/recurrences.spec.ts` | 11 | Modify. |
| `apps/web/app/api/trpc/[trpc]/route.{ts,test.ts}`, `apps/web/src/server/write/import.ts` | 13 | Modify. |
| `apps/web/src/server/trpc/routers/profile/passkeys.test.ts` | 14 | Create. |
| `apps/mobile/src/db/adminService.{ts,test.ts}`, `src/features/categories/{useCategoryList.ts,ArchiveCategoryConfirm.tsx,CategorySheet.tsx}`, `src/features/profile/useProfileMenu.ts`, `app/category/edit/[id].tsx`, `maestro/categories.yaml` | 6, 15, 17 | Modify. |
| `apps/mobile/src/features/recurrences/{RecurrenceEditSheet,RecurrencesCard}.tsx`, `app/recurrences.tsx`, `maestro/edit-recurring-following.yaml` | 16 | Modify. |
| `apps/mobile/src/features/recurrences/recurrenceViews.ts` | 16 | Delete. |
| `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` | 2–9 | Modify: §5.3, §5.8, §5.9, §5.10, §5.11, §5.14, §11.3, §17.1.3. |
| `docs/superpowers/specs/2026-11-19-web-client-trpc.html`, `docs/redesign.md` | 2, 4 | Modify one line each. |

---

## Core tasks (core executor, in order)

### Task 1 (core): Strings

**Files:**
- Modify: `packages/i18n/src/locales/{it,en,de,es,fr,pt,sv}.ts`
- Modify (rename of a key): `apps/web/app/(app)/accounts/ArchivedAccountDetail.tsx:49`,
  `apps/mobile/src/features/accounts/ArchivedAccountView.tsx:45`, `apps/web/e2e/accounts-goals.spec.ts:246`,
  `apps/mobile/maestro/amount-keypad-and-credit-card.yaml:226`

- [x] **Step 1: Change the `accounts` keys in the seven catalogs**

In each catalog, in `accounts`, replace the values of `archivedNote` and `archiveConfirmBody`, and replace the line
`stillInNetWorth: …` with `outOfNetWorth: …`:

| Catalog | `archivedNote` | `outOfNetWorth` | `archiveConfirmBody` |
| --- | --- | --- | --- |
| it | `'Restano nelle transazioni passate, ma non contano più nel patrimonio complessivo e non li vedi più tra i conti.'` | `'Non conta più nel patrimonio complessivo.'` | `'Esce dal patrimonio ma resta nelle transazioni passate; lo ritrovi in «Archivio» e puoi ripristinarlo.'` |
| en | `'They stay in past transactions, but no longer count in your net worth or show up among your accounts.'` | `'It no longer counts in your net worth.'` | `'It leaves your net worth but stays in past transactions; you find it in “Archive” and can restore it.'` |
| de | `'Sie bleiben in alten Buchungen, zählen aber nicht mehr zum Vermögen und erscheinen nicht mehr unter den Konten.'` | `'Es zählt nicht mehr zum Vermögen.'` | `'Es zählt nicht mehr zum Vermögen, bleibt aber in alten Buchungen; du findest es im „Archiv“ und kannst es wiederherstellen.'` |
| es | `'Siguen en los movimientos pasados, pero ya no cuentan en el patrimonio total ni aparecen entre las cuentas.'` | `'Ya no cuenta en el patrimonio total.'` | `'Sale del patrimonio pero sigue en los movimientos pasados; la encuentras en «Archivo» y puedes restaurarla.'` |
| fr | `'Ils restent dans les opérations passées, mais ne comptent plus dans le patrimoine total et n’apparaissent plus parmi les comptes.'` | `'Il ne compte plus dans le patrimoine total.'` | `'Il sort du patrimoine mais reste dans les opérations passées ; tu le retrouves dans « Archives » et tu peux le restaurer.'` |
| pt | `'Continuam nos movimentos passados, mas já não contam no património total nem aparecem entre as contas.'` | `'Já não conta no património total.'` | `'Sai do património mas continua nos movimentos passados; encontra-la em «Arquivo» e podes restaurá-la.'` |
| sv | `'De finns kvar i gamla transaktioner, men räknas inte längre i förmögenheten och syns inte bland kontona.'` | `'Det räknas inte längre i förmögenheten.'` | `'Det räknas inte längre i förmögenheten men finns kvar i gamla transaktioner; du hittar det i ”Arkiv” och kan återställa det.'` |

- [x] **Step 2: Change and add the `categories` keys**

In each catalog, in `categories`: replace the value of `moveTo` and of `archiveUnusedBody`. After
`archiveMoveBody_other` (keep `archiveMoveBody_*`: Task 18 deletes them), add `archiveMoveUsesBody`,
`usesBudgets_one` and `usesBudgets_other`:

| Catalog | `moveTo` | `archiveUnusedBody` |
| --- | --- | --- |
| it | `'Sposta in'` | `'Nessuna transazione, ricorrenza o budget la usa. Puoi ripristinarla da «Archiviate».'` |
| en | `'Move to'` | `'No transaction, recurrence or budget uses it. You can restore it from “Archived”.'` |
| de | `'Verschieben nach'` | `'Keine Buchung, keine Wiederholung und kein Budget nutzt sie. Du kannst sie unter „Archiviert“ wiederherstellen.'` |
| es | `'Mover a'` | `'Ningún movimiento, recurrencia ni presupuesto la usa. Puedes restaurarla desde «Archivadas».'` |
| fr | `'Déplacer vers'` | `'Aucune opération, récurrence ou budget ne l’utilise. Tu peux la restaurer depuis « Archivées ».'` |
| pt | `'Mover para'` | `'Nenhum movimento, recorrência ou orçamento a usa. Podes restaurá-la em «Arquivadas».'` |
| sv | `'Flytta till'` | `'Ingen transaktion, upprepning eller budget använder den. Du kan återställa den från ”Arkiverade”.'` |

| Catalog | `archiveMoveUsesBody` | `usesBudgets_one` | `usesBudgets_other` |
| --- | --- | --- | --- |
| it | `'Tutto ciò che usa «{{name}}» passa nella categoria che scegli: {{uses}}.'` | `'{{count}} budget'` | `'{{count}} budget'` |
| en | `'Everything that uses “{{name}}” moves to the category you choose: {{uses}}.'` | `'{{count}} budget'` | `'{{count}} budgets'` |
| de | `'Alles, was „{{name}}“ nutzt, wandert in die Kategorie, die du wählst: {{uses}}.'` | `'{{count}} Budget'` | `'{{count}} Budgets'` |
| es | `'Todo lo que usa «{{name}}» pasa a la categoría que elijas: {{uses}}.'` | `'{{count}} presupuesto'` | `'{{count}} presupuestos'` |
| fr | `'Tout ce qui utilise « {{name}} » passe dans la catégorie que tu choisis : {{uses}}.'` | `'{{count}} budget'` | `'{{count}} budgets'` |
| pt | `'Tudo o que usa «{{name}}» passa para a categoria que escolheres: {{uses}}.'` | `'{{count}} orçamento'` | `'{{count}} orçamentos'` |
| sv | `'Allt som använder ”{{name}}” flyttas till kategorin du väljer: {{uses}}.'` | `'{{count}} budget'` | `'{{count}} budgetar'` |

- [x] **Step 3: Add `web.categories.error_moveRequired` and `recurrence.missing_endDate`**

In `web.categories`, after `error_moveInvalid`, add `error_moveRequired`. In `recurrence`, after `missing_amount`,
add `missing_endDate`. (The `fr` web lines use «vous», as the lines around them.)

| Catalog | `error_moveRequired` | `missing_endDate` |
| --- | --- | --- |
| it | `'Una ricorrenza o un budget usa ancora questa categoria: scegli dove spostarli.'` | `'Scegli il giorno dell’ultima volta.'` |
| en | `'A recurrence or a budget still uses this category: choose where they move.'` | `'Pick the day of the last occurrence.'` |
| de | `'Eine Wiederholung oder ein Budget nutzt diese Kategorie noch: Wähle, wohin sie wandern.'` | `'Wähle den Tag der letzten Wiederholung.'` |
| es | `'Una recurrencia o un presupuesto aún usa esta categoría: elige adónde moverlos.'` | `'Elige el día de la última vez.'` |
| fr | `'Une récurrence ou un budget utilise encore cette catégorie : choisissez où les déplacer.'` | `'Choisis le jour de la dernière fois.'` |
| pt | `'Uma recorrência ou um orçamento ainda usa esta categoria: escolhe para onde os mover.'` | `'Escolhe o dia da última vez.'` |
| sv | `'En upprepning eller en budget använder fortfarande kategorin: välj vart de ska flyttas.'` | `'Välj dagen för sista gången.'` |

- [x] **Step 4: Rename the readers of `accounts.stillInNetWorth`**

- `apps/web/app/(app)/accounts/ArchivedAccountDetail.tsx:49`: `t('accounts.stillInNetWorth')` →
  `t('accounts.outOfNetWorth')`.
- `apps/mobile/src/features/accounts/ArchivedAccountView.tsx:45`: the same change.
- `apps/web/e2e/accounts-goals.spec.ts:246`: `t('accounts.stillInNetWorth')` → `t('accounts.outOfNetWorth')`.
- `apps/mobile/maestro/amount-keypad-and-credit-card.yaml:226`: replace the line with
  `- assertVisible: "It no longer counts in your net worth\\..*"`.

Run: `git grep -n "stillInNetWorth" -- apps packages`
Expected: no output.

- [x] **Step 5: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test` and `rtk proxy pnpm typecheck`
Expected: PASS (the parity test sees the same keys in the seven catalogs); no `error TS`.

```bash
git commit -m "feat(i18n): strings of redesign 3.6i" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/i18n/src/locales "apps/web/app/(app)/accounts/ArchivedAccountDetail.tsx" apps/mobile/src/features/accounts/ArchivedAccountView.tsx apps/web/e2e/accounts-goals.spec.ts apps/mobile/maestro/amount-keypad-and-credit-card.yaml
```

---

### Task 2 (core): The net worth leaves archived accounts out (U1)

**Files:**
- Modify: `packages/core/src/accounts.ts:83-92`, `packages/core/src/accounts.test.ts:47-56`
- Modify: `packages/core/src/accountSeries.ts:90-101`, `packages/core/src/accountSeries.test.ts:181-195`
- Modify: `packages/core/src/views/accountViews.test.ts:146-157`
- Modify: `packages/core/src/assistant/tools/listAccounts.ts:51`, `packages/core/src/assistant/tools/listAccounts.test.ts`
- Modify: `apps/web/src/server/trpc/routers/accounts.test.ts:108-117`, `apps/web/e2e/accounts-goals.spec.ts:203-257`
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md:406-408`, `docs/redesign.md:182`

- [x] **Step 1: Write the failing core tests**

In `packages/core/src/accounts.test.ts`, replace the `describe('totals', …)` block:

```ts
describe('totals', () => {
  const balances = accountBalances(ACCOUNTS, aprilTransactions(), TODAY);

  it('leaves an archived account out of the net worth and of the spendable total (3.6i, U1)', () => {
    // Checking 603 000 + savings 1 050 000 + card −18 240. The archived cash account (20 000) does not count.
    expect(netWorth(ACCOUNTS, balances)).toBe(1634760);
    expect(spendableTotal(ACCOUNTS, balances)).toBe(603000);
  });
});
```

In `packages/core/src/accountSeries.test.ts`, replace the `describe('netWorthSeries', …)` block:

```ts
describe('netWorthSeries', () => {
  it('sums the live accounts and every goal they held, and ends on the net worth of today (3.6i, U1)', () => {
    const series = netWorthSeries({
      accounts: ACCOUNTS,
      txs: HISTORY,
      today: '2026-04-18',
      months: 3,
    });
    // Feb: main 70 000 + the goal that closes in March 10 000. The archived cash account «old» does not count.
    expect(series).toEqual([80000, 80000, 130000]);
    const today = netWorth(ACCOUNTS, accountBalances(ACCOUNTS, HISTORY, '2026-04-18'));
    expect(series[series.length - 1]).toBe(today);
  });
});
```

In `packages/core/src/views/accountViews.test.ts`, in `describe('accountsOverview', …)`, change the title and the
three totals:

```ts
  it('builds Conti: totals without the archived account, the groups, the goals and the archive count', () => {
```

```ts
    // main 95 000 + house 10 000. The archived «old» (9 000) does not count (3.6i, U1).
    expect(overview.netWorth).toBe(105000);
    expect(overview.spendable).toBe(95000);
    expect(overview.trend.points[overview.trend.points.length - 1]).toBe(105000);
```

Replace the whole of `packages/core/src/assistant/tools/listAccounts.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { CONTEXT, fixtureData } from '../__fixtures__/userData';
import { listAccountsTool } from './listAccounts';

describe('list_accounts', () => {
  it('leaves the archived account out of netWorth and of spendable (3.6i, U1)', () => {
    const data = fixtureData();
    const withArchived = listAccountsTool.run(data, CONTEXT, { includeArchived: false });
    const liveOnly = listAccountsTool.run(
      { ...data, accounts: data.accounts.filter((account) => account.id !== 'a-old') },
      CONTEXT,
      { includeArchived: false },
    );
    expect(withArchived.netWorth.minor).toBe(liveOnly.netWorth.minor);
    expect(withArchived.spendable.minor).toBe(liveOnly.spendable.minor);
  });
});
```

- [x] **Step 2: Run them and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/accounts.test.ts src/accountSeries.test.ts src/views/accountViews.test.ts src/assistant/tools/listAccounts.test.ts`
Expected: FAIL. `netWorth` gives 1654760, the series gives `[85000, 85000, 135000]`, the overview 114000.

- [x] **Step 3: Change the rules**

In `packages/core/src/accounts.ts`, replace `netWorth` and its comment:

```ts
/**
 * "Patrimonio complessivo": the live (non-archived) accounts (§5.3). The user decided on 2026-12-06 that an archived
 * account leaves the net worth, as it leaves the lists; redesign 3.4 had counted it. An archived pocket always holds
 * zero (§5.14).
 */
export function netWorth(
  accounts: readonly AccountRef[],
  balances: ReadonlyMap<string, MinorUnits>,
): MinorUnits {
  return sumBalances(accounts, balances, (account) => account.archivedAt === null);
}
```

In `packages/core/src/accountSeries.ts`, change the import of `./pockets` to
`import { bankAccountIds, isPocket } from './pockets';` and replace `netWorthSeries` and its comment:

```ts
/**
 * «Patrimonio complessivo» at the end of each of the last `months` months (redesign 3.4, §5.3): the live accounts and
 * every pocket they ever held (`bankAccountIds`), so the money of a goal before its close makes no dip. An archived
 * account does not count, as in `netWorth` (3.6i, U1). A closed goal holds zero, so the last point is the net worth of
 * today.
 */
export function netWorthSeries(input: {
  accounts: readonly GroupAccount[];
  txs: readonly LedgerTx[];
  today: LocalDate;
  months: number;
}): MinorUnits[] {
  const ids = new Set(
    input.accounts
      .filter((account) => account.archivedAt === null && !isPocket(account))
      .flatMap((account) => bankAccountIds(input.accounts, account.id)),
  );
  const members = input.accounts.filter((account) => ids.has(account.id));
  return groupMonthEnds(members, input.txs, input.today, input.months);
}
```

In `packages/core/src/assistant/tools/listAccounts.ts:51`, in the description, replace
`` `netWorth` is every account, archived ones included; `` with `` `netWorth` is every open account; ``.

- [x] **Step 4: Run the core suite**

Run: `rtk proxy pnpm --filter @saldo/core test`
Expected: PASS. If another test expected the archived account in a total (for example `recap.test.ts`,
`assistant/tools/*.test.ts`), check that its fixture has an archived account with a non-zero balance. Then change only
the expected number, add `(3.6i, U1)` to its title, and name the test in «Report».

- [x] **Step 5: Fix the web router test and the e2e test**

In `apps/web/src/server/trpc/routers/accounts.test.ts`, change the test at line 108:

```ts
  it('leaves an archived account out of the net worth (3.6i, U1)', async () => {
```

```ts
    expect(overview).toMatchObject({ netWorth: 80000, spendable: 80000, archiveCount: 1 });
```

In `apps/web/e2e/accounts-goals.spec.ts`, rename the test at line 203 to
`'an archived account waits in «Archivio», leaves the net worth, and is restored'`. Replace the two lines after the
comment `// The net worth keeps the archived account; the spendable total does not.` with:

```ts
  // An archived account leaves the net worth and the spendable total (3.6i, U1).
  await expect.poll(async () => (await worthFigures(page, t)).spendable).not.toBe(start.spendable);
  await expect.poll(async () => (await worthFigures(page, t)).netWorth).not.toBe(start.netWorth);
```

At the end of the test, after the last `expect.poll(… spendable).toBe(start.spendable)`, add:

```ts
  await expect.poll(async () => (await worthFigures(page, t)).netWorth).toBe(start.netWorth);
```

- [x] **Step 6: Amend the spec and the redesign doc**

In `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` §5.3, replace the three lines that start with
`**Patrimonio complessivo:** Σ balances of all accounts, archived accounts included` with:

```markdown
  **Patrimonio complessivo:** Σ balances of the non-archived accounts. The user decided on 2026-12-06 that archived
  accounts do not count (redesign 3.4 counted them; 3.6i reverts it). An archived pocket always has a zero balance
  (§5.14). The 8-month line of the net worth (`netWorthSeries`) counts the live accounts and every pocket that they
  held, so a closed goal makes no dip.
```

In `docs/redesign.md:182`, replace `Archived accounts count in the net worth;` with
`Archived accounts count in the net worth (reverted by 3.6i on 2026-12-06: they do not count);`.

- [x] **Step 7: Run the web tests and the e2e spec, then commit**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/accounts.test.ts src/features/assistant/parity.test.ts`
Expected: PASS.

Run: `rtk proxy pnpm --filter web e2e accounts-goals.spec.ts` (without `--`: with it, Playwright runs the whole suite)
Expected: every test passes.

> Note (core executor, 2026-12-06): the core executor did not run Playwright. The web executor runs this spec.

```bash
git commit -m "fix(core): archived accounts leave the net worth" -m "The user decided on 2026-12-06 to revert redesign 3.4: netWorth and netWorthSeries count the live accounts only." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/accounts.ts packages/core/src/accounts.test.ts packages/core/src/accountSeries.ts packages/core/src/accountSeries.test.ts packages/core/src/views/accountViews.test.ts packages/core/src/assistant/tools/listAccounts.ts packages/core/src/assistant/tools/listAccounts.test.ts apps/web/src/server/trpc/routers/accounts.test.ts apps/web/e2e/accounts-goals.spec.ts docs/superpowers/specs/2026-09-10-saldo-poc-spec.md docs/redesign.md
```

Add to the pathspec any other test file that Step 4 changed.

---

### Task 3 (core): The flows of an account leave transfers out (U2)

**Files:**
- Modify: `packages/core/src/accountSeries.ts:116-155`, `packages/core/src/accountSeries.test.ts:217-255`
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` (§5.3, the bullet «Flows of one account»)

- [x] **Step 1: Write the failing tests**

In `packages/core/src/accountSeries.test.ts`, replace the `describe('accountPeriodFlows', …)` block:

```ts
describe('accountPeriodFlows', () => {
  const APRIL = { start: '2026-03-27', end: '2026-04-26' };
  const rows = [
    tx({ date: '2026-03-20', amount: 1000, accountId: 'main' }),
    tx({ date: '2026-04-01', amount: 50000, kind: 'income', accountId: 'main' }),
    move('2026-04-02', 10000, 'main', 'goal'),
    tx({ date: '2026-04-05', amount: 3000, accountId: 'main' }),
    move('2026-04-06', 20000, 'main', 'save'),
    move('2026-04-07', 7000, 'save', 'main'),
    tx({ date: '2026-04-08', amount: 9000, accountId: 'main', excludeFromTotals: true }),
    tx({ date: '2026-04-09', amount: 2000, accountId: 'goal' }),
    tx({ date: '2026-04-20', amount: 4000, accountId: 'main' }),
  ];

  it('counts the income and the expenses of the account and its goals, and no transfer (3.6i, U2)', () => {
    // In: the salary 50 000. Out: 3 000 and the 2 000 spent from the goal. The transfers to and from savings, the
    // move into the goal, the excluded row, the row after today and the row before the period do not count.
    expect(
      accountPeriodFlows({
        accounts: ACCOUNTS,
        accountId: 'main',
        txs: rows,
        range: APRIL,
        today: '2026-04-18',
      }),
    ).toEqual({ income: 50000, expenses: 5000, net: 45000 });
  });

  it('gives a savings account that only transfers feed no flows (3.6i, U2)', () => {
    expect(
      accountPeriodFlows({
        accounts: ACCOUNTS,
        accountId: 'save',
        txs: rows,
        range: APRIL,
        today: '2026-04-18',
      }),
    ).toEqual({ income: 0, expenses: 0, net: 0 });
  });
});
```

- [x] **Step 2: Run them and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/accountSeries.test.ts`
Expected: FAIL. The rule gives `{ income: 57000, expenses: 25000, net: 32000 }` and `{ income: 20000, expenses: 7000, … }`.

- [x] **Step 3: Change the rule**

In `packages/core/src/accountSeries.ts`, replace `AccountFlows` and `accountPeriodFlows` with:

```ts
export interface AccountFlows {
  /** «Entrate»: the income of the account and of its pockets. */
  income: MinorUnits;
  /** «Uscite»: the expenses of the account and of its pockets. */
  expenses: MinorUnits;
  /** `income − expenses`: «{±x} in questo periodo» on the account row. */
  net: MinorUnits;
}

/**
 * «Entrate» and «Uscite» of one account (redesign 3.4, §5.3): its income and its expenses in `range`, up to `today`.
 * The account and its pockets are one bank account (`bankAccountIds`), so an expense from a goal counts. Transfers do
 * not count, in or out: the user decided this on 2026-12-06 (3.6i, U2). A row with `excludeFromTotals` does not count.
 */
export function accountPeriodFlows(input: {
  accounts: readonly GroupAccount[];
  accountId: string;
  txs: readonly LedgerTx[];
  range: DateRange;
  today: LocalDate;
}): AccountFlows {
  const ids = new Set(bankAccountIds(input.accounts, input.accountId));
  let income = 0;
  let expenses = 0;
  for (const tx of input.txs) {
    if (tx.kind === 'transfer' || tx.excludeFromTotals) continue;
    if (tx.date > input.today || !isWithin(input.range, tx.date)) continue;
    if (!ids.has(tx.accountId)) continue;
    if (tx.kind === 'income') income += tx.amount;
    else expenses += tx.amount;
  }
  return { income, expenses, net: income - expenses };
}
```

- [x] **Step 4: Run the core suite**

Run: `rtk proxy pnpm --filter @saldo/core test`
Expected: PASS. `accountViews.test.ts` keeps `periodNet` 5000 for «main»: its only flow in October is the salary.

- [x] **Step 5: Amend the spec and commit**

In §5.3, replace the bullet that starts with `- **Flows of one account (redesign 3.4):**` (four lines) with:

```markdown
- **Flows of one account (redesign 3.4, changed 2026-12-06):** «Entrate» and «Uscite» of an account detail count the
  income and the expenses of that account and of its pockets in the current period, up to today. Transfers do not
  count, in or out: the user decided this on 2026-12-06. Rows with `excludeFromTotals` do not count. The rule is
  `accountPeriodFlows`.
```

```bash
git commit -m "fix(core): the flows of an account leave transfers out" -m "The user decided on 2026-12-06: Entrate and Uscite are the income and expense rows of the account and its pockets." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/accountSeries.ts packages/core/src/accountSeries.test.ts docs/superpowers/specs/2026-09-10-saldo-poc-spec.md
```

---

### Task 4 (core): «Annulla» works for 60 seconds (U3)

**Files:**
- Modify: `packages/core/src/undo.ts`, `packages/core/src/undo.test.ts`, `packages/core/src/budgets.ts:107-108`
- Modify (tests that cross the window, table below)
- Modify (comments): `apps/web/src/server/trpc/routers/transactions.ts:156`,
  `apps/web/src/server/write/categories.ts:459`, `apps/web/src/server/write/goals.ts:427`
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` (lines 517, 558, 584, 603–604, 751, 1761),
  `docs/superpowers/specs/2026-11-19-web-client-trpc.html:620`

- [x] **Step 1: Change the window**

Replace the top of `packages/core/src/undo.ts` (the comment and the constant):

```ts
/**
 * How long «Annulla» works after a delete, an archive, a close, a stop, a merge or a restore (§5.12, §17.1.3): 60
 * seconds. The user decided this on 2026-12-06 (3.6i, U3). The toast with «Annulla» lasts 5 s (`motion.undoToastMs`);
 * the window also covers a slow request and a phone toast that a background pause keeps on screen, and it stops a late
 * or replayed request.
 */
export const UNDO_WINDOW_MS = 60 * 1000;
```

In `packages/core/src/undo.test.ts`, change the title `'accepts «Annulla» for 10 minutes'` to
`'accepts «Annulla» for 60 seconds (3.6i, U3)'`.

In `packages/core/src/budgets.ts:107-108`, change `while the delete is less than\n * 10 minutes old` so that the
comment says `while the delete is less than\n * 60 seconds old` (keep the rest of the sentence).

- [x] **Step 2: Run the suites and see which tests cross the window**

Run: `rtk proxy pnpm --filter @saldo/core test`, `rtk proxy pnpm --filter web test`, `rtk proxy pnpm --filter mobile test`
Expected: the core, web and phone suites pass or fail only on the lines of the table below. A test «inside the window»
at exactly +60 s still passes (the check is `<=`), but it sits on the edge: change it anyway.

- [x] **Step 3: Move every test instant away from the edge**

Inside the window is now +30 s. Too late is now +2 min. Make these changes:

| File:line | Old | New |
| --- | --- | --- |
| `packages/core/src/budgets.test.ts:58` | `Date.parse(DELETED_AT) + 60_000` | `Date.parse(DELETED_AT) + 30_000` |
| `packages/core/src/budgets.test.ts:83` | title `… older than 10 minutes` | `… older than 60 seconds` |
| `packages/core/src/budgets.test.ts:93` | `NOW + 11 * 60_000` | `NOW + 60_000` |
| `packages/core/src/categoryPlans.test.ts:228` | `Date.parse(AT) + 60_000` | `Date.parse(AT) + 30_000` |
| `packages/core/src/categoryPlans.test.ts:258-259` | title `refuses after 10 minutes, …`; `NOW + 10 * 60_000` | `refuses after 60 seconds, …`; `NOW + 60_000` |
| `packages/core/src/goalPlans.test.ts:212` | `Date.parse(CLOSED) + 60_000` | `Date.parse(CLOSED) + 30_000` |
| `packages/core/src/goalPlans.test.ts:270-271` | title `refuses after 10 minutes, …`; `NOW + 10 * 60_000` | `refuses after 60 seconds, …`; `NOW + 60_000` |
| `packages/core/src/recurrencePlans.test.ts:250` | `Date.parse(STOPPED) + 60_000` | `Date.parse(STOPPED) + 30_000` |
| `packages/core/src/recurrencePlans.test.ts:278-279` | title `refuses after 10 minutes, …`; `NOW + 10 * 60_000` | `refuses after 60 seconds, …`; `NOW + 60_000` |
| `packages/core/src/tagPlans.test.ts:20` | `Date.parse(AT) + 60_000` | `Date.parse(AT) + 30_000` |
| `packages/core/src/tagPlans.test.ts:158-159` | title `refuses after 10 minutes, …`; `NOW + 10 * 60_000` | `refuses after 60 seconds, …`; `NOW + 60_000` |
| `apps/web/src/server/write/budgets.test.ts:230,246` | title `refuses after 10 minutes, …`; `11 * 60_000` | `refuses after 60 seconds, …`; `2 * 60_000` |
| `apps/web/src/server/write/categories.test.ts:290-291` | `+ 60_000`; `+ 11 * 60_000` | `+ 30_000`; `+ 2 * 60_000` |
| `apps/web/src/server/write/categories.test.ts:398` | title `refuses after the ten minutes of the undo window` | `refuses after the 60 seconds of the undo window` |
| `apps/web/src/server/write/goals.test.ts:312,360,379,407,422` | `FIXTURE_NOW.getTime() + 60_000` | `FIXTURE_NOW.getTime() + 30_000` |
| `apps/web/src/server/write/goals.test.ts:372,374` | title `refuses after 10 minutes, …`; `11 * 60_000` | `refuses after 60 seconds, …`; `2 * 60_000` |
| `apps/web/src/server/write/recurrences.test.ts:22-23` | `+ 60_000`; `+ 11 * 60_000` | `+ 30_000`; `+ 2 * 60_000` |
| `apps/web/src/server/write/recurrences.test.ts:174` | title `refuses the undo after ten minutes` | `refuses the undo after 60 seconds` |
| `apps/web/src/server/write/tags.test.ts:216-217` | `+ 60_000`; `+ 11 * 60_000` | `+ 30_000`; `+ 2 * 60_000` |
| `apps/web/src/server/write/tags.test.ts:245` | title `… refuses after ten minutes` | `… refuses after 60 seconds` |
| `apps/web/src/server/write/transactions.test.ts:333` | `11 * 60 * 1000` | `2 * 60 * 1000` |
| `apps/mobile/src/db/adminService.test.ts:252` | `NOW_MS + 60_000` | `NOW_MS + 30_000` |
| `apps/mobile/src/db/adminService.test.ts:321,485` | `NOW_MS + 11 * 60_000` | `NOW_MS + 2 * 60_000` |
| `apps/mobile/src/db/adminService.test.ts:445,458,461,486` | `NOW_MS + 60_000` | `NOW_MS + 30_000` |
| `apps/mobile/src/db/budgetService.test.ts:83,88` | `Date.parse(NOW) + 60_000` | `Date.parse(NOW) + 30_000` |
| `apps/mobile/src/db/budgetService.test.ts:99,108` | title `refuses after 10 minutes`; `11 * 60_000` | `refuses after 60 seconds`; `2 * 60_000` |
| `apps/mobile/src/db/goalService.test.ts:382,386` | title `refuses after 10 minutes, …`; `11 * 60_000` | `refuses after 60 seconds, …`; `2 * 60_000` |
| `apps/mobile/src/db/goalService.test.ts:388,403` | `Date.parse(NOW) + 60_000` | `Date.parse(NOW) + 30_000` |
| `apps/mobile/src/db/recurrenceService.test.ts:501` | `Date.parse(NOW) + 60_000` | `Date.parse(NOW) + 30_000` |
| `apps/mobile/src/db/recurrenceService.test.ts:533` | `Date.parse(NOW) + 11 * 60_000` | `Date.parse(NOW) + 2 * 60_000` |

Then search: `git grep -nE "10 minut|ten minutes|11 \* 60" -- 'apps/**/*.test.ts' 'packages/**/*.test.ts'`.
Expected: only `apps/web/src/server/mcp/consent.test.ts` (the MCP consent rule, not the undo window) and
`apps/web/app/api/me/email/route.test.ts` (the email ceremony). Leave them.

> Note (core executor, 2026-12-06): the search shows only `consent.test.ts`. The email test writes `10 * 60 * 1000`,
> which the pattern does not match.

- [x] **Step 4: Fix the comments**

- `apps/web/src/server/trpc/routers/transactions.ts:156`: `It works for 10 minutes (§17.1.3).` →
  `It works for 60 seconds (§17.1.3).`
- `apps/web/src/server/write/categories.ts:459`: `the ten minutes (A1)` → `the 60 seconds (A1)`.
- `apps/web/src/server/write/goals.ts:427`: `and the 10 minutes.` → `and the 60 seconds.`

- [x] **Step 5: Amend the specs**

In `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`, replace `for 10 minutes` with `for 60 seconds` at lines 517,
558, 584 and 751 (`works for 10 minutes` → `works for 60 seconds`). At lines 603–604 replace `«Annulla» for 10\nminutes`
with `«Annulla» for 60\nseconds`. At line 1761 replace `deleted in the last 10 minutes` with
`deleted in the last 60 seconds (`UNDO_WINDOW_MS`; the user decided on 2026-12-06)`. Do not change line 2426 (MCP).

In `docs/superpowers/specs/2026-11-19-web-client-trpc.html:620`, replace `works for 10 minutes (§17.1.3)` with
`works for 60 seconds (§17.1.3)`.

Run: `git grep -n "10 minutes" -- docs/superpowers/specs`
Expected: only the MCP line (registered less than 10 minutes ago).

> Note (core executor, 2026-12-06): Task 2 adds one line to §5.3, so these spec lines are one lower (518, 559, 585,
> 604–605, 752, 1762; MCP 2427). Find them by their text.

- [x] **Step 6: Run the three suites and commit**

Run: `rtk proxy pnpm --filter @saldo/core test`, `rtk proxy pnpm --filter web test`, `rtk proxy pnpm --filter mobile test`
Expected: PASS.

```bash
git commit -m "fix(core): «Annulla» works for 60 seconds" -m "The user decided on 2026-12-06. The toasts last 5 s on both apps, so no toast outlives the window." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src apps/web/src/server/trpc/routers/transactions.ts apps/web/src/server/write apps/mobile/src/db docs/superpowers/specs/2026-09-10-saldo-poc-spec.md docs/superpowers/specs/2026-11-19-web-client-trpc.html
```

Before the commit, run `git status --short -- packages/core/src apps/web/src/server/write apps/mobile/src/db`: only
the files of this task may show. If another file shows, leave it out of the pathspec and report it.

---

### Task 5 (core): A series that has not started changes in place (U4)

**Files:**
- Modify: `packages/core/src/recurrencePlans.ts:114-180` (`changePlan`), `:210-215` (comment of
  `planRecurrenceFormSave`)
- Modify: `packages/core/src/recurrencePlans.test.ts` (`describe('planRecurrenceFormSave (D3)')`)
- Modify: `apps/web/src/server/write/recurrences.test.ts` (one regression test)
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` §5.9 («Redesign 3.6 (Profile).» paragraph)

- [x] **Step 1: Write the failing core tests**

In `packages/core/src/recurrencePlans.test.ts`, inside `describe('planRecurrenceFormSave (D3)', …)`, after the test
`'writes nothing when nothing changed'`, add:

```ts
  it('renames a series with no recorded row in place (bug 3.6i: a rename replaced it with a new series id)', () => {
    const future = { ...RENT, startDate: '2026-09-27' };
    const rows = [occurrence('2026-09-27'), occurrence('2026-10-27')];
    const result = planRecurrenceFormSave({
      ...BASE,
      recurrence: future,
      occurrences: rows,
      values: values({ amount: 80000, description: 'Casa' }),
    });
    expect(result).toEqual({
      ok: true,
      plan: {
        changed: true,
        updateOccurrenceIds: ['rec-rent:2026-09-27', 'rec-rent:2026-10-27'],
        tombstoneOccurrenceIds: [],
        current: {
          endDate: null,
          template: { ...TEMPLATE, amount: 80000, description: 'Casa' },
          delete: false,
        },
        create: null,
      },
    });
  });

  it('keeps the id of a series with no recorded row when the end moves with the name (3.6i, U4)', () => {
    const future = { ...RENT, startDate: '2026-09-27' };
    const rows = [occurrence('2026-09-27'), occurrence('2026-10-27')];
    const result = planRecurrenceFormSave({
      ...BASE,
      recurrence: future,
      occurrences: rows,
      values: values({
        description: 'Casa',
        rule: { frequency: 'monthly', interval: 1, endDate: '2026-09-30' },
      }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.create).toBeNull();
    expect(result.plan.current.delete).toBe(false);
    expect(result.plan.current.endDate).toBe('2026-09-30');
    expect(result.plan.updateOccurrenceIds).toEqual(['rec-rent:2026-09-27']);
    expect(result.plan.tombstoneOccurrenceIds).toEqual(['rec-rent:2026-10-27']);
  });

  it('still splits a series with no recorded row on a new cadence (3.6i, I6)', () => {
    const future = { ...RENT, startDate: '2026-09-27' };
    const result = planRecurrenceFormSave({
      ...BASE,
      recurrence: future,
      occurrences: [occurrence('2026-09-27')],
      values: values({ rule: { frequency: 'weekly', interval: 1, endDate: null } }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.current.delete).toBe(true);
    expect(result.plan.create).toMatchObject({ id: 'rec-new', frequency: 'weekly' });
  });
```

- [x] **Step 2: Run them and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/recurrencePlans.test.ts`
Expected: FAIL on the first two new tests (the plan deletes the series and creates `rec-new`). The third passes.

- [x] **Step 3: Change `changePlan`**

In `packages/core/src/recurrencePlans.ts`, in `changePlan`, replace the lines from `const upcoming = …` to the `if`
of the same-series branch (included) with:

```ts
  const upcoming = occurrences.filter((row) => row.date > today);
  const past = occurrences.filter((row) => row.date <= today);
  // A series with no row recorded yet has nothing to keep: a new amount or name edits it in place, whatever the
  // scope. The id stays and the upcoming rows take the new values (3.6i, U4). The ids are fixed
  // (`${recurrenceId}:${date}`), so the rows are updated, never tombstoned and made again.
  const started = past.length > 0;
  const rewrite = templateChanged && (scope === 'all' || !started);
  const currentTemplate = rewrite ? template : recurrence.template;

  // The same series goes on: the end moves, and «Anche quelle già registrate» rewrites every row.
  if (!cadenceChanged && !(templateChanged && scope === 'following' && started)) {
```

Leave the rest of the function as it is. The split branch keeps `const keepsPast = past.length > 0;`.

Replace the comment of `planRecurrenceFormSave` with:

```ts
/**
 * «Salva» of «Modifica ricorrenza» (redesign 3.6, D3). Amount and name follow the scope: «Le prossime» splits the
 * series at its next date, «Anche quelle già registrate» rewrites the rows already recorded too. A series with no
 * recorded row changes in place, whatever the scope (3.6i, U4). Cadence and end follow the rule of
 * `planRecurrenceRuleChange`: a new cadence always splits. A series that has ended is read-only.
 */
```

- [x] **Step 4: Run the core tests**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/recurrencePlans.test.ts`
Expected: PASS, the old tests too (their fixture has rows on 2026-07-27 and 2026-08-27, before `TODAY`).

- [x] **Step 5: Add the web integration test**

In `apps/web/src/server/write/recurrences.test.ts`, inside `describe('saveRecurrenceForm (redesign 3.6, D2, D3)')`,
add:

```ts
  it('renames a series with no recorded row in place (bug 3.6i: the rename replaced it with a new series id)', async () => {
    userId = (await createTestSession(harness.db)).userId;
    await seedOnboarded(harness.db, userId);
    const gym = { ...template, description: 'Palestra' };
    await writeChanges(
      harness.db,
      userId,
      [
        {
          entity: 'recurrence',
          id: 'rec-gym',
          data: {
            id: 'rec-gym',
            frequency: 'monthly',
            interval: 1,
            startDate: '2026-10-03',
            endDate: null,
            template: gym,
            ...created,
            deletedAt: null,
          },
        },
        {
          entity: 'transaction',
          id: 'rec-gym:2026-10-03',
          data: {
            id: 'rec-gym:2026-10-03',
            ...gym,
            date: '2026-10-03',
            note: null,
            recurrenceId: 'rec-gym',
            ...created,
            deletedAt: null,
          },
        },
      ],
      FIXTURE_NOW,
    );
    const result = await saveRecurrenceForm(
      harness.db,
      userId,
      { ...input, id: 'rec-gym', buffer: '800', description: 'Piscina', scope: 'following' },
      FIXTURE_NOW,
    );
    expect(result).toEqual({ ok: true, id: 'rec-gym' });
    const after = await data();
    expect(after.recurrences.map((row) => [row.id, row.template.description])).toEqual([
      ['rec-gym', 'Piscina'],
    ]);
    expect(
      after.transactions
        .filter((row) => row.recurrenceId === 'rec-gym')
        .map((row) => [row.id, row.description]),
    ).toEqual([['rec-gym:2026-10-03', 'Piscina']]);
  });
```

`template.amount` is 80000 in this file, so `buffer: '800'` keeps the amount. The horizon ends on 2026-10-31: no
other row is due.

Run: `rtk proxy pnpm --filter web exec vitest run src/server/write/recurrences.test.ts`
Expected: PASS.

Run: `rtk proxy pnpm --filter mobile exec jest src/db/recurrenceService.test.ts`
Expected: PASS. If a phone test expected a split of a series without a recorded row, stop and report it.

- [x] **Step 6: Amend the spec and commit**

In §5.9, in the paragraph «**Redesign 3.6 (Profile).**», replace the sentence
`A new cadence always splits the series (`planRecurrenceRuleChange`).` with:

```markdown
A series with no recorded row yet (no live row dated up to today) changes in place, whatever the scope: it keeps
its id, and its upcoming rows take the new amount and name (3.6i; the user reported the bug on 2026-12-06). So
«Le modifiche valgono per» shows only for a series with recorded rows, on both apps. A new cadence always splits the
series (`planRecurrenceRuleChange`), also a series with no recorded row.
```

```bash
git commit -m "fix(core): a series with no recorded row changes in place" -m "A rename or a new amount kept the scope «Le prossime» and replaced the series with a new id (bug of 2026-12-06)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/recurrencePlans.ts packages/core/src/recurrencePlans.test.ts apps/web/src/server/write/recurrences.test.ts docs/superpowers/specs/2026-09-10-saldo-poc-spec.md
```

---

### Task 6 (core): Templates and budgets are uses of a category (U5)

This task changes the plan shape of the archive. The web server and the phone service read it, so the task fixes them
in the same commit. The confirm screens change in Tasks 10 and 15.

**Files:**
- Modify: `packages/core/src/categoryPlans.ts:1-61` (list view), `:136-304` (archive, undo)
- Modify: `packages/core/src/categoryPlans.test.ts`
- Modify: `packages/core/src/assistant/write/shared.ts:82-91,117-137`, `packages/core/src/assistant/write/categories.ts:173`
- Modify: `apps/web/src/server/write/categories.ts` (error type, archive writes, undo schema, undo writes),
  `apps/web/src/server/write/categories.test.ts`, `apps/web/src/features/categories/writeErrors.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/categories.ts:31-35`,
  `apps/web/src/server/trpc/routers/profile/menu.ts:47-51`, `apps/web/src/server/trpc/routers/profile/categories.test.ts:110-117`
- Modify: `apps/mobile/src/db/adminService.ts:159-244`, `apps/mobile/src/db/adminService.test.ts:264`,
  `apps/mobile/src/features/categories/useCategoryList.ts`, `apps/mobile/src/features/profile/useProfileMenu.ts:41`,
  `apps/mobile/app/category/edit/[id].tsx:50-57`
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` §5.11

- [x] **Step 1: Write the failing core tests**

In `packages/core/src/categoryPlans.test.ts`:

1. Add `archiveMovedCount` to the import of `./categoryPlans`.

2. Replace the `describe('categoryListView (redesign 3.6)', …)` block:

```ts
describe('categoryListView (redesign 3.6)', () => {
  it('lists each direction with the children under their parent, the uses of every date, and the own budget', () => {
    const view = categoryListView({
      categories: CATEGORIES,
      transactions: TRANSACTIONS,
      recurrences: [recurrence('r-bar', 'bar')],
      budgets: BUDGETS,
    });
    expect(view.expense.map((row) => row.category.id)).toEqual(['food', 'home']);
    expect(view.expense[0]).toMatchObject({ uses: 2, budget: 30000 });
    expect(view.expense[0]?.children.map((row) => [row.category.id, row.uses, row.budget])).toEqual(
      [['bar', 1, null]],
    );
    expect(view.expense[1]?.budget).toBeNull();
    expect(view.income.map((row) => row.category.id)).toEqual(['salary']);
    expect(view.archivedCount).toBe(1);
  });

  it('counts what «Archivia» takes: transactions, templates and budgets of the category and its children (3.6i, U5)', () => {
    const view = categoryListView({
      categories: CATEGORIES,
      transactions: TRANSACTIONS,
      recurrences: [recurrence('r-bar', 'bar')],
      budgets: BUDGETS,
    });
    expect(view.expense[0]?.archive).toEqual({ transactions: 2, recurrences: 1, budgets: 2 });
    expect(view.expense[0]?.children[0]?.archive).toEqual({
      transactions: 1,
      recurrences: 1,
      budgets: 0,
    });
    // «home» has no transaction, but the shared budget holds it.
    expect(view.expense[1]?.archive).toEqual({ transactions: 0, recurrences: 0, budgets: 1 });
  });
});
```

3. Replace the `describe('planArchiveCategory', …)` block:

```ts
describe('planArchiveCategory', () => {
  const input = {
    categoryId: 'food',
    moveToId: 'home',
    categories: CATEGORIES,
    transactions: TRANSACTIONS,
    recurrences: [recurrence('r-food', 'food'), recurrence('r-home', 'home')],
    budgets: BUDGETS,
  };

  it('archives the children with the category and moves their rows too, budgets without duplicates (3.6i, U5)', () => {
    const result = planArchiveCategory(input);
    expect(result).toEqual({
      ok: true,
      plan: {
        archiveCategoryIds: ['bar', 'food'],
        moves: [
          { fromId: 'bar', transactionIds: ['t2'], recurrenceIds: [] },
          { fromId: 'food', transactionIds: ['t1'], recurrenceIds: ['r-food'] },
        ],
        budgetEdits: [
          { id: 'b-food', categoryIds: ['home'], previousCategoryIds: ['food'] },
          { id: 'b-mix', categoryIds: ['home'], previousCategoryIds: ['food', 'home'] },
        ],
      },
    });
    // The confirm says what moves: the toast count is the same number.
    expect(result.ok && result.plan !== null && archiveMovedCount(result.plan.moves)).toBe(2);
  });

  it('leaves a child that was archived before with its own rows', () => {
    const retro = category('retro', { parentId: 'food', archivedAt: '2026-02-01T10:00:00.000Z' });
    const result = planArchiveCategory({
      ...input,
      categories: [...CATEGORIES, retro],
      transactions: [...TRANSACTIONS, transaction('t-retro', 'retro')],
    });
    if (!result.ok || result.plan === null) throw new Error('no plan');
    expect(result.plan.archiveCategoryIds).toEqual(['bar', 'food']);
    expect(result.plan.moves.flatMap((move) => move.transactionIds)).not.toContain('t-retro');
  });

  it('refuses an archive without a target while a template or a budget uses the category (bug 3.6i: a category with 0 transactions archived and left them behind)', () => {
    const lone = category('lone', { sortOrder: 2 });
    const base = {
      categoryId: 'lone',
      moveToId: null,
      categories: [...CATEGORIES, lone],
      transactions: [],
      recurrences: [],
      budgets: [],
    };
    expect(planArchiveCategory({ ...base, recurrences: [recurrence('r-lone', 'lone')] })).toEqual({
      ok: false,
      reason: 'moveRequired',
    });
    expect(planArchiveCategory({ ...base, budgets: [budget('b-lone', ['lone'])] })).toEqual({
      ok: false,
      reason: 'moveRequired',
    });
    // A template on a live child counts for its parent.
    expect(planArchiveCategory({ ...input, moveToId: null, budgets: [] })).toEqual({
      ok: false,
      reason: 'moveRequired',
    });
    // Nothing uses it, or only transactions: the archive goes on, and the rows keep the category.
    expect(planArchiveCategory(base)).toEqual({
      ok: true,
      plan: { archiveCategoryIds: ['lone'], moves: [], budgetEdits: [] },
    });
    expect(
      planArchiveCategory({ ...base, transactions: [transaction('t-lone', 'lone')] }),
    ).toMatchObject({ ok: true });
  });

  it('refuses a child, the other direction or an unknown id as the target', () => {
    expect(planArchiveCategory({ ...input, moveToId: 'bar' })).toEqual({
      ok: false,
      reason: 'moveInvalid',
    });
    expect(planArchiveCategory({ ...input, moveToId: 'salary' })).toEqual({
      ok: false,
      reason: 'moveInvalid',
    });
    expect(planArchiveCategory({ ...input, categoryId: 'nope' })).toEqual({
      ok: false,
      reason: 'notFound',
    });
    expect(planArchiveCategory({ ...input, categoryId: 'old' })).toEqual({ ok: true, plan: null });
  });
});
```

4. In `describe('canUndoArchiveCategory (D4)', …)`, replace the `transactions` line of `state` with:

```ts
    transactions: [
      { id: 't1', categoryId: 'home', deletedAt: null },
      { id: 't2', categoryId: 'home', deletedAt: null },
    ],
```

Replace the `recategorised` object with:

```ts
    const recategorised = {
      ...state,
      transactions: [
        { id: 't1', categoryId: 'bar', deletedAt: null },
        { id: 't2', categoryId: 'home', deletedAt: null },
      ],
    };
```

At the end of the test `'refuses a crafted token: …'`, add:

```ts
    const strayMove = {
      ...undo,
      moves: [{ fromId: 'home', transactionIds: ['t1'], recurrenceIds: [] }],
    };
    expect(canUndoArchiveCategory(strayMove, state, NOW)).toBe(false);
    expect(canUndoArchiveCategory({ ...undo, moveToId: 'bar' }, state, NOW)).toBe(false);
```

- [x] **Step 2: Run them and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/categoryPlans.test.ts`
Expected: FAIL (type errors: `recurrences`, `archive`, `moves`, `archiveMovedCount`, `moveRequired` do not exist).

- [x] **Step 3: Change the list view**

In `packages/core/src/categoryPlans.ts`, keep the imports. Replace the lines from `/** One row of Categorie` to the
end of `categoryListView` (lines 8–61) with:

```ts
/** What «Archivia» takes with it (§5.11, 3.6i U5): the rows that name the category or one of its live children. */
export interface CategoryArchiveUses {
  /** Live transactions of any date. */
  transactions: number;
  /** Live recurrences whose template names one of the categories, ended ones too. */
  recurrences: number;
  /** Live budgets that hold one of the categories. */
  budgets: number;
}

/** One row of Categorie (redesign 3.6, §6.19): a top-level category with its children under it. */
export interface CategoryListRow {
  category: Category;
  /** Live transactions of any date, children folded into their parent («{n} movimenti»). */
  uses: number;
  /** «Budget {x}/mese»: the amount of the budget that covers only this category, or null. */
  budget: MinorUnits | null;
  /** What the confirm of «Archivia» counts and moves: the category and its live children (3.6i). */
  archive: CategoryArchiveUses;
  children: CategoryListRow[];
}

export interface CategoryListView {
  expense: CategoryListRow[];
  income: CategoryListRow[];
  /** «Archiviate ({n})». */
  archivedCount: number;
}

/** The categories that «Archivia» archives: the live children first, then the category (§5.11). */
function archiveSetOf(categories: readonly Category[], category: Category): string[] {
  const children = categories.filter(
    (row) => row.parentId === category.id && row.archivedAt === null && row.deletedAt === null,
  );
  return [...children.map((row) => row.id), category.id];
}

interface UsageIndex {
  transactions: ReadonlyMap<string, number>;
  recurrences: ReadonlyMap<string, number>;
  budgets: readonly Budget[];
}

function countIds(ids: readonly (string | null)[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of ids) {
    if (id === null) continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** The live uses of each category id, read once for many rows. */
function usageIndex(
  transactions: readonly Pick<Transaction, 'categoryId' | 'deletedAt'>[],
  recurrences: readonly Pick<Recurrence, 'template' | 'deletedAt'>[],
  budgets: readonly Budget[],
): UsageIndex {
  return {
    transactions: countIds(
      transactions.filter((row) => row.deletedAt === null).map((row) => row.categoryId),
    ),
    recurrences: countIds(
      recurrences.filter((row) => row.deletedAt === null).map((row) => row.template.categoryId),
    ),
    budgets: budgets.filter((row) => row.deletedAt === null),
  };
}

function usesOf(index: UsageIndex, ids: readonly string[]): CategoryArchiveUses {
  const set = new Set(ids);
  let transactions = 0;
  let recurrences = 0;
  for (const id of set) {
    transactions += index.transactions.get(id) ?? 0;
    recurrences += index.recurrences.get(id) ?? 0;
  }
  const budgets = index.budgets.filter((row) => row.categoryIds.some((id) => set.has(id))).length;
  return { transactions, recurrences, budgets };
}

/**
 * Categorie (redesign 3.6): one list for each direction, each top-level category with its live children, in display
 * order. The count covers every date: the list answers «what happens if I archive this», not «what did I spend».
 */
export function categoryListView(input: {
  categories: readonly Category[];
  transactions: readonly Transaction[];
  recurrences: readonly Recurrence[];
  budgets: readonly Budget[];
}): CategoryListView {
  const direct = new Map<string, number>();
  for (const row of input.transactions) {
    if (row.deletedAt !== null || row.categoryId === null) continue;
    direct.set(row.categoryId, (direct.get(row.categoryId) ?? 0) + 1);
  }
  const uses = rollUpCategoryUsage(input.categories, direct);
  const index = usageIndex(input.transactions, input.recurrences, input.budgets);
  const liveBudgets = index.budgets;
  const row = (category: Category, children: CategoryListRow[]): CategoryListRow => ({
    category,
    uses: uses.get(category.id) ?? 0,
    budget: singleCategoryBudget(liveBudgets, category.id)?.amount ?? null,
    archive: usesOf(index, archiveSetOf(input.categories, category)),
    children,
  });
  const rows = (direction: Category['direction']) =>
    topLevelCategories(input.categories, direction).map((parent) =>
      row(
        parent,
        childCategories(input.categories, parent.id).map((child) => row(child, [])),
      ),
    );
  return {
    expense: rows('expense'),
    income: rows('income'),
    archivedCount: input.categories.filter(
      (category) => category.deletedAt === null && category.archivedAt !== null,
    ).length,
  };
}
```

- [x] **Step 4: Change the archive and its undo**

In `packages/core/src/categoryPlans.ts`, replace everything from `export interface ArchiveCategoryPlan {` to the end of
the file with:

```ts
/** The rows that leave one archived category for `moveToId`. */
export interface ArchiveCategoryMove {
  /** The archived category that the rows leave: «Annulla» puts them back on it. */
  fromId: string;
  transactionIds: string[];
  recurrenceIds: string[];
}

export interface ArchiveCategoryPlan {
  /** The live children first, then the category. */
  archiveCategoryIds: string[];
  /** With `moveToId`: for each archived category that has rows, its live transactions and recurrences. */
  moves: ArchiveCategoryMove[];
  /** Live budgets that hold an archived category: it is replaced by `moveToId`, without duplicates. */
  budgetEdits: BudgetCategoriesEdit[];
}

export type ArchiveCategoryResult =
  | { ok: true; plan: ArchiveCategoryPlan | null }
  | { ok: false; reason: 'notFound' | 'moveInvalid' | 'moveRequired' };

/** How many transactions a plan or an undo moves: «{n} transazioni spostate». */
export function archiveMovedCount(moves: readonly ArchiveCategoryMove[]): number {
  return moves.reduce((sum, move) => sum + move.transactionIds.length, 0);
}

/**
 * «Archivia» of a category (§5.11, redesign 3.6, 3.6i U5). The live children follow their parent. With `moveToId`, the
 * transactions, recurrence templates and budgets of the category and of its children move to it. Without it, a
 * category that a template or a budget uses is refused (`moveRequired`): a template would make new rows on an archived
 * category. Transactions alone keep the archived category. The plan is null for a category that is archived already:
 * the app writes nothing.
 */
export function planArchiveCategory(input: {
  categoryId: string;
  moveToId: string | null;
  categories: readonly Category[];
  transactions: readonly Transaction[];
  recurrences: readonly Recurrence[];
  budgets: readonly Budget[];
}): ArchiveCategoryResult {
  const category = input.categories.find(
    (row) => row.id === input.categoryId && row.deletedAt === null,
  );
  if (category === undefined) return { ok: false, reason: 'notFound' };
  if (category.archivedAt !== null) return { ok: true, plan: null };
  const { moveToId } = input;
  if (
    moveToId !== null &&
    !movableTargets(input.categories, category).some(
      (target) => target.id === moveToId && target.deletedAt === null,
    )
  ) {
    return { ok: false, reason: 'moveInvalid' };
  }
  const archiveCategoryIds = archiveSetOf(input.categories, category);
  const plan: ArchiveCategoryPlan = { archiveCategoryIds, moves: [], budgetEdits: [] };
  if (moveToId === null) {
    const uses = usesOf(
      usageIndex(input.transactions, input.recurrences, input.budgets),
      archiveCategoryIds,
    );
    if (uses.recurrences > 0 || uses.budgets > 0) return { ok: false, reason: 'moveRequired' };
    return { ok: true, plan };
  }
  const archived = new Set(archiveCategoryIds);
  plan.moves = archiveCategoryIds
    .map((fromId) => ({
      fromId,
      transactionIds: input.transactions
        .filter((row) => row.deletedAt === null && row.categoryId === fromId)
        .map((row) => row.id),
      recurrenceIds: input.recurrences
        .filter((row) => row.deletedAt === null && row.template.categoryId === fromId)
        .map((row) => row.id),
    }))
    .filter((move) => move.transactionIds.length + move.recurrenceIds.length > 0);
  plan.budgetEdits = input.budgets
    .filter((row) => row.deletedAt === null && row.categoryIds.some((id) => archived.has(id)))
    .map((row) => ({
      id: row.id,
      categoryIds: replaceCategories(row.categoryIds, archived, moveToId),
      previousCategoryIds: [...row.categoryIds],
    }));
  return { ok: true, plan };
}

function replaceCategories(ids: readonly string[], from: ReadonlySet<string>, to: string): string[] {
  return [...new Set(ids.map((each) => (from.has(each) ? to : each)))];
}

/** What «Archivia» returns for «Annulla» (redesign 3.6, D4): a full revert of the plan. */
export interface ArchiveCategoryUndo {
  categoryId: string;
  moveToId: string | null;
  /** The instant the plan wrote into `archivedAt` of every archived row. */
  archivedAt: string;
  archivedCategoryIds: string[];
  /** The rows that moved, grouped by the archived category that each one left. */
  moves: ArchiveCategoryMove[];
  budgets: { id: string; categoryIdsBefore: string[]; categoryIdsAfter: string[] }[];
}

export function archiveCategoryUndo(input: {
  categoryId: string;
  moveToId: string | null;
  plan: ArchiveCategoryPlan;
  archivedAt: string;
}): ArchiveCategoryUndo {
  return {
    categoryId: input.categoryId,
    moveToId: input.moveToId,
    archivedAt: input.archivedAt,
    archivedCategoryIds: [...input.plan.archiveCategoryIds],
    moves: input.plan.moves.map((move) => ({
      fromId: move.fromId,
      transactionIds: [...move.transactionIds],
      recurrenceIds: [...move.recurrenceIds],
    })),
    budgets: input.plan.budgetEdits.map((edit) => ({
      id: edit.id,
      categoryIdsBefore: [...edit.previousCategoryIds],
      categoryIdsAfter: [...edit.categoryIds],
    })),
  };
}

/** The rows that «Annulla» reads, by the ids of the token. */
export interface ArchiveCategoryUndoState {
  categories: readonly Category[];
  transactions: readonly Pick<Transaction, 'id' | 'categoryId' | 'deletedAt'>[];
  recurrences: readonly Pick<Recurrence, 'id' | 'template' | 'deletedAt'>[];
  budgets: readonly Pick<Budget, 'id' | 'categoryIds' | 'deletedAt'>[];
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((each, index) => each === b[index]);

/**
 * «Annulla» after «Archivia» (D4). True only inside `UNDO_WINDOW_MS`, while every row of the token is as the archive
 * left it. A crafted token can only undo an archive: each archived row is the category or one of its children, each
 * moved row left an archived category and points at `moveToId`, and each budget change is the replacement of the
 * archived categories by `moveToId`.
 */
export function canUndoArchiveCategory(
  undo: ArchiveCategoryUndo,
  state: ArchiveCategoryUndoState,
  nowMs: number,
): boolean {
  if (!withinUndoWindow(undo.archivedAt, nowMs)) return false;
  if (!undo.archivedCategoryIds.includes(undo.categoryId)) return false;
  const categories = new Map(state.categories.map((row) => [row.id, row]));
  for (const id of undo.archivedCategoryIds) {
    const row = categories.get(id);
    if (row === undefined || row.deletedAt !== null || row.archivedAt !== undo.archivedAt) {
      return false;
    }
    if (id !== undo.categoryId && row.parentId !== undo.categoryId) return false;
  }
  if (undo.moveToId === null) return undo.moves.length === 0 && undo.budgets.length === 0;
  const { moveToId } = undo;
  const archived = new Set(undo.archivedCategoryIds);
  if (archived.has(moveToId)) return false;
  const transactions = new Map(state.transactions.map((row) => [row.id, row]));
  const recurrences = new Map(state.recurrences.map((row) => [row.id, row]));
  for (const move of undo.moves) {
    if (!archived.has(move.fromId)) return false;
    for (const id of move.transactionIds) {
      const row = transactions.get(id);
      if (row === undefined || row.deletedAt !== null || row.categoryId !== moveToId) return false;
    }
    for (const id of move.recurrenceIds) {
      const row = recurrences.get(id);
      if (row === undefined || row.deletedAt !== null || row.template.categoryId !== moveToId) {
        return false;
      }
    }
  }
  const budgets = new Map(state.budgets.map((row) => [row.id, row]));
  for (const edit of undo.budgets) {
    const row = budgets.get(edit.id);
    if (row === undefined || row.deletedAt !== null) return false;
    if (!sameIds(row.categoryIds, edit.categoryIdsAfter)) return false;
    if (!edit.categoryIdsBefore.some((id) => archived.has(id))) return false;
    const derived = replaceCategories(edit.categoryIdsBefore, archived, moveToId);
    if (!sameIds(derived, edit.categoryIdsAfter)) return false;
  }
  return true;
}
```

- [x] **Step 5: Add `moveRequired` to the MCP refusals**

In `packages/core/src/assistant/write/shared.ts`, add `| 'moveRequired'` after `| 'moveInvalid'` in
`WriteRefusalCode`, and add this entry after `moveInvalid` in `ERRORS`:

```ts
  moveRequired: () =>
    'A recurring template or a budget still uses this category or one of its subcategories. Pass moveToId, a live category of the same direction from list_categories, so they move with the archive.',
```

In `packages/core/src/assistant/write/categories.ts:173`, in the description of `archive_category`, replace
`every transaction, recurring template and budget that uses the category moves to that one, in the same write; without it, transactions keep the archived category.`
with
`every transaction, recurring template and budget that uses the category or one of its subcategories moves to that one, in the same write. Without it, transactions keep the archived category, and the archive is refused while a recurring template or a budget uses it.`

- [x] **Step 6: Run the core suite**

Run: `rtk proxy pnpm --filter @saldo/core test`
Expected: PASS.

- [x] **Step 7: Fix the web server**

In `apps/web/src/server/write/categories.ts`:

1. Add `archiveMovedCount` to the import of `@saldo/core`.
2. Line 31: `export type CategoryWriteError = WriteError | 'parentInvalid' | 'moveInvalid' | 'moveRequired';`
3. In `archiveCategoryWithUndo`, replace the two loops over `plan.moveTransactionIds` and `plan.moveRecurrenceIds`
   with:

```ts
        for (const move of plan.moves) {
          for (const rowId of move.transactionIds) {
            const row = data.transactions.find((each) => each.id === rowId);
            if (row === undefined) continue;
            writes.push({
              entity: 'transaction',
              id: row.id,
              data: { ...unstamped(row), categoryId: moveToId },
              basis: row.updatedAt,
            });
          }
          for (const rowId of move.recurrenceIds) {
            const row = data.recurrences.find((each) => each.id === rowId);
            if (row === undefined) continue;
            writes.push({
              entity: 'recurrence',
              id: row.id,
              data: { ...unstamped(row), template: { ...row.template, categoryId: moveToId } },
              basis: row.updatedAt,
            });
          }
        }
```

   and replace `moved: plan.moveTransactionIds.length,` with `moved: archiveMovedCount(plan.moves),`. Change the
   comment of the function: `With `moveToId`, the category's\n * transactions, …` → `With `moveToId`, the
   transactions, recurrence templates and budgets of the category and of its children move to the target in the same
   batch. Without it, a category that a template or a budget uses is `moveRequired`.`

4. Replace `archiveCategoryUndoSchema` with:

```ts
const moveSchema = z.object({
  fromId: rowId,
  transactionIds: z.array(rowId).max(20_000),
  recurrenceIds: z.array(rowId).max(1_000),
});

/** The token as the client sends it back. `canUndoArchiveCategory` bounds each field against the stored rows. */
export const archiveCategoryUndoSchema = z.object({
  categoryId: rowId,
  moveToId: rowId.nullable(),
  archivedAt: z.iso.datetime(),
  archivedCategoryIds: z.array(rowId).max(200),
  moves: z
    .array(moveSchema)
    .max(200)
    .refine(
      (moves) =>
        moves.reduce((sum, move) => sum + move.transactionIds.length, 0) <= 20_000 &&
        moves.reduce((sum, move) => sum + move.recurrenceIds.length, 0) <= 1_000,
      'Too many rows',
    ),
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
```

5. In `undoArchiveCategory`, replace the two read loops (`for (const id of undo.movedTransactionIds)` and
   `for (const id of undo.movedRecurrenceIds)`) with:

```ts
      const transactions: { row: Transaction; fromId: string }[] = [];
      const recurrences: { row: Recurrence; fromId: string }[] = [];
      for (const move of undo.moves) {
        for (const id of move.transactionIds) {
          const found = await loadRow(tx, userId, 'transaction', id);
          if (found.status !== 'found') return conflict;
          transactions.push({ row: found.row, fromId: move.fromId });
        }
        for (const id of move.recurrenceIds) {
          const found = await loadRow(tx, userId, 'recurrence', id);
          if (found.status !== 'found') return conflict;
          recurrences.push({ row: found.row, fromId: move.fromId });
        }
      }
```

   Delete the two old declarations `const transactions: Transaction[] = [];` and `const recurrences: Recurrence[] = [];`.
   Replace the `state` line with:

```ts
      const state = {
        categories,
        transactions: transactions.map((each) => each.row),
        recurrences: recurrences.map((each) => each.row),
        budgets,
      };
```

   Replace the two write maps of transactions and recurrences with:

```ts
        ...transactions.map(({ row, fromId }) => ({
          entity: 'transaction' as const,
          id: row.id,
          data: { ...unstamped(row), categoryId: fromId },
          basis: row.updatedAt,
        })),
        ...recurrences.map(({ row, fromId }) => ({
          entity: 'recurrence' as const,
          id: row.id,
          data: { ...unstamped(row), template: { ...row.template, categoryId: fromId } },
          basis: row.updatedAt,
        })),
```

In `apps/web/src/features/categories/writeErrors.ts`, add `error_moveRequired: string;` to `ErrorLines` after
`error_moveInvalid`, and `moveRequired: lines.error_moveRequired,` after `moveInvalid` in the returned record.

In `apps/web/src/server/trpc/routers/profile/categories.ts:31-35` and `apps/web/src/server/trpc/routers/profile/menu.ts:47-51`,
add `recurrences: data.recurrences,` to the `categoryListView({ … })` input, after `transactions`.

- [x] **Step 8: Fix the web tests**

In `apps/web/src/server/trpc/routers/profile/categories.test.ts:115-116`, replace the two lines
`{ movedTransactionIds: [] },` and `{ movedRecurrenceIds: ['rec-x'] },` with:

```ts
      { moves: [] },
      { moves: [{ fromId: 'cat-sport', transactionIds: [], recurrenceIds: ['rec-x'] }] },
```

In `apps/web/src/server/write/categories.test.ts`:

1. In `archivedSport()`, after `await transaction('tx-1', 'cat-sport');`, add `await transaction('tx-gym', 'cat-gym');`,
   and change `expect(result.moved).toBe(1);` to `expect(result.moved).toBe(2);`.
2. In the test `'puts every row back as it was'`, after the line that checks `tx-1`, add:

```ts
    // The row of the child goes back to the child, not to the parent (3.6i, I8).
    expect(after.transactions.find((row) => row.id === 'tx-gym')?.categoryId).toBe('cat-gym');
```

   And before the undo call, add:

```ts
    expect((await data()).transactions.find((row) => row.id === 'tx-gym')?.categoryId).toBe(
      'cat-health',
    );
```

3. In `describe('archiveCategoryWithUndo and undoArchiveCategory (redesign 3.6, D4)')`, add:

```ts
  it('refuses an archive without a target while a template uses the category (bug 3.6i: it archived with 0 transactions and left the template behind)', async () => {
    await onboarded();
    await category('cat-sport');
    await recurrence('rec-1', 'cat-sport');
    expect(
      await archiveCategoryWithUndo(
        harness.db,
        userId,
        { id: 'cat-sport', moveToId: null },
        FIXTURE_NOW,
      ),
    ).toEqual({ ok: false, error: 'moveRequired' });
    expect((await find('cat-sport'))?.archivedAt).toBeNull();
  });
```

Run: `rtk proxy pnpm --filter web exec vitest run src/server/write/categories.test.ts src/server/trpc/routers/profile/categories.test.ts src/server/trpc/routers/profile/menu.test.ts`
Expected: PASS.

- [x] **Step 9: Fix the phone service and its callers**

In `apps/mobile/src/db/adminService.ts`, in `archiveCategory`, replace the `if (moveToId !== null) { … }` block with:

```ts
    if (moveToId !== null) {
      for (const move of plan.moves) {
        for (const id of move.transactionIds) {
          repos.transactions.update(id, { categoryId: moveToId });
        }
        for (const row of move.recurrenceIds.map((id) => repos.recurrences.byId(id))) {
          if (row === null) continue;
          repos.recurrences.update(row.id, { template: { ...row.template, categoryId: moveToId } });
        }
      }
    }
```

In `undoArchiveCategory`, replace the body of `db.transaction(() => { … })` with:

```ts
    const transactionIds = undo.moves.flatMap((move) => move.transactionIds);
    const recurrences = undo.moves
      .flatMap((move) => move.recurrenceIds)
      .map((id) => repos.recurrences.byId(id))
      .filter(present);
    const state = {
      categories: repos.categories.list(),
      transactions: transactionIds.map((id) => repos.transactions.byId(id)).filter(present),
      recurrences,
      budgets: undo.budgets.map((edit) => repos.budgets.byId(edit.id)).filter(present),
    };
    if (!canUndoArchiveCategory(undo, state, nowMs)) return false;
    for (const id of undo.archivedCategoryIds) {
      repos.categories.update(id, { archivedAt: null });
    }
    // Each row goes back to the category it left: a child's row to the child (3.6i, I8).
    for (const move of undo.moves) {
      for (const id of move.transactionIds) {
        repos.transactions.update(id, { categoryId: move.fromId });
      }
      for (const id of move.recurrenceIds) {
        const row = repos.recurrences.byId(id);
        if (row === null) continue;
        repos.recurrences.update(id, { template: { ...row.template, categoryId: move.fromId } });
      }
    }
    for (const edit of undo.budgets) {
      repos.budgets.update(edit.id, { categoryIds: edit.categoryIdsBefore });
    }
    return true;
```

In `apps/mobile/src/db/adminService.test.ts:264`, replace
`expect(undo?.movedRecurrenceIds).toEqual(['rec-1']);` with:

```ts
    expect(undo?.moves).toEqual([{ fromId: 'cat-food', transactionIds: [], recurrenceIds: ['rec-1'] }]);
```

In the same file, in `describe('archiveCategory with «Annulla» …')`, add:

```ts
  it('is refused without a target while a template uses the category (bug 3.6i)', () => {
    const { db, repos } = setup();
    recurrence(repos, 'rec-1', 'cat-other');
    expect(() =>
      archiveCategory(db, repos, { categoryId: 'cat-other', moveToId: null, nowIso: NOW }),
    ).toThrow(/moveRequired/);
    expect(repos.categories.byId('cat-other')?.archivedAt).toBeNull();
  });
```

In `apps/mobile/app/category/edit/[id].tsx`, add `archiveMovedCount` to the import of `@saldo/core`, and replace
`count: undo.movedTransactionIds.length,` with `count: archiveMovedCount(undo.moves),`.

In `apps/mobile/src/features/categories/useCategoryList.ts`, add `useRecurrencesQuery` to the import of
`../../db/hooks`, add `const recurrences = useRecurrencesQuery();`, pass `recurrences: recurrences.rows` to
`categoryListView`, add `recurrences.rows` to the `useMemo` dependencies, and add `&& recurrences.loaded` to `loaded`.

In `apps/mobile/src/features/profile/useProfileMenu.ts:41`, replace the call with
`categoryListView({ categories, transactions: [], recurrences: [], budgets })` (the menu counts rows only).

Run: `rtk proxy pnpm --filter mobile exec jest src/db/adminService.test.ts`
Expected: PASS.

- [x] **Step 10: Amend the spec**

In §5.11, replace the bullet that starts with `- **Delete is not offered.**` (four lines, to `with "Ripristina".`)
with:

```markdown
- **Delete is not offered.** The **uses** of a category are the live transactions, the live recurrence templates
  (ended series too) and the live budgets that name the category or one of its live subcategories (3.6i; the user
  reported the bug on 2026-12-06). A category with 0 uses can be archived directly. When a category has uses, the
  confirm shows the three counts and asks for «Sposta in»: a live category of the same direction, not the category
  and not one of its subcategories. The apps always ask for it. Core refuses an archive without a target while a
  template or a budget uses the category (`moveRequired`), because a template would make new rows on an archived
  category. Without a target, transactions keep the archived category (the MCP tool only). Moving rewrites
  `categoryId` on the transactions and the templates, and `categoryIds` on the budgets. Archived categories are
  listed under "Archiviate" with "Ripristina".
```

In the paragraph «**Redesign 3.6.**» of §5.11, replace
`With «Sposta le transazioni in», the category's\nown transactions, recurrence templates and budgets move (`planArchiveCategory`).`
with
`With «Sposta in», the transactions, recurrence templates and budgets of the category and of its subcategories move (`planArchiveCategory`). «Annulla» puts each row back on the category it left.`

- [x] **Step 11: Typecheck and commit**

Run: `rtk proxy pnpm typecheck`
Expected: no `error TS`. The web `CategoryFormCard` and the phone `ArchiveCategoryConfirm` still read `row.uses`:
Tasks 10 and 15 change them.

```bash
git commit -m "fix(core): templates and budgets are uses of a category" -m "A category with 0 transactions archived without a target while templates or budgets used it (bug of 2026-12-06). The move covers the children, so the moved count is what the confirm shows." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/categoryPlans.ts packages/core/src/categoryPlans.test.ts packages/core/src/assistant/write/shared.ts packages/core/src/assistant/write/categories.ts apps/web/src/server/write/categories.ts apps/web/src/server/write/categories.test.ts apps/web/src/features/categories/writeErrors.ts apps/web/src/server/trpc/routers/profile/categories.ts apps/web/src/server/trpc/routers/profile/menu.ts apps/web/src/server/trpc/routers/profile/categories.test.ts apps/mobile/src/db/adminService.ts apps/mobile/src/db/adminService.test.ts apps/mobile/src/features/categories/useCategoryList.ts apps/mobile/src/features/profile/useProfileMenu.ts "apps/mobile/app/category/edit/[id].tsx" docs/superpowers/specs/2026-09-10-saldo-poc-spec.md
```

---

### Task 7 (core): The title of a series and the start of «Dopo N volte» (R6, R1, R2)

**Files:**
- Modify: `packages/core/src/views/recurrenceList.ts`, `packages/core/src/views/recurrenceList.test.ts`
- Modify: `packages/core/src/recurrencePlans.ts`, `packages/core/src/recurrencePlans.test.ts`
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` §5.9

- [x] **Step 1: Write the failing tests**

In `packages/core/src/views/recurrenceList.test.ts`, change the import to
`import { recurrenceListView, recurrenceTitle } from './recurrenceList';` and add at the end:

```ts
describe('recurrenceTitle (review 3.6 R6)', () => {
  it('names a series by its description, else the transfer label, else its category (bug: the web showed «—» for a transfer)', () => {
    expect(recurrenceTitle({ kind: 'expense', description: ' Affitto ' }, 'Casa', 'Transfer')).toBe(
      'Affitto',
    );
    expect(recurrenceTitle({ kind: 'transfer', description: '' }, null, 'Transfer')).toBe('Transfer');
    expect(recurrenceTitle({ kind: 'expense', description: '' }, 'Casa', 'Transfer')).toBe('Casa');
    expect(recurrenceTitle({ kind: 'income', description: '' }, null, 'Transfer')).toBe('');
  });
});
```

In `packages/core/src/recurrencePlans.test.ts`, add `endDateAfterCount` to the import of `./recurrence`, add
`recurrenceCountAnchor` to the import of `./recurrencePlans`, and add after `describe('nextOccurrences', …)`:

```ts
describe('recurrenceCountAnchor (review 3.6 R2)', () => {
  it('counts a new cadence from its first date after today, so «Dopo 6 volte» makes six rows (bug: the web counted from the old start and stopped the series)', () => {
    const cadence = { frequency: 'monthly' as const, interval: 2 };
    // Every two months from 27 January: the first date after 15 September is 27 September.
    const anchor = recurrenceCountAnchor(RENT, cadence, TODAY);
    expect(anchor).toBe('2026-09-27');
    const endDate = endDateAfterCount({ ...cadence, startDate: anchor }, 6);
    const result = planRecurrenceFormSave({
      ...BASE,
      values: {
        amount: 78000,
        description: 'Affitto',
        rule: { ...cadence, endDate },
        scope: 'following',
      },
    });
    if (!result.ok || result.plan.create === null) throw new Error('no new series');
    expect(result.plan.create).toMatchObject({ startDate: '2026-09-27', endDate });
    expect(nextOccurrences(result.plan.create, '2026-09-26', 10)).toHaveLength(6);
  });

  it('keeps the start of the series on the same cadence', () => {
    expect(recurrenceCountAnchor(RENT, { frequency: 'monthly', interval: 1 }, TODAY)).toBe(
      '2026-01-27',
    );
  });
});
```

- [x] **Step 2: Run them and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/views/recurrenceList.test.ts src/recurrencePlans.test.ts`
Expected: FAIL (`recurrenceTitle` and `recurrenceCountAnchor` do not exist).

- [x] **Step 3: Add the two rules**

At the end of `packages/core/src/views/recurrenceList.ts`, add:

```ts
/**
 * The title of a series (§6.33, review 3.6 R6): its description; else the transfer label for a transfer; else its
 * category name; else `''` (the app shows its «—»). Both apps call it, so a series has one name everywhere.
 */
export function recurrenceTitle(
  template: Pick<Recurrence['template'], 'kind' | 'description'>,
  categoryName: string | null,
  transferLabel: string,
): string {
  const description = template.description.trim();
  if (description !== '') return description;
  if (template.kind === 'transfer') return transferLabel;
  return categoryName ?? '';
}
```

In `packages/core/src/recurrencePlans.ts`, after `nextOccurrences`, add:

```ts
/**
 * Where «Dopo N volte» starts to count (§5.9, review 3.6 R2): the start of the series on the same cadence; else the
 * first date that the new cadence fires after today, where `planRecurrenceFormSave` starts the new series. Both apps
 * pass the result to `endDateAfterCount`.
 */
export function recurrenceCountAnchor(
  recurrence: Pick<Recurrence, 'frequency' | 'interval' | 'startDate'>,
  cadence: RecurrenceCadence,
  today: LocalDate,
): LocalDate {
  if (cadence.frequency === recurrence.frequency && cadence.interval === recurrence.interval) {
    return recurrence.startDate;
  }
  return (
    nextOccurrence({ ...cadence, startDate: recurrence.startDate, endDate: null }, today) ??
    recurrence.startDate
  );
}
```

- [x] **Step 4: Run the tests**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/views/recurrenceList.test.ts src/recurrencePlans.test.ts`
Expected: PASS.

- [x] **Step 5: Amend the spec and commit**

In §5.9, in the paragraph «**Redesign 3.6 (Profile).**», after the first sentence (the cadence chips), add:

```markdown
The title of a series is its description, else «Trasferimento» for a transfer, else its category name
(`recurrenceTitle`). «Dopo N volte» counts from the start of the series on the same cadence, and from the first date
of the new series on a new cadence (`recurrenceCountAnchor`). Both apps use these two rules (review of 3.6).
```

```bash
git commit -m "feat(core): one rule for the title of a series and for the start of «Dopo N volte»" -m "The web and the phone had their own versions, and they disagreed (review of 3.6, R2 and R6)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/views/recurrenceList.ts packages/core/src/views/recurrenceList.test.ts packages/core/src/recurrencePlans.ts packages/core/src/recurrencePlans.test.ts docs/superpowers/specs/2026-09-10-saldo-poc-spec.md
```

---

### Task 8 (core): The children take the new look of their parent (R3)

**Files:**
- Modify: `packages/core/src/categoryPlans.ts` (after `categoryLook`), `packages/core/src/categoryPlans.test.ts`
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` §5.11

- [x] **Step 1: Write the failing test**

In `packages/core/src/categoryPlans.test.ts`, add `childLookUpdates` to the import, and after
`describe('categoryLook (D5)', …)` add:

```ts
describe('childLookUpdates (review 3.6 R3)', () => {
  it('gives the new look of a main category to each child that differs, archived ones too (bug: the web left them on the old look)', () => {
    const kid = category('kid', {
      parentId: 'food',
      icon: 'old',
      colorIndex: 2,
      archivedAt: '2026-02-01T10:00:00.000Z',
    });
    const same = category('same', { parentId: 'food', icon: 'key', colorIndex: 5 });
    const gone = category('gone', { parentId: 'food', deletedAt: '2026-02-01T10:00:00.000Z' });
    expect(
      childLookUpdates([FOOD, kid, same, gone, HOME], {
        id: 'food',
        parentId: null,
        icon: 'key',
        colorIndex: 5,
      }),
    ).toEqual([{ id: 'kid', icon: 'key', colorIndex: 5 }]);
    expect(
      childLookUpdates(CATEGORIES, { id: 'bar', parentId: 'food', icon: 'x', colorIndex: 1 }),
    ).toEqual([]);
  });
});
```

- [x] **Step 2: Run it and make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/categoryPlans.test.ts`
Expected: FAIL (`childLookUpdates` does not exist).

- [x] **Step 3: Add the rule**

In `packages/core/src/categoryPlans.ts`, after `categoryLook`, add:

```ts
/**
 * The children that take the new look of their main category (D5, F7, review 3.6 R3), archived ones too: they come
 * back with the look of their parent. A subcategory has no children: no update. Both apps write these updates in the
 * same batch as the parent.
 */
export function childLookUpdates(
  categories: readonly Category[],
  saved: Pick<Category, 'id' | 'parentId' | 'icon' | 'colorIndex'>,
): { id: string; icon: string; colorIndex: number }[] {
  if (saved.parentId !== null) return [];
  return categories
    .filter(
      (row) =>
        row.parentId === saved.id &&
        row.deletedAt === null &&
        (row.icon !== saved.icon || row.colorIndex !== saved.colorIndex),
    )
    .map((row) => ({ id: row.id, icon: saved.icon, colorIndex: saved.colorIndex }));
}
```

- [x] **Step 4: Run the test, amend the spec, commit**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/categoryPlans.test.ts`
Expected: PASS.

In §5.11, in the paragraph «**Redesign 3.6.**», after the sentence that ends with `(`categoryLook`).`, add:
`A new look of a main category goes to its subcategories in the same write, on both apps (`childLookUpdates`).`

```bash
git commit -m "feat(core): childLookUpdates, the new look of a main category for its children" -m "Only the phone wrote it (review of 3.6, R3)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/categoryPlans.ts packages/core/src/categoryPlans.test.ts docs/superpowers/specs/2026-09-10-saldo-poc-spec.md
```

---

### Task 9 (core): «Crea nuovo» keeps the rows of the file (R4)

**Files:**
- Modify: `packages/core/src/io/importPlan.ts:149-183` (`NameRegistry`), `:226` and the duplicate check (~line 296)
- Modify: `packages/core/src/io/importPlan.test.ts` (`describe('planImport, duplicates')`)
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` §11.3

- [x] **Step 1: Write the failing test**

In `packages/core/src/io/importPlan.test.ts`, inside `describe('planImport, duplicates', …)`, add:

```ts
  it('keeps the rows of a value forced to «Crea nuovo», even when an account of that name has them (bug: review 3.6 R4)', () => {
    const existingFingerprints = new Set([
      transactionFingerprint({
        date: '2026-08-12',
        amount: 500,
        kind: 'expense',
        description: 'APERITIVO',
        accountName: 'my money',
      }),
    ]);
    const plan = planImport(
      body,
      spendee(),
      context({
        accounts: [account('My Money')],
        existingFingerprints,
        matches: {
          accounts: new Map([['my money', { kind: 'new' as const }]]),
          categories: { expense: new Map(), income: new Map() },
        },
      }),
    );
    expect(plan.duplicates).toBe(0);
    expect(plan.transactions).toHaveLength(11);
    expect(plan.transactions.every((tx) => tx.accountId === null)).toBe(true);
  });

  it('still counts a line repeated inside the file once for a value forced to «Crea nuovo»', () => {
    const first = body[0];
    if (first === undefined) throw new Error('the fixture lost its first row');
    const plan = planImport(
      [first, [...first]],
      spendee(),
      context({
        accounts: [account('My Money')],
        matches: {
          accounts: new Map([['my money', { kind: 'new' as const }]]),
          categories: { expense: new Map(), income: new Map() },
        },
      }),
    );
    expect(plan.transactions).toHaveLength(1);
    expect(plan.duplicates).toBe(1);
  });
```

If the wallet of the fixture's first row is not «my money», read `__fixtures__/spendee.csv` and use its wallet name
(normalized: lower case) as the key and in `account(…)`. Write the name in «Report».

- [x] **Step 2: Run them and make sure that the first one fails**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/io/importPlan.test.ts`
Expected: FAIL on the first new test: `duplicates` is 1.

- [x] **Step 3: Change the plan**

In `NameRegistry` (`packages/core/src/io/importPlan.ts`), add a field and a method:

```ts
  /** The values that the user forced to «Crea nuovo»: their rows are new, not copies of stored rows (R4). */
  private readonly forcedNew = new Set<string>();
```

In the constructor, in the branch `if (target.kind === 'new') {`, add `this.forcedNew.add(key);` before
`this.known.delete(key);`. After `peek`, add:

```ts
  /** True for a value that the user forced to «Crea nuovo». */
  isForcedNew(name: string): boolean {
    return this.forcedNew.has(normalizeText(name));
  }
```

Replace line 226 `const seen = new Set(context.existingFingerprints);` with:

```ts
  // The rows already planned. A row is a duplicate of one of them, or of a stored row, except a row of a value
  // forced to «Crea nuovo»: it goes to a new account, so a stored row of a same-named account is not a copy (R4).
  const seen = new Set<string>();
```

Replace the duplicate check `if (seen.has(fingerprint)) {` with:

```ts
    const stored =
      !accounts.isForcedNew(accountName) && context.existingFingerprints.has(fingerprint);
    if (stored || seen.has(fingerprint)) {
```

Update the doc comment of `planImport`: the sentence about «the fingerprints of the rows already planned join the
existing ones» stays true; add «A value forced to «Crea nuovo» is not compared with the stored rows.».

- [x] **Step 4: Run the import tests**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/io`
Expected: PASS.

- [x] **Step 5: Amend the spec and commit**

In §11.3, after the bullet `- **Duplicate fingerprint:** …` (three lines), add:

```markdown
- A value of «Valori nel file» set to «Crea nuovo» makes a new account. Its rows are not compared with the stored
  rows, also when a stored account has the same name (review of 3.6). They are still compared with the earlier rows
  of the same file.
```

```bash
git commit -m "fix(core): «Crea nuovo» keeps the rows that a same-named account has" -m "The fingerprint used the file's name, so the rows of a new account were dropped as duplicates (review of 3.6, R4)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/io/importPlan.ts packages/core/src/io/importPlan.test.ts docs/superpowers/specs/2026-09-10-saldo-poc-spec.md
```

Then tick Tasks 1–9 in this plan and commit it:

```bash
git commit -m "docs(plans): tick redesign 3.6i core" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-6i-decision-fixes.md
```

---

## Web tasks (web executor, after Task 9; allowlist `apps/web/**`)

### Task 10 (web): The archive confirm of Categorie (U5)

**Files:**
- Modify: `apps/web/app/(app)/profile/categories/CategoryFormCard.tsx:180-230,340-380`
- Modify: `apps/web/e2e/budgets-categories-tags.spec.ts:137-205`
- Modify: `apps/web/src/i18n/categoryMessages.ts` (executor's fix: the island reads only these namespaces, so
  `transactions.periodCount_*` and `recurrence.count_*` showed as raw keys)

- [x] **Step 1: Count every use and ask for a target**

In `CategoryFormCard.tsx`, replace the two lines

```ts
  // C4: a used category needs a target; an unused one is archived as it is.
  const used = (row?.uses ?? 0) > 0;
```

with:

```ts
  // C4, 3.6i U5: a category that anything uses needs a target; an unused one is archived as it is. The counts are
  // core's: the category and its live children, so the toast count is the count of the confirm.
  const uses = row?.archive ?? { transactions: 0, recurrences: 0, budgets: 0 };
  const used = uses.transactions + uses.recurrences + uses.budgets > 0;
  const usesLine = [
    uses.transactions > 0 ? count('transactions.periodCount', uses.transactions) : null,
    uses.recurrences > 0 ? count('recurrence.count', uses.recurrences) : null,
    uses.budgets > 0 ? count('categories.usesBudgets', uses.budgets) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');
```

In the `ConfirmDialog`, replace the `body` prop with:

```tsx
          body={
            used
              ? t('categories.archiveMoveUsesBody', { name: existing.name, uses: usesLine })
              : t('categories.archiveUnusedBody')
          }
```

Run: `git grep -n "archiveMoveBody" -- apps/web`
Expected: no output.

- [x] **Step 2: Update the e2e test**

In `apps/web/e2e/budgets-categories-tags.spec.ts`, in `archiveSport`, after
`await expect(dialog).toContainText(t('categories.archiveTitle'));`, add:

```ts
    // The confirm counts what moves (3.6i, U5).
    await expect(dialog).toContainText(
      t('categories.archiveMoveUsesBody', {
        name: 'Sport',
        uses: plural(t, 'it', 'transactions.periodCount', 1),
      }),
    );
```

Before the comment `// Both wait in the archived list; «Ripristina» returns one of them.`, add the regression:

```ts
  // A category with a budget and no transaction asks for a target too (bug 3.6i: it archived and left the budget).
  const expenses = page.getByRole('region', { name: t('categories.expenses') });
  await expenses.getByRole('button', { name: t('categories.newShort') }).click();
  const form = page.getByRole('form', { name: t('categories.newCategory') });
  await form.getByLabel(t('categories.name'), { exact: true }).fill('Corsi');
  await form.getByRole('textbox', { name: t('categories.budgetOptional') }).fill('50');
  await form.getByRole('button', { name: t('common.create') }).click();
  await expect(page.getByText(t('categories.createdToast', { name: 'Corsi' }))).toBeVisible();
  await nameRow(page, 'Corsi').click();
  await page
    .getByRole('form', { name: t('categories.editCategory') })
    .getByRole('button', { name: t('categories.archive') })
    .click();
  const budgeted = page.getByRole('alertdialog');
  await expect(budgeted).toContainText(t('categories.archiveTitle'));
  await expect(budgeted).toContainText(
    t('categories.archiveMoveUsesBody', {
      name: 'Corsi',
      uses: plural(t, 'it', 'categories.usesBudgets', 1),
    }),
  );
  const moveCorsi = budgeted.getByRole('button', { name: t('categories.moveAndArchive') });
  await expect(moveCorsi).toBeDisabled();
  await budgeted
    .getByRole('group', { name: t('categories.moveTo') })
    .getByRole('button', { name: 'Salute', exact: true })
    .click();
  await moveCorsi.click();
  await expect(page.getByText(t('categories.archivedToast', { name: 'Corsi' }))).toBeVisible();
  await expect(nameRow(page, 'Corsi')).toHaveCount(0);
```

If the archived list later in the test counts its rows, add «Corsi» to that expectation. If the budget field has
another accessible name, read `AmountField` and use its label; write the change in «Report».

- [x] **Step 3: Typecheck, run the e2e spec, commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter web e2e budgets-categories-tags.spec.ts` (without `--`: with it, Playwright runs the
whole suite)
Expected: every test passes.

```bash
git commit -m "fix(web): the archive confirm counts templates and budgets" -m "3.6i U5: a category that a template or a budget uses asks for «Sposta in»; the count is what moves." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/categories/CategoryFormCard.tsx" apps/web/e2e/budgets-categories-tags.spec.ts
```

---

### Task 11 (web): The recurrence form (U4, R1, R2, R6, R7)

**Files:**
- Modify: `apps/web/src/server/trpc/routers/profile/recurrences.ts:23-48` (`seriesFacts`)
- Modify: `apps/web/src/server/trpc/routers/profile/recurrences.test.ts`
- Modify: `apps/web/app/(app)/profile/recurrences/RecurrencesView.tsx:133-152`
- Modify: `apps/web/app/(app)/profile/recurrences/RecurrenceFormCard.tsx`
- Modify: `apps/web/e2e/recurrences.spec.ts`
- Modify: `apps/web/src/i18n/recurrenceMessages.ts` (executor's fix: add `kinds.transfer`, which the island did not
  read, so `recurrenceTitle` got the raw key)

- [x] **Step 1: Write the failing router test (R1)**

In `apps/web/src/server/trpc/routers/profile/recurrences.test.ts`, change the last test to read `description`:

```ts
  it('gives the form its next date, its upcoming count and the raw description', async () => {
    const ada = await member('Ada', true);
    const form = await (await callerFor(ada.bearer)).profile.recurrences.form({ id: 'rec-rent' });
    expect(form).toMatchObject({ next: '2026-10-27', upcomingCount: 1, description: 'Affitto' });
  });
```

Then add:

```ts
  it('writes nothing when the form sends back a series without a description (bug: review 3.6 R1, the category name split it)', async () => {
    const session = await createTestSession(harness.db, 'Ada');
    await seedOnboarded(harness.db, session.userId);
    const plain = { ...template, description: '' };
    await writeChanges(
      harness.db,
      session.userId,
      [
        {
          entity: 'recurrence',
          id: 'rec-plain',
          data: {
            id: 'rec-plain',
            frequency: 'monthly',
            interval: 1,
            startDate: '2026-07-27',
            endDate: null,
            template: plain,
            ...meta,
          },
        },
        {
          entity: 'transaction',
          id: 'rec-plain:2026-09-27',
          data: {
            id: 'rec-plain:2026-09-27',
            ...plain,
            date: '2026-09-27',
            note: null,
            recurrenceId: 'rec-plain',
            ...meta,
          },
        },
      ],
      FIXTURE_NOW,
    );
    const caller = await callerFor(session.bearer);
    const form = await caller.profile.recurrences.form({ id: 'rec-plain' });
    if (form === null) throw new Error('no form');
    expect(form.description).toBe('');
    await expect(
      caller.profile.recurrences.save({
        id: 'rec-plain',
        expectedUpdatedAt: form.updatedAt,
        buffer: '800',
        description: form.description,
        frequency: 'monthly',
        interval: 1,
        endDate: null,
        scope: 'following',
      }),
    ).resolves.toEqual({ ok: true, id: 'rec-plain' });
    const after = await caller.profile.recurrences.form({ id: 'rec-plain' });
    expect(after?.updatedAt).toBe(form.updatedAt);
  });
```

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/profile/recurrences.test.ts`
Expected: FAIL (`description` is not in the answer).

- [x] **Step 2: Send the raw description**

In `apps/web/src/server/trpc/routers/profile/recurrences.ts`, in `seriesFacts`, replace the two lines

```ts
    /** The description, else the category name; null when both are missing. */
    name: template.description.trim() !== '' ? template.description : (category?.name ?? null),
```

with:

```ts
    /** The stored description, raw: the form edits it. The island makes the title with core `recurrenceTitle` (R1, R6). */
    description: template.description,
```

Run the router test again. Expected: PASS.

- [x] **Step 3: The list title (R6)**

In `RecurrencesView.tsx`, add `recurrenceTitle` to the import of `@saldo/core` (add the import if the file has none).
In `line`, before `return (`, add:

```ts
    const title = recurrenceTitle(row, row.categoryName, t('kinds.transfer'));
```

Replace `data-name={row.name ?? ''}` with `data-name={title}`, and `title={row.name ?? t('common.missing')}` with
`title={title === '' ? t('common.missing') : title}`.

- [x] **Step 4: The form (R1, R2, R6, R7, U4)**

In `RecurrenceFormCard.tsx`:

1. Add `recurrenceCountAnchor` and `recurrenceTitle` to the import of `@saldo/core`.
2. In `RecurrenceFormCard`, before `if (data === null)`, nothing changes. In the ended branch, replace
   `{data.name ?? t('common.missing')}` with
   `{recurrenceTitle(data, data.categoryName, t('kinds.transfer')) || t('common.missing')}`.
3. In `RecurrenceForm`, replace `const [name, setName] = useState(data.name ?? '');` with:

```ts
  const title = recurrenceTitle(data, data.categoryName, t('kinds.transfer'));
  // R1: the field edits the stored description; the title is only a placeholder.
  const [name, setName] = useState(data.description);
  const [missingEnd, setMissingEnd] = useState(false);
```

4. In the `end` computation of `rule`, replace

```ts
          : endDateAfterCount(
              { ...shape, startDate: data.startDate },
              Math.max(1, Math.floor(Number(times)) || 1),
            );
```

   with:

```ts
          : // R2: a new cadence counts from the first date of the new series (core `recurrenceCountAnchor`).
            endDateAfterCount(
              { ...shape, startDate: recurrenceCountAnchor(data, shape, data.today) },
              Math.max(1, Math.floor(Number(times)) || 1),
            );
```

5. Replace the `templateChanged` lines with:

```ts
  const templateChanged =
    buffer !== minorToAmountBuffer(data.amount, minorDigits) || name.trim() !== data.description;
  // 3.6i I7, as the phone's G4: the scope matters only when some rows are already recorded.
  const asksScope = templateChanged && data.recent.length > 0;
```

6. In `submit`, at the start, add:

```ts
    if (endKind === 'date' && !isLocalDate(endDate)) {
      setMissingEnd(true);
      return;
    }
```

   and replace `scope: templateChanged ? scope : 'following',` with `scope: asksScope ? scope : 'following',`.

7. In the «Descrizione» `TextInput`, add `placeholder={title}`.
8. In the end-date `TextInput`, replace `onChange={(event) => setEndDate(event.target.value)}` with:

```tsx
                  onChange={(event) => {
                    setEndDate(event.target.value);
                    setMissingEnd(false);
                  }}
                  aria-invalid={missingEnd}
```

   After the closing `</Field>` of the end date (inside `{endKind === 'date' ? ( … ) : null}`), wrap the field and an
   alert in a fragment:

```tsx
          {endKind === 'date' ? (
            <>
              <Field label={t('recurrence.lastOccurrence')}>
                {(fieldId) => (
                  <TextInput
                    id={fieldId}
                    type="date"
                    value={endDate}
                    min={data.today}
                    onChange={(event) => {
                      setEndDate(event.target.value);
                      setMissingEnd(false);
                    }}
                    aria-invalid={missingEnd}
                  />
                )}
              </Field>
              {missingEnd ? <Alert body={t('recurrence.missing_endDate')} /> : null}
            </>
          ) : null}
```

9. Replace `{templateChanged ? (` (the scope block) with `{asksScope ? (`.
10. In the stop `ConfirmDialog`, replace `{ name: data.name ?? t('common.missing') }` with
    `{ name: title === '' ? t('common.missing') : title }`.

Run: `git grep -n "data.name\|row.name" -- "apps/web/app/(app)/profile/recurrences"`
Expected: only `data-name={title}` in `RecurrencesView.tsx` (the `.` of the pattern matches the `-`).

- [x] **Step 5: Update the e2e test (U4 regression, R7)**

The seed starts every series after today (`apps/web/scripts/seed.ts:312`), so «Netflix» has no recorded row: it is
the bug of U4. In `apps/web/e2e/recurrences.spec.ts`, replace the block from the comment
`// «Salva» with a new amount: …` to `await expect(seriesRow(page, 'Netflix')).toContainText('20,00');` with:

```ts
  // «Salva» with a new amount. Netflix has no recorded row: no scope question, and the series keeps its id
  // (bug 3.6i: the save replaced it with a new series). The server makes the rows of the next dates (D2).
  await seriesRow(page, 'Netflix').click();
  await expect(page).toHaveURL(/\?r=/);
  const netflixId = new URL(page.url()).searchParams.get('r');
  const form = page.getByRole('form', { name: t('recurrence.editTitle') });
  await form.getByLabel(t('txForm.amount')).fill('20');
  await expect(form.getByRole('group', { name: t('recurrence.scopeLabel') })).toHaveCount(0);

  // R7: «Il giorno» without a date does not save «Mai».
  await form
    .getByRole('group', { name: t('recurrence.end') })
    .getByRole('button', { name: t('recurrence.endOnDate') })
    .click();
  await form.getByRole('button', { name: t('common.save') }).click();
  await expect(form.getByText(t('recurrence.missing_endDate'))).toBeVisible();
  await form
    .getByRole('group', { name: t('recurrence.end') })
    .getByRole('button', { name: t('recurrence.endNever') })
    .click();

  await form.getByRole('button', { name: t('common.save') }).click();
  await expect(page.getByText(t('recurrence.updatedToast'))).toBeVisible();
  await expect(seriesRow(page, 'Netflix')).toContainText('20,00');
  await seriesRow(page, 'Netflix').click();
  expect(new URL(page.url()).searchParams.get('r')).toBe(netflixId);
  await page
    .getByRole('form', { name: t('recurrence.editTitle') })
    .getByRole('button', { name: t('common.cancel') })
    .click();
```

If the end chips are not a `group` named `recurrence.end`, read the `ChipGroup` markup and adapt the locator; write
the change in «Report». (Executor: the locator works. Before the second read of `?r=`, the test waits with
`await expect(page).toHaveURL(/\?r=/);`, because the URL changes in place after the click.)

- [x] **Step 6: Typecheck, test, run the e2e spec, commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/profile/recurrences.test.ts`
Expected: no `error TS`; PASS.

Run: `rtk proxy pnpm --filter web e2e recurrences.spec.ts` (without `--`)
Expected: the test passes.

```bash
git commit -m "fix(web): the recurrence form edits the description, counts from the new start, needs a date" -m "Review of 3.6 R1, R2, R6, R7; 3.6i U4: no scope question for a series without recorded rows." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/profile/recurrences.ts apps/web/src/server/trpc/routers/profile/recurrences.test.ts "apps/web/app/(app)/profile/recurrences/RecurrencesView.tsx" "apps/web/app/(app)/profile/recurrences/RecurrenceFormCard.tsx" apps/web/e2e/recurrences.spec.ts
```

---

### Task 12 (web): A main category gives its look to its children (R3)

**Files:**
- Modify: `apps/web/src/server/write/categories.ts` (`saveCategoryForm`, after the `writes` array, ~line 286)
- Modify: `apps/web/src/server/write/categories.test.ts` (`describe('saveCategoryForm (redesign 3.6, D5, D6)')`)

- [x] **Step 1: Write the failing test**

In `apps/web/src/server/write/categories.test.ts`, inside `describe('saveCategoryForm (redesign 3.6, D5, D6)', …)`,
add:

```ts
  it('gives the new look of a main category to its children (bug: review 3.6 R3, the web left them on the old look)', async () => {
    await onboarded();
    await category('cat-home', { icon: 'house', colorIndex: 2 });
    await category('cat-rent', { parentId: 'cat-home', icon: 'house', colorIndex: 2 });
    await category('cat-old', {
      parentId: 'cat-home',
      icon: 'house',
      colorIndex: 2,
      archivedAt: FIXTURE_NOW.toISOString(),
    });
    const home = await find('cat-home');
    const result = await saveCategoryForm(
      harness.db,
      userId,
      {
        ...formInput,
        id: 'cat-home',
        name: 'Casa',
        icon: 'key',
        colorIndex: 5,
        expectedUpdatedAt: home?.updatedAt,
      },
      later,
    );
    expect(result).toEqual({ ok: true, id: 'cat-home' });
    expect(await find('cat-rent')).toMatchObject({ icon: 'key', colorIndex: 5 });
    expect(await find('cat-old')).toMatchObject({ icon: 'key', colorIndex: 5 });
  });
```

Run: `rtk proxy pnpm --filter web exec vitest run src/server/write/categories.test.ts`
Expected: FAIL (the children keep `house`).

- [x] **Step 2: Write the children in the same batch**

In `apps/web/src/server/write/categories.ts`, add `childLookUpdates` to the import of `@saldo/core`. In
`saveCategoryForm`, right after the `const writes: EntityWrite[] = [ … ];` array, add:

```ts
      // D5, F7, review 3.6 R3: a main category gives its new look to its children, in the same batch.
      for (const update of childLookUpdates(data.categories, { id, parentId: input.parentId, ...look })) {
        const child = data.categories.find((row) => row.id === update.id);
        if (child === undefined) continue;
        writes.push({
          entity: 'category',
          id: child.id,
          data: { ...unstamped(child), icon: update.icon, colorIndex: update.colorIndex },
          basis: child.updatedAt,
        });
      }
```

Run the test again. Expected: PASS.

- [x] **Step 3: Commit**

```bash
git commit -m "fix(web): a main category gives its new look to its children" -m "Review of 3.6, R3: core childLookUpdates, as the phone." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/categories.ts apps/web/src/server/write/categories.test.ts
```

---

### Task 13 (web): A cap on the tRPC body (R5)

**Files:**
- Modify: `apps/web/app/api/trpc/[trpc]/route.ts`, `apps/web/app/api/trpc/[trpc]/route.test.ts`
- Modify: `apps/web/src/server/write/import.ts:77-79` (`choicesSchema`)

- [x] **Step 1: Write the failing test**

In `apps/web/app/api/trpc/[trpc]/route.test.ts`, inside `describe('/api/trpc', …)`, add:

```ts
  it('refuses a body that declares more than the cap before tRPC reads it (review 3.6 R5)', async () => {
    const session = await createTestSession(harness.db);
    const response = await POST(
      new Request(`${ORIGIN}/api/trpc/profile.import.preview`, {
        method: 'POST',
        headers: {
          origin: ORIGIN,
          cookie: await sessionCookie(session.token),
          'content-type': 'application/json',
          'content-length': String(9_000_000),
        },
        body: '{}',
      }),
    );
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ error: { code: 'payload_too_large' } });
  });
```

Run: `rtk proxy pnpm --filter web exec vitest run "app/api/trpc/[trpc]/route.test.ts"`
Expected: FAIL (tRPC answers, not 413). If the `Request` constructor drops the `content-length` header, stop and
report: the test then needs another way to declare the size.

- [x] **Step 2: Refuse by the declared size**

In `apps/web/app/api/trpc/[trpc]/route.ts`, add the imports:

```ts
import { IMPORT_LIMITS } from '@saldo/core';
import { rejectByContentLength } from '../../../../src/server/http/bodyLimit';
```

After the imports, add:

```ts
/**
 * The largest body that a tRPC call may declare (review 3.6 R5): the 2 MB import file, which JSON escapes can double,
 * with room for its choices. A larger `Content-Length` is a 413 before tRPC reads the stream.
 */
const MAX_BODY_BYTES = 4 * IMPORT_LIMITS.bytes;
```

In `handler`, after the same-origin `if` block, add:

```ts
  try {
    rejectByContentLength(request, MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof ApiError) return Promise.resolve(error.toResponse());
    throw error;
  }
```

- [x] **Step 3: Bound the import choices**

In `apps/web/src/server/write/import.ts`, before `choicesSchema`, add:

```ts
/** The most values that «Valori nel file» can change in one group (review 3.6 R5): far more than a real file has. */
const CHOICES_MAX = 2_000;
```

and replace `.max(IMPORT_LIMITS.rows);` at the end of `choicesSchema` with `.max(CHOICES_MAX);`.

- [x] **Step 4: Run the tests and commit**

Run: `rtk proxy pnpm --filter web exec vitest run "app/api/trpc/[trpc]/route.test.ts" src/server/trpc/routers/profile/import.test.ts`
Expected: PASS. (`src/server/write/import.test.ts` does not exist: the router test covers the import writes.)

```bash
git commit -m "fix(web): a cap on the tRPC body and on the import choices" -m "Review of 3.6, R5." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/api/trpc/[trpc]/route.ts" "apps/web/app/api/trpc/[trpc]/route.test.ts" apps/web/src/server/write/import.ts
```

---

### Task 14 (web): Security-guard tests (R8)

**Files:**
- Create: `apps/web/src/server/trpc/routers/profile/passkeys.test.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/categories.test.ts`

- [x] **Step 1: The passkey tests**

Create `apps/web/src/server/trpc/routers/profile/passkeys.test.ts`:

```ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { listPasskeysForUser } from '../../../auth/passkeys';
import { passkey } from '../../../db/schema';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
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

async function member(name: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  return session;
}

async function addPasskey(userId: string, id: string) {
  await harness.db.insert(passkey).values({
    id,
    userId,
    name: null,
    publicKey: 'key',
    credentialID: `credential-${id}`,
    counter: 0,
    deviceType: 'singleDevice',
    backedUp: false,
    transports: 'internal',
    createdAt: new Date('2026-09-01T10:00:00.000Z'),
    aaguid: null,
  });
}

const ids = async (userId: string) =>
  (await listPasskeysForUser(harness.db, userId)).map((row) => row.id);

describe('profile.passkeys (review 3.6 R8)', () => {
  it('never deletes the last passkey', async () => {
    const ada = await member('Ada');
    await addPasskey(ada.userId, 'pk-ada');
    await expect(
      (await callerFor(ada.bearer)).profile.passkeys.delete({ id: 'pk-ada' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'last_one' });
    expect(await ids(ada.userId)).toEqual(['pk-ada']);
  });

  it('refuses the passkey of another user, and keeps it', async () => {
    const ada = await member('Ada');
    const bob = await member('Bob');
    await addPasskey(ada.userId, 'pk-ada-1');
    await addPasskey(ada.userId, 'pk-ada-2');
    await addPasskey(bob.userId, 'pk-bob');
    await expect(
      (await callerFor(ada.bearer)).profile.passkeys.delete({ id: 'pk-bob' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(await ids(bob.userId)).toEqual(['pk-bob']);
    expect((await ids(ada.userId)).sort()).toEqual(['pk-ada-1', 'pk-ada-2']);
  });
});
```

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/profile/passkeys.test.ts`
Expected: PASS. These tests guard code that works today: a failure is a real bug. Stop and report it; do not change
the router to make a test pass. If better-auth cannot answer in the harness (an error that is not a refusal), write
the error in «Report».
(Executor: better-auth answers in the harness. A probe deleted an own passkey that was not the last one, so the
refusal of Bob's passkey is a real ownership check.)

- [x] **Step 2: The reorder test**

In `apps/web/src/server/trpc/routers/profile/categories.test.ts`, add inside `describe('profile.categories (redesign 3.6)')`:

```ts
  it('refuses to reorder a category of another user, and her order stays (review 3.6 R8)', async () => {
    const ada = await member('Ada', true);
    const bob = await member('Bob', false);
    const order = async () =>
      (await (await callerFor(ada.bearer)).profile.categories.list()).categories
        .filter((row) => row.parentId === null && row.direction === 'expense')
        .map((row) => [row.id, row.sortOrder]);
    const before = await order();
    await expect(
      (await callerFor(bob.bearer)).profile.categories.reorder({ id: 'cat-sport', direction: 1 }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await order()).toEqual(before);
  });
```

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/profile/categories.test.ts`
Expected: PASS.

- [x] **Step 3: Commit**

```bash
git add -- apps/web/src/server/trpc/routers/profile/passkeys.test.ts
git commit -m "test(web): guards of the passkey delete and the category reorder" -m "Review of 3.6, R8." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/profile/passkeys.test.ts apps/web/src/server/trpc/routers/profile/categories.test.ts
```

Then tick Tasks 10–14 (one exact-string edit for each box) and commit the plan file with a pathspec
(`docs(plans): tick redesign 3.6i web`).

---

## Phone tasks (phone executor, after Task 9; allowlist `apps/mobile/**`)

### Task 15 (phone): The archive confirm of the category sheet (U5)

**Files:**
- Modify: `apps/mobile/src/features/categories/ArchiveCategoryConfirm.tsx` (whole file)
- Modify: `apps/mobile/src/features/categories/CategorySheet.tsx:273-285`
- Modify: `apps/mobile/maestro/categories.yaml:144-171`

- [x] **Step 1: Replace the confirm**

Replace the whole of `apps/mobile/src/features/categories/ArchiveCategoryConfirm.tsx`:

```tsx
import {
  type ArchiveCategoryUndo,
  type Category,
  type CategoryArchiveUses,
  movableTargets,
} from '@saldo/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ChipGroup } from '../../components/form';
import { archiveCategory } from '../../db/adminService';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';

export interface ArchiveCategoryConfirmProps {
  visible: boolean;
  category: Category;
  /** The live categories: the targets of the move. */
  categories: readonly Category[];
  /** What the archive takes: the rows of the category and of its live children (core, 3.6i U5). */
  uses: CategoryArchiveUses;
  onCancel: () => void;
  onArchived: (undo: ArchiveCategoryUndo | null) => void;
}

/**
 * «Archivia» of the category sheet (§5.11, redesign 3.6, F9, 3.6i U5). A category that transactions, templates or
 * budgets use cannot be archived without a move: the confirm shows the counts and stays off until a target is
 * chosen. A category that nothing uses archives at once.
 */
export function ArchiveCategoryConfirm({
  visible,
  category,
  categories,
  uses,
  onCancel,
  onArchived,
}: ArchiveCategoryConfirmProps) {
  const { t } = useTranslation();
  const repos = useRepositories();
  const [targetId, setTargetId] = useState<string | null>(null);
  const targets = movableTargets(categories, category);
  const moving = uses.transactions + uses.recurrences + uses.budgets > 0;
  const moveToId = moving && targets.some((row) => row.id === targetId) ? targetId : null;
  const usesLine = [
    uses.transactions > 0 ? t('transactions.periodCount', { count: uses.transactions }) : null,
    uses.recurrences > 0 ? t('recurrence.count', { count: uses.recurrences }) : null,
    uses.budgets > 0 ? t('categories.usesBudgets', { count: uses.budgets }) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');

  const confirm = () => {
    if (moving && moveToId === null) return;
    // One instant for every archived row: the undo compares each one with it (A1).
    const undo = archiveCategory(db, repos, {
      categoryId: category.id,
      moveToId,
      nowIso: new Date().toISOString(),
    });
    onArchived(undo);
  };

  return (
    <ConfirmDialog
      visible={visible}
      title={
        moving
          ? t('categories.archiveTitle')
          : t('categories.archiveUnusedTitle', { name: category.name })
      }
      body={
        moving
          ? t('categories.archiveMoveUsesBody', { name: category.name, uses: usesLine })
          : t('categories.archiveUnusedBody')
      }
      confirmLabel={moving ? t('categories.moveAndArchive') : t('common.archive')}
      cancelLabel={t('common.cancel')}
      confirmDisabled={moving && moveToId === null}
      confirmTestID="category-archive-confirm"
      onConfirm={confirm}
      onCancel={onCancel}
    >
      {moving ? (
        <ChipGroup
          options={targets.map((row) => ({ value: row.id, label: row.name }))}
          selected={moveToId === null ? [] : [moveToId]}
          onToggle={setTargetId}
        />
      ) : null}
    </ConfirmDialog>
  );
}
```

- [x] **Step 2: Pass the counts**

In `apps/mobile/src/features/categories/CategorySheet.tsx`, in `<ArchiveCategoryConfirm …>`, replace the comment and
the `uses={…}` prop (four lines) with:

```tsx
            // Core counts the category and its live children: the same rows that the move takes (3.6i, I8).
            uses={row?.archive ?? { transactions: 0, recurrences: 0, budgets: 0 }}
```

Run: `git grep -n "archiveMoveBody" -- apps/mobile`
Expected: no output.

- [x] **Step 3: Update the Maestro flow**

In `apps/mobile/maestro/categories.yaml`, replace the line
`- assertVisible: "The 2 transactions of “Sport” move to the category you choose."` with:

```yaml
# The confirm counts every use (3.6i, U5): the demo's gym series uses Sport too.
- assertVisible: "Everything that uses “Sport” moves to the category you choose: 2 transactions.*"
```

Maestro cannot run on this machine. Do not run it. Write in «Report» that the flow is updated and not run.

- [x] **Step 4: Typecheck, test, commit**

Run: `rtk proxy pnpm --filter mobile typecheck` and `rtk proxy pnpm --filter mobile test`
Expected: no `error TS`; PASS.

```bash
git commit -m "fix(mobile): the archive confirm counts templates and budgets" -m "3.6i U5: a category that a template or a budget uses asks for a target; the count is what moves." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/features/categories/ArchiveCategoryConfirm.tsx apps/mobile/src/features/categories/CategorySheet.tsx apps/mobile/maestro/categories.yaml
```

---

### Task 16 (phone): The title and «Dopo N volte» from core (R6, R2)

**Files:**
- Delete: `apps/mobile/src/features/recurrences/recurrenceViews.ts`
- Modify: `apps/mobile/src/features/recurrences/RecurrenceEditSheet.tsx:43,94-98,213-219`
- Modify: `apps/mobile/src/features/recurrences/RecurrencesCard.tsx:17,47-51`, `apps/mobile/app/recurrences.tsx:21,73-77`
- Modify: `apps/mobile/maestro/edit-recurring-following.yaml:160`

- [x] **Step 1: Call core `recurrenceTitle`**

In each of the three files, remove the import of `recurrenceTitle` from `recurrenceViews` and add `recurrenceTitle`
to the import of `@saldo/core`. Replace each call:

- `RecurrenceEditSheet.tsx:94-98`:

```ts
  const title = recurrenceTitle(template, category?.name ?? null, t('kinds.transfer'));
```

- `RecurrencesCard.tsx:47-51`:

```ts
  const name = recurrenceTitle(
    first.recurrence.template,
    categories.find((row) => row.id === first.recurrence.template.categoryId)?.name ?? null,
    t('kinds.transfer'),
  );
```

- `app/recurrences.tsx:73-77`:

```tsx
        title={recurrenceTitle(
          recurrence.template,
          categories.find((each) => each.id === recurrence.template.categoryId)?.name ?? null,
          t('kinds.transfer'),
        )}
```

Then delete the old file: `git rm -- apps/mobile/src/features/recurrences/recurrenceViews.ts`.

Run: `git grep -n "recurrenceViews" -- apps/mobile`
Expected: no output.

- [x] **Step 2: Call core `recurrenceCountAnchor`**

In `RecurrenceEditSheet.tsx`, add `recurrenceCountAnchor` to the import of `@saldo/core`, and replace the whole
`anchorFor` constant with:

```ts
  // R2: the same rule as the web (core `recurrenceCountAnchor`).
  const anchorFor = (candidate: RecurrenceRule): LocalDate =>
    recurrenceCountAnchor(recurrence, candidate, today);
```

If `nextOccurrence` has no other reader in the file after this change, remove it from the import (`next` at line
113 still reads it today).

- [x] **Step 3: The Maestro comment**

In `apps/mobile/maestro/edit-recurring-following.yaml`, replace the comment line
`# 7. The edit sheet. The new series has no row recorded yet, so a new name asks no scope (G4).` with:

```yaml
# 7. The edit sheet. The new series has no row recorded yet, so a new name asks no scope (G4), and the save keeps
#    the same series (3.6i, U4): the stop in step 8 deletes the series that this step renamed.
```

- [x] **Step 4: Typecheck, test, commit**

Run: `rtk proxy pnpm --filter mobile typecheck` and `rtk proxy pnpm --filter mobile test`
Expected: no `error TS`; PASS.

```bash
git commit -m "refactor(mobile): the title and the count anchor of a series come from core" -m "Review of 3.6, R2 and R6." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/features/recurrences apps/mobile/app/recurrences.tsx apps/mobile/maestro/edit-recurring-following.yaml
```

---

### Task 17 (phone): The children's look from core (R3)

**Files:**
- Modify: `apps/mobile/src/db/adminService.ts:120-126`

- [x] **Step 1: Call core `childLookUpdates`**

In `apps/mobile/src/db/adminService.ts`, add `childLookUpdates` to the import of `@saldo/core`, and replace the block

```ts
    if (existing !== null && saved.parentId === null) {
      for (const child of categories) {
        if (child.parentId !== saved.id) continue;
        if (child.icon === saved.icon && child.colorIndex === saved.colorIndex) continue;
        repos.categories.update(child.id, { icon: saved.icon, colorIndex: saved.colorIndex });
      }
    }
```

with:

```ts
    // D5, F7: a main category gives its new look to its children (core, the same rule as the web: R3).
    if (existing !== null) {
      for (const update of childLookUpdates(categories, saved)) {
        repos.categories.update(update.id, { icon: update.icon, colorIndex: update.colorIndex });
      }
    }
```

- [x] **Step 2: Test and commit**

Run: `rtk proxy pnpm --filter mobile exec jest src/db/adminService.test.ts`
Expected: PASS (the existing cascade test, if any, covers it; the core test covers the rule).

```bash
git commit -m "refactor(mobile): the children's look comes from core childLookUpdates" -m "Review of 3.6, R3." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/db/adminService.ts
```

Then tick Tasks 15–17 (one exact-string edit for each box) and commit the plan file with a pathspec
(`docs(plans): tick redesign 3.6i phone`).

---

## Last task (core executor, after Tasks 10–17)

### Task 18 (core): Old keys, gates, report

**Files:**
- Modify: `packages/i18n/src/locales/*.ts` (delete `categories.archiveMoveBody_one`, `categories.archiveMoveBody_other`)
- Modify: this plan file

- [x] **Step 1: Delete the keys that nothing reads**

Run: `git grep -n "archiveMoveBody" -- apps packages ':!packages/i18n/src/locales'`
Expected: no output. If a reader is left, stop and report: Task 10 or 15 is not done.

Delete `archiveMoveBody_one` and `archiveMoveBody_other` (with their continuation lines) from the seven catalogs.

```bash
git commit -m "chore(i18n): drop categories.archiveMoveBody" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/i18n/src/locales
```

- [x] **Step 2: Lint**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.` (the exit code is not the
answer).

- [x] **Step 3: Typecheck**

Run: `rtk proxy pnpm typecheck --force`
Expected: no `error TS`.

- [x] **Step 4: Unit and integration tests**

Run: `rtk proxy pnpm test --force`
Expected: every package passes. Write the counts in «Report».

- [x] **Step 5: The affected Playwright specs**

Run: `rtk proxy pnpm --filter web e2e accounts-goals.spec.ts budgets-categories-tags.spec.ts recurrences.spec.ts import.spec.ts profile.spec.ts`
(without `--`: with it, Playwright ignores the names and runs the whole suite)
Expected: every test passes. A skipped or flaky test is not a pass. If a test fails, run its file alone once more. If
it fails again, stop and report the spec and the error.

- [x] **Step 6: The site build**

Run: `fnm exec --using=22.23.3 rtk proxy pnpm --filter site build`
Expected: the build ends without an error (it fails when a catalog lacks a key that the site reads).

- [x] **Step 7: Search the old wording**

Run: `git grep -nE "archived (accounts|ones) included|Transfers count|10 minutes" -- packages apps docs/superpowers/specs docs/redesign.md`
Expected: only the MCP consent lines (`registered less than 10 minutes ago`, `FRESH_CLIENT_MS`). Fix any other hit
in a file of this plan, or report it.

- [x] **Step 8: Fill «Report», tick the boxes, commit this plan**

```bash
git commit -m "docs(plans): tick redesign 3.6i" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-6i-decision-fixes.md
```

## Decisions to confirm

The user has not confirmed these decisions of the planner:

1. **I1** The net-worth line counts the pockets that live accounts held, closed goals too (no dip at a close).
2. **I3** An expense or an income on a goal counts in the «Uscite» / «Entrate» of its account.
3. **I4** No change to the toasts (5 s), and the phone restore of a deleted transaction keeps no window check.
4. **I6** A new cadence on a series that has not started still makes a new series id.
5. **I8** Ended series count as uses of a category, and «Sposta in» also moves the rows of the subcategories.
6. **I9** Core requires a target only when a template or a budget uses the category; an archive without a target
   never removes the category from budgets.
7. **I10** The new copy: «Tutto ciò che usa «{name}» passa nella categoria che scegli: {uses}.» and «Sposta in».
8. **I15** The 8 MB cap, and no check of a body without `Content-Length`.

## Report

Filled on 2026-12-06 by the core executor, after Task 18.

- Commits (hash and subject), in order. Tasks 1–9 commit this plan with each task; the last commit of this plan
  ticks Task 18 and fills this section.
  - `707b9f65` feat(i18n): strings of redesign 3.6i
  - `48587cf1` fix(core): archived accounts leave the net worth
  - `9e9d2d43` fix(core): the flows of an account leave transfers out
  - `ee00e146` fix(core): «Annulla» works for 60 seconds
  - `4a6633a5` fix(core): a series with no recorded row changes in place
  - `751de1eb` fix(core): templates and budgets are uses of a category
  - `43356163` feat(core): one rule for the title of a series and for the start of ...
  - `1e6b951a` feat(core): childLookUpdates, the new look of a main category for it...
  - `a3dd489f` fix(core): «Crea nuovo» keeps the rows that a same-named account has
  - `0810a188` fix(mobile): the archive confirm counts templates and budgets
  - `d0b59e03` refactor(mobile): the title and the count anchor of a series come fr...
  - `4543b1e9` refactor(mobile): the children's look comes from core childLookUpdates
  - `ffc060c8` style(mobile): sort the core imports of the recurrence sheet
  - `cd4d76d5` docs(plans): tick redesign 3.6i phone
  - `1220a44a` fix(web): the archive confirm counts templates and budgets
  - `da71cd9c` fix(web): the recurrence form edits the description, counts from the...
  - `ff6de924` fix(web): a main category gives its new look to its children
  - `c9beae16` fix(web): a cap on the tRPC body and on the import choices
  - `7ec7dde1` test(web): guards of the passkey delete and the category reorder
  - `bb2ae239` chore(i18n): drop categories.archiveMoveBody
  - `7da86225` docs(spec): the web archive of a category asks for «Sposta in»
- Test counts (`pnpm test --force`, 8 of 8 tasks, 0 cached): `@saldo/core` 585 passed (64 files); `@saldo/i18n` 43
  passed (5 files); `@saldo/ui` 34 passed (8 files); `web` 741 passed, 3 skipped (136 files passed, 1 skipped:
  `s3Store.integration.test.ts`); `mobile` 261 passed (39 suites). `pnpm lint`: 1520 files, no `lint/…` line and no
  «Some errors were emitted». `pnpm typecheck --force`: 6 of 6 tasks, 0 cached, no `error TS`.
- Playwright result (Step 5 of Task 18) and the site build: the five specs ran in one call, 36 passed, 0 failed, 0
  skipped, 0 flaky (the setup test, 13 `accounts-goals`, 6 `budgets-categories-tags`, 1 `import`, 14 `profile`, 1
  `recurrences`). The web executor also ran the full suite after Task 14: 113 passed, 0 failed, 1 skipped
  (`admin.spec.ts:617`, a setting that the environment locks). The site build (`fnm exec --using=22.23.3`) built 10
  pages without an error. It prints three content warnings (`data store cleared`, `collection "i18n" does not exist
  or is empty`, `Entry docs → 404 was not found`). These are not about a missing catalog key.
- Tests whose expected numbers changed with U1 (Task 2, Step 4): none outside the four files of Step 1 and the web
  router test of Step 5. The core suite passed at Step 4 with no other change.
- The fixture wallet name of Task 9: «My Money» (key `my money`), as the plan expected.
- Maestro flows updated and not run: `amount-keypad-and-credit-card.yaml`, `categories.yaml`,
  `edit-recurring-following.yaml`. CI does not run Maestro, and no executor ran these flows.
- Decisions to confirm: the user has not confirmed I1, I3, I4, I6, I8, I9, I10 and I15 (see «Decisions to confirm»).
  The other planner decisions (I2, I5, I7, I11–I14, I16) are also not confirmed. They follow from U1–U5 and R1–R8.
- Anything that differs from this plan, and why:
  - Task 2, Step 7 and Task 18, Step 5: `pnpm --filter web e2e -- <spec>` runs the whole suite, because Playwright
    ignores the names after `--`. The commands are now without `--`. The core executor did not run Playwright in
    Task 2. The web executor ran `accounts-goals.spec.ts` later, and Task 18 ran it again.
  - Task 4, Step 3: the search finds only `consent.test.ts`. The email test writes `10 * 60 * 1000`, which the
    pattern does not match. Task 4, Step 5: Task 2 adds one line to §5.3, so the spec lines are one lower. The
    executor found them by their text.
  - Tasks 6 and 7: Biome rewrapped the signature of `replaceCategories` and one test line of `recurrenceTitle`. The
    code blocks of this plan are not changed.
  - Task 18, Step 7: three hits of «Transfers count» stay (spec §5.10 and §5.12, `ledger.ts:154`). They say that
    transfers count on neither side of a total, which agrees with U2. The other hits are the MCP consent lines.
  - Outside the steps: the paragraph of `/profile/categories` in the spec (§ of the web profile, about line 2123)
    and the comment of `archiveCategoryInputSchema` in `apps/web/src/server/write/categories.ts` still named «Sposta
    le transazioni in». Commit `7da86225` changes both to «Sposta in» and the rule about uses.
