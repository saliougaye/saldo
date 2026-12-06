# Redesign v2 — 3.6h Profile: cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Delete what redesign v2 feature 3.6 replaced: `readPage`, `PanelSwitch` and its parts, `sharedProps`,
`actionApplied`, `refreshAfterWrite`, the unused Server Actions, the old Profile layout pieces, the core exports
and the i18n keys that nothing reads. Update `docs/redesign.md` §1.6 and tick 3.6. Run every gate, the full
Playwright suite and the site build.

**Architecture:** No new code. Each deletion follows one rule: a file or an export goes only when a search finds
no reader. The frame of Profile (`src/ui/profile/ProfileFrame.tsx`, 3.6b) loses its `PANEL_SLOT` element and its
`:has(> [data-panel-switch])` rule, because no page uses `PanelSwitch` after 3.6c and 3.6d.

**Tech Stack:** pnpm, Biome, TypeScript, Vitest, Playwright, Astro (`apps/site`).

**Branch:** `redesign/3-6-profile` (already checked out). Do not push.

**Order:** This plan is last. Plans 3.6a–3.6g must be done and committed. Each one has a «Report» section: read
them first (Task 1).

## Rules for this plan

- **Allowed paths.** You may delete or change files in `apps/web/app/**`, `apps/web/src/**`, `apps/mobile/src/**`
  (dead exports only), `packages/core/src/**` (dead exports only), `packages/i18n/src/locales/*.ts` (unread keys
  only), `docs/redesign.md`, and this plan file. Do not change behaviour. If a deletion needs a change of
  behaviour, stop and report.
- **Never delete** `NavPending` (the shell uses it, D21), `src/ui/Panel.tsx` (the new transaction dialog uses it),
  `src/ui/form/AppearancePicker.tsx` (the 3.5 forms use it), `src/server/page/frame.ts` (`readFrame`).
- **Commits.** Commit with a pathspec only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
  <noreply@anthropic.com>" -- <paths>`. To commit a deletion, `git rm <path>` first. Do not use `git add -A`,
  `git commit -a`, `git stash`, `git reset`, `git checkout`, `git restore`. Do not push.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run the gates unfiltered with
  `rtk proxy`. If you do not have `rtk`, drop the prefix.
- **Searches.** Use `grep -rn` or `rg` with the folders `apps` and `packages`, and leave out `node_modules`, `.next`,
  `dist` and `.astro`. A hit in a comment counts: change the comment so it does not name a thing that is gone.

## Decisions

The planner took these decisions on 2026-12-05. **The user has not confirmed them**, except D1 and D16.

- **D1** Web CSV import and web recurrence editing are in scope. Spec §17.1.7 and §17.1.9 are amended (3.6a).
  Confirmed by the user on 2026-12-06.
- **D2** The server creates future occurrences after a web recurrence edit, with the fixed ids.
- **D3** Edit scopes: «Le prossime» and «Anche quelle già registrate».
- **D4** «Annulla» after archive with move, tag merge, tag delete and «Interrompi» is a full revert, signed on the
  web.
- **D5** A subcategory takes the look of its parent.
- **D6** Category budget: one optional amount.
- **D7** The phone leaves out Passkey, Connettori and Admin.
- **D8** Language is a picker.
- **D9** Cycle start day: the stepper, 1–28.
- **D10** Tags: names as typed, counts over all dates.
- **D11** Invite expiry: 1, 7, 30, 90 days.
- **D12** The registration mode saves on tap.
- **D13** Admin URLs stay `/admin/*` in the Profile frame.
- **D14** The phone recurrence detail becomes the edit sheet.
- **D15** CSV import matches categories and accounts.
- **D16** Web `/profile` opens on Preferenze. Confirmed by the user on 2026-12-06.
- **D17** SMTP test email: own address only, rate limited.
- **D18** Invite mint response is never cached.
- **D19** Web CSV import plans again on the server, with a size limit.
- **D20** `docs/redesign.md` 3.6 phone paths are fixed (3.6a).
- **D21** After 3.6, remove `readPage`, `PanelSwitch`, `sharedProps`, `actionApplied`, `refreshAfterWrite` and the
  unused Server Actions. `NavPending` stays. §1.6 says so.

