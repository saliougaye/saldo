# Redesign v2 — 3.6a Profile: core rules, strings and spec Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add every `@saldo/core` rule, the `@saldo/ui` token, every `@saldo/i18n` string and the server undo-token
helper that redesign v2 feature 3.6 (Profile and settings, `docs/redesign.md` 3.6) needs on the web and on the
phone. Amend the POC spec where 3.6 changes a rule. Fix the phone paths in `docs/redesign.md` 3.6.

**Architecture:** One core module for each area. `recurrencePlans.ts` holds the cadence presets, the next dates,
the occurrences that must exist (D2), the rule change (moved from the phone), the save of «Modifica ricorrenza» (D3)
and the undo of «Interrompi» (D4). `views/recurrenceList.ts` holds Ricorrenti (summary, groups, «Finite»).
`categoryPlans.ts` holds the category list, the look of a subcategory (D5), the optional budget (D6), the archive
with move and its undo. `tagPlans.ts` holds the tag list, the name check, merge, delete and their undos. The import
gets value matching (D15) and limits (D19). The web server gets one HMAC helper for undo tokens
(`apps/web/src/server/trpc/undoToken.ts`). This plan changes no screen.

**Tech Stack:** TypeScript strict, Vitest, `@saldo/core`, `@saldo/ui`, `@saldo/i18n`, Node `crypto` (web server
only).

**Branch:** `redesign/3-6-profile` (already checked out). Do not push.

**Order:** This plan is first. Plan 3.6b (web frame) comes next. Then 3.6c (web Organise), 3.6d (web Admin), 3.6e
(web import), 3.6f (phone Profile) and 3.6g (phone recurrences and import) run in the same checkout. Plan 3.6h
(cleanup) is last.

**Source of the screens:** the mockup `docs/design/redesign-v2/profilo.html`, sources in
`docs/design/redesign-v2/.src-profilo/` (gitignored: the folder can be missing on your machine). The spec and this
plan carry every value that the code needs.

## Rules for this plan

- **Allowed paths.** Change only these paths. If a step needs another path, stop and report.
  - `packages/core/src/**`, `packages/ui/src/tokens.ts`, `packages/i18n/src/locales/*.ts`
  - `apps/web/src/server/trpc/undoToken.ts`, `apps/web/src/server/trpc/undoToken.test.ts`
  - `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`, `docs/redesign.md`
  - this plan file (tick the boxes, fill «Reused keys» and «Report»)
- **Commits.** Commit with a pathspec only: `git commit -m "…" -- <paths>`. Do not use `git add -A`, `git commit -a`,
  `git stash`, `git reset`, `git checkout`, `git restore`. Other agents can work in the same checkout. End each
  message with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (a second `-m`). Do not push.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run the gates unfiltered, with
  `rtk proxy`. If you do not have `rtk`, drop the `rtk proxy` prefix.

## Decisions

The planner took these decisions on 2026-12-05. **The user has not confirmed them.** If the user changes one, the
plans change with it.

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
- **D18** Invite mint response: never cached in the TanStack Query cache. The code shows once. Run the «no response
  holds the code or the SMTP password» tests again against `/api/trpc`.
- **D19** Web CSV import plans again on the server, from the uploaded file and the mapping. The server never trusts
  a client plan. The input has a size limit.
- **D20** Fix `docs/redesign.md` 3.6 phone paths: `apps/mobile/app/profile.tsx`, `apps/mobile/app/recurrences.tsx`.
- **D21** §1.6: after 3.6, remove `readPage`, `PanelSwitch`, `sharedProps`, `actionApplied`, `refreshAfterWrite` and
  the unused Server Actions. `NavPending` stays (the shell uses it). §1.6 says so.

Lessons from the 3.3–3.5 reviews, for every 3.6 plan:

- Every write: session scoping (`userProcedure` or `adminProcedure`). A cross-user test targets a row that WOULD
  succeed for its owner. `expectedUpdatedAt` gives `CONFLICT`.
- Undo payloads: the client never chooses a field that the server trusts. Sign it or derive it again.
- URL parameters are lenient: a bad value is ignored, not a failed query. Amounts go through core parsers.
- The prefetch input is the island query input for every URL state (React #419 otherwise). No query key changes on
  a plain UI click.
- Focus goes to the page or form heading on open, and back to the trigger on close or save. No `aria-pressed` on
  hidden items. No hidden mounts that fetch.
- Phone: the hidden-amounts mode covers every money string. Back labels name the real screen behind. Destructive
  actions go through a confirm and a toast with «Annulla».
- No money, grouping, ranking or matching rule in an app. No rule in two apps.
- List the i18n keys that stop being read. App plans do not delete them: 3.6h does.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **A1 «Changed since» for an undo.** An undo is allowed when every field that it writes back still has the value
  that the change left, and the window is open. It does not compare `updatedAt`: an unrelated edit of another field
  (a note) does not block the undo. Each `canUndo…` checks the fields only.
- **A2 The HMAC helper** lives in `apps/web/src/server/trpc/undoToken.ts`, server only. Core has no Node API, and
  the phone does not need it (it reads its own rows). `closeToken.ts` (3.5) stays as it is.
- **A3 Category uses** count live transactions of every date, children folded into the parent (same as tags, D10).
  The list answers «what happens if I archive this».
- **A4 Category budget** (`categoryBudgetPlan`): only a top-level expense category has the field. For income and for
  a subcategory the plan is `none`: the app keeps any budget that the row has. The defaults of a new budget are those
  of the current web code: period `period`, alert 90, no rollover, `sortOrder` = count of live budgets.
- **A5 Recurrence form** (`planRecurrenceFormSave`): amount and name follow the scope. «Le prossime» splits the
  series at the next date. «Anche quelle già registrate» rewrites the recorded rows too. Cadence and end follow the
  rule change. The account, the category and the tags of a recurrence do not change in this form (the mockup has no
  such field).
- **A6 An ended series** (no date after today) is read-only. The form refuses it (`ended`).
- **A7 Ricorrenti order:** groups monthly, weekly, yearly, daily, then by interval. Rows by next date. «Finite» by end
  date, the last first. Transfers show in the groups but count in no total.
- **A8 Import matching.** A value of the file with a choice `existing` resolves to that row, only when the row is a
  live, non-pocket account or a live category of the same direction. Otherwise the choice is ignored and the value
  keeps its automatic match. `new` makes a new row with the name of the file, even when an existing row has that
  name. The fingerprint uses the resolved account name, so a value pointed at an existing account finds the rows
  that are already in it.
- **A9 Import limits:** 2 000 000 bytes, 20 000 data rows, 40 columns, 1 000 characters in a cell. The web server
  refuses a bigger upload before it parses it.
- **A10 Cycle day display:** a stored value above 28 (an older build) shows as 28 in the stepper. The stepper never
  writes above 28.
- **A11 Strings:** 96 new keys and 7 changed values. Later plans never edit the locale files. If a later plan needs a
  key that is missing, it stops and reports.
- **A12 Menu groups** move to the shared `profile` namespace (`profile.groupAccount`, `profile.groupOrganise`,
  `profile.groupConnections`, `profile.groupAdmin`), so the phone and the web read the same keys. The
  `web.profile.group*` keys stop being read after 3.6b; 3.6h deletes them.
- **A13 Token** `layout.menuAsideSm: 232`: the menu column at 834 px.
- **A14 SMTP test limit:** one test email for each admin every 10 seconds (`admin.settings.test.tooSoon`).
- **A15 Web import** lives at `/profile/import`. Its crumb is «‹ Dati». The menu shows Dati as current.
- **A16 Web Ricorrenti** lives at `/profile/recurrences`. `?r=<id>` opens «Modifica ricorrenza».

## File structure

| Path | Change |
| --- | --- |
| `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts` | Modify: 96 new keys, 7 new values. |
| `packages/core/src/cycle.ts` | Modify: `CYCLE_START_DAY_MAX`, `shownCycleStartDay`. |
| `packages/ui/src/tokens.ts` | Modify: `layout.menuAsideSm`. |
| `packages/core/src/recurrencePlans.ts` (+ test) | Create: presets, next dates, pending occurrences, rule change, form save, stop undo. |
| `packages/core/src/views/recurrenceList.ts` (+ test) | Create: Ricorrenti. |
| `packages/core/src/categoryPlans.ts` (+ test) | Create: list, look, budget, archive with move, undo. |
| `packages/core/src/tagPlans.ts` (+ test) | Create: list, name check, merge, delete, undos. |
| `packages/core/src/io/importPlan.ts` (+ test) | Modify: ids on planned rows, value matching. |
| `packages/core/src/io/importValues.ts` (+ test) | Create: values of the file, candidates, limits. |
| `packages/core/src/io/csvParse.test.ts` | Modify: four cases of files from other apps. |
| `packages/core/src/index.ts`, `packages/core/src/io/index.ts` | Modify: exports. |
| `apps/web/src/server/trpc/undoToken.ts` (+ test) | Create: HMAC sign and check of an undo payload. |
| `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` | Modify: §5.9, §5.10, §5.11, §6, §11.3, §17.1.7–§17.1.9. |
| `docs/redesign.md` | Modify: the phone paths of 3.6. |

---

### Task 1: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts`

- [x] **Step 1: Know the keys that exist**

Do not add a key for a text that the catalogs already have. Later plans use these existing keys:

| Use | Existing key |
| --- | --- |
| «Annulla», «Salva», «Chiudi», «Indietro», «Annulla» of a toast, «Archivia», «Elimina», «Crea», «Cambia», «Modifiche salvate», «Non si può più annullare…» | `common.cancel`, `common.save`, `common.close`, `common.back`, `common.undo`, `common.archive`, `common.delete`, `common.create`, `common.change`, `common.changesSaved`, `common.undoFailed` |
| Profile title, «Sistema», theme names, period preview, cycle day, currency confirm | `profile.title`, `profile.system`, `profile.light`, `profile.dark`, `profile.periodPreview`, `profile.cycleDay`, `profile.currencyConfirmTitle`, `profile.currencyConfirmBody`, `profile.language`, `profile.theme`, `profile.currency`, `profile.timeZone` |
| Cycle stepper buttons | `accounts.dayDecrease`, `accounts.dayIncrease` |
| Period kinds and their notes | `period.title`, `period.kind_*`, `period.kindBody_*`, `period.cycleStartDay`, `settings.cycleFootnote`, `settings.appliesToPhone`, `settings.preferences` |
| Ricorrenti | `recurrence.title`, `recurrence.monthlyAverage`, `recurrence.shareOfIncome`, `recurrence.perMonth`, `recurrence.nextDates`, `recurrence.every_*`, `recurrence.everyMonth`, `recurrence.everyWeek`, `recurrence.everyYear`, `recurrence.end*`, `recurrence.stop`, `recurrence.stopTitle`, `recurrence.stopBody*`, `recurrence.stopped`, `recurrence.empty`, `recurrence.emptyBody` |
| Categories | `categories.title`, `categories.expenses`, `categories.income`, `categories.newCategory`, `categories.editCategory`, `categories.name`, `categories.missing_name`, `categories.icon`, `categories.colour`, `categories.parent`, `categories.archive`, `categories.archiveTitle`, `categories.archiveBody_*`, `categories.moveTo`, `categories.moveAndArchive`, `categories.archived*`, `categories.restored`, `categories.moveUp`, `categories.moveDown`, `categories.uses_*` |
| Tags | `tags.*` (title, newTag, editTag, name, namePlaceholder, missing_*, merge*, delete*, uses_*, empty*) |
| CSV import | `csvImport.*`, `transactions.importCsv` |
| Admin | `admin.*` (most admin screens have their strings) |

- [x] **Step 2: Change these values**

| Key | it | en |
| --- | --- | --- |
| `recurrence.ended` | finita il {{date}} | ended on {{date}} |
| `recurrence.endedSection` | Finite | Ended |
| `tags.mergeNote_one` | La transazione di «{{name}}» passerà a «{{target}}», e «{{name}}» sparirà. | The transaction of “{{name}}” moves to “{{target}}”, and “{{name}}” goes away. |
| `tags.mergeNote_other` | Le {{count}} transazioni di «{{name}}» passeranno a «{{target}}», e «{{name}}» sparirà. | The {{count}} transactions of “{{name}}” move to “{{target}}”, and “{{name}}” goes away. |
| `tags.mergeNoteUnused` | «{{name}}» sparirà dentro «{{target}}». | “{{name}}” goes away into “{{target}}”. |
| `web.profile.hintData` | Esporta e importa | Export and import |
| `web.data.phoneNote` | Il backup contiene i dati degli allegati, non i file. Il backup con foto e PDF (ZIP), il ripristino e «{{deleteAll}}» si fanno dal telefono. | The backup holds the data of the attachments, not the files. The backup with photos and PDFs (ZIP), the restore and “{{deleteAll}}” happen on the phone. |

The three tag values lose «Non si può annullare»: merge has «Annulla» now (D4). `web.data.phoneNote` loses the CSV
import: the web imports now (D1). In the other five catalogs, change the same sentences in the same way.

- [x] **Step 3: Add the new keys**

Before you add a key, search `it.ts` for its Italian text. If another key has the same text and the same meaning,
reuse it, do not add the new key, and write the pair in «Reused keys» at the end of this file.

In `profile` (shared by the phone and the web, A12):

| Key | it | en |
| --- | --- | --- |
| `groupAccount` | Account | Account |
| `groupOrganise` | Organizza | Organise |
| `groupConnections` | Connessioni e dati | Connections and data |
| `groupAdmin` | Admin · {{name}} | Admin · {{name}} |
| `hintRecurrences_one` | {{count}} attiva | {{count}} active |
| `hintRecurrences_other` | {{count}} attive | {{count}} active |
| `appearanceSection` | Aspetto | Appearance |
| `currencyZoneSection` | Valuta e fuso orario | Currency and time zone |
| `zoneSameAsDevice` | Uguale a questo dispositivo | Same as this device |
| `zoneOtherThanDevice` | Questo dispositivo è su {{zone}} | This device is on {{zone}} |
| `signOutBrowser` | Esci da questo browser | Sign out of this browser |
| `signOutBrowserNote` | Le passkey restano: rientri con una di queste. | Your passkeys stay: sign back in with one of them. |
| `emailChangeNote` | Ti mandiamo un link al nuovo indirizzo. Cambia solo quando lo apri. | We send a link to the new address. It changes only when you open it. |

In `web.passkeys`:

| Key | it | en |
| --- | --- | --- |
| `lead` | Entri in Saldo con una passkey: niente password da ricordare. | You sign in to Saldo with a passkey: no password to remember. |
| `renameRow` | Rinomina {{name}} | Rename {{name}} |
| `deleteRow` | Elimina {{name}} | Delete {{name}} |

In `web.connectors`:

| Key | it | en |
| --- | --- | --- |
| `scopeReadWrite` | Legge e scrive | Reads and writes |
| `revokeRow` | Revoca {{name}} | Revoke {{name}} |

In `web.data`:

| Key | it | en |
| --- | --- | --- |
| `csvImport` | Importa da CSV | Import from CSV |
| `csvImportHint` | Da Spendee, da un altro Saldo o dalla tua banca. | From Spendee, from another Saldo or from your bank. |
| `chooseFile` | Scegli un file | Choose a file |

In `io`:

| Key | it | en |
| --- | --- | --- |
| `importSection` | Importa | Import |

In `goals`:

| Key | it | en |
| --- | --- | --- |
| `openInAccounts` | Apri in Conti | Open in Accounts |
| `livesInAccounts` | Gli obiettivi vivono in Conti: qui trovi quelli chiusi. | Goals live in Accounts: here you find the closed ones. |

In `categories`:

| Key | it | en |
| --- | --- | --- |
| `newShort` | Nuova | New |
| `editSubcategory` | Modifica sottocategoria | Edit subcategory |
| `inside` | Dentro | Inside |
| `noParentMain` | Nessuna · è principale | None · it is a main category |
| `subcategoryLookHint` | Una sottocategoria usa icona e colore di {{name}}. | A subcategory uses the icon and the colour of {{name}}. |
| `budgetOptional` | Budget (facoltativo) | Budget (optional) |
| `budgetNone` | Nessun budget | No budget |
| `namePlaceholder_expense` | Es. Spesa | E.g. Groceries |
| `namePlaceholder_income` | Es. Stipendio | E.g. Salary |
| `archiveMoveBody_one` | La transazione di «{{name}}» passa nella categoria che scegli. | The transaction of “{{name}}” moves to the category you choose. |
| `archiveMoveBody_other` | Le {{count}} transazioni di «{{name}}» passano nella categoria che scegli. | The {{count}} transactions of “{{name}}” move to the category you choose. |
| `archiveUnusedTitle` | Archiviare «{{name}}»? | Archive “{{name}}”? |
| `archiveUnusedBody` | Nessuna transazione la usa. Puoi ripristinarla da «Archiviate». | No transaction uses it. You can restore it from “Archived”. |
| `createdToast` | Categoria «{{name}}» creata | Category “{{name}}” created |
| `archivedToast` | «{{name}}» archiviata | “{{name}}” archived |
| `movedArchivedToast_one` | «{{name}}» archiviata · {{count}} transazione spostata | “{{name}}” archived · {{count}} transaction moved |
| `movedArchivedToast_other` | «{{name}}» archiviata · {{count}} transazioni spostate | “{{name}}” archived · {{count}} transactions moved |
| `rowBudget` | Budget {{amount}}/mese | Budget {{amount}}/month |

In `tags`:

| Key | it | en |
| --- | --- | --- |
| `renameNote_one` | La transazione che lo porta mostra il nuovo nome. | The transaction that carries it shows the new name. |
| `renameNote_other` | Le {{count}} transazioni che lo portano mostrano il nuovo nome. | The {{count}} transactions that carry it show the new name. |
| `createdToast` | Tag «{{name}}» creato | Tag “{{name}}” created |
| `deletedToast` | Tag «{{name}}» eliminato | Tag “{{name}}” deleted |
| `mergedToast` | «{{name}}» unito a «{{target}}» | “{{name}}” merged into “{{target}}” |

In `recurrence`:

| Key | it | en |
| --- | --- | --- |
| `everyTwoMonths` | Ogni 2 mesi | Every 2 months |
| `groupMeta` | {{amount}} al mese in uscita | {{amount}} a month out |
| `fixedExpenses` | Uscite fisse | Fixed expenses |
| `fixedIncome` | Entrate fisse | Fixed income |
| `createHint` | Le ricorrenze nascono da una transazione: attiva «Ripeti» quando la registri. | A recurrence starts from a transaction: turn on “Repeat” when you record it. |
| `editTitle` | Modifica ricorrenza | Edit recurrence |
| `repeats` | Si ripete | Repeats |
| `customMore` | Personalizzato… | Custom… |
| `scopeLabel` | Le modifiche valgono per | The changes apply to |
| `scopeFollowing` | Le prossime | The next ones |
| `scopeFollowingNote` | Dal {{date}} in poi. Quelle già registrate restano come sono. | From {{date}} on. The ones already recorded stay as they are. |
| `scopeAll` | Anche quelle già registrate | Also the ones already recorded |
| `scopeAllNote` | Cambia importo e nome anche delle voci passate. | Changes the amount and the name of the past entries too. |
| `recent` | Ultime registrate | Last recorded |
| `stopShort` | Interrompi | Stop |
| `endedNote` | Questa ricorrenza è finita: non si modifica più. | This recurrence has ended: you can no longer edit it. |
| `updatedToast` | Ricorrenza aggiornata | Recurrence updated |
| `missing_amount` | Scegli un importo più grande di zero. | Choose an amount above zero. |

In `csvImport`:

| Key | it | en |
| --- | --- | --- |
| `stepFile` | File | File |
| `dropHere` | Trascina qui il file CSV | Drop the CSV file here |
| `orPick` | oppure scegline uno | or choose one |
| `changeFile` | Cambia file | Change file |
| `fileMeta_one` | {{name}} · {{count}} riga | {{name}} · {{count}} row |
| `fileMeta_other` | {{name}} · {{count}} righe | {{name}} · {{count}} rows |
| `required` | obbligatorio | required |
| `recognised_spendee` | Riconosciuto: export di Spendee | Recognised: Spendee export |
| `recognised_saldo` | Riconosciuto: export di Saldo | Recognised: Saldo export |
| `recognised_generic` | Formato generico: controlla le colonne | Generic format: check the columns |
| `fileValues` | Valori nel file | Values in the file |
| `fileCategories` | Categorie nel file | Categories in the file |
| `fileAccounts` | Conti nel file | Accounts in the file |
| `createNewCategory` | Crea nuova categoria | Create a new category |
| `createNewAccount` | Crea nuovo conto | Create a new account |
| `nothingSaved` | Non salviamo niente finché non confermi. | Nothing is saved until you confirm. |
| `seePreview` | Vedi anteprima | See preview |
| `resultTitle` | Importazione completata | Import complete |
| `resultBody_one` | {{count}} transazione importata. | {{count}} transaction imported. |
| `resultBody_other` | {{count}} transazioni importate. | {{count}} transactions imported. |
| `limit_bytes` | Il file supera i 2 MB. | The file is larger than 2 MB. |
| `limit_rows` | Il file ha più di 20.000 righe. | The file has more than 20,000 rows. |
| `limit_columns` | Il file ha più di 40 colonne. | The file has more than 40 columns. |
| `limit_cell` | Una cella supera i 1.000 caratteri. | A cell is longer than 1,000 characters. |

In `admin` (inside the objects that exist):

| Key | it | en |
| --- | --- | --- |
| `accounts.promotedToast` | {{name}} ora è admin | {{name}} is now an admin |
| `accounts.revokedToast` | Accesso di {{name}} revocato | Access of {{name}} revoked |
| `accounts.restoredToast` | Accesso di {{name}} ripristinato | Access of {{name}} restored |
| `accounts.deletedToast` | Account di {{name}} eliminato | Account of {{name}} deleted |
| `invites.revokedToast` | Invito revocato | Invite revoked |
| `settings.smtp.removedToast` | Server di posta rimosso | Mail server removed |
| `settings.test.tooSoon` | Aspetta qualche secondo prima di un’altra prova. | Wait a few seconds before another test. |

That is 13 + 3 + 2 + 3 + 1 + 2 + 18 + 5 + 18 + 24 + 7 = 96 new keys (each `_one` / `_other` counts as one key).

Translate the keys in `fr`, `de`, `es`, `pt` and `sv`, in the tone of each block. Keep `{{…}}` unchanged. Follow
the plural suffixes and the quote style of each file (the Italian file uses «», the English one “”). If `admin.settings`
has no `smtp` or `test` object, stop and report.

- [x] **Step 4: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test and the key checks).

