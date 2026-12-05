# Redesign v2 — 3.5a Forms: core rules, strings and spec Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the `@saldo/core` rules, the `@saldo/ui` constants, the `@saldo/i18n` strings and sentence builders
that the new create, edit, archive, close and delete forms need on the web and on the phone (`docs/redesign.md`
3.5). Amend the POC spec where 3.5 changes a rule.

**Architecture:** Each live box of a form is one core function: `goalDraftPreview`, `accountDraftTotals`,
`budgetDraftView`. Each default and each choice list of a form is one core function too: `goalDeadlineChoices`,
`newGoalForm`, `goalPresets` (set v2) with `applyGoalPreset`, `accountFormForType`, `budgetLimitChoices`,
`budgetSaveFields`. Two undo rules are new: `canUndoCloseGoal` (with the token `CloseGoalUndo` that a close
returns) and `canRestoreBudget`. One time window, `UNDO_WINDOW_MS`, serves every «Annulla». A new file of
`@saldo/i18n`, `formText.ts`, turns the previews into sentences, so no app writes a money sentence itself. This
plan changes no screen, except the goal preset tiles of Conti (Task 4 adapts their three call sites to the new set).

**Tech Stack:** TypeScript strict, Vitest, `@saldo/core`, `@saldo/ui`, `@saldo/i18n`.

**Branch:** `redesign/3-5-forms` (already checked out). Do not push.

**Order:** This plan is first. Plans 3.5b (web) and 3.5c (Expo) build on its commits and then run in parallel in
the same checkout.

**Source of the forms:** the mockup `docs/design/redesign-v2/nuovo.html`, sources in
`docs/design/redesign-v2/.src-nuovo/` (gitignored: the folder can be missing on your machine). The functions:
`liveAcc`, `liveGoal`, `liveBud` and `budBar` (`forms.js` 18–27), the field lists (`forms.js` 29–51), the type
defaults `f-type` (`forms.js` 122–126), the edit forms and the confirms (`edit.js` 5–46).

## Decisions

The planner took these decisions on 2026-12-05. The user has not confirmed them yet. They go to the user for a
last confirmation with the report.

- **D1. Budget form.** The form has a category, a limit with the «Il solito» chips of the mockup, a pace bar and
  a live box. A new budget gets the other stored fields from defaults: name from the category, the category's
  icon, period `period`, alert 90, no rollover. An edit keeps them. Spec §6.18 and §17.1.7 change.
- **D2. Goal deadline.** The chips of the mockup («Senza scadenza», «Tra 6 mesi», «Tra un anno», «Tra 2 anni»,
  and «Entro il {data}» for a stored or picked date), plus a chip «Scegli una data» that opens the calendar.
- **D3. Goal pace.** Per app period (spec §5.14), rounded up in minor units. One core rule for both apps.
- **D4. The account of a goal is read-only on edit** (spec §5.14).
- **D5. Presets.** A preset sets the name, the colour, the icon, the target (emergency only), the deadline and the
  account (emergency only). Colour and icon stay editable. The preset set v2 is emergency / trip / purchase /
  other. It replaces the old set in core `goalPresets` for both apps. The emergency target is
  `emergencyFundTarget`; the others have no fixed target.
- **D6. Close goal, «Li ho spesi»** opens the prefilled expense form (an expense needs a category).
  «Tornano liberi» returns the money to the account.
- **D7. «Annulla» after a goal close is a full revert** (`CloseGoalUndo`, recurrence end dates included). The
  server and the phone refuse it after 10 minutes, or when anything touched the goal since
  (`canUndoCloseGoal`).
- **D8. «Annulla» after a budget delete restores the deleted row.** It is refused when another budget took one of
  its categories since (`canRestoreBudget`).
- **D9. Create and edit have no «Annulla».**
- **D10. The type of an account cannot change on edit.** The UI locks it, and the web server, the phone service
  and the MCP tool refuse a change. Spec §4.1, §5.14 and §6.22 change.
- **D11. «Archivia conto» is only in the edit form.** It reuses the 3.4 archive mutation, the confirm copy and
  «Annulla».
- **D12. Credit card balance.** «Da rimborsare oggi» is typed as a positive amount and stored negative. The other
  types keep the sign tile.
- **D13. Card days are 1–28.** A new card starts with close day 28 and charge day 15 (the mockup's 15; its 30 is
  outside the range, so 28). The paying account is required in the form, with no «Nessuno».
- **D14. Colour and icon picker:** 8 swatches of `categoryColors` (indices 5, 7, 12, 3, 17, 10, 4, 0) and 6 icons
  (landmark, card, coins, piggy, trend, wallet). `wallet` is in the shared icon set of `@saldo/ui` (`icons.ts`),
  which both apps draw from, so Task 5 adds it to `accountIconOptions`. A stored colour or icon outside the list
  shows as one more choice.
- **D15. Web goal forms open in Conti's right card.** `/profile/goals` links there. `/profile/budgets` becomes a
  tRPC page.
- **D16. Web `?new` with no type shows the type tiles.**
- **D17. Web «Nuova transazione» from an account detail opens the full form in the right card**, with the
  account chosen. «Trasferisci» and «Salda carta» stay links.
- **D18. Phone forms are modal routes** with the sheet header (Annulla | title | Crea or Salva).
- **D19. «sopra il ritmo» uses core `overPace`**, not the mockup's ×1.1.
- **D20. «Il solito» is rounded to whole units** (`budgetLimitChoices`).
- **D21. Every live box is a core function.** No app computes a money preview itself.

## Decisions made while writing this plan

- **A new goal starts with «Tra un anno» and the first spending account** (`newGoalForm`), as the mockup. A preset
  overrides them.
- **A preset never clears a typed name.** «Un acquisto» and «Altro» have no name of their own, so the field keeps
  what the user typed.
- **`goalDeadlineChoices(today, extra)` takes one extra date:** the stored deadline of an edit, or the last date
  picked with «Scegli una data». It shows as «Entro il {data}» when no other chip has that date.
- **The deadline chips name the month with `formatMonthYear`** («Tra 6 mesi · maggio 2027»). No short month-year
  format exists in `@saldo/i18n`.
- **`planCloseGoal` skips a recurrence that already ends today or earlier.** It moved such an end date to today,
  which made the series longer. Each edit now carries `previousEndDate`, the value that «Annulla» writes back.
- **`canUndoCloseGoal` bounds every field of the token.** A created row must touch the goal and be created at the
  close or later. A tombstoned row must touch the goal (or belong to one of its recurrences) and be deleted at the
  close or later. A recurrence edit must match the state that the close left, and its end date before the close
  must be later than the one the close wrote, or open. Thus a crafted token can only undo a close of the user's own
  goal, inside 10 minutes.
- **`withinUndoWindow` has no lower bound**, as `restoreTransaction` of the web today.
- **The goal live box keeps the existing sentences** `goals.perPeriod_*`, `goals.lastPeriod_*`,
  `goals.missingSentence` and `goals.expiredSentence`. «al mese» shows for a user on months.
- **The paying account is required in the forms only** (`accountFormMissing`). The server and the MCP tool still
  accept `creditPaymentAccountId: null` (spec §4.1 allows it).
- **New toast keys carry the name** (`goals.createdToast`, `budgets.createdToast`, `budgets.deletedToast`,
  `accounts.created`). The old plain keys stay until no code reads them.
- **`formText.ts` is a new subpath export `@saldo/i18n/formText`.** A web client component cannot import the root of
  `@saldo/i18n` (it pulls every catalog); it can import this file.

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22
(`eval "$(fnm env)" && fnm use 22`). Run one core test file with
`rtk proxy pnpm --filter @saldo/core test <name>`.

**Commits:** commit with a pathspec (`git commit -m "…" -- <paths>`). Before the first commit of a new file, run
`git add <that exact path>`. Never use `git add -A`, `git add .`, `git commit -a`, `git stash`, `git reset`,
`git checkout` or `git restore`.

**Paths you may change:** `packages/**`; `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`; this plan file;
and only for Task 4 the three preset call sites `apps/web/src/features/accounts/accountsSections.ts`,
`apps/web/app/(app)/profile/goals/page.tsx`, `apps/mobile/src/features/accounts/GoalsGroup.tsx`.

---

## File structure

| Path | Change |
| --- | --- |
| `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts` | Modify: 69 new keys, 9 new values. |
| `packages/core/src/dates.ts`, `dates.test.ts` | Modify: `monthEndAfter`. |
| `packages/core/src/undo.ts`, `undo.test.ts` | Create: `UNDO_WINDOW_MS`, `withinUndoWindow`. |
| `packages/core/src/views/goalDraft.ts`, `goalDraft.test.ts` | Create: `goalDeadlineChoices`, `goalDeadlineDate`, `newGoalForm`, `goalDraftPreview`. |
| `packages/core/src/views/goalPresets.ts`, `goalPresets.test.ts` | Modify: preset set v2, `goalPresetOf`, `applyGoalPreset`. |
| `packages/core/src/views/accountForm.ts`, `accountForm.test.ts` | Modify: `accountFormForType`, `accountTypeChangeAllowed`, `balanceEntryOf`, `debtOfBuffer`, `bufferOfDebt`, `accountFormMissing`, `accountDraftTotals`. |
| `packages/core/src/assistant/write/accounts.ts`, `accounts.test.ts` | Modify: `save_account` refuses a type change. |
| `packages/core/src/views/budgetDraft.ts`, `budgetDraft.test.ts` | Create: `budgetDraftSpent`, `budgetDraftView`, `budgetLimitChoices`, `budgetSaveFields`. |
| `packages/core/src/budgets.ts`, `budgets.test.ts` | Modify: `canRestoreBudget`. |
| `packages/core/src/goalPlans.ts`, `goalPlans.test.ts` | Modify: `previousEndDate`, skip of ended recurrences, `CloseGoalUndo`, `closeGoalUndo`, `canUndoCloseGoal`. |
| `packages/core/src/index.ts` | Modify: export `./undo`, `./views/goalDraft`, `./views/budgetDraft`. |
| `packages/ui/src/accountTypeIcons.ts`, `icons.ts` | Modify: `accountTypeColorIndex`, `FORM_SWATCH_INDEXES`, `ACCOUNT_FORM_ICONS`, `GOAL_FORM_ICONS`, `withCurrent`; `wallet` in `accountIconOptions`. |
| `packages/i18n/src/formText.ts`, `package.json`, `index.ts` | Create / modify: the sentence builders, subpath `./formText`. |
| The three preset call sites (above) | Modify: the set v2. |
| `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` | Modify: §4.1, §5.8, §5.14, §6.17, §6.18, §6.22, §6.37, §6.38, §17.1.7. |

---

### Task 1: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts`

- [x] **Step 1: Know the keys that exist**

Do not add a key for a text that the catalogs already have. Plans 3.5b and 3.5c use these existing keys:

| Use | Existing key |
| --- | --- |
| «Annulla», «Salva», «Chiudi», «Indietro», «Annulla» of a toast, «Archivia», «Elimina» | `common.cancel`, `common.save`, `common.close`, `common.back`, `common.undo`, `common.archive`, `common.delete` |
| «Che conto vuoi aggiungere?», its lead, the six tiles | `accounts.whichType`, `accounts.whichTypeBody`, `accountTypes.*`, `accounts.typeHint.*` |
| «Nuovo conto», «Modifica conto», «Nome», «Banca» | `accounts.newAccount`, `accounts.editAccount`, `accounts.name`, `accounts.institution` |
| «Inserisci un nome per salvare.» | `accounts.missing_name` |
| «Addebitata su», «Includi nel totale spendibile», its note | `accounts.creditPaymentAccount`, `accounts.includeInSpendable`, `accounts.includeNote` |
| Colour and icon group names, colour names | `accounts.colour`, `accounts.icon`, `colors.*` |
| Archive in the edit form | `accounts.archive`, `accounts.archiveConfirmTitle`, `accounts.archiveConfirmBody`, `accounts.archivedToast`, `accounts.closeGoalsFirst_*` |
| Goals | `goals.newGoal`, `goals.editGoal`, `goals.name`, `goals.deadlineNone`, `goals.deadlinePick`, `goals.alreadySaved`, `goals.close`, `goals.closed`, `goals.closeEmpty`, `goals.missing_*`, `goals.perPeriod_*`, `goals.lastPeriod_*`, `goals.missingSentence`, `goals.expiredSentence`, `goals.presetEmergency`, `goals.presetEmergencyHint`, `goals.presetEmergencyHintNone`, `goals.somethingElse`, `goals.parentArchived` |
| Budgets | `budgets.newBudget`, `budgets.editBudget`, `budgets.deleteBudget`, `budgets.deleteTitle`, `budgets.deleteBody`, `budgets.missing_categories`, `budgets.missing_amount`, `budgets.taken`, `targets.inLine` |
| «Nuova transazione» | `transactions.newTransaction` |

- [x] **Step 2: Change these values**

| Key | it | en |
| --- | --- | --- |
| `goals.missing_name` | Inserisci un nome per salvare. | Enter a name to save. |
| `goals.missing_target` | Scegli una cifra più grande di zero. | Choose an amount above zero. |
| `goals.namePlaceholder` | Viaggio in Giappone | Trip to Japan |
| `goals.closeEmpty` | Non ci sono soldi da parte: l’obiettivo sparisce dalla lista. | Nothing is set aside: the goal leaves the list. |
| `goals.alreadySaved` | Già messi da parte | Already set aside |
| `budgets.missing_categories` | Scegli una categoria. | Choose a category. |
| `budgets.missing_amount` | Scegli un limite più grande di zero. | Choose a limit above zero. |
| `budgets.deleteTitle` | Eliminare il budget {{name}}? | Delete the {{name}} budget? |
| `budgets.deleteBody` | Le spese restano: sparisce solo il limite. | The expenses stay: only the limit goes. |