## Decisions made while writing this plan

- **H1** A key is deleted from the seven catalogs only when no file outside `packages/i18n/src/locales` reads it,
  literally or through a template (`t(\`period.kind_${…}\`)`). A key that a template could read stays, unless you
  read the code and see that the template cannot make it. Write each such case in «Report».
- **H2** A core export is deleted only when nothing in `apps/` and `packages/` imports it, its own test excepted.
  The test goes with it.
- **H3** `docs/redesign.md` §1.6 ends with: «Moved: Home (3.1), Transactions (3.2), Statistics (3.3), Accounts (3.4),
  Budgets (3.5), Profile and Admin (3.6).» and a sentence that `NavPending` stays as the shell's pending state.

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/server/page/context.ts`, `context.test.ts` | Modify: remove `readPage` and its test case. |
| `apps/web/src/ui/{PanelSwitch.tsx,PanelSwitch.module.css,PanelNav.tsx,panelSlot.ts,usePanelController.ts,panelUrl.ts,panelUrl.test.ts,panelView.ts,panelView.test.ts}` | Delete, if no reader. |
| `apps/web/app/(app)/profile/panelSlot.ts` | Delete. |
| `apps/web/src/ui/{sharedProps.tsx,actionApplied.ts,FormFoot.tsx,FormFoot.module.css,AppearancePicker.tsx,AppearancePicker.module.css,SubnavLayout.tsx,SubnavLayout.module.css,SettingsSection.tsx,SettingsSection.module.css,SummaryRow.tsx,SummaryRow.module.css}` | Delete, if no reader. |
| `apps/web/src/server/page/refreshAfterWrite.ts` | Delete. |
| `apps/web/app/**/actions.ts` | Delete each one that nothing imports. |
| `apps/web/src/ui/profile/{ProfileFrame.tsx,profile.module.css}` | Modify: remove the panel slot and its rules. |
| Comments that name a deleted thing | Modify. |
| `packages/core/src/**`, `apps/mobile/src/**` | Delete dead exports from the 3.6 reports. |
| `packages/i18n/src/locales/*.ts` | Delete unread keys. |
| `docs/redesign.md` | Modify: §1.6 and the 3.6 ticks. |

---

### Task 1: Read the reports

- [x] **Step 1: Collect what the plans left**

Read the «Report» section of each plan:

```bash
for plan in docs/superpowers/plans/2026-12-05-redesign-3-6{a,b,c,d,e,f,g}-*.md; do
  echo "== $plan"
  sed -n '/^## Report/,$p' "$plan"
done
```

Write here, in «Report» of this plan, the list of:

- files that still read `readPage`, `PanelSwitch`, `sharedProps`, `actionApplied`, `refreshAfterWrite`;
- Server Actions that the reports name as unused;
- dead exports that the reports name (core, web, phone);
- keys that the reports name as no longer read.

If a report is empty or a plan is not done (boxes not ticked), stop and report: this plan runs last.

---

### Task 2: `readPage`

**Files:**
- Modify: `apps/web/src/server/page/context.ts`, `apps/web/src/server/page/context.test.ts`
- Modify: the comments that name `readPage`

- [x] **Step 1: Find the readers**

Run: `grep -rn "readPage" apps/web/app apps/web/src`
Expected: the definition in `context.ts`, its test, and comments only. If a page still calls it, stop and report:
the plan that owns that page did not finish.

- [x] **Step 2: Remove it**

In `context.ts`, delete the `readPage` function and every import that only it used. Keep `pageState`,
`narrowParams` and the other exports that `frame.ts` and the pages read (search each one before you delete it).
In `context.test.ts`, delete the cases that call `readPage`. If the file has no case left, `git rm` it.

- [x] **Step 3: Fix the comments**

These files name `readPage` in a comment today: `app/(auth)/oauth/consent/page.tsx`, `app/onboarding/page.tsx`,
`src/server/page/adminContext.ts`, `src/server/page/frame.ts`. Change each sentence so it says what happens now
(`readFrame` sends an account without settings to `/onboarding`). Do not change code there.

Run: `grep -rn "readPage" apps/web`
Expected: no output.

- [x] **Step 4: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter web test -- page/`
Expected: no errors; PASS.

```bash
git commit -m "refactor(web): remove readPage" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/page "apps/web/app/(auth)/oauth/consent/page.tsx" apps/web/app/onboarding/page.tsx
```

---

### Task 3: `PanelSwitch` and the old Profile pieces

**Files:**
- Delete: see «File structure»
- Modify: `apps/web/src/ui/profile/ProfileFrame.tsx`, `apps/web/src/ui/profile/profile.module.css`

- [x] **Step 1: Check each file**

For each name below, run `grep -rln "<name>" apps/web/app apps/web/src` and read the hits:

`PanelSwitch`, `PanelNav`, `PANEL_SLOT`, `panelSlot`, `usePanelController`, `panelUrl`, `panelView`,
`sharedProps`, `actionApplied`, `refreshAfterWrite`, `FormFoot`, `SubnavLayout`, `SettingsSection`, `SettingsBox`,
`SummaryRow`, `ui/AppearancePicker` (the old one in `src/ui/`, not `src/ui/form/`).

A file can go when its only hits are its own file, its own CSS module, its own test, and comments. Write the
result of each name in «Report».

- [x] **Step 2: Remove the panel slot from the frame**

In `ProfileFrame.tsx`, delete the `<div id={PANEL_SLOT} …/>` element, its comment and the `PANEL_SLOT` import. In
`profile.module.css`, delete the `.page:has(> [data-panel-switch])` rule and the `.slot` rule, with their comments.

- [x] **Step 3: Delete the files**

Run `git rm` on each file of «File structure» that Step 1 cleared. Also `git rm "apps/web/app/(app)/profile/panelSlot.ts"`
and `apps/web/src/server/page/refreshAfterWrite.ts`. Then fix the comments that Step 1 found (for example
`src/features/budgets/budgetRow.tsx` and `src/server/auth/admin.ts` name `PanelSwitch`).

If a file in `src/features/` exists only for an old panel (for example `src/features/categories/archiveView.ts`,
`formView.ts`, `src/features/profile/profileRows.ts`), and Step 1 shows no reader, delete it with its test.

- [x] **Step 4: Typecheck, lint, test and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.`

Run: `rtk proxy pnpm --filter web test`
Expected: PASS.

```bash
git commit -m "refactor(web): remove PanelSwitch and the old Profile pieces" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <every path you removed or changed>
```

---

### Task 4: Unused Server Actions

- [x] **Step 1: List them**

Run: `grep -rln "^'use server'" apps/web/app apps/web/src`

For each file, list its exported functions. For each function, run
`grep -rn "<functionName>" apps/web --include='*.ts' --include='*.tsx' | grep -v "<the file itself>"`.

- [x] **Step 2: Delete the unused ones**

Delete a function that has no reader. Delete the file when no function is left. Keep the actions that other
features still use (for example the onboarding, the setup or the sign-in flows): this plan removes only what 3.6
replaced. Write each deleted action in «Report».

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

```bash
git commit -m "refactor(web): remove the Server Actions that tRPC replaced" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <every path you removed or changed>
```

---

### Task 5: Dead exports

- [x] **Step 1: Check each export that the reports name**

For each export of Task 1 (core, web, phone), run
`grep -rnw "<exportName>" apps packages --include='*.ts' --include='*.tsx' --exclude-dir=node_modules --exclude-dir=.next`.

At least check these, which 3.6 can leave without a reader:

- phone: `changeRecurrenceRule` and the materialiser helpers of `apps/mobile/src/db/recurrenceService.ts` that
  3.6g replaced with `planRecurrenceRuleChange` and `pendingOccurrences`; `reorderCategories` and `categoryUsage`
  of `apps/mobile/src/db/adminService.ts`;
- core: `occurrencesPerMonth` and `recurringMonthlyTotals` (now inside `recurrenceListView`: keep them if an app
  still reads them), the `recurrenceScope` helpers if 3.6g stopped using them;
- web: `src/features/categories/categoriesView.ts`, `src/features/tags/tagsView.ts`, `src/i18n/categoryMessages.ts`,
  `src/i18n/tagMessages.ts`, if 3.6c replaced them.

- [x] **Step 2: Delete them**

Delete an export with no reader, and its test cases (H2). Delete the file when nothing is left. Write each one in
«Report».

- [x] **Step 3: Typecheck, test and commit**

Run: `rtk proxy pnpm typecheck --force` and `rtk proxy pnpm test --force`
Expected: no errors; every package passes.

```bash
git commit -m "refactor: remove the exports that redesign 3.6 left without a reader" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <every path you removed or changed>
```

---

### Task 6: Unread i18n keys

**Files:**
- Modify: `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts`

- [x] **Step 1: List every key**

Write this script in your scratch folder (not in the repository), for example `$TMPDIR/i18n-keys.mts` (`.mts`: the script uses a top-level `await`). Put the
absolute path of the repository in `ROOT`:

```ts
const ROOT = '/absolute/path/to/saldo';
const { it } = await import(`${ROOT}/packages/i18n/src/locales/it.ts`);

function leaves(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) =>
    typeof child === 'object' && child !== null ? leaves(child, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}

for (const key of leaves(it)) console.log(key);
```

Run: `packages/i18n/node_modules/.bin/tsx "$TMPDIR/i18n-keys.mts" > "$TMPDIR/keys.txt" && wc -l "$TMPDIR/keys.txt"`
Expected: one line for each key of `it.ts`.

- [x] **Step 2: Find the keys that nothing reads**

```bash
cd /absolute/path/to/saldo
search() {
  grep -rqF \
    --include='*.ts' --include='*.tsx' --include='*.astro' --include='*.mjs' \
    --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=dist --exclude-dir=.astro --exclude-dir=locales \
    -e "$1" apps packages
}
: > "$TMPDIR/unread.txt"; : > "$TMPDIR/dynamic.txt"
while read -r key; do
  # A plural is read by its base: plural(t, locale, 'tags.uses', n).
  base="$key"
  for suffix in _zero _one _two _few _many _other; do base="${base%"$suffix"}"; done
  search "$base" && continue
  # A template can make it: `period.kind_${value}` or `profile.${theme}`.
  under="${base%_*}_"; dot="${base%.*}."
  if [ "$under" != "${base}_" ] && search "$under\${"; then echo "$key" >> "$TMPDIR/dynamic.txt"; continue; fi
  if search "$dot\${"; then echo "$key" >> "$TMPDIR/dynamic.txt"; continue; fi
  echo "$key" >> "$TMPDIR/unread.txt"
done < "$TMPDIR/keys.txt"
wc -l "$TMPDIR/unread.txt" "$TMPDIR/dynamic.txt"
```

`apps` holds the site (`apps/site`): its phone screens read app keys through `appText`, so they count.

- [x] **Step 3: Check the lists by hand**

For each key of `unread.txt`, search its last segment too (`grep -rn "<lastSegment>" apps packages …`). Some code
reads a key through a namespace object (`messages.web.profile.backLabel`, `catalog.tags.title`): such a key is read.
For each key of `dynamic.txt`, read the template and decide (H1).

Make sure that these keys are in `unread.txt` or explained: `web.profile.groupAccount`,
`web.profile.groupOrganise`, `web.profile.groupConnections`, `web.profile.groupAdmin`, and every key that the 3.6
reports list.

- [x] **Step 4: Delete them in the seven catalogs**

Delete each key that Step 3 confirmed from `it.ts`, `en.ts`, `fr.ts`, `de.ts`, `es.ts`, `pt.ts` and `sv.ts`. Delete
an object that becomes empty. Write the count and the list in «Report».

- [x] **Step 5: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test` and `rtk proxy pnpm typecheck --force`
Expected: PASS (the parity test); no errors. A typecheck error means a key is still read through `Messages`: put it
back in the seven catalogs.

```bash
git commit -m "chore(i18n): remove the keys that redesign 3.6 left unread" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/i18n/src/locales
```

---

### Task 7: `docs/redesign.md`

- [x] **Step 1: §1.6**

In `docs/redesign.md` §1.6, find the line that starts with «Moved:». Replace it with:

```markdown
Moved: Home (3.1), Transactions (3.2), Statistics (3.3), Accounts (3.4), Budgets (3.5), Profile and Admin (3.6).
`readPage`, `PanelSwitch`, `sharedProps`, `actionApplied`, `refreshAfterWrite` and the Server Actions that tRPC
replaced are gone. `NavPending` stays: the shell uses it as its pending state while a page loads.
```

Write the text in STE (AGENTS.md «Writing docs»).

- [x] **Step 2: Tick 3.6**

In §3.6, tick each checkbox whose work the plans 3.6a–3.6g did. Leave a box open when a report says the work is not
done, and write why in «Report».

- [x] **Step 3: Commit**

```bash
git commit -m "docs: redesign 3.6 done" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/redesign.md
```

---

### Task 8: Gates

- [x] **Step 1: Lint**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.`

- [x] **Step 2: Typecheck**

Run: `rtk proxy pnpm typecheck --force`
Expected: no `error TS`.

- [x] **Step 3: Unit and integration tests**

Run: `rtk proxy pnpm test --force`
Expected: every package passes. Write the counts in «Report».

- [x] **Step 4: The full Playwright suite**

Run: `rtk proxy pnpm --filter web e2e`
Expected: every spec passes. Read the list: a skipped or flaky test is not a pass. If a test fails, run it again
alone (`rtk proxy pnpm --filter web e2e <file>`). If it fails again, stop and report the spec and the error.

- [x] **Step 5: The site build**

Run: `fnm exec --using=22.23.3 rtk proxy pnpm --filter site build`
Expected: the build ends without an error. The build fails when a catalog lacks a key that the site reads: if it
fails on a key, put the key back (Task 6).

- [x] **Step 6: Tick the boxes, fill «Report», commit this plan**

```bash
git commit -m "docs(plans): tick redesign 3.6h" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-05-redesign-3-6h-profile-cleanup.md
```

## Report

Filled on 2026-12-06 by the executor.

- Commits (hash and subject): `3dbbdc75` refactor(web): remove readPage; `e8579e9e` refactor(web): remove
  PanelSwitch and the old Profile pieces; `3c2a2022` fix(web): prefetch the Ricorrenti and import links again;
  `b32c21cd` refactor: remove the exports that redesign 3.6 left without a reader; `d643a543` chore(i18n): remove
  the keys that redesign 3.6 left unread; `7912d17f` docs: redesign 3.6 done; then the commit of this file.
- What the 3.6 reports left (Task 1): every plan 3.6a–3.6g and 3.6i is ticked, except the screen and Maestro steps
  that need a device. Readers of `readPage`: comments only, and `context.test.ts`. Readers of `PanelSwitch`,
  `sharedProps`, `actionApplied`, `refreshAfterWrite`: the helpers themselves and comments. Server Actions named as
  left: `(auth)/oauth/consent`, `onboarding`, `setup`. Dead exports named: `profileRows.ts`, `CONNECTOR_PARAM` and
  `href` of `connectorsView.ts`, `panelSlot.ts`, `SummaryRow`, `SettingsSection`, `settingsRows`, `SETTINGS_PATH`,
  `SettingsRowView`, `LOCKED_SUBTITLE`, `MintActionResult`, `useCategoryUsage`, `planRecurrenceRuleChange`. 3.6e
  names `knownFingerprints` as a candidate to move into core. Keys: the lists of 3.6a, b, c, d, f and g. 3.6i lists
  none (it dropped `categories.archiveMoveBody` itself).
- Files deleted, and the search that cleared each one (Tasks 2–4). Each search: `grep -rn` over `apps` and
  `packages`, without `node_modules`, `.next`, `dist`, `.astro`.
  - `readPage` and `PageContext` (`context.ts`): no reader. The onboarding redirect test moves to a new
    `frame.test.ts` against `readFrame`, which does the redirect now.
  - `src/ui/PanelSwitch.tsx`, `PanelSwitch.module.css`, `usePanelController.ts`, `panelUrl.ts` and its test,
    `panelView.ts` and its test, `panelSlot.ts`, `app/(app)/profile/panelSlot.ts`: read only by each other.
  - `src/ui/SubnavLayout.tsx` and `.module.css`: read only by `PanelSwitch`.
  - `src/ui/SummaryRow.tsx`, `FormFoot.tsx`, `AppearancePicker.tsx` (the old one), their CSS modules,
    `sharedProps.tsx`, `actionApplied.ts`, `src/server/page/refreshAfterWrite.ts`: no reader.
  - `src/ui/PanelNav.tsx`: `Card`, `ListRow` and `budgetRow` read `PanelLink` only when a caller passes `selectId`,
    and no caller does. `PanelNavContext` had no provider after `PanelSwitch`. `selectId` goes from the three, and
    `Card.module.css` loses `.selected`. `isPlainClick` moves to `src/ui/isPlainClick.ts` (`Panel`,
    `NewTransactionLink`).
  - `src/features/categories/formView.ts`, `src/features/tags/tagsView.ts`: read only by two cases of
    `web-versions.test.ts`, which go. The tRPC router tests send `updatedAt` back for categories and tags.
  - `src/features/profile/profileRows.ts`: no reader.
  - `connectorsView.ts`: `CONNECTORS_PATH`, `CONNECTOR_PARAM`, `href` and `LAST_USED_KEYS.fact` had no reader.
  - `ProfileFrame.tsx` loses the `PANEL_SLOT` element; `profile.module.css` loses the `:has(> [data-panel-switch])`
    rule and the `.slot` rules.
  - Kept: `SettingsSection` (`profile/budgets/BudgetsView.tsx` reads it), `NavPending`, `src/ui/Panel.tsx`,
    `src/ui/form/AppearancePicker.tsx`, `frame.ts`, `adminContext.ts` (the consent page reads it),
    `categoryMessages.ts` and `tagMessages.ts` (the 3.6c pages read them).
  - `prefetch={false}` of Ricorrenti (menu) and of the Dati link: 3.6b set it because `/profile/recurrences` and
    `/profile/import` answered 404. 3.6c and 3.6e made both pages, so the field `prefetch` of `ProfileMenuItem`
    goes too. The full Playwright suite passes without it.
- Server Actions deleted (Task 4): none. The three files left (`setup`, `onboarding`, `(auth)/oauth/consent`) are
  read by their flows, which 3.7 owns. Task 4 has no commit.
- Exports deleted (Task 5): web `settingsRows`, `SETTINGS_PATH`, `SettingsRowView`, `LOCKED_SUBTITLE`
  (`settingsView.ts`), `MintActionResult`, `isAdminUser`, `themeOptions`; phone `useCategoryUsage`; core
  `planRecurrenceRuleChange` and `categoryMissingForSave`; `@saldo/i18n` `periodSummary` (`periodText.ts`). The four
  tests of `planRecurrenceRuleChange` stay: they call `planRecurrenceFormSave` with the rule alone (same amount and
  name), which takes the same path. Kept, because core reads them: `materializeOccurrences`,
  `recurrenceHorizonEnd`, `occurrencesPerMonth`, `recurringMonthlyTotals`. The phone has no `changeRecurrenceRule`,
  `reorderCategories` or `categoryUsage` any more, and `recurrenceScope` stays read (`RecurrenceScopeSheet.tsx`).
- Keys deleted (count and list), and the template cases of H1 (Task 6): 62 keys in each of the seven catalogs.
  - `admin.headCount_{one,other}`, `admin.accounts.{status,statusActive,statusRevoked,statusRevokedReason}`,
    `admin.invites.{empty,created,createdBy,createdByCli,expires,usedBy,usedByUnknown,revokedAt,code,codeGone,lostHint}`,
    `admin.settings.{title,trailing,lockedSubtitle}`, `admin.settings.name.subtitle`;
  - `recurrence.{cadenceHint,firstOccurrence,occurrences,occurrencesTotal,ruleChanged,endChanged}`,
    `csvImport.preset_{saldo,generic}`;
  - `categories.{lead,archivedSection,parent,monthlyBudget,archiveBody_one,archiveBody_other,subtitle,emptyNote}`,
    `tags.add`, `settings.{budgets,categories,manageTags,cycleValue}`, `profile.cycleDay`, `timeZone.phoneIsIn`;
  - `web.profile.{groupAccount,groupOrganise,groupConnections,groupAdmin}`,
    `web.passkeys.{providerLabel,addedLabel,synced,notSynced}`,
    `web.connectors.{factScopes,factReturnsTo,factAuthorized,factLastUsed,factCalls,lastUsedToday,lastUsedYesterday,lastUsedNever,panelNote,revoke}`.
  - `admin.accounts.status*`: `accountFacts` built a «Stato» fact that `admin.accounts.detail` never sent (M11).
    The fact goes, then the keys. `settings.cycleValue` and `web.connectors.lastUsed*` lost their last reader in
    this plan (`periodSummary`, `LAST_USED_KEYS.fact`).
  - H1: `profile.cycleDay` matches the template `profile.${value}`, but each such template takes a theme
    (`system`, `light`, `dark`), so it cannot make `cycleDay`. `csvImport.preset_saldo` and `preset_generic` match
    `csvImport.${…}`, but no template has `preset_${`. A prefix check also flagged `admin.invites.expires`
    (`expiresOn` stays), `web.passkeys.synced` (`syncedLabel` stays) and `web.connectors.revoke` (`revokeTitle` and
    the others stay).
  - Unread keys kept, because no 3.6 report names them and nothing read them before 3.6a either (out of scope):
    81 keys: `admin.invites.emptyBody`, `categories.subcategories` and others, such as `common.approx`,
    `placeholders.*`, `guide.*.{title,summary,body}`, `mail.*.{subject,intro,expires}`, `web.budgets.error_*`,
    `web.categories.error_*`, `web.tags.error_*`. Some of them are read through a template that the search does
    not see (`guide`, `mail`). A later clean-up can check them one by one.
- 3.6 boxes left open, and why (Task 7): only **Tests**: Playwright passes, but no executor ran the Maestro flows
  (`settings.yaml`, `categories.yaml`, `tags.yaml`, `edit-recurring-following.yaml`). Every phone path that §3.6
  names exists. §1.6 stays open: the 3.7 pages still use Server Actions.
- Test counts, Playwright result, site build result (Task 8): `pnpm lint`: 1497 files, no `lint/…` line, no «Some
  errors were emitted». `pnpm typecheck --force`: 6 of 6, 0 cached, no `error TS`. `pnpm test --force`: 8 of 8, 0
  cached; core 585, ui 34, i18n 43, mobile 261 (39 suites), web 729 passed and 3 skipped (135 files, 1 skipped).
  Playwright, full suite: 113 passed, 0 failed, 0 flaky, 1 skipped (`admin.spec.ts:617`, a setting that the
  environment locks, as in 3.6i). The server logs one `admin.accounts.list` query failure, as in 3.6d and 3.6i;
  its test passes. Site build (`fnm exec --using=22.23.3`): 10 pages, «Complete!», the same three content warnings
  as 3.6i.
- Anything that differs from this plan, and why:
  - Task 2: the `readPage` test case becomes a `readFrame` test in `frame.test.ts`, so the onboarding redirect keeps
    a test.
  - Task 3: `PanelNav.tsx` goes (see above), with a new `isPlainClick.ts`. `SettingsSection` stays.
  - Task 3 Step 4 and Task 8 Step 4: `pnpm --filter web test --force` fails (`vitest run` refuses `--force`), and
    `e2e -- <file>` runs the whole suite. The plan text now gives the commands that work.
  - Task 5: the spec (§5.9, `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` line 564) still names
    `planRecurrenceRuleChange`. The spec is outside the allowed paths, so it is not changed.
  - Not done: `knownFingerprints` stays in `apps/web/src/server/write/import.ts` (3.6e asks to move it into core:
    that is a move, not a deletion). `Card` (`CardGrid`, `CardHead`, `CardLabel`, `CardNote`, `CardSentence`,
    `CardAction`) and `Band` (`BandFigures`, `BandFigure`) have exports without a reader, but they lost their readers
    before 3.6. `AccountDetail.revokedReason` has no reader after the «Stato» fact goes; the query still selects it.