```bash
git commit -m "feat(i18n): strings of the redesign v2 profile" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/i18n/src/locales
```

---

### Task 2: The cycle day and the menu token

**Files:**
- Modify: `packages/core/src/cycle.ts`
- Modify: `packages/ui/src/tokens.ts`

No test: a constant and a clamp (AGENTS.md «Tests»).

- [x] **Step 1: Add the cycle constant**

In `packages/core/src/cycle.ts`, under `assertCycleStartDay`, add:

```ts
/** The last start day the app offers (§5.2, redesign 3.6 D9): a day that every month has. */
export const CYCLE_START_DAY_MAX = 28;

/**
 * The day that the stepper shows (redesign 3.6, A10). An older build could store 29–31; the stepper shows 28 for
 * it and never writes a day above 28.
 */
export function shownCycleStartDay(stored: number): number {
  return Math.min(Math.max(Math.trunc(stored), 1), CYCLE_START_DAY_MAX);
}
```

- [x] **Step 2: Add the menu token**

In `packages/ui/src/tokens.ts`, in the `layout` object, under `menuAsideMd: 260,`, add:

```ts
  /** Profilo's menu column at 834 px (redesign 3.6): the menu keeps two columns there. */
  menuAsideSm: 232,
```

`packages/ui/src/css.ts` turns every `layout` token into `--layout-<kebab-name>`, so the variable
`--layout-menu-aside-sm: 232px` comes out with no other change. Check it:

Run: `rg -n "Object.entries\(layout\)" packages/ui/src/css.ts`
Expected: one line. If it is gone, stop and report.

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter @saldo/core typecheck` and `rtk proxy pnpm --filter @saldo/ui typecheck`
Expected: no errors.

```bash
git commit -m "feat(core): the cycle day limit and the profile menu token" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/cycle.ts packages/ui/src/tokens.ts
```

---

### Task 3: Recurrence plans

**Files:**
- Create: `packages/core/src/recurrencePlans.ts`
- Test: `packages/core/src/recurrencePlans.test.ts`
- Modify: `packages/core/src/index.ts`

The phone has a rule change in `apps/mobile/src/db/recurrenceService.ts` (`changeRecurrenceRule`). This task moves
the rule into core (`planRecurrenceRuleChange`). Plan 3.6g makes the phone call it and deletes the phone's copy.
Do not change the phone here.

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import type { Account, Recurrence } from './entities';
import { planStopRecurrence } from './recurrence';
import {
  canUndoStopRecurrence,
  nextOccurrences,
  pendingOccurrences,
  planRecurrenceFormSave,
  planRecurrenceRuleChange,
  recurrencePresetCadence,
  recurrencePresetOf,
  type StopRecurrenceUndo,
  stopRecurrenceUndo,
} from './recurrencePlans';

const TEMPLATE: Recurrence['template'] = {
  kind: 'expense',
  amount: 78000,
  accountId: 'acc-checking',
  toAccountId: null,
  categoryId: 'cat-rent',
  description: 'Affitto',
  tagIds: [],
  excludeFromTotals: false,
};

const RENT: Recurrence = {
  id: 'rec-rent',
  createdAt: '2026-01-27T10:00:00.000Z',
  updatedAt: '001775000000000-0000-dev',
  deletedAt: null,
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-27',
  endDate: null,
  template: TEMPLATE,
};

const TODAY = '2026-09-15';
const occurrence = (date: string) => ({ id: `rec-rent:${date}`, date });
/** Two rows already recorded, two upcoming ones up to the horizon. */
const OCCURRENCES = ['2026-07-27', '2026-08-27', '2026-09-27', '2026-10-27'].map(occurrence);
const NO_ACCOUNTS: Pick<Account, 'id' | 'type' | 'archivedAt'>[] = [];
const BASE = {
  recurrence: RENT,
  occurrences: OCCURRENCES,
  accounts: NO_ACCOUNTS,
  today: TODAY,
  newId: 'rec-new',
};

describe('recurrence presets (redesign 3.6)', () => {
  it('names the four chips, and anything else is custom', () => {
    expect(recurrencePresetOf({ frequency: 'monthly', interval: 2 })).toBe('bimonthly');
    expect(recurrencePresetOf({ frequency: 'weekly', interval: 2 })).toBe('custom');
    expect(recurrencePresetCadence('yearly')).toEqual({ frequency: 'yearly', interval: 1 });
  });
});

describe('nextOccurrences', () => {
  it('gives the next dates after a day, and fewer once the series ends', () => {
    expect(nextOccurrences(RENT, TODAY, 3)).toEqual(['2026-09-27', '2026-10-27', '2026-11-27']);
    expect(nextOccurrences({ ...RENT, endDate: '2026-10-31' }, TODAY, 3)).toEqual([
      '2026-09-27',
      '2026-10-27',
    ]);
  });
});

describe('pendingOccurrences (D2)', () => {
  it('creates only the missing rows up to the horizon, with the fixed ids', () => {
    const existing = new Set(
      ['01', '02', '03', '04', '05', '06', '07', '08', '09'].map(
        (month) => `rec-rent:2026-${month}-27`,
      ),
    );
    const pending = pendingOccurrences({
      recurrences: [RENT, { ...RENT, id: 'rec-gone', deletedAt: '2026-09-01T10:00:00.000Z' }],
      existingIds: existing,
      def: { kind: 'month', startDay: 1 },
      today: TODAY,
    });
    expect(pending.map((row) => row.id)).toEqual(['rec-rent:2026-10-27']);
    expect(pending[0]).toMatchObject({
      recurrenceId: 'rec-rent',
      amount: 78000,
      date: '2026-10-27',
    });
  });
});

describe('planRecurrenceRuleChange (moved from the phone)', () => {
  it('moves only the end on the same cadence, and removes the rows past it', () => {
    const result = planRecurrenceRuleChange({
      ...BASE,
      rule: { frequency: 'monthly', interval: 1, endDate: '2026-09-30' },
    });
    expect(result).toEqual({
      ok: true,
      plan: {
        changed: true,
        updateOccurrenceIds: [],
        tombstoneOccurrenceIds: ['rec-rent:2026-10-27'],
        current: { endDate: '2026-09-30', template: TEMPLATE, delete: false },
        create: null,
      },
    });
  });

  it('splits on a new cadence: the old series ends today, the new one starts on the anchored next date', () => {
    const result = planRecurrenceRuleChange({
      ...BASE,
      rule: { frequency: 'weekly', interval: 1, endDate: null },
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.tombstoneOccurrenceIds).toEqual([
      'rec-rent:2026-09-27',
      'rec-rent:2026-10-27',
    ]);
    expect(result.plan.current).toEqual({ endDate: TODAY, template: TEMPLATE, delete: false });
    // 2026-01-27 is a Tuesday, as 2026-09-15: the next Tuesday after today.
    expect(result.plan.create).toEqual({
      id: 'rec-new',
      frequency: 'weekly',
      interval: 1,
      startDate: '2026-09-22',
      endDate: null,
      template: TEMPLATE,
    });
  });

  it('deletes a series that never fired', () => {
    const future = { ...RENT, startDate: '2026-10-01' };
    const result = planRecurrenceRuleChange({
      ...BASE,
      recurrence: future,
      occurrences: [{ id: 'rec-rent:2026-10-01', date: '2026-10-01' }],
      rule: { frequency: 'yearly', interval: 1, endDate: null },
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.current.delete).toBe(true);
    expect(result.plan.create?.startDate).toBe('2026-10-01');
  });

  it('refuses a contribution to a closed goal', () => {
    const toGoal = {
      ...RENT,
      template: { ...TEMPLATE, kind: 'transfer' as const, categoryId: null, toAccountId: 'goal' },
    };
    const accounts = [
      { id: 'goal', type: 'pocket' as const, archivedAt: '2026-09-01T10:00:00.000Z' },
    ];
    expect(
      planRecurrenceRuleChange({
        ...BASE,
        recurrence: toGoal,
        accounts,
        rule: { frequency: 'monthly', interval: 1, endDate: null },
      }),
    ).toEqual({ ok: false, reason: 'closedGoal' });
  });
});

describe('planRecurrenceFormSave (D3)', () => {
  const values = (patch: Partial<Parameters<typeof planRecurrenceFormSave>[0]['values']> = {}) => ({
    amount: 78000,
    description: 'Affitto',
    rule: { frequency: 'monthly' as const, interval: 1, endDate: null },
    scope: 'following' as const,
    ...patch,
  });

  it('«Le prossime» with a new amount splits the series at its next date', () => {
    const result = planRecurrenceFormSave({ ...BASE, values: values({ amount: 80000 }) });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.updateOccurrenceIds).toEqual([]);
    expect(result.plan.tombstoneOccurrenceIds).toEqual([
      'rec-rent:2026-09-27',
      'rec-rent:2026-10-27',
    ]);
    expect(result.plan.current).toEqual({ endDate: TODAY, template: TEMPLATE, delete: false });
    expect(result.plan.create).toMatchObject({
      startDate: '2026-09-27',
      frequency: 'monthly',
      template: { ...TEMPLATE, amount: 80000 },
    });
  });

  it('«Anche quelle già registrate» rewrites every row and keeps the series', () => {
    const result = planRecurrenceFormSave({
      ...BASE,
      values: values({ amount: 80000, description: ' Casa ', scope: 'all' }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan).toEqual({
      changed: true,
      updateOccurrenceIds: OCCURRENCES.map((row) => row.id),
      tombstoneOccurrenceIds: [],
      current: {
        endDate: null,
        template: { ...TEMPLATE, amount: 80000, description: 'Casa' },
        delete: false,
      },
      create: null,
    });
  });

  it('«Anche quelle già registrate» with a new cadence rewrites the past rows and splits', () => {
    const result = planRecurrenceFormSave({
      ...BASE,
      values: values({
        amount: 80000,
        scope: 'all',
        rule: { frequency: 'monthly', interval: 2, endDate: null },
      }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.updateOccurrenceIds).toEqual(['rec-rent:2026-07-27', 'rec-rent:2026-08-27']);
    expect(result.plan.tombstoneOccurrenceIds).toEqual([
      'rec-rent:2026-09-27',
      'rec-rent:2026-10-27',
    ]);
    expect(result.plan.current.template.amount).toBe(80000);
    // Every two months from 27 January: March, May, July, September.
    expect(result.plan.create).toMatchObject({ startDate: '2026-09-27', interval: 2 });
  });

  it('writes nothing when nothing changed', () => {
    const result = planRecurrenceFormSave({ ...BASE, values: values() });
    expect(result.ok && result.plan.changed).toBe(false);
  });

  it('refuses an ended series and an amount of zero', () => {
    expect(
      planRecurrenceFormSave({
        ...BASE,
        recurrence: { ...RENT, endDate: '2026-08-31' },
        values: values(),
      }),
    ).toEqual({ ok: false, reason: 'ended' });
    expect(planRecurrenceFormSave({ ...BASE, values: values({ amount: 0 }) })).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});

describe('canUndoStopRecurrence (D4)', () => {
  const STOPPED = '2026-09-15T18:00:00.000Z';
  const NOW = Date.parse(STOPPED) + 60_000;
  const plan = planStopRecurrence(RENT, OCCURRENCES, TODAY);
  const undo = stopRecurrenceUndo({ recurrence: RENT, plan, stoppedAt: STOPPED });
  const tombstone = (date: string) => ({
    id: `rec-rent:${date}`,
    recurrenceId: 'rec-rent',
    deletedAt: STOPPED,
  });
  const state = {
    recurrence: { id: 'rec-rent', endDate: TODAY, deletedAt: null },
    occurrences: [tombstone('2026-09-27'), tombstone('2026-10-27')],
  };

  it('is built from the plan of the stop', () => {
    expect(undo).toEqual({
      recurrenceId: 'rec-rent',
      stoppedAt: STOPPED,
      deleted: false,
      endDateBefore: null,
      endDateAfter: TODAY,
      tombstonedOccurrenceIds: ['rec-rent:2026-09-27', 'rec-rent:2026-10-27'],
    });
  });

  it('allows a full revert right after the stop', () => {
    expect(canUndoStopRecurrence(undo, state, NOW)).toBe(true);
  });

  it('refuses after 10 minutes, and when the series or a row changed since', () => {
    expect(canUndoStopRecurrence(undo, state, NOW + 10 * 60_000)).toBe(false);
    const moved = { ...state, recurrence: { ...state.recurrence, endDate: '2026-12-31' } };
    expect(canUndoStopRecurrence(undo, moved, NOW)).toBe(false);
    const back = {
      ...state,
      occurrences: [{ ...tombstone('2026-09-27'), deletedAt: null }, tombstone('2026-10-27')],
    };
    expect(canUndoStopRecurrence(undo, back, NOW)).toBe(false);
  });

  it('refuses a crafted token: a row of another series, or an end that moves later', () => {
    const foreign: StopRecurrenceUndo = {
      ...undo,
      tombstonedOccurrenceIds: ['rec-other:2026-09-27'],
    };
    const other = { id: 'rec-other:2026-09-27', recurrenceId: 'rec-other', deletedAt: STOPPED };
    expect(canUndoStopRecurrence(foreign, { ...state, occurrences: [other] }, NOW)).toBe(false);
    expect(canUndoStopRecurrence({ ...undo, endDateBefore: '2026-09-01' }, state, NOW)).toBe(false);
  });

  it('brings back a series that the stop deleted', () => {
    const future = { ...RENT, startDate: '2026-10-01' };
    const futurePlan = planStopRecurrence(future, [], TODAY);
    const futureUndo = stopRecurrenceUndo({
      recurrence: future,
      plan: futurePlan,
      stoppedAt: STOPPED,
    });
    expect(futureUndo.deleted).toBe(true);
    expect(
      canUndoStopRecurrence(
        futureUndo,
        { recurrence: { id: 'rec-rent', endDate: null, deletedAt: STOPPED }, occurrences: [] },
        NOW,
      ),
    ).toBe(true);
  });
});
```