Translate the new values in `fr`, `de`, `es`, `pt` and `sv`, in the tone of each block.

- [x] **Step 3: Add the new keys**

Before you add a key, search `it.ts` for its Italian text. If another key has the same text and the same meaning,
reuse it, do not add the new key, and write the pair in «Reused keys» at the end of this file.

In `common`:

| Key | it | en |
| --- | --- | --- |
| `create` | Crea | Create |
| `change` | Cambia | Change |
| `changesSaved` | Modifiche salvate | Changes saved |
| `undoFailed` | Non si può più annullare: qualcosa è cambiato nel frattempo. | It can no longer be undone: something changed in the meantime. |

In `web.form`:

| Key | it | en |
| --- | --- | --- |
| `escHint` | Esc per chiudere | Esc to close |

In `accounts` (`namePlaceholder` is an object, as `typeHint`):

| Key | it | en |
| --- | --- | --- |
| `namePlaceholder.checking` | Conto principale | Main account |
| `namePlaceholder.debit_card` | Bancomat | Debit card |
| `namePlaceholder.credit_card` | Carta di credito | Credit card |
| `namePlaceholder.cash` | Contanti | Cash |
| `namePlaceholder.savings` | Conto deposito | Savings account |
| `namePlaceholder.investment` | Fondo pensione | Pension fund |
| `balanceToday` | Saldo di oggi | Today’s balance |
| `toRepayToday` | Da rimborsare oggi | To repay today |
| `closesOn` | Chiude il | Closes on |
| `chargedOnLabel` | Addebito il | Charged on |
| `dayDecrease` | Giorno prima | Earlier day |
| `dayIncrease` | Giorno dopo | Later day |
| `missing_payment` | Scegli il conto su cui addebitare la carta. | Choose the account the card is charged to. |
| `appearance` | Colore e icona | Colour and icon |
| `institutionPlaceholder` | Facoltativa | Optional |
| `typeLockedHint` | Il tipo di un conto non cambia. | The type of an account does not change. |
| `liveSpendable` | Totale spendibile: <b>{{before}}</b> → <b>{{after}}</b> | Spendable total: <b>{{before}}</b> → <b>{{after}}</b> |
| `liveOutside` | Fuori dal totale spendibile. Patrimonio: <b>{{amount}}</b> | Outside the spendable total. Net worth: <b>{{amount}}</b> |
| `created` | «{{name}}» aggiunto | “{{name}}” added |

In `goals`:

| Key | it | en |
| --- | --- | --- |
| `presetLabel` | Per cosa | What for |
| `presetTrip` | Un viaggio | A trip |
| `presetPurchase` | Un acquisto | A purchase |
| `presetOther` | Altro | Other |
| `presetTripName` | Viaggio | Trip |
| `presetTripHint` | Scegli cifra e data | Choose an amount and a date |
| `presetPurchaseHint` | Una cifra, senza scadenza | An amount, no deadline |
| `targetLabel` | Cifra da raggiungere | Amount to reach |
| `dueLabel` | Entro | By |
| `dueCurrent` | Entro il {{date}} | By {{date}} |
| `due6m` | Tra 6 mesi · {{month}} | In 6 months · {{month}} |
| `due1y` | Tra un anno · {{month}} | In a year · {{month}} |
| `due2y` | Tra 2 anni | In 2 years |
| `accountLabel` | In quale conto | In which account |
| `accountLockedHint` | Il conto di un obiettivo non cambia. | The account of a goal does not change. |
| `freeAmount` | {{amount}} liberi | {{amount}} free |
| `alreadySavedHint` | facoltativo, dai soldi liberi del conto | optional, from the free money of the account |
| `savedLabel` | Messi da parte | Set aside |
| `savedNote` | <b>{{amount}}</b> · cambiano con «Accantona» e i trasferimenti, non da qui. | <b>{{amount}}</b> · they change with “Set aside” and transfers, not here. |
| `liveNoTarget` | Scegli una cifra da raggiungere. | Choose an amount to reach. |
| `liveReached` | Hai già messo da parte tutta la cifra. | You have already set aside the whole amount. |
| `noPace` | Senza scadenza non c’è un ritmo da tenere. | With no deadline there is no pace to keep. |
| `closeConfirmTitle` | Chiudere «{{name}}»? | Close “{{name}}”? |
| `closeQuestion` | Cosa fai con i {{amount}} messi da parte? | What do you do with the {{amount}} set aside? |
| `closeFree` | Tornano liberi in {{name}} | They go back to {{name}} as free money |
| `closeFreeHint` | Restano nel conto, non più legati all’obiettivo. | They stay in the account, no longer tied to the goal. |
| `closeSpent` | Li ho spesi: registra un’uscita di {{amount}} | I spent them: record an expense of {{amount}} |
| `closeSpentHint` | Si apre l’uscita già compilata: scegli solo la categoria. | The expense opens filled in: choose only the category. |
| `closedFreeToast` | Obiettivo chiuso · {{amount}} tornano liberi | Goal closed · {{amount}} back as free money |
| `closedSpentToast` | Obiettivo chiuso · uscita di {{amount}} registrata | Goal closed · expense of {{amount}} recorded |
| `createdToast` | Obiettivo «{{name}}» creato | Goal “{{name}}” created |

In `budgets`:

| Key | it | en |
| --- | --- | --- |
| `category` | Categoria | Category |
| `hasBudget` | Ha già un budget | Already has a budget |
| `takenNote_one` | {{names}} ha già un budget. | {{names}} already has a budget. |
| `takenNote_other` | {{names}} hanno già un budget. | {{names}} already have a budget. |
| `limitLabel` | Limite per periodo | Limit for each period |
| `usualChip` | Il solito · {{amount}} | The usual · {{amount}} |
| `lessChip` | Un po’ meno · {{amount}} | A bit less · {{amount}} |
| `paceCaption` | la tacca è oggi, giorno {{day}} di {{days}} | the mark is today, day {{day}} of {{days}} |
| `liveSoFar` | Finora in questo periodo: <b>{{amount}}</b> in {{category}}. | So far this period: <b>{{amount}}</b> on {{category}}. |
| `liveWith` | Con questo limite oggi saresti <b>{{state}}</b>: {{spent}} di {{limit}}. | With this limit today you would be <b>{{state}}</b>: {{spent}} of {{limit}}. |
| `liveOverPace` | sopra il ritmo | over the pace |
| `liveOverLimit` | già oltre il limite | already over the limit |
| `createdToast` | Budget {{name}} · {{amount}} creato | Budget {{name}} · {{amount}} created |
| `deletedToast` | Budget {{name}} eliminato | Budget {{name}} deleted |

That is 4 + 1 + 19 + 31 + 14 = 69 new keys (the `_one` / `_other` pair counts as two).

Translate the keys in `fr`, `de`, `es`, `pt` and `sv`, in the tone of each block. Keep `{{…}}` and `<b>…</b>`
unchanged. Follow the plural suffixes and the quote style of each file (the Italian file uses «», the English one
“”).

- [x] **Step 4: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test and the key checks).

```bash
git commit -m "feat(i18n): strings of the redesign v2 forms" -- packages/i18n/src/locales
```

---

### Task 2: The month end of a deadline chip, and the undo window

**Files:**
- Modify: `packages/core/src/dates.ts`, `packages/core/src/dates.test.ts`
- Create: `packages/core/src/undo.ts`, `packages/core/src/undo.test.ts`
- Modify: `packages/core/src/index.ts`

- [x] **Step 1: Write the failing tests**

Add `monthEndAfter` to the import of `./dates` in `dates.test.ts`, and add this block at the end:

```ts
describe('monthEndAfter', () => {
  it('is the last day of the month N months later (redesign 3.5, the «Entro» chips)', () => {
    expect(monthEndAfter('2026-11-19', 6)).toBe('2027-05-31');
    expect(monthEndAfter('2026-11-19', 12)).toBe('2027-11-30');
    expect(monthEndAfter('2026-11-19', 24)).toBe('2028-11-30');
  });

  it('knows a leap February', () => {
    expect(monthEndAfter('2027-08-31', 6)).toBe('2028-02-29');
  });
});
```

```ts
// packages/core/src/undo.test.ts
import { describe, expect, it } from 'vitest';
import { UNDO_WINDOW_MS, withinUndoWindow } from './undo';

describe('withinUndoWindow', () => {
  const at = '2026-11-19T10:00:00.000Z';
  const ms = Date.parse(at);

  it('accepts «Annulla» for 10 minutes', () => {
    expect(withinUndoWindow(at, ms)).toBe(true);
    expect(withinUndoWindow(at, ms + UNDO_WINDOW_MS)).toBe(true);
  });

  it('refuses a late or a broken instant', () => {
    expect(withinUndoWindow(at, ms + UNDO_WINDOW_MS + 1)).toBe(false);
    expect(withinUndoWindow('not a date', ms)).toBe(false);
  });
});
```

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test dates undo`
Expected: FAIL, `monthEndAfter is not a function` and `Cannot find module './undo'`.

- [x] **Step 3: Write the rules**

Add to `packages/core/src/dates.ts`, after `addMonths`:

```ts
/** The last day of the month `months` months after the month of `date`: «Tra 6 mesi» of a goal (redesign 3.5). */
export function monthEndAfter(date: LocalDate, months: number): LocalDate {
  const { year, month } = parseLocalDate(date);
  const target = addMonths({ year, month }, months);
  return makeLocalDate(target.year, target.month, daysInMonth(target.year, target.month));
}
```

```ts
// packages/core/src/undo.ts
/**
 * How long «Annulla» works after a delete, a close or a restore (§5.12, §17.1.3). The toast lasts 5 s; this window
 * only stops a late or replayed request from bringing back a change from long before.
 */
export const UNDO_WINDOW_MS = 10 * 60 * 1000;

/** True while `nowMs` is at most `UNDO_WINDOW_MS` after the instant `at` (an ISO string). False for a bad instant. */
export function withinUndoWindow(at: string, nowMs: number): boolean {
  const ms = Date.parse(at);
  return !Number.isNaN(ms) && nowMs - ms <= UNDO_WINDOW_MS;
}
```

Add `export * from './undo';` to `packages/core/src/index.ts`, in alphabetical order (after `./timeZonePicker`).

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test dates undo`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/undo.ts packages/core/src/undo.test.ts
git commit -m "feat(core): month end of a deadline chip, and the undo window" -- packages/core/src/dates.ts packages/core/src/dates.test.ts packages/core/src/undo.ts packages/core/src/undo.test.ts packages/core/src/index.ts
```

---

### Task 3: The goal draft: deadline chips, defaults and the live box

**Files:**
- Create: `packages/core/src/views/goalDraft.ts`, `packages/core/src/views/goalDraft.test.ts`
- Modify: `packages/core/src/index.ts`

- [x] **Step 1: Write the failing tests**

```ts
// packages/core/src/views/goalDraft.test.ts
import { describe, expect, it } from 'vitest';
import type { LedgerTx } from '../ledger';
import { goalDeadlineChoices, goalDraftPreview, newGoalForm } from './goalDraft';

const TODAY = '2026-11-19';
const MONTHS = { kind: 'month', startDay: 1 } as const;

const transfer = (date: string, amount: number, toAccountId: string): LedgerTx => ({
  id: `t-${date}`,
  kind: 'transfer',
  amount,
  date,
  accountId: 'main',
  toAccountId,
  categoryId: null,
  tagIds: [],
  excludeFromTotals: false,
});

describe('goalDeadlineChoices', () => {
  it('offers no deadline, 6 months, a year and 2 years, each at a month end', () => {
    expect(goalDeadlineChoices(TODAY, null)).toEqual([
      { key: 'none', date: null },
      { key: '6m', date: '2027-05-31' },
      { key: '1y', date: '2027-11-30' },
      { key: '2y', date: '2028-11-30' },
    ]);
  });

  it('puts a stored or picked date first, unless a chip already has it', () => {
    expect(goalDeadlineChoices(TODAY, '2027-03-15')[0]).toEqual({
      key: 'current',
      date: '2027-03-15',
    });
    expect(goalDeadlineChoices(TODAY, '2027-11-30')).toHaveLength(4);
  });
});

describe('newGoalForm', () => {
  it('starts with «Tra un anno» and the first spending account (redesign 3.5)', () => {
    const values = newGoalForm(TODAY, [
      { id: 'dep', type: 'savings' },
      { id: 'main', type: 'checking' },
    ]);
    expect(values.deadline).toBe('2027-11-30');
    expect(values.parentAccountId).toBe('main');
  });
});

