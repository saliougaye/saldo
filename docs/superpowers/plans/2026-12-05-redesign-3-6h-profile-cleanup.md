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
  sed -n '/^## Report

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