- [x] **Step 2: Run the test to see it fail**

Run: `rtk proxy pnpm --filter @saldo/core test -- recurrencePlans`
Expected: FAIL, `Cannot find module './recurrencePlans'`.

- [x] **Step 3: Write the module**

```ts
import type { LocalDate } from './dates';
import type { Account, Recurrence, RecurrenceRule, Transaction } from './entities';
import type { MinorUnits } from './money';
import type { PeriodDef } from './period';
import { touchesClosedGoal } from './pockets';
import {
  materializeOccurrences,
  type NewOccurrence,
  nextOccurrence,
  type RecurrenceSchedule,
  recurrenceHorizonEnd,
  type StopRecurrencePlan,
} from './recurrence';
import { withinUndoWindow } from './undo';

/**
 * The cadence chips of the recurrence form (redesign 3.6): «Ogni mese», «Ogni 2 mesi», «Ogni settimana», «Ogni
 * anno». Any other cadence is «Personalizzato…».
 */
export const RECURRENCE_PRESETS = [
  { key: 'monthly', frequency: 'monthly', interval: 1 },
  { key: 'bimonthly', frequency: 'monthly', interval: 2 },
  { key: 'weekly', frequency: 'weekly', interval: 1 },
  { key: 'yearly', frequency: 'yearly', interval: 1 },
] as const;

export type RecurrencePresetKey = (typeof RECURRENCE_PRESETS)[number]['key'];

export type RecurrenceCadence = Pick<Recurrence, 'frequency' | 'interval'>;

/** The chip of a cadence, or `custom` when no chip names it. */
export function recurrencePresetOf(cadence: RecurrenceCadence): RecurrencePresetKey | 'custom' {
  const preset = RECURRENCE_PRESETS.find(
    (each) => each.frequency === cadence.frequency && each.interval === cadence.interval,
  );
  return preset === undefined ? 'custom' : preset.key;
}

/** The cadence of a chip. */
export function recurrencePresetCadence(key: RecurrencePresetKey): RecurrenceCadence {
  const preset = RECURRENCE_PRESETS.find((each) => each.key === key);
  if (preset === undefined) throw new RangeError(`Unknown recurrence preset ${key}`);
  return { frequency: preset.frequency, interval: preset.interval };
}

/** The next `count` dates a schedule fires on, strictly after `after` («Prossime: …»). Fewer once it ends. */
export function nextOccurrences(
  schedule: RecurrenceSchedule,
  after: LocalDate,
  count: number,
): LocalDate[] {
  const dates: LocalDate[] = [];
  let from = after;
  while (dates.length < count) {
    const date = nextOccurrence(schedule, from);
    if (date === null) break;
    dates.push(date);
    from = date;
  }
  return dates;
}

/**
 * The occurrences that must exist and do not yet (§5.9, redesign 3.6 D2). The phone runs it after every
 * recurrence write and on start; the web server runs it after a recurrence write of the web. Both build the ids
 * with `occurrenceId`, so the two apps never make two rows for one date. `existingIds` holds tombstones too.
 */
export function pendingOccurrences(input: {
  recurrences: readonly Recurrence[];
  existingIds: ReadonlySet<string>;
  def: PeriodDef;
  today: LocalDate;
}): NewOccurrence[] {
  const horizonEnd = recurrenceHorizonEnd(input.def, input.today);
  return input.recurrences.flatMap((recurrence) =>
    materializeOccurrences(recurrence, input.existingIds, horizonEnd),
  );
}

/** A recurrence to create, before the repository stamps it. */
export type NewRecurrence = Omit<Recurrence, 'createdAt' | 'updatedAt' | 'deletedAt'>;

/** The writes of a change of a recurrence, from the form or from a new rule. */
export interface RecurrenceChangePlan {
  /** False when the values are the stored ones: the app writes nothing. */
  changed: boolean;
  /** Rows that take the new amount and description, each keeping its own date. */
  updateOccurrenceIds: string[];
  /** Upcoming rows that go. */
  tombstoneOccurrenceIds: string[];
  /** The edited series after the change: deleted when it never fired. */
  current: { endDate: LocalDate | null; template: Recurrence['template']; delete: boolean };
  /** The series that carries on from the split date, or null. */
  create: NewRecurrence | null;
}

export type RecurrenceChangeResult =
  | { ok: true; plan: RecurrenceChangePlan }
  | { ok: false; reason: 'closedGoal' | 'ended' | 'invalid' };

export interface RecurrenceChangeInput {
  recurrence: Recurrence;
  /** Every live occurrence of this recurrence. */
  occurrences: readonly { id: string; date: LocalDate }[];
  /** For the closed-goal rule (§5.14). */
  accounts: readonly Pick<Account, 'id' | 'type' | 'archivedAt'>[];
  today: LocalDate;
  /** The id of the series that a split starts. */
  newId: string;
}

/** «Le modifiche valgono per»: «Le prossime» or «Anche quelle già registrate» (redesign 3.6 D3). */
export type RecurrenceFormScope = 'following' | 'all';

function changePlan(
  input: RecurrenceChangeInput,
  rule: RecurrenceRule,
  template: Recurrence['template'],
  scope: RecurrenceFormScope,
): RecurrenceChangePlan {
  const { recurrence, occurrences, today } = input;
  const templateChanged =
    template.amount !== recurrence.template.amount ||
    template.description !== recurrence.template.description;
  const cadenceChanged =
    rule.frequency !== recurrence.frequency || rule.interval !== recurrence.interval;
  const endChanged = rule.endDate !== recurrence.endDate;
  const upcoming = occurrences.filter((row) => row.date > today);
  const past = occurrences.filter((row) => row.date <= today);
  const rewrite = templateChanged && scope === 'all';
  const currentTemplate = rewrite ? template : recurrence.template;

  // The same series goes on: the end moves, and «Anche quelle già registrate» rewrites every row.
  if (!cadenceChanged && !(templateChanged && scope === 'following')) {
    const end = rule.endDate;
    const gone = upcoming.filter((row) => end !== null && row.date > end);
    const goneIds = new Set(gone.map((row) => row.id));
    return {
      changed: rewrite || endChanged,
      updateOccurrenceIds: rewrite
        ? occurrences.filter((row) => !goneIds.has(row.id)).map((row) => row.id)
        : [],
      tombstoneOccurrenceIds: gone.map((row) => row.id),
      current: { endDate: end, template: currentTemplate, delete: false },
      create: null,
    };
  }

  // A split (§5.9 «Changing the rule»): the old series ends today, its upcoming rows go, and a new series starts
  // on the first date of the new rule after today, anchored on the old start.
  const start = nextOccurrence(
    {
      frequency: rule.frequency,
      interval: rule.interval,
      startDate: recurrence.startDate,
      endDate: rule.endDate,
    },
    today,
  );
  const keepsPast = past.length > 0;
  return {
    changed: true,
    updateOccurrenceIds: rewrite ? past.map((row) => row.id) : [],
    tombstoneOccurrenceIds: upcoming.map((row) => row.id),
    current: {
      endDate: keepsPast ? today : recurrence.endDate,
      template: currentTemplate,
      delete: !keepsPast,
    },
    create:
      start === null
        ? null
        : {
            id: input.newId,
            frequency: rule.frequency,
            interval: rule.interval,
            startDate: start,
            endDate: rule.endDate,
            template,
          },
  };
}

/**
 * A new rule for a recurrence (§5.9, §6.34): same cadence, only the end moves; a new cadence splits the series.
 * Moved from the phone's `recurrenceService.changeRecurrenceRule` (redesign 3.6).
 */
export function planRecurrenceRuleChange(
  input: RecurrenceChangeInput & { rule: RecurrenceRule },
): RecurrenceChangeResult {
  // A contribution to a closed goal stays stopped: restarting it moves money into an archived pocket (§5.14).
  if (touchesClosedGoal(input.recurrence.template, input.accounts)) {
    return { ok: false, reason: 'closedGoal' };
  }
  return {
    ok: true,
    plan: changePlan(input, input.rule, input.recurrence.template, 'following'),
  };
}

export interface RecurrenceFormValues {
  amount: MinorUnits;
  description: string;
  rule: RecurrenceRule;
  scope: RecurrenceFormScope;
}

/**
 * «Salva» of «Modifica ricorrenza» (redesign 3.6, D3). Amount and name follow the scope: «Le prossime» splits the
 * series at its next date, «Anche quelle già registrate» rewrites the rows already recorded too. Cadence and end
 * follow the rule of `planRecurrenceRuleChange`. A series that has ended is read-only.
 */
export function planRecurrenceFormSave(
  input: RecurrenceChangeInput & { values: RecurrenceFormValues },
): RecurrenceChangeResult {
  const { recurrence, values } = input;
  if (touchesClosedGoal(recurrence.template, input.accounts)) {
    return { ok: false, reason: 'closedGoal' };
  }
  if (nextOccurrence(recurrence, input.today) === null) return { ok: false, reason: 'ended' };
  if (!Number.isSafeInteger(values.amount) || values.amount <= 0) {
    return { ok: false, reason: 'invalid' };
  }
  const template = {
    ...recurrence.template,
    amount: values.amount,
    description: values.description.trim(),
  };
  return { ok: true, plan: changePlan(input, values.rule, template, values.scope) };
}

/**
 * What «Interrompi» returns for «Annulla» (redesign 3.6, D4): a full revert. The series gets its old end (or
 * comes back, when the stop deleted it), and the upcoming rows that the stop removed come back.
 */
export interface StopRecurrenceUndo {
  recurrenceId: string;
  /** The instant of the stop: the tombstones carry it or a later one. */
  stoppedAt: string;
  /** The stop deleted the series, because it never fired. */
  deleted: boolean;
  endDateBefore: LocalDate | null;
  /** The end that the stop wrote; null when it deleted the series. */
  endDateAfter: LocalDate | null;
  tombstonedOccurrenceIds: string[];
}

export function stopRecurrenceUndo(input: {
  recurrence: Pick<Recurrence, 'id' | 'endDate'>;
  plan: StopRecurrencePlan;
  stoppedAt: string;
}): StopRecurrenceUndo {
  return {
    recurrenceId: input.recurrence.id,
    stoppedAt: input.stoppedAt,
    deleted: input.plan.deleteRecurrence,
    endDateBefore: input.recurrence.endDate,
    endDateAfter: input.plan.deleteRecurrence ? null : input.plan.endDate,
    tombstonedOccurrenceIds: [...input.plan.tombstoneOccurrenceIds],
  };
}

/** The rows that «Annulla» reads: the series and each row of the token by id, tombstones included. */
export interface StopRecurrenceUndoState {
  recurrence: Pick<Recurrence, 'id' | 'endDate' | 'deletedAt'> | null;
  occurrences: readonly Pick<Transaction, 'id' | 'recurrenceId' | 'deletedAt'>[];
}

/**
 * «Annulla» after «Interrompi» (D4). True only inside `UNDO_WINDOW_MS`, while the series and its removed rows are
 * as the stop left them. A crafted token can only undo a stop of this series: each row must belong to it, and the
 * old end must be later than the new one, or open.
 */
export function canUndoStopRecurrence(
  undo: StopRecurrenceUndo,
  state: StopRecurrenceUndoState,
  nowMs: number,
): boolean {
  if (!withinUndoWindow(undo.stoppedAt, nowMs)) return false;
  const { recurrence } = state;
  if (recurrence === null || recurrence.id !== undo.recurrenceId) return false;
  if (undo.deleted) {
    if (undo.endDateAfter !== null) return false;
    if (recurrence.deletedAt === null || recurrence.deletedAt < undo.stoppedAt) return false;
  } else {
    if (recurrence.deletedAt !== null || undo.endDateAfter === null) return false;
    if (recurrence.endDate !== undo.endDateAfter) return false;
    // A stop only ends a series earlier.
    if (undo.endDateBefore !== null && undo.endDateBefore <= undo.endDateAfter) return false;
  }
  const rows = new Map(state.occurrences.map((row) => [row.id, row]));
  for (const id of undo.tombstonedOccurrenceIds) {
    const row = rows.get(id);
    if (row === undefined || row.recurrenceId !== undo.recurrenceId) return false;
    if (row.deletedAt === null || row.deletedAt < undo.stoppedAt) return false;
  }
  return true;
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, add `export * from './recurrencePlans';` after `export * from './recurrence';`.

- [x] **Step 5: Run the test to see it pass**

Run: `rtk proxy pnpm --filter @saldo/core test -- recurrencePlans`
Expected: PASS, 17 tests.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(core): recurrence presets, form save, rule change and stop undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/recurrencePlans.ts packages/core/src/recurrencePlans.test.ts packages/core/src/index.ts
```

---

### Task 4: Ricorrenti

**Files:**
- Create: `packages/core/src/views/recurrenceList.ts`
- Test: `packages/core/src/views/recurrenceList.test.ts`
- Modify: `packages/core/src/index.ts`

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import type { Recurrence } from '../entities';
import { recurrenceListView } from './recurrenceList';