describe('goalDraftPreview', () => {
  const base = { today: TODAY, def: MONTHS, alreadySaved: 0, pocket: null };

  it('asks for a target first', () => {
    expect(goalDraftPreview({ ...base, target: 0, deadline: null })).toEqual({ kind: 'noTarget' });
  });

  it('gives the amount for each period, rounded up in minor units (§5.14)', () => {
    // November 2026 to May 2027: 7 months. 240 000 / 7 = 34 285.7.
    expect(goalDraftPreview({ ...base, target: 240000, deadline: '2027-05-31' })).toEqual({
      kind: 'perPeriod',
      perPeriod: 34286,
    });
  });

  it('counts «Già messi da parte» of a new goal', () => {
    expect(
      goalDraftPreview({ ...base, target: 80000, deadline: null, alreadySaved: 20000 }),
    ).toEqual({ kind: 'noDeadline', missing: 60000 });
    expect(
      goalDraftPreview({ ...base, target: 80000, deadline: null, alreadySaved: 80000 }),
    ).toEqual({ kind: 'reached' });
  });

  it('gives the days left when the deadline is in this period', () => {
    expect(goalDraftPreview({ ...base, target: 10000, deadline: '2026-11-30' })).toEqual({
      kind: 'lastPeriod',
      missing: 10000,
      days: 12,
    });
  });

  it('measures an edit from the goal ledger, with the new target and deadline', () => {
    const pocket = {
      goal: { id: 'g1', openingBalance: 0, goalStartDate: '2026-09-01' },
      txs: [transfer('2026-10-01', 50000, 'g1')],
    };
    // November 2026 to April 2027: 6 months. 50 000 / 6 = 8 333.3.
    expect(goalDraftPreview({ ...base, target: 100000, deadline: '2027-04-30', pocket })).toEqual({
      kind: 'perPeriod',
      perPeriod: 8334,
    });
  });
});
```

`LedgerTx` may need more fields than the helper gives. Check `packages/core/src/ledger.ts` and add the missing
ones with neutral values; keep the cases and their checks.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test goalDraft`
Expected: FAIL, `Cannot find module './goalDraft'`.

- [x] **Step 3: Write the rules**

```ts
// packages/core/src/views/goalDraft.ts
import { SAVINGS_TYPES } from '../accounts';
import { type LocalDate, monthEndAfter } from '../dates';
import type { Account } from '../entities';
import { type GoalAccount, goalProgress } from '../goals';
import { goalAdvice } from '../goalTargets';
import type { LedgerTx } from '../ledger';
import type { MinorUnits } from '../money';
import type { PeriodDef } from '../period';
import { emptyGoalForm, type GoalFormValues } from './goalForm';

/** The chips of «Entro» (redesign 3.5, mockup `forms.js` 43). */
export type GoalDeadlineKey = 'current' | 'none' | '6m' | '1y' | '2y';
export type GoalDeadlineChoice =
  | { key: 'none'; date: null }
  | { key: 'current' | '6m' | '1y' | '2y'; date: LocalDate };

const MONTHS_OF = { '6m': 6, '1y': 12, '2y': 24 } as const;

/** The date of a chip: the last day of the month 6, 12 or 24 months after today's. */
export function goalDeadlineDate(key: keyof typeof MONTHS_OF, today: LocalDate): LocalDate {
  return monthEndAfter(today, MONTHS_OF[key]);
}

/**
 * «Senza scadenza», «Tra 6 mesi», «Tra un anno», «Tra 2 anni». `extra` is the stored deadline of an edit, or the
 * last date picked with «Scegli una data»: it comes first as «Entro il {data}» when no other chip has it.
 */
export function goalDeadlineChoices(
  today: LocalDate,
  extra: LocalDate | null,
): GoalDeadlineChoice[] {
  const fixed: GoalDeadlineChoice[] = [
    { key: 'none', date: null },
    { key: '6m', date: goalDeadlineDate('6m', today) },
    { key: '1y', date: goalDeadlineDate('1y', today) },
    { key: '2y', date: goalDeadlineDate('2y', today) },
  ];
  if (extra === null || fixed.some((choice) => choice.date === extra)) return fixed;
  return [{ key: 'current', date: extra }, ...fixed];
}

/** The first account of a list that is not a savings or an investment account, else the first one. */
export function firstSpendingAccount<T extends Pick<Account, 'type'>>(
  accounts: readonly T[],
): T | null {
  return accounts.find((account) => !SAVINGS_TYPES.includes(account.type)) ?? accounts[0] ?? null;
}

/**
 * A new goal form (redesign 3.5): «Tra un anno», and the first spending account of `candidates`
 * (`pocketParentCandidates`). A preset (`applyGoalPreset`) changes them.
 */
export function newGoalForm(
  today: LocalDate,
  candidates: readonly Pick<Account, 'id' | 'type'>[],
): GoalFormValues {
  return {
    ...emptyGoalForm(),
    deadline: goalDeadlineDate('1y', today),
    parentAccountId: firstSpendingAccount(candidates)?.id ?? null,
  };
}

/** What the live box of the goal form says (redesign 3.5, mockup `liveGoal`). */
export type GoalDraftPreview =
  | { kind: 'noTarget' }
  | { kind: 'reached' }
  | { kind: 'perPeriod'; perPeriod: MinorUnits }
  | { kind: 'lastPeriod'; missing: MinorUnits; days: number }
  | { kind: 'noDeadline'; missing: MinorUnits }
  | { kind: 'expired'; missing: MinorUnits; deadline: LocalDate };

const DRAFT_ID = '__draft__';

/**
 * The goal of the form, measured as `goalProgress` measures a saved one (§5.14): per app period, rounded up in
 * minor units. A new goal starts today with `alreadySaved`; an edit is the pocket and its ledger with the draft's
 * target and deadline.
 */
export function goalDraftPreview(input: {
  target: MinorUnits;
  deadline: LocalDate | null;
  today: LocalDate;
  def: PeriodDef;
  /** «Già messi da parte» of a new goal. Not read for an edit. */
  alreadySaved: MinorUnits;
  /** An edit: the goal and the ledger rows that touch it. Null for a new goal. */
  pocket: {
    goal: Pick<GoalAccount, 'id' | 'openingBalance' | 'goalStartDate'>;
    txs: readonly LedgerTx[];
  } | null;
}): GoalDraftPreview {
  if (input.target <= 0) return { kind: 'noTarget' };
  const goal: GoalAccount =
    input.pocket === null
      ? {
          id: DRAFT_ID,
          openingBalance: Math.max(0, input.alreadySaved),
          goalTarget: input.target,
          goalDeadline: input.deadline,
          goalStartDate: input.today,
        }
      : { ...input.pocket.goal, goalTarget: input.target, goalDeadline: input.deadline };
  const advice = goalAdvice(goalProgress(goal, input.pocket?.txs ?? [], input.today, input.def));
  switch (advice.kind) {
    case 'reached':
      return { kind: 'reached' };
    case 'noDeadline':
      return { kind: 'noDeadline', missing: advice.missing };
    case 'expired':
      return { kind: 'expired', missing: advice.missing, deadline: input.deadline ?? input.today };
    case 'lastPeriod':
      return { kind: 'lastPeriod', missing: advice.missing, days: advice.days };
    case 'perPeriod':
      return { kind: 'perPeriod', perPeriod: advice.perPeriod };
  }
}
```

Add `export * from './views/goalDraft';` to `packages/core/src/index.ts`, before `./views/goalForm` (alphabetical order).

If `goals.ts` imports from `views/` one day, move `firstSpendingAccount` to avoid a cycle; today it does not.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test goalDraft`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/views/goalDraft.ts packages/core/src/views/goalDraft.test.ts
git commit -m "feat(core): the goal draft of the redesign v2 form" -- packages/core/src/views/goalDraft.ts packages/core/src/views/goalDraft.test.ts packages/core/src/index.ts
```

---

### Task 4: The goal presets v2

**Files:**
- Modify: `packages/core/src/views/goalPresets.ts`, `packages/core/src/views/goalPresets.test.ts`
- Modify: `apps/web/src/features/accounts/accountsSections.ts`, `apps/web/app/(app)/profile/goals/page.tsx`,
  `apps/mobile/src/features/accounts/GoalsGroup.tsx` (the call sites only)

- [x] **Step 1: Write the failing tests**

In `goalPresets.test.ts`, replace the test «reads back what a preset puts in its link» and add a `describe` for the
set and for `applyGoalPreset`. Keep the other `goalPrefill` tests as they are.

```ts
import { describe, expect, it } from 'vitest';
import { applyGoalPreset, goalPrefill, goalPresetOf, goalPresetParams, goalPresets } from './goalPresets';
import { emptyGoalForm } from './goalForm';

const TEXT = {
  emergency: 'Fondo emergenza',
  trip: 'Un viaggio',
  tripName: 'Viaggio',
  purchase: 'Un acquisto',
  other: 'Altro',
};

describe('goalPresets', () => {
  it('is emergency, trip, purchase and other (redesign 3.5)', () => {
    const presets = goalPresets({ text: TEXT, emergency: 480000 });
    expect(presets.map((preset) => [preset.key, preset.icon, preset.colorIndex])).toEqual([
      ['emergency', 'shield', 22],
      ['trip', 'plane', 10],
      ['purchase', 'bag', 7],
      ['other', 'target', 17],
    ]);
    expect(presets.map((preset) => preset.amount)).toEqual([480000, null, null, null]);
  });
});

describe('goalPrefill', () => {
  it('reads back what a preset puts in its link', () => {
    const [emergency, trip] = goalPresets({ text: TEXT, emergency: 450000 });
    if (emergency === undefined || trip === undefined) throw new Error('presets missing');
    expect(goalPrefill(goalPresetParams(emergency), 2)).toEqual({
      name: 'Fondo emergenza',
      buffer: '4500',
    });
    expect(goalPresetOf(goalPresetParams(trip))).toBe('trip');
    expect(goalPresetOf({ preset: 'boat' })).toBeNull();
    expect(goalPresetOf({ preset: ['trip', 'other'] })).toBeNull();
  });
});

describe('applyGoalPreset', () => {
  const candidates = [
    { id: 'main', type: 'checking' as const },
    { id: 'dep', type: 'savings' as const },
  ];
  const context = { today: '2026-11-19', minorDigits: 2 as const, candidates };

  it('fills the emergency fund: name, target, a year, the savings account', () => {
    const [emergency] = goalPresets({ text: TEXT, emergency: 480000 });
    if (emergency === undefined) throw new Error('preset missing');
    expect(applyGoalPreset({ ...emptyGoalForm(), parentAccountId: 'main' }, emergency, context)).toMatchObject({
      name: 'Fondo emergenza',
      icon: 'shield',
      colorIndex: 22,
      buffer: '4800',
      deadline: '2027-11-30',
      parentAccountId: 'dep',
    });
  });

  it('keeps a typed name and target when the preset has none', () => {
    const purchase = goalPresets({ text: TEXT, emergency: null })[2];
    if (purchase === undefined) throw new Error('preset missing');
    const typed = { ...emptyGoalForm(), name: 'Bici', buffer: '900', deadline: '2027-05-31' };
    expect(applyGoalPreset(typed, purchase, context)).toMatchObject({
      name: 'Bici',
      buffer: '900',
      deadline: null,
      icon: 'bag',
    });
  });

  it('«Altro» keeps the deadline', () => {
    const other = goalPresets({ text: TEXT, emergency: null })[3];
    if (other === undefined) throw new Error('preset missing');
    const typed = { ...emptyGoalForm(), deadline: '2027-05-31' };
    expect(applyGoalPreset(typed, other, context).deadline).toBe('2027-05-31');
  });
});
```

Move the remaining `goalPrefill` tests into the `describe('goalPrefill', …)` above. Delete the test «ignores a
repeated param, an unknown preset and other keys» only if it fails because `preset` is now read: it must still
pass, because `goalPrefill` does not read `preset`.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test goalPresets`
Expected: FAIL, `applyGoalPreset` is not exported.

- [x] **Step 3: Write the set v2**

Replace the top of `packages/core/src/views/goalPresets.ts` (the type, `GoalPreset`, `goalPresets` and
`goalPresetParams`) with this. Keep `cutName` and `goalPrefill` as they are.

```ts
import type { LocalDate } from '../dates';
import { ACCOUNT_NAME_MAX, type Account } from '../entities';
import {
  MAX_AMOUNT_SIGNIFICANT_DIGITS,
  type MinorDigits,
  type MinorUnits,
  minorToAmountBuffer,
  parseMinorUnits,
} from '../money';
import { goalDeadlineDate } from './goalDraft';
import type { GoalFormValues } from './goalForm';

export const GOAL_PRESET_KEYS = ['emergency', 'trip', 'purchase', 'other'] as const;
export type GoalPresetKey = (typeof GOAL_PRESET_KEYS)[number];

/** A preset of «Per cosa» and of the empty «Obiettivi» (redesign 3.5, mockup `forms.js` 39–42). */
export interface GoalPreset {
  key: GoalPresetKey;
  /** The chip and the tile: «Fondo emergenza», «Un viaggio», «Un acquisto», «Altro». */
  label: string;
  /** What the preset writes in «Nome». Empty: the field keeps what the user typed. */
  name: string;
  /** Minor units; null for a preset with no figure of its own. */
  amount: MinorUnits | null;
  /** An `IconName` of `@saldo/ui`, and the palette index of its colour, as the mockup draws them. */
  icon: 'shield' | 'plane' | 'bag' | 'target';
  colorIndex: number;
  /** The «Entro» chip the preset picks; null keeps the current one. */
  deadline: 'none' | '6m' | '1y' | null;
  /** `savings`: the first savings account becomes «In quale conto». Null keeps the current one. */
  parent: 'savings' | null;
}

/**
 * The four presets (D5): the emergency fund has a target (`emergencyFundTarget`) and lives in a savings account;
 * trip, purchase and other have no figure of their own.
 */
export function goalPresets(input: {
  text: { emergency: string; trip: string; tripName: string; purchase: string; other: string };
  emergency: MinorUnits | null;
}): GoalPreset[] {
  const { text } = input;
  return [
    {
      key: 'emergency',
      label: text.emergency,
      name: text.emergency,
      amount: input.emergency,
      icon: 'shield',
      colorIndex: 22,
      deadline: '1y',
      parent: 'savings',
    },
    {
      key: 'trip',
      label: text.trip,
      name: text.tripName,
      amount: null,
      icon: 'plane',
      colorIndex: 10,
      deadline: '6m',
      parent: null,
    },
    {
      key: 'purchase',
      label: text.purchase,
      name: '',
      amount: null,
      icon: 'bag',
      colorIndex: 7,
      deadline: 'none',
      parent: null,
    },
    {
      key: 'other',
      label: text.other,
      name: '',
      amount: null,
      icon: 'target',
      colorIndex: 17,
      deadline: null,
      parent: null,
    },
  ];
}

/**
 * The params of a preset's link (web query, phone route). `goalPresetOf` reads the preset back; `goalPrefill`
 * still reads the name and the target, for a link written before 3.5.
 */
export function goalPresetParams(preset: GoalPreset): Record<string, string> {
  return {
    preset: preset.key,
    ...(preset.name === '' ? {} : { name: preset.name }),
    ...(preset.amount === null || preset.amount <= 0 ? {} : { target: String(preset.amount) }),
  };
}

/** The preset of a link, or null. The params are user input: anything but one known key is ignored. */
export function goalPresetOf(
  params: Partial<Record<string, string | readonly string[] | undefined>>,
): GoalPresetKey | null {
  const value = params.preset;
  return typeof value === 'string' && (GOAL_PRESET_KEYS as readonly string[]).includes(value)
    ? (value as GoalPresetKey)
    : null;
}

/** The form after a tap on a preset chip (D5). A preset never clears what it has no value for. */
export function applyGoalPreset(
  values: GoalFormValues,
  preset: GoalPreset,
  context: {
    today: LocalDate;
    minorDigits: MinorDigits;
    /** `pocketParentCandidates`: where a goal may live. */
    candidates: readonly Pick<Account, 'id' | 'type'>[];
  },
): GoalFormValues {
  const savings = context.candidates.find((account) => account.type === 'savings');
  return {
    ...values,
    name: preset.name === '' ? values.name : preset.name,
    icon: preset.icon,
    colorIndex: preset.colorIndex,
    buffer:
      preset.amount === null || preset.amount <= 0
        ? values.buffer
        : minorToAmountBuffer(preset.amount, context.minorDigits),
    deadline:
      preset.deadline === null
        ? values.deadline
        : preset.deadline === 'none'
          ? null
          : goalDeadlineDate(preset.deadline, context.today),
    parentAccountId:
      preset.parent === 'savings' && savings !== undefined ? savings.id : values.parentAccountId,
  };
}
```

`goalDraft.ts` must not import from `goalPresets.ts`: the import goes one way only.

- [x] **Step 4: Adapt the three call sites**

The old keys `holiday` and `car` are gone. Each call site shows the presets as tiles, without «Altro» (the tile
«Qualcos’altro?» stays after them). Change only these lines:

In `apps/web/src/features/accounts/accountsSections.ts` (around line 259):

```ts
  const presets = goalPresets({
    text: {
      emergency: t('goals.presetEmergency'),
      trip: t('goals.presetTrip'),
      tripName: t('goals.presetTripName'),
      purchase: t('goals.presetPurchase'),
      other: t('goals.presetOther'),
    },
    emergency: emergencyFundTarget({ txs: data.transactions, def: scope.def, today: scope.today }),
  })
    .filter((preset) => preset.key !== 'other')
    .map((preset) => ({
      key: preset.key,
      name: preset.label,
      href: goalPresetHref(preset),
      icon: preset.icon,
      colorIndex: preset.colorIndex,
      hint:
        preset.key === 'emergency'
          ? preset.amount === null
            ? t('goals.presetEmergencyHintNone')
            : t('goals.presetEmergencyHint', { amount: money(preset.amount) })
          : preset.key === 'trip'
            ? t('goals.presetTripHint')
            : t('goals.presetPurchaseHint'),
    }));
```

In `apps/web/app/(app)/profile/goals/page.tsx` (around line 151): the same `text` object and
`.filter((preset) => preset.key !== 'other')`; the tile title reads `preset.label`; the hint uses
`goals.presetTripHint` for `trip` and `goals.presetPurchaseHint` for `purchase`.

In `apps/mobile/src/features/accounts/GoalsGroup.tsx` (around line 78): the same `text` object and filter; the
`hint` function maps `trip` → `goals.presetTripHint`, `purchase` → `goals.presetPurchaseHint`; the row title reads
`preset.label`.

The `name` in the link stays the preset's `name` (`goalPresetParams`), so today's forms still prefill it.

- [x] **Step 5: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test goalPresets`, then
`rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter mobile typecheck`.
Expected: PASS, no TypeScript error.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(core): goal presets v2: emergency, trip, purchase, other" -- packages/core/src/views/goalPresets.ts packages/core/src/views/goalPresets.test.ts apps/web/src/features/accounts/accountsSections.ts "apps/web/app/(app)/profile/goals/page.tsx" apps/mobile/src/features/accounts/GoalsGroup.tsx
```

---

### Task 5: The account form: type defaults, the card debt, the type lock and the live box

**Files:**
- Modify: `packages/core/src/views/accountForm.ts`, `packages/core/src/views/accountForm.test.ts`
- Modify: `packages/ui/src/accountTypeIcons.ts`, `packages/ui/src/icons.ts`
- Modify: `packages/core/src/assistant/write/accounts.ts`, `packages/core/src/assistant/write/accounts.test.ts`

- [x] **Step 1: Write the failing tests**

Add to the import of `./accountForm` in `accountForm.test.ts`: `accountDraftTotals`, `accountFormForType`,
`accountFormMissing`, `accountTypeChangeAllowed`, `balanceEntryOf`, `bufferOfDebt`, `debtOfBuffer`. Import
`type AccountRef` from `../accounts`. Add at the end:

```ts
describe('accountFormForType', () => {
  const look = { icon: 'card', colorIndex: 7 };
  const accounts = [
    account({ id: 'dep', type: 'savings', includeInSpendable: false }),
    account({ id: 'main', type: 'checking' }),
  ];

  it('gives a card the default days and the first spending account (D13)', () => {
    expect(accountFormForType(emptyAccountForm(), 'credit_card', look, accounts, null)).toMatchObject({
      type: 'credit_card',
      icon: 'card',
      colorIndex: 7,
      includeInSpendable: true,
      creditCloseDay: 28,
      creditChargeDay: 15,
      creditPaymentAccountId: 'main',
    });
  });

  it('keeps savings and investments out of the spendable total (§4.1)', () => {
    const savings = accountFormForType(emptyAccountForm(), 'savings', look, accounts, null);
    expect(savings.includeInSpendable).toBe(false);
    expect(savings.creditPaymentAccountId).toBeNull();
  });

  it('empties the balance when the card changes to another type, or back', () => {
    const typed = { ...emptyAccountForm(), buffer: '500' };
    expect(accountFormForType(typed, 'credit_card', look, accounts, null).buffer).toBe('');
    expect(accountFormForType(typed, 'cash', look, accounts, null).buffer).toBe('500');
  });
});

describe('the credit card debt (D12)', () => {
  it('is typed as a positive amount and stored below zero', () => {
    expect(debtOfBuffer('-120.5')).toBe('120.5');
    expect(bufferOfDebt('120.5')).toBe('-120.5');
    expect(bufferOfDebt('')).toBe('');
    expect(bufferOfDebt('0')).toBe('0');
  });

  it('keeps the sign tile for a card in credit', () => {
    expect(balanceEntryOf({ type: 'credit_card', buffer: '-50' }, 2)).toBe('debt');
    expect(balanceEntryOf({ type: 'credit_card', buffer: '' }, 2)).toBe('debt');
    expect(balanceEntryOf({ type: 'credit_card', buffer: '20' }, 2)).toBe('signed');
    expect(balanceEntryOf({ type: 'checking', buffer: '-20' }, 2)).toBe('signed');
  });
});

describe('accountTypeChangeAllowed (D10)', () => {
  it('lets a new account take any type, and an edit keep its own only', () => {
    expect(accountTypeChangeAllowed(null, 'credit_card')).toBe(true);
    expect(accountTypeChangeAllowed('checking', 'checking')).toBe(true);
    expect(accountTypeChangeAllowed('checking', 'savings')).toBe(false);
  });
});

describe('accountFormMissing', () => {
  it('asks for a name, then for the paying account of a card while one exists', () => {
    expect(accountFormMissing({ ...emptyAccountForm(), name: ' ' }, 1)).toBe('name');
    const card = { ...emptyAccountForm(), name: 'Visa', type: 'credit_card' as const };
    expect(accountFormMissing(card, 1)).toBe('payment');
    expect(accountFormMissing(card, 0)).toBeNull();
    expect(accountFormMissing({ ...card, creditPaymentAccountId: 'main' }, 1)).toBeNull();
  });
});

describe('accountDraftTotals', () => {
  const ref = (id: string, includeInSpendable: boolean): AccountRef => ({
    id,
    type: includeInSpendable ? 'checking' : 'savings',
    openingBalance: 0,
    includeInSpendable,
    archivedAt: null,
    creditCloseDay: null,
    creditChargeDay: null,
  });
  const accounts = [ref('main', true), ref('dep', false)];
  const balances = new Map([
    ['main', 100000],
    ['dep', 50000],
  ]);
  const totals = (id: string | null, buffer: string, includeInSpendable: boolean) =>
    accountDraftTotals({ accounts, balances, id, values: { buffer, includeInSpendable }, minorDigits: 2 });

  it('adds a new account to the totals it counts in', () => {
    expect(totals(null, '200', true)).toEqual({
      included: true,
      spendable: { before: 100000, after: 120000 },
      netWorth: { before: 150000, after: 170000 },
    });
    expect(totals(null, '200', false).spendable).toEqual({ before: 100000, after: 100000 });
  });

  it('replaces the edited account, it does not add it twice', () => {
    expect(totals('main', '800', true).spendable).toEqual({ before: 100000, after: 80000 });
    expect(totals('main', '800', false).spendable).toEqual({ before: 100000, after: 0 });
    expect(totals('main', '800', true).netWorth).toEqual({ before: 150000, after: 130000 });
  });
});
```

Add to `packages/core/src/assistant/write/accounts.test.ts`:

```ts
  it('refuses to change the type of an account (redesign 3.5, D10)', () => {
    const result = resolveAccountInput(
      { id: 'acc-card', updatedAt: 'hlc-card', type: 'checking' },
      card,
      2,
    );
    expect(result.ok).toBe(false);
    expect(
      resolveAccountInput({ id: 'acc-card', updatedAt: 'hlc-card', type: 'credit_card' }, card, 2).ok,
    ).toBe(true);
  });
```

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test accountForm assistant/write/accounts`
Expected: FAIL, `accountFormForType is not a function`; the MCP test returns `ok: true`.

- [x] **Step 3: Write the rules**

Add to `packages/core/src/views/accountForm.ts`. Extend the imports: `amountBufferToMinor` is already there; add
`type AccountRef, netWorth, paymentAccountCandidates, SAVINGS_TYPES, spendableTotal` from `'../accounts'`.