const TODAY = '2026-09-15';

function recurrence(
  id: string,
  patch: Partial<Omit<Recurrence, 'template'>> & {
    template?: Partial<Recurrence['template']>;
  } = {},
): Recurrence {
  const { template, ...rest } = patch;
  return {
    id,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '001775000000000-0000-dev',
    deletedAt: null,
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-01-27',
    endDate: null,
    template: {
      kind: 'expense',
      amount: 10000,
      accountId: 'acc-checking',
      toAccountId: null,
      categoryId: 'cat-home',
      description: id,
      tagIds: [],
      excludeFromTotals: false,
      ...template,
    },
    ...rest,
  };
}

describe('recurrenceListView (redesign 3.6)', () => {
  const rent = recurrence('rent', { template: { amount: 78000 } });
  const phone = recurrence('phone', { startDate: '2026-01-02', template: { amount: 1000 } });
  const insurance = recurrence('insurance', { interval: 2, template: { amount: 6000 } });
  const gym = recurrence('gym', {
    frequency: 'weekly',
    startDate: '2026-01-06',
    template: { amount: 1200 },
  });
  const salary = recurrence('salary', {
    startDate: '2026-01-10',
    template: { kind: 'income', amount: 200000 },
  });
  const saving = recurrence('saving', {
    template: { kind: 'transfer', categoryId: null, toAccountId: 'acc-savings', amount: 20000 },
  });
  const oldGym = recurrence('old-gym', { endDate: '2026-06-27' });
  const olderGym = recurrence('older-gym', { endDate: '2026-03-27' });
  const gone = recurrence('gone', { deletedAt: '2026-09-01T10:00:00.000Z' });
  const view = recurrenceListView(
    [rent, phone, insurance, gym, salary, saving, oldGym, olderGym, gone],
    TODAY,
  );

  it('groups the live series by cadence, monthly first, each by its next date', () => {
    expect(view.groups.map((group) => [group.frequency, group.interval])).toEqual([
      ['monthly', 1],
      ['monthly', 2],
      ['weekly', 1],
    ]);
    expect(view.groups[0]?.rows.map((row) => row.recurrence.id)).toEqual([
      'rent',
      'saving',
      'phone',
      'salary',
    ]);
    expect(view.groups[0]?.rows[2]?.next).toBe('2026-10-02');
  });

  it('gives each row and each group its amount in an average month, expenses only for the group', () => {
    // 52 weeks / 12 months × 12 € = 52 €.
    expect(view.groups[2]?.rows[0]?.perMonth).toBe(5200);
    expect(view.groups[1]?.rows[0]?.perMonth).toBe(3000);
    expect(view.groups[0]?.expensePerMonth).toBe(79000);
  });

  it('sums the fixed expenses and income, and the share of one in the other', () => {
    expect(view.summary).toEqual({ expense: 87200, income: 200000, sharePercent: 44 });
    expect(recurrenceListView([rent], TODAY).summary.sharePercent).toBeNull();
  });

  it('lists the ended series under «Finite», the last ended first, and counts the live ones', () => {
    expect(view.ended.map((row) => row.recurrence.id)).toEqual(['old-gym', 'older-gym']);
    expect(view.activeCount).toBe(6);
  });
});
```

- [x] **Step 2: Run the test to see it fail**

Run: `rtk proxy pnpm --filter @saldo/core test -- recurrenceList`
Expected: FAIL, `Cannot find module './recurrenceList'`.

- [x] **Step 3: Write the view**

```ts
import type { LocalDate } from '../dates';
import type { Recurrence } from '../entities';
import type { MinorUnits } from '../money';
import { nextOccurrence, occurrencesPerMonth, recurringMonthlyTotals } from '../recurrence';

export interface RecurrenceListRow {
  recurrence: Recurrence;
  /** The next date after today; null once the series has ended. */
  next: LocalDate | null;
  /** The amount of an average month («{x}/mese»), positive, rounded as the totals round it. */
  perMonth: MinorUnits;
}

/** One card of Ricorrenti: the live series of one cadence («Ogni mese», «Ogni 2 mesi»…). */
export interface RecurrenceGroup {
  frequency: Recurrence['frequency'];
  interval: number;
  rows: RecurrenceListRow[];
  /** «{x} al mese in uscita»: the expenses of the group in an average month. */
  expensePerMonth: MinorUnits;
}

export interface RecurrenceSummary {
  /** «Ogni mese, in media»: the fixed expenses and income of an average month, positive. */
  expense: MinorUnits;
  income: MinorUnits;
  /** «Le uscite fisse sono il {p}% delle entrate fisse»; null without fixed income. */
  sharePercent: number | null;
}

export interface RecurrenceListView {
  summary: RecurrenceSummary;
  groups: RecurrenceGroup[];
  /** «Finite»: the series that will not fire again, the last ended first. */
  ended: RecurrenceListRow[];
  /** The live series: the count of the menu item and of its hint («{n} attive»). */
  activeCount: number;
}

/** Monthly first, as the mockup: the cadence most series use. Then by interval. */
const FREQUENCY_ORDER: Record<Recurrence['frequency'], number> = {
  monthly: 0,
  weekly: 1,
  yearly: 2,
  daily: 3,
};

/**
 * Ricorrenti (redesign 3.6, §6.33): the summary, one group for each cadence of the live series, and «Finite».
 * A series is live while it fires after today. Transfers are listed, but they count in no total: they move money
 * between the user's own accounts. Tombstoned series are left out.
 */