```ts
/** A type the account form offers (§4.1): every type but `pocket`. */
export type AccountFormType = (typeof ACCOUNT_TYPES)[number];

/**
 * The close and charge days of a new credit card (D13). The mockup has 15 for the charge; its close day 30 is
 * outside the 1–28 range of §4.1, so the close day is the last day of the range.
 */
export const CREDIT_CLOSE_DAY_DEFAULT = 28;
export const CREDIT_CHARGE_DAY_DEFAULT = 15;

/**
 * The form after a type tile of «Che conto vuoi aggiungere?» or «Cambia» (redesign 3.5, mockup `f-type`): the type,
 * its icon and colour (`look`, from `accountTypeColorIndex` and `accountTypeIcons` of `@saldo/ui`), «Includi nel
 * totale spendibile» off for savings and investments (§4.1), and for a card the default days and the first spending
 * account. A move between a card and another type empties the balance: the card's field is a debt.
 */
export function accountFormForType(
  values: AccountFormValues,
  type: AccountFormType,
  look: { icon: string; colorIndex: number },
  accounts: readonly Pick<Account, 'id' | 'type' | 'archivedAt'>[],
  accountId: string | null,
): AccountFormValues {
  const card = type === 'credit_card';
  const candidates = card ? paymentAccountCandidates(accounts, accountId) : [];
  const spending =
    candidates.find((account) => !SAVINGS_TYPES.includes(account.type)) ?? candidates[0] ?? null;
  return {
    ...values,
    type,
    icon: look.icon,
    colorIndex: look.colorIndex,
    includeInSpendable: !SAVINGS_TYPES.includes(type),
    buffer: card === (values.type === 'credit_card') ? values.buffer : '',
    creditCloseDay: card ? (values.creditCloseDay ?? CREDIT_CLOSE_DAY_DEFAULT) : null,
    creditChargeDay: card ? (values.creditChargeDay ?? CREDIT_CHARGE_DAY_DEFAULT) : null,
    creditPaymentAccountId: card ? (values.creditPaymentAccountId ?? spending?.id ?? null) : null,
  };
}

/** D10: the type of an account never changes once it exists. A new account (`existing` null) takes any type. */
export function accountTypeChangeAllowed(
  existing: Account['type'] | null,
  next: Account['type'],
): boolean {
  return existing === null || existing === next;
}

/**
 * How the balance field reads (D12): `debt` is «Da rimborsare oggi», a positive amount stored below zero; `signed`
 * is «Saldo di oggi» with the sign tile (§5.1). A card in credit (above zero) keeps the sign tile, so an edit never
 * turns it into a debt.
 */
export type BalanceEntry = 'debt' | 'signed';

export function balanceEntryOf(
  values: Pick<AccountFormValues, 'type' | 'buffer'>,
  minorDigits: MinorDigits,
): BalanceEntry {
  return values.type === 'credit_card' && amountBufferToMinor(values.buffer, minorDigits) <= 0
    ? 'debt'
    : 'signed';
}

/** The debt that a card's balance buffer shows: `-120.5` → `120.5`. */
export function debtOfBuffer(buffer: string): string {
  return buffer.startsWith('-') ? buffer.slice(1) : buffer;
}

/** The balance buffer of a typed debt: `120.5` → `-120.5`. Nothing or zero stays as it is. */
export function bufferOfDebt(debt: string): string {
  return /^0*\.?0*$/.test(debt) ? debt : `-${debt}`;
}

/**
 * What the redesign v2 account form waits for (D13): a name, then the paying account of a credit card while there
 * is one to choose. The server and the MCP tool still accept a card without one (§4.1).
 */
export function accountFormMissing(
  values: Pick<AccountFormValues, 'name' | 'type' | 'creditPaymentAccountId'>,
  paymentCandidates: number,
): 'name' | 'payment' | null {
  if (values.name.trim().length === 0) return 'name';
  if (values.type === 'credit_card' && values.creditPaymentAccountId === null && paymentCandidates > 0) {
    return 'payment';
  }
  return null;
}

/** The live box of the account form (redesign 3.5, mockup `liveAcc`). */
export interface AccountDraftTotals {
  /** The draft counts in «Totale spendibile». */
  included: boolean;
  spendable: { before: MinorUnits; after: MinorUnits };
  netWorth: { before: MinorUnits; after: MinorUnits };
}

const DRAFT_ID = '__draft__';

/**
 * The totals with the draft in them: a new account is added, an edited one replaces its own row (the mockup adds
 * the whole balance again on an edit; that is wrong). `balances` are `accountBalances` of today.
 */
export function accountDraftTotals(input: {
  accounts: readonly AccountRef[];
  balances: ReadonlyMap<string, MinorUnits>;
  /** Null for a new account. */
  id: string | null;
  values: Pick<AccountFormValues, 'buffer' | 'includeInSpendable'>;
  minorDigits: MinorDigits;
}): AccountDraftTotals {
  const { accounts, balances, values } = input;
  const id = input.id ?? DRAFT_ID;
  const draft: AccountRef = {
    id,
    type: accounts.find((account) => account.id === id)?.type ?? 'checking',
    openingBalance: 0,
    includeInSpendable: values.includeInSpendable,
    archivedAt: null,
    creditCloseDay: null,
    creditChargeDay: null,
  };
  const withDraft = [...accounts.filter((account) => account.id !== id), draft];
  const after = new Map(balances);
  after.set(id, amountBufferToMinor(values.buffer, input.minorDigits));
  return {
    included: values.includeInSpendable,
    spendable: {
      before: spendableTotal(accounts, balances),
      after: spendableTotal(withDraft, after),
    },
    netWorth: { before: netWorth(accounts, balances), after: netWorth(withDraft, after) },
  };
}
```

Add `type MinorUnits` to the import of `'../money'`. If `accounts.ts` imports from `views/accountForm.ts`, you
have a cycle: it does not today.

In `packages/core/src/assistant/write/accounts.ts`, import `accountTypeChangeAllowed` from
`'../../views/accountForm'` and add after the `pairing` check of `resolveAccountInput`:

```ts
  if (existing !== null && input.type !== undefined && !accountTypeChangeAllowed(existing.type, input.type)) {
    return {
      ok: false,
      message: 'The type of an account cannot change. Leave type out when you change an account.',
    };
  }
```

In the description of `saveAccountTool`, change «To change one: pass its id and updatedAt exactly as
list_accounts returned them, plus only the fields to change.» to «To change one: pass its id and updatedAt exactly
as list_accounts returned them, plus only the fields to change; the type of an account cannot change.».

- [x] **Step 4: Add the `@saldo/ui` constants**

In `packages/ui/src/icons.ts`, append `'wallet'` to the end of `accountIconOptions` (never reorder it).

In `packages/ui/src/accountTypeIcons.ts`, add:

```ts
/** The palette index of each type's colour on «Che conto vuoi aggiungere?» (redesign 3.5, mockup `f-type`). */
export const accountTypeColorIndex = {
  cash: 12,
  checking: 5,
  debit_card: 4,
  credit_card: 7,
  savings: 3,
  investment: 17,
  pocket: 17,
} as const satisfies Record<AccountType, number>;

/** «Colore e icona» of the account and goal forms (D14): eight indices of `categoryColors`. */
export const FORM_SWATCH_INDEXES = [5, 7, 12, 3, 17, 10, 4, 0] as const;

/** The six icons of the account form (D14). */
export const ACCOUNT_FORM_ICONS = [
  'landmark',
  'card',
  'coins',
  'piggy',
  'trend',
  'wallet',
] as const satisfies readonly IconName[];

/** The icons of the goal form: the four of the presets, then two more. */
export const GOAL_FORM_ICONS = [
  'target',
  'shield',
  'plane',
  'bag',
  'car',
  'house',
] as const satisfies readonly IconName[];

/** A choice list with the stored value at the end when it is not in it: a picker never hides what is saved. */
export function withCurrent<T>(options: readonly T[], current: T): T[] {
  return options.includes(current) ? [...options] : [...options, current];
}
```

- [x] **Step 5: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test`, then `rtk proxy pnpm --filter @saldo/ui test`.
Expected: PASS.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(core): account form type defaults, card debt, type lock and live totals" -- packages/core/src/views/accountForm.ts packages/core/src/views/accountForm.test.ts packages/core/src/assistant/write/accounts.ts packages/core/src/assistant/write/accounts.test.ts packages/ui/src/accountTypeIcons.ts packages/ui/src/icons.ts
```

---

### Task 6: The budget draft: spend, pace, «Il solito», the saved fields

**Files:**
- Create: `packages/core/src/views/budgetDraft.ts`, `packages/core/src/views/budgetDraft.test.ts`
- Modify: `packages/core/src/index.ts`

- [x] **Step 1: Write the failing tests**

```ts
// packages/core/src/views/budgetDraft.test.ts
import { describe, expect, it } from 'vitest';
import type { LedgerTx } from '../ledger';
import { budgetDraftSpent, budgetDraftView, budgetLimitChoices, budgetSaveFields } from './budgetDraft';

const NOVEMBER = { start: '2026-11-01', end: '2026-11-30' };
const TODAY = '2026-11-19';
const CATEGORIES = [
  { id: 'food', parentId: null, name: 'Spesa', icon: 'cart' },
  { id: 'market', parentId: 'food', name: 'Mercato', icon: 'basket' },
  { id: 'fun', parentId: null, name: 'Svago', icon: 'ticket' },
];

const expense = (date: string, amount: number, categoryId: string): LedgerTx => ({
  id: `${date}-${categoryId}-${amount}`,
  kind: 'expense',
  amount,
  date,
  accountId: 'main',
  toAccountId: null,
  categoryId,
  tagIds: [],
  excludeFromTotals: false,
});

describe('budgetDraftSpent', () => {
  it('sums the category and its children in the range, up to today', () => {
    const transactions = [
      expense('2026-11-02', 10000, 'food'),
      expense('2026-11-05', 2500, 'market'),
      expense('2026-11-06', 9999, 'fun'),
      expense('2026-11-25', 7000, 'food'),
      expense('2026-10-30', 4000, 'food'),
    ];
    expect(
      budgetDraftSpent({ categoryIds: ['food'], categories: CATEGORIES, transactions, range: NOVEMBER, today: TODAY }),
    ).toBe(12500);
  });
});

describe('budgetDraftView', () => {
  const view = (spent: number | null, limit: number) =>
    budgetDraftView({ spent, limit, range: NOVEMBER, today: TODAY });

  it('puts the mark on today: day 19 of 30', () => {
    expect(view(0, 48000)).toMatchObject({ day: 19, days: 30, state: 'inLine' });
  });

  it('is over the pace above the share of the period, with no tolerance (D19)', () => {
    // 19 / 30 = 0.633. 30 000 / 48 000 = 0.625; 31 000 / 48 000 = 0.646.
    expect(view(30000, 48000).state).toBe('inLine');
    expect(view(31000, 48000).state).toBe('overPace');
  });

  it('is over the limit above it, and waits for a category and a limit', () => {
    expect(view(50000, 48000).state).toBe('overLimit');
    expect(view(1000, 0).state).toBe('noLimit');
    expect(view(null, 48000).state).toBe('noCategory');
  });
});

describe('budgetLimitChoices (D20)', () => {
  it('rounds «Il solito» to whole units, and «Un po’ meno» is 90 % to tens', () => {
    expect(budgetLimitChoices(48037, 2)).toEqual({ usual: 48000, less: 43000 });
    expect(budgetLimitChoices(480, 0)).toEqual({ usual: 480, less: 430 });
  });

  it('drops «Un po’ meno» when it is not less, and both chips under one unit', () => {
    expect(budgetLimitChoices(4000, 2)).toEqual({ usual: 4000, less: null });
    expect(budgetLimitChoices(30, 2)).toBeNull();
    expect(budgetLimitChoices(null, 2)).toBeNull();
  });
});

describe('budgetSaveFields (D1)', () => {
  it('gives a new budget the name and icon of its category and the defaults', () => {
    expect(
      budgetSaveFields({ existing: null, categoryIds: ['food'], limit: 48000, categories: CATEGORIES, conjunction: 'e' }),
    ).toEqual({
      name: 'Spesa',
      categoryIds: ['food'],
      amount: 48000,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
      icon: 'cart',
    });
  });

  it('keeps an edited budget’s own name, period, alert and rollover', () => {
    const existing = {
      name: 'Casa',
      categoryIds: ['food'],
      period: 'month' as const,
      alertThreshold: 75,
      rollover: false,
      icon: 'house',
    };
    expect(
      budgetSaveFields({ existing, categoryIds: ['fun'], limit: 9000, categories: CATEGORIES, conjunction: 'e' }),
    ).toEqual({ ...existing, categoryIds: ['fun'], amount: 9000 });
  });

  it('renames a budget whose name and icon came from its category', () => {
    const existing = {
      name: 'Spesa',
      categoryIds: ['food'],
      period: 'period' as const,
      alertThreshold: 90,
      rollover: true,
      icon: 'cart',
    };
    expect(
      budgetSaveFields({ existing, categoryIds: ['fun'], limit: 9000, categories: CATEGORIES, conjunction: 'e' }),
    ).toMatchObject({ name: 'Svago', icon: 'ticket', rollover: true });
  });
});
```

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test budgetDraft`
Expected: FAIL, `Cannot find module './budgetDraft'`.

- [x] **Step 3: Write the rules**

```ts
// packages/core/src/views/budgetDraft.ts
import { autoBudgetName, budgetProgress } from '../budgets';
import { cycleLength, type DateRange, elapsedDays } from '../cycle';
import type { LocalDate } from '../dates';
import type { Budget, Category } from '../entities';
import { type CategoryRef, type LedgerTx, spendingByCategory } from '../ledger';
import type { MinorDigits, MinorUnits } from '../money';
import { emptyBudgetForm } from './budgetForm';

/** The longest budget name (`budgetSchema`). */
const BUDGET_NAME_MAX = 40;

/**
 * What the categories of a draft budget spent in `range` up to today (§5.8): the category and its children, counted
 * expenses only. `range` is `budgetRange(period, current, today)`; a new budget follows the app period.
 */
export function budgetDraftSpent(input: {
  categoryIds: readonly string[];
  categories: readonly CategoryRef[];
  transactions: readonly LedgerTx[];
  range: DateRange;
  today: LocalDate;
}): MinorUnits {
  const spending = spendingByCategory(input.transactions, input.range, input.today);
  return budgetProgress(
    { categoryIds: [...input.categoryIds], amount: 1, alertThreshold: null },
    spending,
    input.categories,
    0,
  ).spent;
}

/** What the live box and the pace bar of the budget form say (redesign 3.5, mockup `liveBud`, `budBar`). */
export type BudgetDraftState = 'noCategory' | 'noLimit' | 'overLimit' | 'overPace' | 'inLine';

export interface BudgetDraftView {
  state: BudgetDraftState;
  spent: MinorUnits;
  limit: MinorUnits;
  /** spent / limit; 0 without a limit. The bar clamps it. */
  ratio: number;
  /** day / days: where the mark of «oggi» sits. */
  pace: number;
  /** «giorno {day} di {days}». */
  day: number;
  days: number;
}

const DRAFT = '__draft__';

/**
 * The draft against the limit, with the rules of a saved budget (§5.8): over the limit above it, over the pace above
 * the share of the period gone (`budgetProgress.overPace`, D19). `spent` is null while no category is chosen.
 */
export function budgetDraftView(input: {
  spent: MinorUnits | null;
  limit: MinorUnits;
  range: DateRange;
  today: LocalDate;
}): BudgetDraftView {
  const days = cycleLength(input.range);
  const day = elapsedDays(input.range, input.today);
  const pace = days === 0 ? 0 : day / days;
  const spent = input.spent ?? 0;
  const progress = budgetProgress(
    { categoryIds: [DRAFT], amount: input.limit, alertThreshold: null },
    new Map([[DRAFT, spent]]),
    [],
    pace,
  );
  const state: BudgetDraftState =
    input.spent === null
      ? 'noCategory'
      : input.limit <= 0
        ? 'noLimit'
        : progress.overLimit
          ? 'overLimit'
          : progress.overPace
            ? 'overPace'
            : 'inLine';
  return { state, spent, limit: input.limit, ratio: progress.ratio, pace, day, days };
}

/** The chips under «Limite per periodo» (redesign 3.5, D20). */
export interface BudgetLimitChoices {
  /** «Il solito»: `suggestBudgetAmount`, rounded to whole units. */
  usual: MinorUnits;
  /** «Un po’ meno»: 90 % of it, rounded to tens of units. Null when that is not less, or is zero. */
  less: MinorUnits | null;
}

/** Null without a usual amount, or when it rounds to zero. */
export function budgetLimitChoices(
  usual: MinorUnits | null,
  minorDigits: MinorDigits,
): BudgetLimitChoices | null {
  if (usual === null) return null;
  const unit = 10 ** minorDigits;
  const whole = Math.round(usual / unit) * unit;
  if (whole <= 0) return null;
  const ten = 10 * unit;
  const less = Math.round((usual * 0.9) / ten) * ten;
  return { usual: whole, less: less > 0 && less < whole ? less : null };
}

type SavedFields = Pick<
  Budget,
  'name' | 'categoryIds' | 'amount' | 'period' | 'alertThreshold' | 'rollover' | 'icon'
>;

/**
 * The stored fields of a budget saved by the redesign v2 form (D1), which shows only the category and the limit. A
 * new budget takes its name and icon from the category, and period, alert and rollover from `emptyBudgetForm`. An
 * edit keeps them; a name or an icon that came from the old categories follows the new ones.
 */
export function budgetSaveFields(input: {
  existing: Omit<SavedFields, 'amount'> | null;
  categoryIds: readonly string[];
  limit: MinorUnits;
  categories: readonly Pick<Category, 'id' | 'name' | 'icon'>[];
  /** «e» of «Spesa e Svago» (`common.and`). */
  conjunction: string;
}): SavedFields {
  const { existing, categories, conjunction } = input;
  const namesOf = (ids: readonly string[]) =>
    ids.flatMap((id) => categories.find((category) => category.id === id)?.name ?? []);
  const iconOf = (ids: readonly string[]) =>
    categories.find((category) => category.id === ids[0])?.icon ?? 'target';
  const name = autoBudgetName(namesOf(input.categoryIds), conjunction).slice(0, BUDGET_NAME_MAX);
  const icon = iconOf(input.categoryIds);
  if (existing === null) {
    const defaults = emptyBudgetForm();
    return {
      name,
      categoryIds: [...input.categoryIds],
      amount: input.limit,
      period: defaults.period,
      alertThreshold: defaults.alertThreshold,
      rollover: defaults.rollover,
      icon,
    };
  }
  const oldName = autoBudgetName(namesOf(existing.categoryIds), conjunction).slice(0, BUDGET_NAME_MAX);
  // Only the saved fields: a caller may pass a whole `Budget`, and its id and stamps must not leak into a patch.
  return {
    name: existing.name === oldName ? name : existing.name,
    categoryIds: [...input.categoryIds],
    amount: input.limit,
    period: existing.period,
    alertThreshold: existing.alertThreshold,
    rollover: existing.rollover,
    icon: existing.icon === iconOf(existing.categoryIds) ? icon : existing.icon,
  };
}
```

Check the key of «e» in `it.ts`: if `common.and` does not exist, find the conjunction key that the web
`BudgetForm` passes to `autoBudgetName` today and name it in the doc comment.

Add `export * from './views/budgetDraft';` to `packages/core/src/index.ts`, after `./views/accountViews` and before `./views/budgetForm`.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test budgetDraft`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/views/budgetDraft.ts packages/core/src/views/budgetDraft.test.ts
git commit -m "feat(core): the budget draft of the redesign v2 form" -- packages/core/src/views/budgetDraft.ts packages/core/src/views/budgetDraft.test.ts packages/core/src/index.ts
```

---

### Task 7: «Annulla» after a budget delete

**Files:**
- Modify: `packages/core/src/budgets.ts`, `packages/core/src/budgets.test.ts`

- [x] **Step 1: Write the failing test**

Add `canRestoreBudget` to the import of `./budgets` in `budgets.test.ts`, then:

```ts
describe('canRestoreBudget (D8)', () => {
  const categories = [
    { id: 'food', parentId: null },
    { id: 'market', parentId: 'food' },
    { id: 'fun', parentId: null },
  ];
  const DELETED_AT = '2026-11-19T10:00:00.000Z';
  const NOW = Date.parse(DELETED_AT) + 60_000;
  const deleted = { id: 'b1', categoryIds: ['food'], deletedAt: DELETED_AT };

  it('brings back a deleted budget while its categories are free', () => {
    expect(canRestoreBudget({ budget: deleted, budgets: [{ id: 'b2', categoryIds: ['fun'] }], categories, nowMs: NOW })).toEqual({ ok: true });
  });

  it('refuses when another budget took a category since, a child included', () => {
    expect(
      canRestoreBudget({ budget: deleted, budgets: [{ id: 'b3', categoryIds: ['market'] }], categories, nowMs: NOW }),
    ).toEqual({ ok: false, reason: 'taken' });
  });

  it('refuses a live budget, and a delete older than 10 minutes', () => {
    expect(canRestoreBudget({ budget: { ...deleted, deletedAt: null }, budgets: [], categories, nowMs: NOW })).toEqual({
      ok: false,
      reason: 'notDeleted',
    });
    expect(
      canRestoreBudget({ budget: deleted, budgets: [], categories, nowMs: NOW + 11 * 60_000 }),
    ).toEqual({ ok: false, reason: 'expired' });
  });
});
```

- [x] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/core test budgets`
Expected: FAIL, `canRestoreBudget is not a function`.

- [x] **Step 3: Write the rule**

Add to `packages/core/src/budgets.ts` (import `withinUndoWindow` from `'./undo'`):

```ts
/**
 * «Annulla» after «Elimina budget» (redesign 3.5, D8): the deleted row comes back while the delete is less than
 * 10 minutes old and no live budget took one of its categories since (§5.8, a category is in one budget only).
 * `budgets` are the live ones.
 */
export function canRestoreBudget(input: {
  budget: Pick<Budget, 'id' | 'categoryIds' | 'deletedAt'>;
  budgets: readonly BudgetRef[];
  categories: readonly CategoryRef[];
  nowMs: number;
}): { ok: true } | { ok: false; reason: 'notDeleted' | 'expired' | 'taken' } {
  const { budget } = input;
  if (budget.deletedAt === null) return { ok: false, reason: 'notDeleted' };
  if (!withinUndoWindow(budget.deletedAt, input.nowMs)) return { ok: false, reason: 'expired' };
  const taken = takenCategoryIds(input.budgets, input.categories, budget.id);
  for (const id of expandCategoryIds(budget.categoryIds, input.categories)) {
    if (taken.has(id)) return { ok: false, reason: 'taken' };
  }
  return { ok: true };
}
```

- [x] **Step 4: Run the test and make sure that it passes**

Run: `rtk proxy pnpm --filter @saldo/core test budgets`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(core): undo of a budget delete" -- packages/core/src/budgets.ts packages/core/src/budgets.test.ts
```

---

### Task 8: «Annulla» after a goal close

**Files:**
- Modify: `packages/core/src/goalPlans.ts`, `packages/core/src/goalPlans.test.ts`

- [x] **Step 1: Write the failing tests**

In `goalPlans.test.ts`, change the two existing `recurrenceEdits` expectations:

```ts
    expect(plan.recurrenceEdits).toEqual([
      { id: 'r1', endDate: '2026-09-30', delete: false, previousEndDate: null },
    ]);
```

```ts
    expect(plan.recurrenceEdits).toEqual([
      { id: 'r1', endDate: null, delete: true, previousEndDate: null },
    ]);
```

Add to the `planCloseGoal` block:

```ts
  it('leaves alone a recurrence that already ended (regression: the close moved its end to today)', () => {
    const ended = { ...recurrence('r1', { accountId: 'main', toAccountId: 'g1' }, '2026-01-01'), endDate: '2026-06-30' };
    const plan = planCloseGoal({
      pocket: pocket('g1', 'main'),
      transactions: [],
      recurrences: [ended],
      today: '2026-09-30',
    });
    expect(plan.recurrenceEdits).toEqual([]);
  });
```

Add `canUndoCloseGoal`, `closeGoalUndo` and `type CloseGoalUndo` to the import of `./goalPlans`, then add:

```ts
describe('canUndoCloseGoal (D7)', () => {
  const CLOSED = '2026-09-30T18:00:00.000Z';
  const NOW = Date.parse(CLOSED) + 60_000;
  const parent = account({ id: 'main' });
  const closed = pocket('g1', 'main', { archivedAt: CLOSED });
  const settlement = tx('s1', {
    kind: 'transfer',
    amount: 5000,
    date: '2026-09-30',
    accountId: 'g1',
    toAccountId: 'main',
    createdAt: CLOSED,
  });
  const future = tx('f1', {
    kind: 'transfer',
    amount: 900,
    date: '2026-10-05',
    accountId: 'main',
    toAccountId: 'g1',
    deletedAt: CLOSED,
  });
  const rec = {
    ...recurrence('r1', { accountId: 'main', toAccountId: 'g1' }, '2026-01-01'),
    endDate: '2026-09-30',
  };
  const undo: CloseGoalUndo = {
    goalId: 'g1',
    closedAt: CLOSED,
    createdTransactionIds: ['s1'],
    tombstonedTransactionIds: ['f1'],
    recurrences: [{ id: 'r1', deleted: false, endDateBefore: null, endDateAfter: '2026-09-30' }],
  };
  const state = {
    pocket: closed,
    accounts: [parent, closed],
    transactions: [settlement, future],
    recurrences: [rec],
  };

  it('allows a full revert right after the close', () => {
    expect(canUndoCloseGoal(undo, state, NOW)).toBe(true);
  });

  it('is built from the plan of the close', () => {
    expect(
      closeGoalUndo({
        goalId: 'g1',
        closedAt: CLOSED,
        plan: {
          recurrenceEdits: [{ id: 'r1', endDate: '2026-09-30', delete: false, previousEndDate: null }],
          tombstoneTransactionIds: ['f1'],
          settlement: null,
        },
        createdTransactionIds: ['s1'],
      }),
    ).toEqual(undo);
  });

  it('refuses after 10 minutes, after a restore or a new close, and when the account is archived', () => {
    expect(canUndoCloseGoal(undo, state, NOW + 10 * 60_000)).toBe(false);
    expect(canUndoCloseGoal(undo, { ...state, pocket: { ...closed, archivedAt: null } }, NOW)).toBe(false);
    expect(
      canUndoCloseGoal(undo, { ...state, accounts: [{ ...parent, archivedAt: CLOSED }, closed] }, NOW),
    ).toBe(false);
  });

  it('refuses when a row of the close changed since', () => {
    const gone = { ...settlement, deletedAt: '2026-09-30T18:01:00.000Z' };
    expect(canUndoCloseGoal(undo, { ...state, transactions: [gone, future] }, NOW)).toBe(false);
    const back = { ...future, deletedAt: null };
    expect(canUndoCloseGoal(undo, { ...state, transactions: [settlement, back] }, NOW)).toBe(false);
    expect(canUndoCloseGoal(undo, { ...state, recurrences: [{ ...rec, endDate: '2026-12-31' }] }, NOW)).toBe(false);
  });

  it('refuses a token that names rows outside the goal, or older than the close', () => {
    const other = tx('x1', { accountId: 'main', categoryId: 'c1', createdAt: CLOSED });
    expect(
      canUndoCloseGoal({ ...undo, createdTransactionIds: ['x1'] }, { ...state, transactions: [other, future] }, NOW),
    ).toBe(false);
    const older = { ...settlement, createdAt: '2026-09-30T09:00:00.000Z' };
    expect(canUndoCloseGoal(undo, { ...state, transactions: [older, future] }, NOW)).toBe(false);
    const earlier = { ...undo.recurrences[0], endDateBefore: '2026-09-01' };
    expect(
      canUndoCloseGoal({ ...undo, recurrences: [earlier as CloseGoalUndo['recurrences'][number]] }, state, NOW),
    ).toBe(false);
  });
});
```

`tx` parses with `transactionSchema`: check that it accepts the `createdAt` and `deletedAt` of the patch (the
spread comes after `STAMPS`). It does.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test goalPlans`
Expected: FAIL: `previousEndDate` is missing, the regression test has one edit, `canUndoCloseGoal` is not exported.

- [x] **Step 3: Write the rules**

In `packages/core/src/goalPlans.ts`, change `CloseGoalPlan.recurrenceEdits`:

```ts
  /**
   * Recurrences in or out of the pocket: ended today, or deleted when they never started. `previousEndDate` is the
   * end before the close: «Annulla» writes it back (D7).
   */
  recurrenceEdits: {
    id: string;
    endDate: LocalDate | null;
    delete: boolean;
    previousEndDate: LocalDate | null;
  }[];
```

In `planCloseGoal`, skip a recurrence that already ends today or earlier, and carry the old end date:

```ts
  for (const recurrence of recurrences) {
    if (!touches(recurrence.template)) continue;
    // A series that already ended moves no more money: ending it «today» would make it longer.
    if (recurrence.endDate !== null && recurrence.endDate <= today) continue;
    const occurrences = transactions
      .filter((row) => row.recurrenceId === recurrence.id)
      .map((row) => ({ id: row.id, date: row.date }));
    const plan = planStopRecurrence(recurrence, occurrences, today);
    for (const id of plan.tombstoneOccurrenceIds) tombstones.add(id);
    const previousEndDate = recurrence.endDate;
    if (plan.deleteRecurrence) {
      recurrenceEdits.push({ id: recurrence.id, endDate: null, delete: true, previousEndDate });
    } else if (plan.endDate !== null) {
      recurrenceEdits.push({ id: recurrence.id, endDate: plan.endDate, delete: false, previousEndDate });
    }
  }
```