export function recurrenceListView(
  recurrences: readonly Recurrence[],
  today: LocalDate,
): RecurrenceListView {
  const live: Recurrence[] = [];
  const ended: RecurrenceListRow[] = [];
  const groups = new Map<string, RecurrenceGroup>();
  for (const recurrence of recurrences) {
    if (recurrence.deletedAt !== null) continue;
    const next = nextOccurrence(recurrence, today);
    const row: RecurrenceListRow = {
      recurrence,
      next,
      perMonth: Math.round(recurrence.template.amount * occurrencesPerMonth(recurrence)),
    };
    if (next === null) {
      ended.push(row);
      continue;
    }
    live.push(recurrence);
    const key = `${recurrence.frequency}:${recurrence.interval}`;
    const group = groups.get(key) ?? {
      frequency: recurrence.frequency,
      interval: recurrence.interval,
      rows: [],
      expensePerMonth: 0,
    };
    group.rows.push(row);
    if (recurrence.template.kind === 'expense') group.expensePerMonth += row.perMonth;
    groups.set(key, group);
  }
  const totals = recurringMonthlyTotals(live);
  const byNext = (a: RecurrenceListRow, b: RecurrenceListRow) =>
    (a.next ?? '').localeCompare(b.next ?? '');
  const sorted = [...groups.values()].sort(
    (a, b) =>
      FREQUENCY_ORDER[a.frequency] - FREQUENCY_ORDER[b.frequency] || a.interval - b.interval,
  );
  for (const group of sorted) group.rows.sort(byNext);
  return {
    summary: {
      expense: totals.expense,
      income: totals.income,
      sharePercent: totals.income > 0 ? Math.round((totals.expense / totals.income) * 100) : null,
    },
    groups: sorted,
    ended: ended.sort((a, b) =>
      (b.recurrence.endDate ?? '').localeCompare(a.recurrence.endDate ?? ''),
    ),
    activeCount: live.length,
  };
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, add `export * from './views/recurrenceList';` after
`export * from './views/goalViews';`.

- [x] **Step 5: Run the test to see it pass**

Run: `rtk proxy pnpm --filter @saldo/core test -- recurrenceList`
Expected: PASS, 4 tests.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(core): the Ricorrenti view" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/views/recurrenceList.ts packages/core/src/views/recurrenceList.test.ts packages/core/src/index.ts
```

---

### Task 5: Category plans

**Files:**
- Create: `packages/core/src/categoryPlans.ts`
- Test: `packages/core/src/categoryPlans.test.ts`
- Modify: `packages/core/src/index.ts`

`planArchiveCategory` follows the web's `archiveCategory` (`apps/web/src/server/write/categories.ts`): the children
follow the parent, and only the category's own rows move. Plans 3.6c (web) and 3.6f (phone) make both apps call it.

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import {
  archiveCategoryUndo,
  canRestoreCategory,
  canUndoArchiveCategory,
  categoryBudgetPlan,
  categoryListView,
  categoryLook,
  planArchiveCategory,
} from './categoryPlans';
import type { Budget, Category, Recurrence, Transaction } from './entities';

const META = {
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '001775000000000-0000-dev',
  deletedAt: null,
};

function category(id: string, patch: Partial<Category> = {}): Category {
  return {
    ...META,
    id,
    name: id,
    direction: 'expense',
    parentId: null,
    icon: 'cart',
    colorIndex: 1,
    archivedAt: null,
    sortOrder: 0,
    ...patch,
  };
}

function transaction(
  id: string,
  categoryId: string,
  patch: Partial<Transaction> = {},
): Transaction {
  return {
    ...META,
    id,
    kind: 'expense',
    amount: 1000,
    date: '2025-03-01',
    accountId: 'acc',
    toAccountId: null,
    categoryId,
    description: '',
    note: null,
    tagIds: [],
    excludeFromTotals: false,
    recurrenceId: null,
    ...patch,
  };
}

function budget(id: string, categoryIds: string[], patch: Partial<Budget> = {}): Budget {
  return {
    ...META,
    id,
    name: id,
    categoryIds,
    amount: 30000,
    period: 'period',
    alertThreshold: 90,
    rollover: false,
    icon: 'cart',
    sortOrder: 0,
    ...patch,
  };
}

const recurrence = (id: string, categoryId: string): Recurrence => ({
  ...META,
  id,
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-05',
  endDate: null,
  template: {
    kind: 'expense',
    amount: 5000,
    accountId: 'acc',
    toAccountId: null,
    categoryId,
    description: id,
    tagIds: [],
    excludeFromTotals: false,
  },
});

const FOOD = category('food', { sortOrder: 0, icon: 'fork', colorIndex: 3 });
const BAR = category('bar', { parentId: 'food', sortOrder: 0 });
const HOME = category('home', { sortOrder: 1 });
const SALARY = category('salary', { direction: 'income' });
const OLD = category('old', { archivedAt: '2026-02-01T10:00:00.000Z' });
const CATEGORIES = [HOME, BAR, FOOD, SALARY, OLD];
const TRANSACTIONS = [
  transaction('t1', 'food'),
  transaction('t2', 'bar'),
  transaction('t3', 'food', { deletedAt: '2026-02-01T10:00:00.000Z' }),
];
const BUDGETS = [budget('b-food', ['food']), budget('b-mix', ['food', 'home'])];

describe('categoryListView (redesign 3.6)', () => {
  it('lists each direction with the children under their parent, the uses of every date, and the own budget', () => {
    const view = categoryListView({
      categories: CATEGORIES,
      transactions: TRANSACTIONS,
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
});

describe('categoryLook (D5)', () => {
  it('gives a subcategory the look of its parent', () => {
    expect(categoryLook(BAR, CATEGORIES)).toEqual({ icon: 'fork', colorIndex: 3 });
    expect(categoryLook(HOME, CATEGORIES)).toEqual({ icon: 'cart', colorIndex: 1 });
  });
});

describe('categoryBudgetPlan', () => {
  const base = {
    categoryId: 'home',
    parentId: null,
    direction: 'expense' as const,
    name: 'Casa',
    icon: 'house',
    amount: 50000,
    budgets: BUDGETS,
    newId: 'b-new',
  };

  it('creates the own budget of a top-level expense category with the defaults of §5.8', () => {
    expect(categoryBudgetPlan(base)).toEqual({
      kind: 'create',
      budget: {
        id: 'b-new',
        name: 'Casa',
        categoryIds: ['home'],
        amount: 50000,
        period: 'period',
        alertThreshold: 90,
        rollover: false,
        icon: 'house',
        sortOrder: 2,
      },
    });
  });

  it('updates, keeps or removes an own budget, and never touches income or a subcategory', () => {
    const food = { ...base, categoryId: 'food' };
    expect(categoryBudgetPlan({ ...food, amount: 40000 })).toEqual({
      kind: 'update',
      id: 'b-food',
      amount: 40000,
    });
    expect(categoryBudgetPlan({ ...food, amount: 30000 })).toEqual({ kind: 'none' });
    expect(categoryBudgetPlan({ ...food, amount: null })).toEqual({ kind: 'delete', id: 'b-food' });
    expect(categoryBudgetPlan({ ...base, amount: null })).toEqual({ kind: 'none' });
    expect(categoryBudgetPlan({ ...base, direction: 'income' })).toEqual({ kind: 'none' });
    expect(categoryBudgetPlan({ ...base, parentId: 'food' })).toEqual({ kind: 'none' });
  });
});

describe('canRestoreCategory', () => {
  it('refuses a subcategory whose parent is archived', () => {
    const child = category('child', { parentId: 'old', archivedAt: '2026-02-01T10:00:00.000Z' });
    expect(canRestoreCategory(child, CATEGORIES)).toBe(false);
    expect(canRestoreCategory(OLD, CATEGORIES)).toBe(true);
  });
});

describe('planArchiveCategory', () => {
  const input = {
    categoryId: 'food',
    moveToId: 'home',
    categories: CATEGORIES,
    transactions: TRANSACTIONS,
    recurrences: [recurrence('r-food', 'food'), recurrence('r-home', 'home')],
    budgets: BUDGETS,
  };

  it('archives the children with the category and moves its own rows, budgets without duplicates', () => {
    expect(planArchiveCategory(input)).toEqual({
      ok: true,
      plan: {
        archiveCategoryIds: ['bar', 'food'],
        moveTransactionIds: ['t1'],
        moveRecurrenceIds: ['r-food'],
        budgetEdits: [
          { id: 'b-food', categoryIds: ['home'], previousCategoryIds: ['food'] },
          { id: 'b-mix', categoryIds: ['home'], previousCategoryIds: ['food', 'home'] },
        ],
      },
    });
  });

  it('moves nothing without a target, and refuses a child, the other direction or an unknown id', () => {
    const plain = planArchiveCategory({ ...input, moveToId: null });
    expect(plain.ok && plain.plan?.moveTransactionIds).toEqual([]);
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

describe('canUndoArchiveCategory (D4)', () => {
  const AT = '2026-09-15T18:00:00.000Z';
  const NOW = Date.parse(AT) + 60_000;
  const result = planArchiveCategory({
    categoryId: 'food',
    moveToId: 'home',
    categories: CATEGORIES,
    transactions: TRANSACTIONS,
    recurrences: [recurrence('r-food', 'food')],
    budgets: BUDGETS,
  });
  if (!result.ok || result.plan === null) throw new Error('no plan');
  const undo = archiveCategoryUndo({
    categoryId: 'food',
    moveToId: 'home',
    plan: result.plan,
    archivedAt: AT,
  });
  const state = {
    categories: [{ ...FOOD, archivedAt: AT }, { ...BAR, archivedAt: AT }, HOME],
    transactions: [{ id: 't1', categoryId: 'home', deletedAt: null }],
    recurrences: [recurrence('r-home-now', 'home'), { ...recurrence('r-food', 'home') }],
    budgets: [
      { id: 'b-food', categoryIds: ['home'], deletedAt: null },
      { id: 'b-mix', categoryIds: ['home'], deletedAt: null },
    ],
  };

  it('allows a full revert right after the archive', () => {
    expect(canUndoArchiveCategory(undo, state, NOW)).toBe(true);
  });

  it('refuses after 10 minutes, and when a row changed since', () => {
    expect(canUndoArchiveCategory(undo, state, NOW + 10 * 60_000)).toBe(false);
    const recategorised = {
      ...state,
      transactions: [{ id: 't1', categoryId: 'bar', deletedAt: null }],
    };
    expect(canUndoArchiveCategory(undo, recategorised, NOW)).toBe(false);
    const restored = {
      ...state,
      categories: [{ ...FOOD, archivedAt: null }, { ...BAR, archivedAt: AT }, HOME],
    };
    expect(canUndoArchiveCategory(undo, restored, NOW)).toBe(false);
  });

  it('refuses a crafted token: a row that is not a child, or a budget change that is not the move', () => {
    const foreign = { ...undo, archivedCategoryIds: ['food', 'home'] };
    const homeArchived = {
      ...state,
      categories: [...state.categories.slice(0, 2), { ...HOME, archivedAt: AT }],
    };
    expect(canUndoArchiveCategory(foreign, homeArchived, NOW)).toBe(false);
    const crafted = {
      ...undo,
      budgets: [
        { id: 'b-food', categoryIdsBefore: ['food', 'salary'], categoryIdsAfter: ['home'] },
      ],
    };
    expect(canUndoArchiveCategory(crafted, state, NOW)).toBe(false);
  });
});
```

- [x] **Step 2: Run the test to see it fail**

Run: `rtk proxy pnpm --filter @saldo/core test -- categoryPlans`
Expected: FAIL, `Cannot find module './categoryPlans'`.

- [x] **Step 3: Write the module**

```ts
import { singleCategoryBudget } from './assistant/write/categories';
import { childCategories, rollUpCategoryUsage, topLevelCategories } from './categories';
import type { Budget, Category, Recurrence, Transaction } from './entities';
import type { MinorUnits } from './money';
import { withinUndoWindow } from './undo';
import { movableTargets } from './views/categoryForm';

/** One row of Categorie (redesign 3.6, §6.19): a top-level category with its children under it. */
export interface CategoryListRow {
  category: Category;
  /** Live transactions of any date, children folded into their parent («{n} movimenti»). */
  uses: number;
  /** «Budget {x}/mese»: the amount of the budget that covers only this category, or null. */
  budget: MinorUnits | null;
  children: CategoryListRow[];
}

export interface CategoryListView {
  expense: CategoryListRow[];
  income: CategoryListRow[];
  /** «Archiviate ({n})». */
  archivedCount: number;
}

/**
 * Categorie (redesign 3.6): one list for each direction, each top-level category with its live children, in display
 * order. The count covers every date: the list answers «what happens if I archive this», not «what did I spend».
 */
export function categoryListView(input: {
  categories: readonly Category[];
  transactions: readonly Transaction[];
  budgets: readonly Budget[];
}): CategoryListView {
  const direct = new Map<string, number>();
  for (const row of input.transactions) {
    if (row.deletedAt !== null || row.categoryId === null) continue;
    direct.set(row.categoryId, (direct.get(row.categoryId) ?? 0) + 1);
  }
  const uses = rollUpCategoryUsage(input.categories, direct);
  const liveBudgets = input.budgets.filter((budget) => budget.deletedAt === null);
  const row = (category: Category, children: CategoryListRow[]): CategoryListRow => ({
    category,
    uses: uses.get(category.id) ?? 0,
    budget: singleCategoryBudget(liveBudgets, category.id)?.amount ?? null,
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

/**
 * The icon and colour that a category shows (redesign 3.6, D5): a subcategory takes its parent's look, so the form
 * hides both pickers for it. A top-level category keeps its own. An unknown parent keeps the given look.
 */
export function categoryLook(
  category: Pick<Category, 'parentId' | 'icon' | 'colorIndex'>,
  categories: readonly Category[],
): Pick<Category, 'icon' | 'colorIndex'> {
  const parent =
    category.parentId === null
      ? undefined
      : categories.find((candidate) => candidate.id === category.parentId);
  return parent === undefined
    ? { icon: category.icon, colorIndex: category.colorIndex }
    : { icon: parent.icon, colorIndex: parent.colorIndex };
}

/** What «Budget (facoltativo)» writes when the category form saves. */
export type CategoryBudgetPlan =
  | { kind: 'none' }
  | { kind: 'create'; budget: Omit<Budget, 'createdAt' | 'updatedAt' | 'deletedAt'> }
  | { kind: 'update'; id: string; amount: MinorUnits }
  | { kind: 'delete'; id: string };

/**
 * «Budget (facoltativo)» of the category form (§6.19, redesign 3.6). Only a top-level expense category has the
 * field: income has nothing to cap, and a subcategory counts in its parent's budget. For those the plan is `none`
 * and the app keeps any budget the row already has. An amount of null or 0 removes the category's own budget.
 */
export function categoryBudgetPlan(input: {
  categoryId: string;
  parentId: string | null;
  direction: Category['direction'];
  name: string;
  icon: string;
  amount: MinorUnits | null;
  budgets: readonly Budget[];
  newId: string;
}): CategoryBudgetPlan {
  if (input.direction !== 'expense' || input.parentId !== null) return { kind: 'none' };
  const live = input.budgets.filter((budget) => budget.deletedAt === null);
  const own = singleCategoryBudget(live, input.categoryId);
  if (input.amount === null || input.amount <= 0) {
    return own === null ? { kind: 'none' } : { kind: 'delete', id: own.id };
  }
  if (own !== null) {
    return own.amount === input.amount
      ? { kind: 'none' }
      : { kind: 'update', id: own.id, amount: input.amount };
  }
  return {
    kind: 'create',
    budget: {
      id: input.newId,
      name: input.name,
      categoryIds: [input.categoryId],
      amount: input.amount,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
      icon: input.icon,
      sortOrder: live.length,
    },
  };
}

/** «Ripristina» (§5.11): a subcategory comes back only under a live parent. */
export function canRestoreCategory(category: Category, categories: readonly Category[]): boolean {
  if (category.parentId === null) return true;
  const parent = categories.find((candidate) => candidate.id === category.parentId);
  return parent !== undefined && parent.deletedAt === null && parent.archivedAt === null;
}

export interface BudgetCategoriesEdit {
  id: string;
  categoryIds: string[];
  previousCategoryIds: string[];
}

export interface ArchiveCategoryPlan {
  /** The live children first, then the category. */
  archiveCategoryIds: string[];
  /** Live transactions of the category that move to `moveToId`. */
  moveTransactionIds: string[];
  /** Live recurrences whose template moves to `moveToId`. */
  moveRecurrenceIds: string[];
  /** Live budgets that cover the category: it is replaced by `moveToId`, without duplicates. */
  budgetEdits: BudgetCategoriesEdit[];
}

export type ArchiveCategoryResult =
  | { ok: true; plan: ArchiveCategoryPlan | null }
  | { ok: false; reason: 'notFound' | 'moveInvalid' };

/**
 * «Archivia» of a category (§5.11, redesign 3.6). The children follow their parent. With `moveToId`, the category's
 * own transactions, recurrence templates and budgets move to it; without it, they keep the archived category. The
 * plan is null for a category that is archived already: the app writes nothing.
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
  const children = input.categories.filter(
    (row) => row.parentId === category.id && row.archivedAt === null && row.deletedAt === null,
  );
  const plan: ArchiveCategoryPlan = {
    archiveCategoryIds: [...children.map((row) => row.id), category.id],
    moveTransactionIds: [],
    moveRecurrenceIds: [],
    budgetEdits: [],
  };
  if (moveToId === null) return { ok: true, plan };
  plan.moveTransactionIds = input.transactions
    .filter((row) => row.deletedAt === null && row.categoryId === category.id)
    .map((row) => row.id);
  plan.moveRecurrenceIds = input.recurrences
    .filter((row) => row.deletedAt === null && row.template.categoryId === category.id)
    .map((row) => row.id);
  plan.budgetEdits = input.budgets
    .filter((row) => row.deletedAt === null && row.categoryIds.includes(category.id))
    .map((row) => ({
      id: row.id,
      categoryIds: replaceCategory(row.categoryIds, category.id, moveToId),
      previousCategoryIds: [...row.categoryIds],
    }));
  return { ok: true, plan };
}

function replaceCategory(ids: readonly string[], from: string, to: string): string[] {
  return [...new Set(ids.map((each) => (each === from ? to : each)))];
}

/** What «Archivia» returns for «Annulla» (redesign 3.6, D4): a full revert of the plan. */
export interface ArchiveCategoryUndo {
  categoryId: string;
  moveToId: string | null;
  /** The instant the plan wrote into `archivedAt` of every archived row. */
  archivedAt: string;
  archivedCategoryIds: string[];
  movedTransactionIds: string[];
  movedRecurrenceIds: string[];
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
    movedTransactionIds: [...input.plan.moveTransactionIds],
    movedRecurrenceIds: [...input.plan.moveRecurrenceIds],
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
 * moved row points at `moveToId`, and each budget change is the replacement of the category by `moveToId`.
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
  const moves =
    undo.movedTransactionIds.length + undo.movedRecurrenceIds.length + undo.budgets.length;
  if (undo.moveToId === null) return moves === 0;
  const { moveToId } = undo;
  const transactions = new Map(state.transactions.map((row) => [row.id, row]));
  for (const id of undo.movedTransactionIds) {
    const row = transactions.get(id);
    if (row === undefined || row.deletedAt !== null || row.categoryId !== moveToId) return false;
  }
  const recurrences = new Map(state.recurrences.map((row) => [row.id, row]));
  for (const id of undo.movedRecurrenceIds) {
    const row = recurrences.get(id);
    if (row === undefined || row.deletedAt !== null || row.template.categoryId !== moveToId) {
      return false;
    }
  }
  const budgets = new Map(state.budgets.map((row) => [row.id, row]));
  for (const edit of undo.budgets) {
    const row = budgets.get(edit.id);
    if (row === undefined || row.deletedAt !== null) return false;
    if (!sameIds(row.categoryIds, edit.categoryIdsAfter)) return false;
    if (!edit.categoryIdsBefore.includes(undo.categoryId)) return false;
    const derived = replaceCategory(edit.categoryIdsBefore, undo.categoryId, moveToId);
    if (!sameIds(derived, edit.categoryIdsAfter)) return false;
  }
  return true;
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, add `export * from './categoryPlans';` after `export * from './categories';`.

- [x] **Step 5: Run the test to see it pass**

Run: `rtk proxy pnpm --filter @saldo/core test -- categoryPlans`
Expected: PASS, 10 tests.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(core): category list, look, budget and archive with undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/categoryPlans.ts packages/core/src/categoryPlans.test.ts packages/core/src/index.ts
```

---

### Task 6: Tag plans

**Files:**
- Create: `packages/core/src/tagPlans.ts`
- Test: `packages/core/src/tagPlans.test.ts`
- Modify: `packages/core/src/index.ts`

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import type { Recurrence, Tag, Transaction } from './entities';
import {
  canUndoDeleteTag,
  canUndoMergeTags,
  deleteTagUndo,
  mergeTagsUndo,
  planDeleteTag,
  planMergeTags,
  tagListView,
  tagNameTaken,
} from './tagPlans';

const META = {
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '001775000000000-0000-dev',
  deletedAt: null,
};
const AT = '2026-09-15T18:00:00.000Z';
const NOW = Date.parse(AT) + 60_000;

const tag = (id: string, name: string, deletedAt: string | null = null): Tag => ({
  ...META,
  id,
  name,
  deletedAt,
});

function transaction(id: string, tagIds: string[], deletedAt: string | null = null): Transaction {
  return {
    ...META,
    id,
    kind: 'expense',
    amount: 1000,
    date: '2026-09-01',
    accountId: 'acc',
    toAccountId: null,
    categoryId: 'cat',
    description: '',
    note: null,
    tagIds,
    excludeFromTotals: false,
    recurrenceId: null,
    deletedAt,
  };
}

const recurrence = (id: string, tagIds: string[]): Recurrence => ({
  ...META,
  id,
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-05',
  endDate: null,
  template: {
    kind: 'expense',
    amount: 5000,
    accountId: 'acc',
    toAccountId: null,
    categoryId: 'cat',
    description: id,
    tagIds,
    excludeFromTotals: false,
  },
});

const TRIP = tag('trip', 'Viaggio');
const HOLIDAY = tag('holiday', 'Vacanze');
const WORK = tag('work', 'Lavoro');
const TAGS = [TRIP, HOLIDAY, WORK];
const TRANSACTIONS = [
  transaction('t1', ['trip']),
  transaction('t2', ['trip', 'holiday']),
  transaction('t3', ['work']),
  transaction('t4', ['trip'], '2026-02-01T10:00:00.000Z'),
];
const RECURRENCES = [recurrence('r1', ['trip', 'work'])];

describe('tagNameTaken', () => {
  it('compares names without case and spaces, and skips the tag itself and tombstones', () => {
    expect(tagNameTaken(TAGS, ' viaggio ', null)).toBe(true);
    expect(tagNameTaken(TAGS, 'Viaggio', 'trip')).toBe(false);
    expect(tagNameTaken([tag('x', 'Casa', AT)], 'casa', null)).toBe(false);
  });
});

describe('tagListView (redesign 3.6)', () => {
  it('counts the live transactions of every date, the most used first', () => {
    expect(tagListView(TAGS, TRANSACTIONS).map((row) => [row.tag.id, row.uses])).toEqual([
      ['trip', 2],
      ['work', 1],
      ['holiday', 1],
    ]);
  });
});

describe('planMergeTags and planDeleteTag', () => {
  const rows = { tags: TAGS, transactions: TRANSACTIONS, recurrences: RECURRENCES };

  it('gives the target to every live row of the source, once', () => {
    expect(planMergeTags({ ...rows, sourceId: 'trip', targetId: 'holiday' })).toEqual({
      ok: true,
      plan: {
        transactions: [
          { id: 't1', tagIds: ['holiday'], previousTagIds: ['trip'] },
          { id: 't2', tagIds: ['holiday'], previousTagIds: ['trip', 'holiday'] },
        ],
        recurrences: [{ id: 'r1', tagIds: ['holiday', 'work'], previousTagIds: ['trip', 'work'] }],
      },
    });
    expect(planMergeTags({ ...rows, sourceId: 'trip', targetId: 'trip' })).toEqual({
      ok: false,
      reason: 'sameTag',
    });
    expect(planMergeTags({ ...rows, sourceId: 'trip', targetId: 'nope' })).toEqual({
      ok: false,
      reason: 'notFound',
    });
  });

  it('takes the deleted tag off every live row', () => {
    const result = planDeleteTag({ ...rows, tagId: 'work' });
    expect(result).toEqual({
      ok: true,
      plan: {
        transactions: [{ id: 't3', tagIds: [], previousTagIds: ['work'] }],
        recurrences: [{ id: 'r1', tagIds: ['trip'], previousTagIds: ['trip', 'work'] }],
      },
    });
  });
});

describe('canUndoMergeTags and canUndoDeleteTag (D4)', () => {
  const merge = planMergeTags({
    tags: TAGS,
    transactions: TRANSACTIONS,
    recurrences: RECURRENCES,
    sourceId: 'trip',
    targetId: 'holiday',
  });
  if (!merge.ok) throw new Error('refused');
  const undo = mergeTagsUndo({
    sourceId: 'trip',
    targetId: 'holiday',
    plan: merge.plan,
    mergedAt: AT,
  });
  const state = {
    tags: [tag('trip', 'Viaggio', AT), HOLIDAY, WORK],
    transactions: [transaction('t1', ['holiday']), transaction('t2', ['holiday'])],
    recurrences: [recurrence('r1', ['holiday', 'work'])],
  };

  it('allows a full revert of a merge right after it', () => {
    expect(canUndoMergeTags(undo, state, NOW)).toBe(true);
  });

  it('refuses after 10 minutes, after a row changed, or when a new tag took the name', () => {
    expect(canUndoMergeTags(undo, state, NOW + 10 * 60_000)).toBe(false);
    const edited = {
      ...state,
      transactions: [transaction('t1', ['holiday', 'work']), state.transactions[1]].filter(
        (row) => row !== undefined,
      ),
    };
    expect(canUndoMergeTags(undo, edited, NOW)).toBe(false);
    const taken = { ...state, tags: [...state.tags, tag('trip-2', 'viaggio')] };
    expect(canUndoMergeTags(undo, taken, NOW)).toBe(false);
  });

  it('refuses a crafted row change that is not the merge', () => {
    const crafted = {
      ...undo,
      transactions: [{ id: 't1', tagIdsBefore: ['trip', 'work'], tagIdsAfter: ['holiday'] }],
    };
    expect(canUndoMergeTags(crafted, state, NOW)).toBe(false);
  });

  it('allows the revert of a delete', () => {
    const deleted = planDeleteTag({
      tags: TAGS,
      transactions: TRANSACTIONS,
      recurrences: RECURRENCES,
      tagId: 'work',
    });
    if (!deleted.ok) throw new Error('refused');
    const deleteUndo = deleteTagUndo({ tagId: 'work', plan: deleted.plan, deletedAt: AT });
    const after = {
      tags: [TRIP, HOLIDAY, tag('work', 'Lavoro', AT)],
      transactions: [transaction('t3', [])],
      recurrences: [recurrence('r1', ['trip'])],
    };
    expect(canUndoDeleteTag(deleteUndo, after, NOW)).toBe(true);
    expect(
      canUndoDeleteTag(deleteUndo, { ...after, transactions: [transaction('t3', [], AT)] }, NOW),
    ).toBe(false);
  });
});
```

- [x] **Step 2: Run the test to see it fail**

Run: `rtk proxy pnpm --filter @saldo/core test -- tagPlans`
Expected: FAIL, `Cannot find module './tagPlans'`.

- [x] **Step 3: Write the module**

```ts
import type { Recurrence, Tag, Transaction } from './entities';
import { withinUndoWindow } from './undo';

const tagKey = (name: string) => name.trim().toLowerCase();

/** «Esiste già un tag con questo nome»: another live tag has the same name, ignoring case and spaces. */
export function tagNameTaken(tags: readonly Tag[], name: string, exceptId: string | null): boolean {
  const key = tagKey(name);
  return tags.some(
    (tag) => tag.deletedAt === null && tag.id !== exceptId && tagKey(tag.name) === key,
  );
}

export interface TagListRow {
  tag: Tag;
  /** Live transactions of any date that carry the tag («{n} movimenti»). */
  uses: number;
}

/** Tag (redesign 3.6, §6.13): the live tags, the most used first, then by name. */
export function tagListView(
  tags: readonly Tag[],
  transactions: readonly Transaction[],
): TagListRow[] {
  const uses = new Map<string, number>();
  for (const row of transactions) {
    if (row.deletedAt !== null) continue;
    for (const id of new Set(row.tagIds)) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  return tags
    .filter((tag) => tag.deletedAt === null)
    .map((tag) => ({ tag, uses: uses.get(tag.id) ?? 0 }))
    .sort((a, b) => b.uses - a.uses || a.tag.name.localeCompare(b.tag.name));
}

export interface RetagEdit {
  id: string;
  tagIds: string[];
  previousTagIds: string[];
}

/** The rows that a merge or a delete rewrites: live transactions and recurrence templates. */
export interface RetagPlan {
  transactions: RetagEdit[];
  recurrences: RetagEdit[];
}

type RetagRows = {
  transactions: readonly Pick<Transaction, 'id' | 'tagIds' | 'deletedAt'>[];
  recurrences: readonly Pick<Recurrence, 'id' | 'template' | 'deletedAt'>[];
};

const mergedIds = (ids: readonly string[], sourceId: string, targetId: string) => [
  ...new Set(ids.map((id) => (id === sourceId ? targetId : id))),
];
const withoutId = (ids: readonly string[], tagId: string) => ids.filter((id) => id !== tagId);

function retag(
  rows: RetagRows,
  tagId: string,
  next: (ids: readonly string[]) => string[],
): RetagPlan {
  return {
    transactions: rows.transactions
      .filter((row) => row.deletedAt === null && row.tagIds.includes(tagId))
      .map((row) => ({ id: row.id, tagIds: next(row.tagIds), previousTagIds: [...row.tagIds] })),
    recurrences: rows.recurrences
      .filter((row) => row.deletedAt === null && row.template.tagIds.includes(tagId))
      .map((row) => ({
        id: row.id,
        tagIds: next(row.template.tagIds),
        previousTagIds: [...row.template.tagIds],
      })),
  };
}

export type RetagResult =
  | { ok: true; plan: RetagPlan }
  | { ok: false; reason: 'notFound' | 'sameTag' };

const liveTag = (tags: readonly Tag[], id: string) =>
  tags.find((tag) => tag.id === id && tag.deletedAt === null);

/**
 * «Unisci» (§5.10): every row with the source gets the target instead, once. The app then tombstones the source.
 */
export function planMergeTags(
  input: RetagRows & { sourceId: string; targetId: string; tags: readonly Tag[] },
): RetagResult {
  if (input.sourceId === input.targetId) return { ok: false, reason: 'sameTag' };
  if (
    liveTag(input.tags, input.sourceId) === undefined ||
    liveTag(input.tags, input.targetId) === undefined
  ) {
    return { ok: false, reason: 'notFound' };
  }
  return {
    ok: true,
    plan: retag(input, input.sourceId, (ids) => mergedIds(ids, input.sourceId, input.targetId)),
  };
}

/** «Elimina» (§5.10): the tag leaves every row. The app then tombstones it. */
export function planDeleteTag(
  input: RetagRows & { tagId: string; tags: readonly Tag[] },
): RetagResult {
  if (liveTag(input.tags, input.tagId) === undefined) return { ok: false, reason: 'notFound' };
  return { ok: true, plan: retag(input, input.tagId, (ids) => withoutId(ids, input.tagId)) };
}

export interface RetagUndoRow {
  id: string;
  tagIdsBefore: string[];
  tagIdsAfter: string[];
}

/** What «Unisci» returns for «Annulla» (redesign 3.6, D4): the source comes back, and each row its old tags. */
export interface MergeTagsUndo {
  sourceId: string;
  targetId: string;
  /** The instant of the merge: the tombstone of the source carries it or a later one. */
  mergedAt: string;
  transactions: RetagUndoRow[];
  recurrences: RetagUndoRow[];
}

/** What «Elimina» returns for «Annulla» (D4): the tag comes back, and each row its old tags. */
export interface DeleteTagUndo {
  tagId: string;
  deletedAt: string;
  transactions: RetagUndoRow[];
  recurrences: RetagUndoRow[];
}

const undoRows = (edits: readonly RetagEdit[]): RetagUndoRow[] =>
  edits.map((edit) => ({
    id: edit.id,
    tagIdsBefore: [...edit.previousTagIds],
    tagIdsAfter: [...edit.tagIds],
  }));

export function mergeTagsUndo(input: {
  sourceId: string;
  targetId: string;
  plan: RetagPlan;
  mergedAt: string;
}): MergeTagsUndo {
  return {
    sourceId: input.sourceId,
    targetId: input.targetId,
    mergedAt: input.mergedAt,
    transactions: undoRows(input.plan.transactions),
    recurrences: undoRows(input.plan.recurrences),
  };
}

export function deleteTagUndo(input: {
  tagId: string;
  plan: RetagPlan;
  deletedAt: string;
}): DeleteTagUndo {
  return {
    tagId: input.tagId,
    deletedAt: input.deletedAt,
    transactions: undoRows(input.plan.transactions),
    recurrences: undoRows(input.plan.recurrences),
  };
}

/** The rows that «Annulla» reads: the tags (tombstones included) and the rows of the token by id. */
export interface RetagUndoState extends RetagRows {
  tags: readonly Tag[];
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((each, index) => each === b[index]);

function rowsAsLeft(
  undo: { transactions: readonly RetagUndoRow[]; recurrences: readonly RetagUndoRow[] },
  state: RetagRows,
  tagId: string,
  next: (ids: readonly string[]) => string[],
): boolean {
  const transactions = new Map(state.transactions.map((row) => [row.id, row.tagIds] as const));
  const recurrences = new Map(
    state.recurrences.map((row) => [row.id, row.template.tagIds] as const),
  );
  const live = new Set([
    ...state.transactions.filter((row) => row.deletedAt === null).map((row) => `t:${row.id}`),
    ...state.recurrences.filter((row) => row.deletedAt === null).map((row) => `r:${row.id}`),
  ]);
  const check = (
    rows: readonly RetagUndoRow[],
    stored: Map<string, readonly string[]>,
    prefix: string,
  ) =>
    rows.every((row) => {
      const ids = stored.get(row.id);
      return (
        ids !== undefined &&
        live.has(`${prefix}:${row.id}`) &&
        sameIds(ids, row.tagIdsAfter) &&
        row.tagIdsBefore.includes(tagId) &&
        sameIds(next(row.tagIdsBefore), row.tagIdsAfter)
      );
    });
  return check(undo.transactions, transactions, 't') && check(undo.recurrences, recurrences, 'r');
}

/** The tag is a tombstone of this change, and no live tag took its name since. */
function tagComesBack(tags: readonly Tag[], tagId: string, at: string): boolean {
  const tag = tags.find((row) => row.id === tagId);
  if (tag === undefined || tag.deletedAt === null || tag.deletedAt < at) return false;
  return !tagNameTaken(tags, tag.name, tagId);
}

/**
 * «Annulla» after «Unisci» (D4). True only inside `UNDO_WINDOW_MS`, while the source is the tombstone of the merge,
 * the target is live, no live tag took the source's name, and every row is as the merge left it. A crafted token
 * can only undo a merge of these two tags: each row change must be the replacement of the source by the target.
 */
export function canUndoMergeTags(
  undo: MergeTagsUndo,
  state: RetagUndoState,
  nowMs: number,
): boolean {
  if (!withinUndoWindow(undo.mergedAt, nowMs) || undo.sourceId === undo.targetId) return false;
  if (liveTag(state.tags, undo.targetId) === undefined) return false;
  if (!tagComesBack(state.tags, undo.sourceId, undo.mergedAt)) return false;
  return rowsAsLeft(undo, state, undo.sourceId, (ids) =>
    mergedIds(ids, undo.sourceId, undo.targetId),
  );
}

/** «Annulla» after «Elimina» (D4): the same checks, with the removal of the tag as the only row change. */
export function canUndoDeleteTag(
  undo: DeleteTagUndo,
  state: RetagUndoState,
  nowMs: number,
): boolean {
  if (!withinUndoWindow(undo.deletedAt, nowMs)) return false;
  if (!tagComesBack(state.tags, undo.tagId, undo.deletedAt)) return false;
  return rowsAsLeft(undo, state, undo.tagId, (ids) => withoutId(ids, undo.tagId));
}
```

- [x] **Step 4: Export it**

In `packages/core/src/index.ts`, add `export * from './tagPlans';` after `export * from './sync/protocol';`.

- [x] **Step 5: Run the test to see it pass**

Run: `rtk proxy pnpm --filter @saldo/core test -- tagPlans`
Expected: PASS, 8 tests.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(core): tag list, merge and delete with undo" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/tagPlans.ts packages/core/src/tagPlans.test.ts packages/core/src/index.ts
```

---

### Task 7: Import value matching and limits

**Files:**
- Modify: `packages/core/src/io/importPlan.ts`, `packages/core/src/io/importPlan.test.ts`
- Create: `packages/core/src/io/importValues.ts`
- Test: `packages/core/src/io/importValues.test.ts`
- Modify: `packages/core/src/io/csvParse.test.ts`, `packages/core/src/io/index.ts`

A planned row gets the id of the existing account and category that it lands in (`null` when the import creates
it). Plans 3.6e (web) and 3.6g (phone) must write a row with that id when it is not null. A row with `null` uses the
id of the row that the import creates for its name.

- [x] **Step 1: Write the failing test of the values**

Create `packages/core/src/io/importValues.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Account, Category } from '../entities';
import type { ImportMapping } from './importMapping';
import { type ImportContext, planImport } from './importPlan';
import {
  checkImportLimits,
  IMPORT_LIMITS,
  importFileValues,
  importMatchCandidates,
} from './importValues';

const META = {
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '000000000000001-0000-dev',
  deletedAt: null,
};

function account(id: string, name: string, patch: Partial<Account> = {}): Account {
  return {
    ...META,
    id,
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
    ...patch,
  };
}

function category(
  id: string,
  name: string,
  direction: 'expense' | 'income',
  patch: Partial<Category> = {},
): Category {
  return {
    ...META,
    id,
    name,
    direction,
    parentId: null,
    colorIndex: 1,
    icon: 'tag',
    archivedAt: null,
    sortOrder: 0,
    ...patch,
  };
}

const MAPPING: ImportMapping = {
  columns: {
    date: 0,
    amount: 1,
    type: null,
    account: 2,
    category: 3,
    description: 4,
    note: null,
    tags: null,
    currency: null,
    excluded: null,
  },
  dateFormat: 'iso',
  decimalSeparator: '.',
  signConvention: 'negative-is-expense',
  typeValues: { expense: [], income: [] },
  tagSeparator: ',',
  defaultAccountName: null,
  defaultCategoryName: null,
};
const ROWS = [
  ['2026-09-01', '-12.50', 'Conto BPM', 'Spesa', 'Esselunga'],
  ['2026-09-02', '-8.00', 'conto bpm', 'Bar', 'Caffè'],
  ['2026-09-03', '-30.00', 'Contanti', 'Spesa', 'Mercato'],
  ['2026-09-04', '1500.00', 'Conto BPM', 'Stipendio', 'Settembre'],
];
const CHECKING = account('acc-main', 'Conto corrente');
const CASH = account('acc-cash', 'Contanti');
const OLD = account('acc-old', 'Vecchio', { archivedAt: '2026-01-01T10:00:00.000Z' });
const GROCERIES = category('cat-groceries', 'Spesa', 'expense');
const FOOD = category('cat-food', 'Cibo', 'expense');
const SALARY = category('cat-salary', 'Stipendio', 'income');
const context = (patch: Partial<ImportContext> = {}): ImportContext => ({
  currency: 'EUR',
  accounts: [CHECKING, CASH, OLD],
  categories: [GROCERIES, FOOD, SALARY],
  tags: [],
  existingFingerprints: new Set(),
  ...patch,
});

describe('importFileValues (redesign 3.6)', () => {
  it('lists each value of the file once, the most used first, with its automatic match', () => {
    expect(importFileValues(ROWS, MAPPING, context())).toEqual({
      accounts: [
        { key: 'conto bpm', name: 'Conto BPM', rows: 3, match: null },
        { key: 'contanti', name: 'Contanti', rows: 1, match: 'acc-cash' },
      ],
      categories: {
        expense: [
          { key: 'spesa', name: 'Spesa', rows: 2, match: 'cat-groceries' },
          { key: 'bar', name: 'Bar', rows: 1, match: null },
        ],
        income: [{ key: 'stipendio', name: 'Stipendio', rows: 1, match: 'cat-salary' }],
      },
    });
  });
});

describe('planImport with the choices of «Valori nel file»', () => {
  const matches = {
    accounts: new Map([['conto bpm', { kind: 'existing' as const, id: 'acc-main' }]]),
    categories: {
      expense: new Map([
        ['bar', { kind: 'existing' as const, id: 'cat-food' }],
        ['spesa', { kind: 'new' as const }],
      ]),
      income: new Map(),
    },
  };

  it('points a value at the chosen row, and makes a new row when the user asks for one', () => {
    const plan = planImport(ROWS, MAPPING, context({ matches }));
    expect(
      plan.transactions.map((row) => [
        row.accountId,
        row.accountName,
        row.categoryId,
        row.categoryName,
      ]),
    ).toEqual([
      ['acc-main', 'Conto corrente', null, 'Spesa'],
      ['acc-main', 'Conto corrente', 'cat-food', 'Cibo'],
      ['acc-cash', 'Contanti', null, 'Spesa'],
      ['acc-main', 'Conto corrente', 'cat-salary', 'Stipendio'],
    ]);
    expect(plan.newAccounts).toEqual([]);
    expect(plan.newCategories).toEqual([{ name: 'Spesa', direction: 'expense' }]);
  });

  it('finds the rows already in the chosen account, so a second run adds nothing', () => {
    const first = planImport(ROWS, MAPPING, context({ matches }));
    const second = planImport(
      ROWS,
      MAPPING,
      context({
        matches,
        existingFingerprints: new Set(first.transactions.map((row) => row.fingerprint)),
      }),
    );
    expect(second.transactions).toEqual([]);
    expect(second.duplicates).toBe(4);
  });

  it('ignores a choice of an archived account or of a category of the other direction', () => {
    const plan = planImport(
      ROWS,
      MAPPING,
      context({
        matches: {
          accounts: new Map([['conto bpm', { kind: 'existing' as const, id: 'acc-old' }]]),
          categories: {
            expense: new Map([['bar', { kind: 'existing' as const, id: 'cat-salary' }]]),
            income: new Map(),
          },
        },
      }),
    );
    expect(plan.transactions[0]).toMatchObject({ accountId: null, accountName: 'Conto BPM' });
    expect(plan.transactions[1]).toMatchObject({ categoryId: null, categoryName: 'Bar' });
  });
});

describe('importMatchCandidates', () => {
  it('offers live accounts that are not goals, and live categories of each direction', () => {
    const goal = account('acc-goal', 'Viaggio', { type: 'pocket' });
    const candidates = importMatchCandidates(context({ accounts: [CHECKING, OLD, goal] }));
    expect(candidates.accounts).toEqual([{ id: 'acc-main', name: 'Conto corrente' }]);
    expect(candidates.categories.income).toEqual([
      { id: 'cat-salary', name: 'Stipendio', parentId: null },
    ]);
  });
});

describe('checkImportLimits (§18)', () => {
  const parsed = (rows: string[][]) => ({ delimiter: ',' as const, rows });

  it('names the first limit the file breaks', () => {
    expect(checkImportLimits(parsed([['a']]), IMPORT_LIMITS.bytes + 1)).toBe('bytes');
    const many = Array.from({ length: IMPORT_LIMITS.rows + 2 }, () => ['x']);
    expect(checkImportLimits(parsed(many), 10)).toBe('rows');
    expect(
      checkImportLimits(parsed([Array.from({ length: IMPORT_LIMITS.columns + 1 }, () => '')]), 10),
    ).toBe('columns');
    expect(checkImportLimits(parsed([['x'.repeat(IMPORT_LIMITS.cellLength + 1)]]), 10)).toBe(
      'cell',
    );
    expect(
      checkImportLimits(
        parsed([['Date'], ...Array.from({ length: IMPORT_LIMITS.rows }, () => ['x'])]),
        10,
      ),
    ).toBeNull();
  });
});
```

- [x] **Step 2: Add the cases of files from other apps**

Append to `packages/core/src/io/csvParse.test.ts` (it imports `describe`, `expect`, `it` and `parseCsv` already;
add `describe` to the import if it is missing):

```ts
describe('parseCsv: files from other apps (redesign 3.6)', () => {
  it('ends a row on a lone carriage return, as old Mac exports do', () => {
    expect(parseCsv('a,b\r1,2\r').rows).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('keeps a CRLF inside a quoted field as part of the text', () => {
    expect(parseCsv('note,amount\r\n"line one\r\nline two",5\r\n').rows).toEqual([
      ['note', 'amount'],
      ['line one\r\nline two', '5'],
    ]);
  });

  it('reads an unterminated quote at the end of the file up to the end, without a crash', () => {
    expect(parseCsv('a,b\n1,"open').rows).toEqual([
      ['a', 'b'],
      ['1', 'open'],
    ]);
  });

  it('reads a semicolon file with comma decimals as two cells, not three', () => {
    expect(parseCsv('Data;Importo\n18/04/2026;-1.234,56\n').rows).toEqual([
      ['Data', 'Importo'],
      ['18/04/2026', '-1.234,56'],
    ]);
  });
});
```

- [x] **Step 3: Run the tests to see them fail**

Run: `rtk proxy pnpm --filter @saldo/core test -- io/`
Expected: FAIL, `Cannot find module './importValues'`. The four parser cases pass already: they record how the
parser reads those files.

- [x] **Step 4: Change `importPlan.ts`**

Make these five edits in `packages/core/src/io/importPlan.ts`.

(a) In `PlannedTransaction`, replace:

```ts
  accountName: string;
  categoryName: string;
```

with:

```ts
  accountName: string;
  /** The existing account the row lands in; null when the import creates `accountName`. */
  accountId: string | null;
  categoryName: string;
  /** The existing category of the row; null when the import creates `categoryName`. */
  categoryId: string | null;
```

(b) Above `export interface ImportContext {`, add:

```ts
/** What the user chose for one value of the file (redesign 3.6, «Valori nel file»). */
export type ImportMatchTarget = { kind: 'existing'; id: string } | { kind: 'new' };

/**
 * The choices of «Valori nel file», by `normalizeText` of the file value (the `key` of `importFileValues`). A value
 * without a choice keeps the automatic match: the existing row with the same name, else a new one.
 */
export interface ImportValueMatches {
  accounts: ReadonlyMap<string, ImportMatchTarget>;
  categories: Record<ImportedKind, ReadonlyMap<string, ImportMatchTarget>>;
}
```

and at the end of `ImportContext`, after `existingFingerprints`, add:

```ts
  /** The choices of «Valori nel file» (redesign 3.6). Absent: every value keeps the automatic match. */
  matches?: ImportValueMatches;
```

(c) Replace the whole `NameRegistry` class (with its comment) with:

```ts
interface Resolved {
  name: string;
  id: string | null;
}

/**
 * Matches an existing name case- and accent-insensitively, and remembers what it has invented. A choice of «Valori
 * nel file» wins over the name: `existing` points the value at that row, `new` makes a row under the file's name.
 * A choice that points at a row outside `targets` (archived, a pocket, the other direction) is ignored.
 */
class NameRegistry {
  private readonly known = new Map<string, Resolved>();
  readonly created: string[] = [];

  constructor(
    existing: readonly { id: string; name: string }[],
    targets: readonly { id: string; name: string }[] = existing,
    matches: ReadonlyMap<string, ImportMatchTarget> = new Map(),
  ) {
    for (const row of existing)
      this.known.set(normalizeText(row.name), { name: row.name, id: row.id });
    for (const [key, target] of matches) {
      if (target.kind === 'new') {
        this.known.delete(key);
        continue;
      }
      const row = targets.find((candidate) => candidate.id === target.id);
      if (row !== undefined) this.known.set(key, { name: row.name, id: row.id });
    }
  }

  /** The name a value resolves to, without registering anything. */
  peek(name: string): string {
    return this.known.get(normalizeText(name))?.name ?? name;
  }

  resolve(name: string): Resolved {
    const key = normalizeText(name);
    const found = this.known.get(key);
    if (found !== undefined) return found;
    const created = { name, id: null };
    this.known.set(key, created);
    this.created.push(name);
    return created;
  }
}
```

(d) In `planImport`, replace the four lines that build `accounts`, `tags` and `categories` (from
`const accounts = new NameRegistry(` to the closing `};` of `categories`) with:

```ts
  const wallets = context.accounts.filter((account) => account.type !== 'pocket');
  const accounts = new NameRegistry(
    wallets,
    wallets.filter((account) => account.archivedAt === null && account.deletedAt === null),
    context.matches?.accounts,
  );
  const tags = new NameRegistry(context.tags);
  // Categories live in two namespaces: "Money Back" as income and as expense are different rows.
  const categoriesOf = (direction: ImportedKind) => {
    const rows = context.categories.filter((row) => row.direction === direction);
    return new NameRegistry(
      rows,
      rows.filter((row) => row.archivedAt === null && row.deletedAt === null),
      context.matches?.categories[direction],
    );
  };
  const categories = { expense: categoriesOf('expense'), income: categoriesOf('income') };
```

(e) Replace the fingerprint line and the push of the planned row. Replace:

```ts
    const fingerprint = transactionFingerprint({ date, amount, kind, description, accountName });
```

with:

```ts
    // It uses the account the value resolves to: a value pointed at an existing account must find the rows
    // already in it.
    const fingerprint = transactionFingerprint({
      date,
      amount,
      kind,
      description,
      accountName: accounts.peek(accountName),
    });
```

Then replace:

```ts
    plan.transactions.push({
      rowNumber,
      date,
      kind,
      amount,
      accountName: accounts.resolve(accountName),
      categoryName: categories[kind].resolve(categoryName),
```

with:

```ts
    const account = accounts.resolve(accountName);
    const category = categories[kind].resolve(categoryName);
    plan.transactions.push({
      rowNumber,
      date,
      kind,
      amount,
      accountName: account.name,
      accountId: account.id,
      categoryName: category.name,
      categoryId: category.id,
```

and replace `.map((name) => tags.resolve(name)),` with `.map((name) => tags.resolve(name).name),`.

(f) In `packages/core/src/io/importPlan.test.ts`, in `describe('importedBalances')`, the `row` helper builds a
`PlannedTransaction`. Add `accountId: null,` after `accountName,` and `categoryId: null,` after
`categoryName: 'Varie',`.

- [x] **Step 5: Write `importValues.ts`**

```ts
import type { Account, Category } from '../entities';
import { normalizeText } from '../filters';
import type { ParsedCsv } from './csvParse';
import type { ImportMapping } from './importMapping';
import { type ImportContext, type ImportedKind, planImport } from './importPlan';

/** One value of the file in «Valori nel file» (redesign 3.6). */
export interface ImportFileValue {
  /** `normalizeText` of the value: the key of `ImportValueMatches`. */
  key: string;
  /** The value as the import would write it: the existing name when it matches one, else the file's. */
  name: string;
  /** The rows of the file that carry it, duplicates and refused rows left out. */
  rows: number;
  /** The existing row it matches by name, or null: the import would create it. */
  match: string | null;
}

export interface ImportFileValues {
  accounts: ImportFileValue[];
  categories: Record<ImportedKind, ImportFileValue[]>;
}

function collect(rows: readonly { name: string; id: string | null }[]): ImportFileValue[] {
  const values = new Map<string, ImportFileValue>();
  for (const row of rows) {
    const key = normalizeText(row.name);
    const value = values.get(key) ?? { key, name: row.name, rows: 0, match: row.id };
    value.rows += 1;
    values.set(key, value);
  }
  return [...values.values()].sort((a, b) => b.rows - a.rows || a.name.localeCompare(b.name));
}

/**
 * «Valori nel file» (redesign 3.6, §11.3): the accounts and the categories that the file names, each with the row
 * it matches automatically. The most used first. It reads the plan without the choices of the user, so a value
 * keeps its automatic match here whatever the user picked.
 */
export function importFileValues(
  rows: readonly (readonly string[])[],
  mapping: ImportMapping,
  context: ImportContext,
): ImportFileValues {
  const plan = planImport(rows, mapping, { ...context, matches: undefined });
  const of = (kind: ImportedKind) =>
    collect(
      plan.transactions
        .filter((row) => row.kind === kind)
        .map((row) => ({ name: row.categoryName, id: row.categoryId })),
    );
  return {
    accounts: collect(
      plan.transactions.map((row) => ({ name: row.accountName, id: row.accountId })),
    ),
    categories: { expense: of('expense'), income: of('income') },
  };
}

export interface ImportMatchCandidates {
  accounts: Pick<Account, 'id' | 'name'>[];
  categories: Record<ImportedKind, Pick<Category, 'id' | 'name' | 'parentId'>[]>;
}

/** The rows a value of the file can point at: live accounts that are not goals, live categories of each direction. */
export function importMatchCandidates(
  context: Pick<ImportContext, 'accounts' | 'categories'>,
): ImportMatchCandidates {
  const live = <T extends { archivedAt: string | null; deletedAt: string | null }>(row: T) =>
    row.archivedAt === null && row.deletedAt === null;
  const categories = (direction: ImportedKind) =>
    context.categories
      .filter((row) => live(row) && row.direction === direction)
      .map(({ id, name, parentId }) => ({ id, name, parentId }));
  return {
    accounts: context.accounts
      .filter((row) => live(row) && row.type !== 'pocket')
      .map(({ id, name }) => ({ id, name })),
    categories: { expense: categories('expense'), income: categories('income') },
  };
}

/**
 * The limits of one CSV import (redesign 3.6, §11.3 and §18). The web server checks `bytes` before it parses the
 * upload; both apps check the rest on the parsed file, before the preview.
 */
export const IMPORT_LIMITS = {
  bytes: 2_000_000,
  rows: 20_000,
  columns: 40,
  cellLength: 1_000,
} as const;

export type ImportLimit = 'bytes' | 'rows' | 'columns' | 'cell';

/** The first limit the file breaks, or null. `rows` counts the data rows: the header is not one. */
export function checkImportLimits(parsed: ParsedCsv, byteLength: number): ImportLimit | null {
  if (byteLength > IMPORT_LIMITS.bytes) return 'bytes';
  if (parsed.rows.length - 1 > IMPORT_LIMITS.rows) return 'rows';
  if (parsed.rows.some((row) => row.length > IMPORT_LIMITS.columns)) return 'columns';
  if (parsed.rows.some((row) => row.some((cell) => cell.length > IMPORT_LIMITS.cellLength))) {
    return 'cell';
  }
  return null;
}
```

In `packages/core/src/io/index.ts`, add `export * from './importValues';` after `export * from './importPlan';`.

- [x] **Step 6: Run the tests and the typecheck**

Run: `rtk proxy pnpm --filter @saldo/core test -- io/`
Expected: PASS. The old `importPlan` tests pass unchanged: they use `toMatchObject` or read single fields.

Run: `rtk proxy pnpm typecheck --force`
Expected: no errors. The phone reads `PlannedTransaction` (`apps/mobile/src/io/importService.ts`) but builds none,
so it compiles. If a phone or web file fails, stop and report: this plan may not change it.

- [x] **Step 7: Commit**

```bash
git commit -m "feat(core): import value matching and limits" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/io
```

---

### Task 8: The undo token of the web server

**Files:**
- Create: `apps/web/src/server/trpc/undoToken.ts`
- Test: `apps/web/src/server/trpc/undoToken.test.ts`

Plans 3.6c (category archive, tag merge and delete, recurrence stop) sign each undo payload with this helper. A
security guard: a unit test is right here (AGENTS.md «Tests», 3).

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { canonicalJson, signUndo, undoIsGenuine } from './undoToken';

const UNDO = {
  tagId: 'tag-1',
  deletedAt: '2026-09-15T18:00:00.000Z',
  transactions: [{ id: 't1' }],
};

describe('undo tokens (redesign 3.6, D4)', () => {
  it('accepts the token that the server issued to this user', () => {
    const token = signUndo('tag-delete', 'user-a', UNDO);
    expect(undoIsGenuine('tag-delete', 'user-a', token)).toBe(true);
  });

  it('refuses the token of another user, or of another kind of undo', () => {
    const token = signUndo('tag-delete', 'user-a', UNDO);
    expect(undoIsGenuine('tag-delete', 'user-b', token)).toBe(false);
    expect(undoIsGenuine('tag-merge', 'user-a', token)).toBe(false);
  });

  it('refuses a token with a changed field or a forged signature', () => {
    const token = signUndo('tag-delete', 'user-a', UNDO);
    expect(
      undoIsGenuine('tag-delete', 'user-a', { ...token, undo: { ...UNDO, tagId: 'tag-2' } }),
    ).toBe(false);
    expect(undoIsGenuine('tag-delete', 'user-a', { ...token, signature: 'x' })).toBe(false);
  });

  it('does not depend on the order of the keys', () => {
    expect(canonicalJson({ b: 1, a: [{ d: 2, c: null }] })).toBe(
      canonicalJson({ a: [{ c: null, d: 2 }], b: 1 }),
    );
    const token = signUndo('tag-delete', 'user-a', UNDO);
    const reordered = {
      transactions: UNDO.transactions,
      deletedAt: UNDO.deletedAt,
      tagId: UNDO.tagId,
    };
    expect(
      undoIsGenuine('tag-delete', 'user-a', { undo: reordered, signature: token.signature }),
    ).toBe(true);
  });
});
```

- [x] **Step 2: Run the test to see it fail**

Run: `rtk proxy pnpm --filter web test -- undoToken`
Expected: FAIL, `Cannot find module './undoToken'`.

- [x] **Step 3: Write the helper**

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../env';

/**
 * The writes of Profile whose «Annulla» sends a payload back (redesign 3.6, D4). One key for each label: a
 * signature of one kind of undo is never valid for another kind.
 */
export type UndoLabel = 'category-archive' | 'tag-merge' | 'tag-delete' | 'recurrence-stop';

/** What a write returns for «Annulla», and what «Annulla» sends back: the payload and the server's signature. */
export interface SignedUndo<T> {
  undo: T;
  signature: string;
}

/**
 * JSON with the keys of every object in sorted order, and without `undefined` fields. The signature must not
 * depend on the order in which a client rebuilds the object.
 */
export function canonicalJson(value: unknown): string {
  if (value === undefined) return 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, field]) => field !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, field]) => `${JSON.stringify(key)}:${canonicalJson(field)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** A key for one label, made from `JWT_SECRET`, as `closeToken.ts` makes its own. */
function signingKey(label: UndoLabel): Buffer {
  return createHmac('sha256', env().secret).update(`saldo/undo/${label}/v1`).digest();
}

function signatureOf(label: UndoLabel, userId: string, undo: unknown): string {
  return createHmac('sha256', signingKey(label))
    .update(canonicalJson([userId, undo]))
    .digest('base64url');
}

/** Signs the payload of an undo for this user. The write returns it to the client as it is. */
export function signUndo<T>(label: UndoLabel, userId: string, undo: T): SignedUndo<T> {
  return { undo, signature: signatureOf(label, userId, undo) };
}

/**
 * True when the server issued this token to this user for this label, and nobody changed a field since. The
 * caller then checks the stored rows with the core `canUndo…` rule: a genuine token can be too late.
 */
export function undoIsGenuine<T>(label: UndoLabel, userId: string, token: SignedUndo<T>): boolean {
  const expected = Buffer.from(signatureOf(label, userId, token.undo));
  const sent = Buffer.from(token.signature);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}
```

- [x] **Step 4: Run the test to see it pass**

Run: `rtk proxy pnpm --filter web test -- undoToken`
Expected: PASS, 4 tests.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(web): signed undo tokens for the profile writes" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/undoToken.ts apps/web/src/server/trpc/undoToken.test.ts
```

---

### Task 9: The spec and the redesign doc

**Files:**
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`
- Modify: `docs/redesign.md`

Write the new text in STE (AGENTS.md «Writing docs»). Do not rewrite old text that this task does not change.

- [x] **Step 1: §5.9 Recurring transactions**

At the end of §5.9, add:

```markdown
**Redesign 3.6 (Profile).** The cadence chips are «Ogni mese», «Ogni 2 mesi», «Ogni settimana», «Ogni anno» and
«Personalizzato…» (`RECURRENCE_PRESETS`). «Modifica ricorrenza» changes the amount, the name, the cadence and the
end (`planRecurrenceFormSave`). «Le modifiche valgono per» has two choices. «Le prossime» splits the series at its
next date: the old series ends today and a new series starts. «Anche quelle già registrate» also writes the new
amount and name on the recorded rows. A new cadence always splits the series (`planRecurrenceRuleChange`). An ended
series is read-only. «Interrompi» has «Annulla» for 10 minutes (`UNDO_WINDOW_MS`): the series gets its old end
back, and the removed rows come back (`canUndoStopRecurrence`).

The web can edit a recurrence. After a web edit, the server creates the missing occurrences up to the horizon with
the fixed ids `${recurrenceId}:${date}` (`pendingOccurrences`). The phone uses the same rule, so the two apps never
create two rows for one date.
```

- [x] **Step 2: §5.10 Tags**

Find the sentence of §5.10 that says that a merge (or a delete) cannot be undone. Replace it with:

```markdown
A merge and a delete have «Annulla» for 10 minutes (`UNDO_WINDOW_MS`). «Annulla» brings the tag back and gives each
row its old tags. It is refused when a row changed since, or when a new tag took the name (`canUndoMergeTags`,
`canUndoDeleteTag`).
```

If §5.10 has no such sentence, add the paragraph at the end of §5.10.

- [x] **Step 3: §5.11 Categories**

At the end of §5.11, add:

```markdown
**Redesign 3.6.** Categorie is one list for each direction. Each main category shows its subcategories under it,
with arrows to change the order. A subcategory takes the icon and the colour of its parent (`categoryLook`). The
form has «Budget (facoltativo)»: one amount for a main expense category; empty means no budget
(`categoryBudgetPlan`). «Archivia» archives the subcategories too. With «Sposta le transazioni in», the category's
own transactions, recurrence templates and budgets move (`planArchiveCategory`). «Archivia» has «Annulla» for 10
minutes (`canUndoArchiveCategory`).
```

- [x] **Step 4: §6 screen table**

In the §6 table, change these rows. Keep the other columns of each row as they are.

- 6.8 Preferenze: say «Lingua is a picker with seven languages and Sistema. The cycle start day is a stepper,
  1–28.»
- 6.13 Tag: say «Rename, merge and delete. Merge and delete have Annulla.»
- 6.19 Categoria: say «Subcategory takes the parent's look. Budget (facoltativo).»
- 6.33 Ricorrenti: say «Summary of an average month, one card for each cadence, Finite.»
- 6.34 Ricorrenza: say «The detail is the edit form: amount, name, cadence, end, scope. Interrompi with Annulla.»

- [x] **Step 5: §11.3 CSV import**

At the end of §11.3, add:

```markdown
**Redesign 3.6.** The web imports a CSV file too, at `/profile/import`. The server plans the import again from the
uploaded file and the mapping. It never trusts a plan from the client. «Valori nel file» lists each account and
category of the file (`importFileValues`). The user can point a value at an existing row or choose «Crea nuovo».
Tags stay automatic. A file is refused above 2 MB, 20 000 data rows, 40 columns or 1 000 characters in a cell
(`IMPORT_LIMITS`, `checkImportLimits`).
```

- [x] **Step 6: §17.1.7, §17.1.8 and §17.1.9**

- §17.1.7 (web Profile): add «Redesign 3.6: Profile is one frame with a grouped menu on the left and the page on the
  right. `/profile` opens on Preferenze. Admin pages keep their `/admin/*` URLs inside the same frame. The web edits
  recurrences and imports CSV files.»
- §17.1.8 (web Admin): find «Registration is saved with «Salva»». Replace it with «The registration mode saves on
  tap.». Add «The SMTP test email goes only to the admin's own address, at most one every 10 seconds for each
  admin. Transport errors show to the admin only.»
- §17.1.9 (not in 0.3): remove recurrence editing and CSV import from the list. Add «The server creates recurrence
  occurrences after a web recurrence edit (§5.9).» where the list said that the server never materialises
  occurrences, if it says so.

- [x] **Step 7: The phone paths of redesign 3.6**

In `docs/redesign.md`, section 3.6, replace `app/(tabs)/profile.tsx` with `apps/mobile/app/profile.tsx`, and
`app/(tabs)/recurrences.tsx` with `apps/mobile/app/recurrences.tsx`. Check with:

Run: `rg -n "\(tabs\)/(profile|recurrences)" docs/redesign.md`
Expected: no output.

- [x] **Step 8: Commit**

```bash
git commit -m "docs: spec amendments of redesign 3.6" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/specs/2026-09-10-saldo-poc-spec.md docs/redesign.md
```

---

### Task 10: Gates

- [x] **Step 1: Lint**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.`

- [x] **Step 2: Typecheck**

Run: `rtk proxy pnpm typecheck --force`
Expected: every task successful, no `error TS`.

- [x] **Step 3: Tests**

Run: `rtk proxy pnpm test --force`
Expected: every package passes. Write the counts of `@saldo/core`, `@saldo/i18n` and `web` in «Report».

- [x] **Step 4: Fill «Report» and «Reused keys», tick the boxes, commit this plan**

```bash
git commit -m "docs(plans): tick redesign 3.6a" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-05-redesign-3-6a-profile-core-strings.md
```

## Report

Fill this in at the end:

- Commits (hash and subject): `18fcbaa5` feat(i18n): strings of the redesign v2 profile; `92eea88d` feat(core): the
  cycle day limit and the profile menu token; `d3196def` feat(core): recurrence presets, form save, rule change and
  stop undo; `3bf122ad` feat(core): the Ricorrenti view; `dc1f6d62` feat(core): category list, look, budget and
  archive with undo; `4bae5b94` feat(core): tag list, merge and delete with undo; `371e7219` feat(core): import value
  matching and limits; `9d82b588` feat(web): signed undo tokens for the profile writes; `b03ec543` docs: spec
  amendments of redesign 3.6; then the commit of this file.
- Test counts (`@saldo/core`, `@saldo/i18n`, `web`): core 573 passed (64 files); i18n 43 passed; web 611 passed and
  3 skipped. Also `@saldo/ui` 34 passed and `mobile` 226 passed. Lint clean (1465 files, no `lint/…` line).
  Typecheck 6 of 6 tasks.
- Keys reused instead of added (see «Reused keys»): `profile.appearanceSection` → `common.appearance`,
  `web.data.csvImport` → `transactions.importCsv`. Task 1 adds 94 keys and changes 7 values.
- The file that makes the `--layout-*` variables, and the change there: `packages/ui/src/css.ts`, no change
  (`Object.entries(layout)` makes `--layout-menu-aside-sm: 232px`).
- Anything that differs from this plan, and why:
  - Plan 3.6b reads `profile.appearanceSection` and `web.data.csvImport`. These keys do not exist (reused keys above).
  - The commit commands of new files fail with a pathspec alone. Run `git add -- <new paths>` first.
  - `pnpm --filter @saldo/core test -- <name>` runs the whole suite. To run one file, use
    `pnpm --filter @saldo/core exec vitest run <path>`.
  - The other five catalogs keep `recurrence.ended` and `recurrence.endedSection`: they already say «ended».
  - §5.10 had no sentence that said that a merge cannot be undone. The paragraph is at the end of §5.10.
  - §17.1.8: the SMTP sentence is a sub-item of «Server settings».
  - The phone keeps `changeRecurrenceRule` unchanged. It does not clash with the core name, so no phone edit was
    necessary. Plan 3.6g replaces it.

## New core exports (for plans 3.6b–3.6g)

| Export | Kind | Signature |
| --- | --- | --- |
| `CYCLE_START_DAY_MAX` | const | `28` |
| `shownCycleStartDay` | fn | `(stored: number) => number` |
| `RECURRENCE_PRESETS` | const | `readonly [{ key: 'monthly' … }, { key: 'bimonthly' … }, { key: 'weekly' … }, { key: 'yearly' … }]` |
| `RecurrencePresetKey` | type | `'monthly' \| 'bimonthly' \| 'weekly' \| 'yearly'` |
| `RecurrenceCadence` | type | `Pick<Recurrence, 'frequency' \| 'interval'>` |
| `recurrencePresetOf` | fn | `(cadence: RecurrenceCadence) => RecurrencePresetKey \| 'custom'` |
| `recurrencePresetCadence` | fn | `(key: RecurrencePresetKey) => RecurrenceCadence` |
| `nextOccurrences` | fn | `(schedule: RecurrenceSchedule, after: LocalDate, count: number) => LocalDate[]` |
| `pendingOccurrences` | fn | `(input: { recurrences; existingIds: ReadonlySet<string>; def: PeriodDef; today }) => NewOccurrence[]` |
| `NewRecurrence` | type | `Omit<Recurrence, 'createdAt' \| 'updatedAt' \| 'deletedAt'>` |
| `RecurrenceChangePlan` | type | `{ changed; updateOccurrenceIds; tombstoneOccurrenceIds; current: { endDate; template; delete }; create: NewRecurrence \| null }` |
| `RecurrenceChangeResult` | type | `{ ok: true; plan } \| { ok: false; reason: 'closedGoal' \| 'ended' \| 'invalid' }` |
| `RecurrenceChangeInput` | type | `{ recurrence; occurrences: { id; date }[]; accounts; today; newId }` |
| `RecurrenceFormScope` | type | `'following' \| 'all'` |
| `planRecurrenceRuleChange` | fn | `(input: RecurrenceChangeInput & { rule: RecurrenceRule }) => RecurrenceChangeResult` |
| `RecurrenceFormValues` | type | `{ amount: MinorUnits; description: string; rule: RecurrenceRule; scope: RecurrenceFormScope }` |
| `planRecurrenceFormSave` | fn | `(input: RecurrenceChangeInput & { values: RecurrenceFormValues }) => RecurrenceChangeResult` |
| `StopRecurrenceUndo` | type | `{ recurrenceId; stoppedAt; deleted; endDateBefore; endDateAfter; tombstonedOccurrenceIds }` |
| `stopRecurrenceUndo` | fn | `(input: { recurrence: Pick<Recurrence, 'id' \| 'endDate'>; plan: StopRecurrencePlan; stoppedAt: string }) => StopRecurrenceUndo` |
| `StopRecurrenceUndoState` | type | `{ recurrence: Pick<Recurrence, 'id' \| 'endDate' \| 'deletedAt'> \| null; occurrences: Pick<Transaction, 'id' \| 'recurrenceId' \| 'deletedAt'>[] }` |
| `canUndoStopRecurrence` | fn | `(undo, state, nowMs: number) => boolean` |
| `RecurrenceListRow`, `RecurrenceGroup`, `RecurrenceSummary`, `RecurrenceListView` | types | see `views/recurrenceList.ts` |
| `recurrenceListView` | fn | `(recurrences: readonly Recurrence[], today: LocalDate) => RecurrenceListView` |
| `CategoryListRow`, `CategoryListView` | types | `{ category; uses; budget: MinorUnits \| null; children }`, `{ expense; income; archivedCount }` |
| `categoryListView` | fn | `(input: { categories; transactions; budgets }) => CategoryListView` |
| `categoryLook` | fn | `(category: Pick<Category, 'parentId' \| 'icon' \| 'colorIndex'>, categories) => Pick<Category, 'icon' \| 'colorIndex'>` |
| `CategoryBudgetPlan` | type | `{ kind: 'none' } \| { kind: 'create'; budget } \| { kind: 'update'; id; amount } \| { kind: 'delete'; id }` |
| `categoryBudgetPlan` | fn | `(input: { categoryId; parentId; direction; name; icon; amount: MinorUnits \| null; budgets; newId }) => CategoryBudgetPlan` |
| `canRestoreCategory` | fn | `(category: Category, categories) => boolean` |
| `BudgetCategoriesEdit`, `ArchiveCategoryPlan`, `ArchiveCategoryResult` | types | see `categoryPlans.ts` |
| `planArchiveCategory` | fn | `(input: { categoryId; moveToId: string \| null; categories; transactions; recurrences; budgets }) => ArchiveCategoryResult` |
| `ArchiveCategoryUndo`, `ArchiveCategoryUndoState` | types | see `categoryPlans.ts` |
| `archiveCategoryUndo` | fn | `(input: { categoryId; moveToId; plan; archivedAt }) => ArchiveCategoryUndo` |
| `canUndoArchiveCategory` | fn | `(undo, state, nowMs: number) => boolean` |
| `tagNameTaken` | fn | `(tags: readonly Tag[], name: string, exceptId: string \| null) => boolean` |
| `TagListRow` | type | `{ tag: Tag; uses: number }` |
| `tagListView` | fn | `(tags, transactions) => TagListRow[]` |
| `RetagEdit`, `RetagPlan`, `RetagResult` | types | `RetagResult = { ok: true; plan } \| { ok: false; reason: 'notFound' \| 'sameTag' }` |
| `planMergeTags` | fn | `(input: { sourceId; targetId; tags; transactions; recurrences }) => RetagResult` |
| `planDeleteTag` | fn | `(input: { tagId; tags; transactions; recurrences }) => RetagResult` |
| `RetagUndoRow`, `MergeTagsUndo`, `DeleteTagUndo`, `RetagUndoState` | types | see `tagPlans.ts` |
| `mergeTagsUndo` | fn | `(input: { sourceId; targetId; plan; mergedAt }) => MergeTagsUndo` |
| `deleteTagUndo` | fn | `(input: { tagId; plan; deletedAt }) => DeleteTagUndo` |
| `canUndoMergeTags`, `canUndoDeleteTag` | fn | `(undo, state: RetagUndoState, nowMs: number) => boolean` |
| `PlannedTransaction` | type (changed) | gains `accountId: string \| null`, `categoryId: string \| null` |
| `ImportMatchTarget`, `ImportValueMatches` | types | `{ kind: 'existing'; id } \| { kind: 'new' }`; `{ accounts: Map; categories: Record<ImportedKind, Map> }` |
| `ImportContext.matches` | field (new, optional) | `ImportValueMatches` |
| `ImportFileValue`, `ImportFileValues` | types | `{ key; name; rows; match: string \| null }` |
| `importFileValues` | fn | `(rows, mapping, context) => ImportFileValues` |
| `ImportMatchCandidates`, `importMatchCandidates` | type, fn | `(context: Pick<ImportContext, 'accounts' \| 'categories'>) => ImportMatchCandidates` |
| `IMPORT_LIMITS` | const | `{ bytes: 2_000_000, rows: 20_000, columns: 40, cellLength: 1_000 }` |
| `ImportLimit`, `checkImportLimits` | type, fn | `(parsed: ParsedCsv, byteLength: number) => ImportLimit \| null` |
| `@saldo/ui` `layout.menuAsideSm` | token | `232` (CSS `--layout-menu-aside-sm`) |
| web `undoToken.ts`: `UndoLabel`, `SignedUndo<T>`, `canonicalJson`, `signUndo`, `undoIsGenuine` | server helper | `signUndo(label, userId, undo) => SignedUndo<T>`; `undoIsGenuine(label, userId, token) => boolean` |

## Reused keys

Fill this in during Task 1: one line for each new key that you did not add, with the existing key that you reused.

- `profile.appearanceSection` («Aspetto», “Appearance”) → `common.appearance` (same text and meaning in all seven catalogs).
  Plan 3.6b (Preferenze card title) must read `common.appearance`.
- `web.data.csvImport` («Importa da CSV», “Import from CSV”) → `transactions.importCsv` (same text and meaning in all seven
  catalogs). Plan 3.6b (the «Importa» row of Dati) must read `transactions.importCsv`.

So Task 1 adds 94 new keys, not 96.

## Keys that stop being read after 3.6

Plan 3.6h deletes these keys when their last reader goes:

- `web.profile.groupAccount`, `web.profile.groupOrganise`, `web.profile.groupConnections`, `web.profile.groupAdmin`
  (replaced by `profile.group*`, A12).
- `recurrenceScope.*`, if 3.6g removes its last reader.