Check the type of `Recurrence.endDate` in `entities.ts`: if it is optional, read it with `?? null`.

Add at the end of the file (import `withinUndoWindow` from `'./undo'`):

```ts
/** A recurrence that a close ended or deleted, and what «Annulla» writes back (D7). */
export interface CloseGoalRecurrenceUndo {
  id: string;
  /** The close deleted it (it never started); «Annulla» brings it back. Else the close ended it. */
  deleted: boolean;
  /** The end date before the close. */
  endDateBefore: LocalDate | null;
  /** The end date that the close wrote; null when it deleted the recurrence. */
  endDateAfter: LocalDate | null;
}

/**
 * What a close returns for «Annulla» (redesign 3.5, D7): a full revert. The goal opens again, the rows that the
 * close made (the settlement, the expense of «Li ho spesi») go, the rows it removed come back, and each recurrence
 * gets its old end date. The web client sends it back: the server checks it with `canUndoCloseGoal`.
 */
export interface CloseGoalUndo {
  goalId: string;
  /** The `archivedAt` that the close wrote. */
  closedAt: string;
  createdTransactionIds: string[];
  tombstonedTransactionIds: string[];
  recurrences: CloseGoalRecurrenceUndo[];
}

export function closeGoalUndo(input: {
  goalId: string;
  closedAt: string;
  plan: CloseGoalPlan;
  /** The settlement's id, and the expense's id of «Li ho spesi». */
  createdTransactionIds: readonly string[];
}): CloseGoalUndo {
  return {
    goalId: input.goalId,
    closedAt: input.closedAt,
    createdTransactionIds: [...input.createdTransactionIds],
    tombstonedTransactionIds: [...input.plan.tombstoneTransactionIds],
    recurrences: input.plan.recurrenceEdits.map((edit) => ({
      id: edit.id,
      deleted: edit.delete,
      endDateBefore: edit.previousEndDate,
      endDateAfter: edit.delete ? null : edit.endDate,
    })),
  };
}

/** The rows that «Annulla» reads: the goal, the accounts, and each row of the token by id, tombstones included. */
export interface CloseGoalUndoState {
  pocket: Pick<Account, 'id' | 'type' | 'archivedAt' | 'parentAccountId'> | null;
  accounts: readonly Pick<Account, 'id' | 'archivedAt'>[];
  transactions: readonly Pick<
    Transaction,
    'id' | 'accountId' | 'toAccountId' | 'recurrenceId' | 'createdAt' | 'deletedAt'
  >[];
  recurrences: readonly (Pick<Recurrence, 'id' | 'endDate' | 'deletedAt'> & {
    template: Pick<Recurrence['template'], 'accountId' | 'toAccountId'>;
  })[];
}

/**
 * «Annulla» after a close (D7). True only while nothing touched the goal since, inside `UNDO_WINDOW_MS`:
 * - the goal is still closed at `closedAt`, and its account is live (`canRestoreGoal`);
 * - each created row is live, touches the goal and was created at the close or later;
 * - each tombstoned row is deleted at the close or later, and touches the goal or one of its recurrences;
 * - each recurrence touches the goal and is as the close left it; an ended one's old end is later, or open.
 * A token from a client can thus only undo a close of the user's own goal.
 */
export function canUndoCloseGoal(
  undo: CloseGoalUndo,
  state: CloseGoalUndoState,
  nowMs: number,
): boolean {
  const { pocket } = state;
  if (pocket === null || pocket.id !== undo.goalId || pocket.type !== 'pocket') return false;
  if (pocket.archivedAt !== undo.closedAt || !withinUndoWindow(undo.closedAt, nowMs)) return false;
  if (!canRestoreGoal(pocket, state.accounts)) return false;
  const touches = (row: { accountId: string; toAccountId: string | null }) =>
    row.accountId === pocket.id || row.toAccountId === pocket.id;
  const rows = new Map(state.transactions.map((row) => [row.id, row]));
  const recurrenceIds = new Set(undo.recurrences.map((edit) => edit.id));

  for (const id of undo.createdTransactionIds) {
    const row = rows.get(id);
    if (row === undefined || row.deletedAt !== null || !touches(row)) return false;
    if (row.createdAt < undo.closedAt) return false;
  }
  for (const id of undo.tombstonedTransactionIds) {
    const row = rows.get(id);
    if (row === undefined || row.deletedAt === null || row.deletedAt < undo.closedAt) return false;
    const ofRecurrence = row.recurrenceId !== null && recurrenceIds.has(row.recurrenceId);
    if (!touches(row) && !ofRecurrence) return false;
  }
  const recurrences = new Map(state.recurrences.map((row) => [row.id, row]));
  for (const edit of undo.recurrences) {
    const row = recurrences.get(edit.id);
    if (row === undefined || !touches(row.template)) return false;
    if (edit.deleted) {
      if (row.deletedAt === null || row.deletedAt < undo.closedAt) return false;
      continue;
    }
    if (row.deletedAt !== null || edit.endDateAfter === null || row.endDate !== edit.endDateAfter) {
      return false;
    }
    // A close only ends a series earlier.
    if (edit.endDateBefore !== null && edit.endDateBefore <= edit.endDateAfter) return false;
  }
  return true;
}
```

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test goalPlans`
Expected: PASS. Then run `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter mobile typecheck`:
both apps read `recurrenceEdits` and must still compile (they read `id`, `endDate` and `delete` only).

- [x] **Step 5: Commit**

```bash
git commit -m "feat(core): undo of a goal close; a close leaves an ended recurrence alone" -- packages/core/src/goalPlans.ts packages/core/src/goalPlans.test.ts
```

---

### Task 9: The sentences of the live boxes

**Files:**
- Create: `packages/i18n/src/formText.ts`
- Modify: `packages/i18n/package.json`, `packages/i18n/src/index.ts`

These functions only pick a key and fill its variables, from a core result. AGENTS.md «Tests»: no test for a
mapping; `tsc` checks them.

- [x] **Step 1: Write the file**

```ts
// packages/i18n/src/formText.ts
import type {
  AccountDraftTotals,
  BudgetDraftView,
  GoalDeadlineChoice,
  GoalDraftPreview,
  PeriodKind,
} from '@saldo/core';
import { parseLocalDate } from '@saldo/core';
import { type AppLocale, formatDayMonth, formatLongDate, formatMonthYear } from './format';
import type { RichMessage } from './goalText';
import type { Translate } from './translate';

/**
 * The sentences of the redesign v2 forms (redesign 3.5). Each takes a result of `@saldo/core` and returns the key
 * and its variables: the phone hands a `RichMessage` to `<Trans>`, the web to `richText`. No app writes a money
 * sentence itself (D21). A web client component imports this file as `@saldo/i18n/formText`.
 */

/** «Tra 6 mesi · maggio 2027», «Entro il 15 marzo 2027», «Senza scadenza». */
export function goalDeadlineChipLabel(
  choice: GoalDeadlineChoice,
  t: Translate,
  locale: AppLocale,
): string {
  if (choice.key === 'none') return t('goals.deadlineNone');
  if (choice.key === 'current') return t('goals.dueCurrent', { date: formatLongDate(choice.date, locale) });
  if (choice.key === '2y') return t('goals.due2y');
  const { year, month } = parseLocalDate(choice.date);
  const label = formatMonthYear({ year, month }, locale);
  return t(choice.key === '6m' ? 'goals.due6m' : 'goals.due1y', { month: label });
}

/** The live box of the goal form: the sentence, then a muted note («Senza scadenza non c’è un ritmo da tenere.»). */
export function goalDraftMessage(
  preview: GoalDraftPreview,
  deps: { money: (minor: number) => string; periodKind: PeriodKind; locale: AppLocale },
): { action: RichMessage; note: RichMessage | null } {
  const { money } = deps;
  switch (preview.kind) {
    case 'noTarget':
      return { action: { key: 'goals.liveNoTarget', vars: {} }, note: null };
    case 'reached':
      return { action: { key: 'goals.liveReached', vars: {} }, note: null };
    case 'perPeriod':
      return {
        action: { key: `goals.perPeriod_${deps.periodKind}`, vars: { amount: money(preview.perPeriod) } },
        note: null,
      };
    case 'lastPeriod':
      return {
        action: {
          key: 'goals.lastPeriod',
          vars: { amount: money(preview.missing), count: preview.days },
          count: preview.days,
        },
        note: null,
      };
    case 'noDeadline':
      return {
        action: { key: 'goals.missingSentence', vars: { amount: money(preview.missing) } },
        note: { key: 'goals.noPace', vars: {} },
      };
    case 'expired':
      return {
        action: {
          key: 'goals.expiredSentence',
          vars: { amount: money(preview.missing), date: formatDayMonth(preview.deadline, deps.locale) },
        },
        note: null,
      };
  }
}

/** The live box of the account form: the spendable total before and after, or the net worth. */
export function accountDraftMessage(
  totals: AccountDraftTotals,
  money: (minor: number) => string,
): RichMessage {
  return totals.included
    ? {
        key: 'accounts.liveSpendable',
        vars: { before: money(totals.spendable.before), after: money(totals.spendable.after) },
      }
    : { key: 'accounts.liveOutside', vars: { amount: money(totals.netWorth.after) } };
}

/** The live box of the budget form: one or two lines. `category` is the name of the chosen category, or the names. */
export function budgetDraftMessages(
  view: BudgetDraftView,
  deps: { t: Translate; money: (minor: number) => string; category: string },
): RichMessage[] {
  const { t, money } = deps;
  if (view.state === 'noCategory') return [{ key: 'budgets.missing_categories', vars: {} }];
  const soFar: RichMessage = {
    key: 'budgets.liveSoFar',
    vars: { amount: money(view.spent), category: deps.category },
  };
  if (view.state === 'noLimit') return [soFar, { key: 'budgets.missing_amount', vars: {} }];
  const state =
    view.state === 'overLimit'
      ? t('budgets.liveOverLimit')
      : view.state === 'overPace'
        ? t('budgets.liveOverPace')
        : t('targets.inLine');
  return [
    soFar,
    {
      key: 'budgets.liveWith',
      vars: { state, spent: money(view.spent), limit: money(view.limit) },
    },
  ];
}

/** «la tacca è oggi, giorno 19 di 30». */
export function budgetPaceCaption(view: Pick<BudgetDraftView, 'day' | 'days'>, t: Translate): string {
  return t('budgets.paceCaption', { day: view.day, days: view.days });
}
```

Check the signature of `Translate` in `translate.ts` (it takes `(key, vars?)`) and the variables type
`TranslationVars` (a `count` of type `number` is allowed). Fix the calls to match it.

- [x] **Step 2: Export it**

In `packages/i18n/package.json` add `"./formText": "./src/formText.ts"` to `exports`. In `packages/i18n/src/index.ts`
add `export * from './formText';` after `./format`.

- [x] **Step 3: Check and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n typecheck` and `rtk proxy pnpm --filter @saldo/i18n test`.
Expected: no error; PASS.

```bash
git add packages/i18n/src/formText.ts
git commit -m "feat(i18n): sentences of the redesign v2 live boxes" -- packages/i18n/src/formText.ts packages/i18n/package.json packages/i18n/src/index.ts
```

---

### Task 10: The spec

**Files:**
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`

Write each new sentence in Simplified Technical English (AGENTS.md «Writing docs»). Do not rewrite old text that
3.5 does not change. Find each place by its text, not by its line number.

- [x] **Step 1: §4.1, the `type` row of **Account****

Add at the end of the cell: «The type of an account does not change after it is created (changed 2026-12-05,
redesign 3.5). The forms lock it, and the server, the phone and the MCP tool refuse a change.»

- [x] **Step 2: §5.8 Budgets**

Replace the bullet «**Category taken rule:** …» with:

> - **Category taken rule:** in the budget form, a category that another budget holds shows disabled, with «Ha già
>   un budget», and a note names the categories that are taken (redesign 3.5). The edited budget's own categories
>   stay free.

Add after it:

> - **Delete and «Annulla» (redesign 3.5):** «Elimina budget» asks first. The toast has «Annulla», which brings
>   the deleted row back for 10 minutes. «Annulla» is refused when another budget took one of its categories since
>   (`canRestoreBudget`).

- [x] **Step 3: §5.14 Goals and pockets**

In «**Rules around pockets.**», replace the bullet «An account holding open goals can only change to another type
that can hold them (cash, checking, debit card, savings).» with «The type of an account does not change (§4.1).
Thus an account that holds goals stays one that can hold them.»

After the paragraph «**Closing a goal** …», add:

> **«Annulla» after a close (redesign 3.5).** The toast after a close has «Annulla». It reverts the whole close:
> the goal opens again with its money, the settlement and the expense of «Registra la spesa» go, the rows that the
> close removed come back, and each recurrence gets its old end date. «Annulla» works for 10 minutes, and only
> while nothing touched the goal since (`canUndoCloseGoal`). A close no longer changes a recurrence that already
> ended.

After the «**Per period**» bullet, add:

> - **The form's live box** (redesign 3.5) uses the same rule on the draft: «Metti da parte **{perPeriod} al
>   mese** per arrivarci.» for a user on months (`goalDraftPreview`).

- [x] **Step 4: §6.17 and §6.18**

In the §6.17 row, replace «Add "Modifica" (opens budget form prefilled) and "Elimina budget".» with «"Modifica"
opens the budget sheet prefilled. "Elimina budget" is at the bottom of that sheet; it asks first, and the toast
has «Annulla» (redesign 3.5).»

Replace the whole description cell of §6.18 with:

> Changed 2026-12-05 (redesign 3.5, `nuovo.html`): **one page**, as a sheet with «Annulla» | title | «Crea» on top.
> «Categoria»: a grid of the top-level expense categories, one chosen; a category with a budget is disabled with
> «Ha già un budget». «Limite per periodo»: the keypad, with the chips «Il solito · {x}» and «Un po’ meno · {x}»
> (`budgetLimitChoices`: the median of §5.5 rounded to whole units, and 90 % of it rounded to tens). A pace bar with
> the mark of today, and a live box: «Finora in questo periodo: {x} in {categoria}.» and «Con questo limite oggi
> saresti in linea / sopra il ritmo / già oltre il limite: {x} di {y}.» (`budgetDraftView`, the rules of §5.8). A
> new budget takes its name and icon from the category, period `period`, alert 90 % and no rollover
> (`budgetSaveFields`). An edit keeps the stored name, period, alert and rollover; a budget that holds several
> categories keeps them. The MCP tool `save_budget` still sets every field.

- [x] **Step 5: §6.22**

Replace the whole description cell with:

> Changed 2026-12-05 (redesign 3.5, `nuovo.html`). **New:** the first step is «Che conto vuoi aggiungere?», six
> tiles; a tile sets the type, its icon and colour, and «Includi nel totale spendibile» (off for savings and
> investments). Then a type chip with «Cambia», «Nome» (a placeholder for each type), «Saldo di oggi» with the
> keypad and the sign tile (§5.1). A credit card reads «Da rimborsare oggi»: a positive amount, stored below zero;
> a card in credit keeps the sign tile. A credit card adds «Chiude il» and «Addebito il» (steppers 1–28; a new card
> starts at 28 and 15) and «Addebitata su» (chips of `paymentAccountCandidates`, required; no «Nessuno»). Then
> «Includi nel totale spendibile» with its note, «Colore e icona» (8 swatches, 6 icons; a stored value outside the
> list shows as one more choice), «Banca» («Facoltativa»), and a live box: «Totale spendibile: {prima} → {dopo}»,
> or «Fuori dal totale spendibile. Patrimonio: {x}» (`accountDraftTotals`). **Edit:** the same form, filled in; the
> type chip has no «Cambia» (§4.1). «Archivia conto» is at the bottom of the edit form; it asks first, and the toast
> has «Annulla». An account with open goals shows «Chiudi prima …» there instead. In edit mode, the amount edits the
> **current balance**: store `openingBalance = entered − Σ(transaction effects)`. A balance that the user did not
> change is not sent again.

- [x] **Step 6: §6.37 and §6.38**

Replace the whole description cell of §6.37 with:

> Changed 2026-12-05 (redesign 3.5, `nuovo.html`): **one page**. «Per cosa»: four preset chips — Fondo emergenza
> (three months of spend, a year, a savings account), Un viaggio («Viaggio», 6 months), Un acquisto (no deadline),
> Altro. A preset sets the name, the colour and the icon, which stay editable in «Colore e icona». «Nome»,
> «Cifra da raggiungere» (keypad), «Entro»: chips «Senza scadenza», «Tra 6 mesi», «Tra un anno», «Tra 2 anni», each
> at a month end, and «Scegli una data», which opens Saldo's calendar. «In quale conto» (cash, checking, debit card,
> savings; non-archived; each with its free money). «Già messi da parte» (keypad, 0 allowed; more than the free
> money is accepted, since a parent may go negative). A live box gives the amount for each period
> (`goalDraftPreview`, §5.14). «Crea» writes the pocket and, when «Già messi da parte» > 0, the transfer from the
> parent, in one database transaction. **Edit:** the same page without the presets; the account is read-only
> (§5.14); «Messi da parte» shows the balance, read-only; «Chiudi obiettivo» is at the bottom.

Replace the whole description cell of §6.38 with:

> Changed 2026-12-05 (redesign 3.5): a confirm, «Chiudere «{nome}»?». A funded goal asks «Cosa fai con i {x} messi
> da parte?» with two choices: «Tornano liberi in {conto}» (closes it, the money goes back to the account) and «Li
> ho spesi: registra un’uscita di {x}» (opens the new-transaction sheet prefilled, as «Registra la spesa» of §5.14;
> saving it closes the goal). «Chiudi obiettivo» stays off until a choice. An empty goal only confirms. The toast
> («Obiettivo chiuso», «Obiettivo chiuso · {x} tornano liberi», «Obiettivo chiuso · uscita di {x} registrata») has
> «Annulla» (§5.14). A reached goal's sheet opens with Rocky celebrating above the question (§13 *Mascot*).

- [x] **Step 7: §17.1.7 Web Conti and Budget**

In the Conti bullet, after «… brings it back.» add: «Redesign 3.5: «Nuovo conto», «Modifica conto», «Nuovo
obiettivo» and «Modifica obiettivo» open in the right card in place of the detail (`?new`, `?a={id}&edit`,
`?newGoal`, `?g={id}&edit`); at 959 px and less they are a page with «‹ Conti». «Nuova transazione» of an account
detail opens the full form there too (`?a={id}&tx`). «Archivia conto» is only in the edit form. Profilo → Obiettivi
links to these forms.»

In the Budget bullet, replace «with the form (`?new`, `?b={id}` to edit, delete asks first and has no undo) in the
trailing panel» with «with the form (`?new`, `?b={id}` to edit) in place of the list (redesign 3.5: a tRPC page,
the §6.18 form); delete asks first, and the toast has «Annulla»».

- [x] **Step 8: Commit**

```bash
git commit -m "docs(spec): forms of redesign 3.5: type lock, budget and goal forms, undo of close and delete" -- docs/superpowers/specs/2026-09-10-saldo-poc-spec.md
```

---

### Task 11: Gates

- [x] **Step 1: Run the gates, forced and without the filter**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm typecheck --force
rtk proxy pnpm test --force
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.` in the lint output; no
TypeScript error; every test passes. `apps/web` and `apps/mobile` call `planCloseGoal` and `goalPresets`: their
tests must still pass. A failure that `main` also has is not from this plan: name it in your report and continue.

- [x] **Step 2: Tick the steps of this plan and commit**

```bash
git commit -m "docs(plans): tick redesign 3.5a" -- docs/superpowers/plans/2026-12-05-redesign-3-5a-forms-core-strings.md
```

---

## Report

Report these items to the user:

1. The commits, with their hashes.
2. The output of each gate: the last lines of lint, typecheck and test.
3. The keys that you reused in place of a new key («Reused keys» below).
4. Each place where you did not follow this plan, and why.
5. The decisions to confirm: the «Decisions» list (D1–D21) and the «Decisions made while writing this plan».

---

## New core exports (for plans 3.5b and 3.5c)

| Export | Signature |
| --- | --- |
| `monthEndAfter` | `(date: LocalDate, months: number) => LocalDate` |
| `UNDO_WINDOW_MS`, `withinUndoWindow` | `number`; `(at: string, nowMs: number) => boolean` |
| `goalDeadlineChoices` | `(today: LocalDate, extra: LocalDate \| null) => GoalDeadlineChoice[]` |
| `goalDeadlineDate` | `(key: '6m' \| '1y' \| '2y', today: LocalDate) => LocalDate` |
| `firstSpendingAccount` | `<T>(accounts: readonly T[]) => T \| null` |
| `newGoalForm` | `(today: LocalDate, candidates: readonly Pick<Account,'id'\|'type'>[]) => GoalFormValues` |
| `goalDraftPreview` | `(input: { target; deadline; today; def; alreadySaved; pocket: { goal; txs } \| null }) => GoalDraftPreview` |
| `goalPresets` | `(input: { text: { emergency; trip; tripName; purchase; other }; emergency: MinorUnits \| null }) => GoalPreset[]` |
| `goalPresetParams`, `goalPresetOf` | `(preset) => Record<string,string>`; `(params) => GoalPresetKey \| null` |
| `applyGoalPreset` | `(values: GoalFormValues, preset: GoalPreset, context: { today; minorDigits; candidates }) => GoalFormValues` |
| `accountFormForType` | `(values, type: AccountFormType, look: { icon; colorIndex }, accounts, accountId: string \| null) => AccountFormValues` |
| `CREDIT_CLOSE_DAY_DEFAULT`, `CREDIT_CHARGE_DAY_DEFAULT` | `28`, `15` |
| `accountTypeChangeAllowed` | `(existing: AccountType \| null, next: AccountType) => boolean` |
| `balanceEntryOf`, `debtOfBuffer`, `bufferOfDebt` | `(values, minorDigits) => 'debt' \| 'signed'`; `(buffer) => string`; `(debt) => string` |
| `accountFormMissing` | `(values, paymentCandidates: number) => 'name' \| 'payment' \| null` |
| `accountDraftTotals` | `(input: { accounts: AccountRef[]; balances; id: string \| null; values; minorDigits }) => AccountDraftTotals` |
| `budgetDraftSpent` | `(input: { categoryIds; categories; transactions; range; today }) => MinorUnits` |
| `budgetDraftView` | `(input: { spent: MinorUnits \| null; limit; range; today }) => BudgetDraftView` |
| `budgetLimitChoices` | `(usual: MinorUnits \| null, minorDigits) => { usual; less: MinorUnits \| null } \| null` |
| `budgetSaveFields` | `(input: { existing; categoryIds; limit; categories; conjunction }) => Pick<Budget, …>` |
| `canRestoreBudget` | `(input: { budget; budgets; categories; nowMs }) => { ok: true } \| { ok: false; reason: 'notDeleted' \| 'expired' \| 'taken' }` |
| `closeGoalUndo`, `canUndoCloseGoal` | `(input: { goalId; closedAt; plan; createdTransactionIds }) => CloseGoalUndo`; `(undo, state: CloseGoalUndoState, nowMs) => boolean` |
| `@saldo/ui` | `accountTypeColorIndex`, `FORM_SWATCH_INDEXES`, `ACCOUNT_FORM_ICONS`, `GOAL_FORM_ICONS`, `withCurrent` |
| `@saldo/i18n/formText` | `goalDeadlineChipLabel`, `goalDraftMessage`, `accountDraftMessage`, `budgetDraftMessages`, `budgetPaceCaption` |

---

## Reused keys

The agent of this plan writes here each key of Task 1 that it did not add, with the existing key that has its
text. Plans 3.5b and 3.5c read this list.

| Key of Task 1 | Existing key | Text (it / en) |
| --- | --- | --- |
| `common.change` | `recurrence.change` | Cambia / Change |
| `common.changesSaved` | `transactions.changesSaved` | Modifiche salvate / Changes saved |
| `budgets.category` | `txForm.category` | Categoria / Category |

These keys have the same Italian text but another meaning, so Task 1 added the new key:
`home.stepGoalAction` («Crea», the action of a Home first step) for `common.create`; `transactions.dayBefore`
(«Day before», a date) for `accounts.dayDecrease`; `recurrence.other` and `txForm.otherCategory` («Altro») for
`goals.presetOther`; `seed.firstAccount` and `accountTypes.*` for some values of `accounts.namePlaceholder` (an
object with one placeholder for each type). Task 1 added 66 keys, not 69.

---

## Review fixes

Round 1 of the 3.5 review (core only). The app agents adopt these changes after this round.

- [x] **R1. Card days.** `accountFormFrom` gives a credit card stored with null days `CREDIT_CLOSE_DAY_DEFAULT`
  and `CREDIT_CHARGE_DAY_DEFAULT`. Thus the form saves the days that it shows. Before, an edited card kept null
  days and had no statement cycle. `save_account` (MCP) keeps the stored days: the tool changes only the fields
  that the model passes. The apps can drop their own `?? 28` and `?? 15`.
- [x] **R2. «Il solito» of a set.** New core `budgetUsualChoices(input: { history; categoryIds; categories;
  minorDigits }) => BudgetLimitChoices | null`. It is `budgetLimitChoices` of `suggestBudgetAmount` for the whole
  set, children included. The web read the first category only.
- [x] **R3. Name list.** New `nameList(names: readonly string[], t: Translate) => string` in
  `@saldo/i18n/formText`: «Spesa, Svago e Casa», with `common.and`. It replaces `namesOf` of the web
  `BudgetFormCard` and of the phone `BudgetSheet`.

---

## Cleanup after 3.5b and 3.5c

Run this section only after plans 3.5b and 3.5c are committed. It changes `packages/**` only.

- [x] **Step 1:** Search `apps/` for each of these exports. Delete each one that no app and no core file reads,
  with its tests: `accountTypesFor`, `GOAL_STEPS`, `GoalStep` (keep `goalStepMissing` if the web server still
  calls it), `BUDGET_STEPS`, `budgetStepReady`.
- [x] **Step 2:** Delete the i18n keys that plans 3.5b and 3.5c list as unread in their reports, after a
  `grep -rn` in `apps/` and `packages/` for each one, in the seven catalogs.
- [x] **Step 3:** Run the gates of Task 11 and commit:
  `git commit -m "chore: remove what the redesign v2 forms replaced" -- packages`

Result (2026-12-05): `accountTypesFor` and `budgetStepReady` are deleted. `GOAL_STEPS`, `GoalStep` and
`BUDGET_STEPS` are no longer exported: `goalStepMissing` and `budgetStepMissing` still use them, and the web
server and both apps still call those two. 43 keys are deleted in the seven catalogs. These keys have no reader but
stay, because no form of 3.5 replaced them: `budgets.averagePeriods`, `accounts.empty`, `goals.all`,
`web.budgets.allBudgets`.
