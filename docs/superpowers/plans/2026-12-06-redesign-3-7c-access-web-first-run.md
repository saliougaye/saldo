# Redesign v2 — 3.7c Access: web first run and `/setup` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the web first run (`/onboarding`) and the first-run wizard (`/setup`) the redesign v2 look and flow
(`docs/redesign.md` 3.7, decisions E6–E15, E18, E19): the core step list with the chooser, the period, the cycle
day, four account tiles, the balance, the categories, «Tutto pronto» and a live Home preview, the import path in
one transaction, and both writes on tRPC.

**Architecture:** `/onboarding` becomes one client island, `FirstRunFlow`, in the 3.7b frame `AuthSplit`. Its steps
come from core (`firstRunSteps` with platform `'web'`), its right column is the Home preview from `firstRunSummary`,
and it writes through two `userProcedure` mutations: `onboarding.importPreview` and `onboarding.finish`. The finish
writes settings, the seed and the account, or settings, the hidden seed and the import, in one
`writeInTransaction`. `/setup` keeps its four steps in `AuthSplit` with `AuthArt`. Its server step moves to
`setup.saveServer`, the first procedure without a session, behind a rate limit and the `setupNeeded` guard.
`completeRegistration` removes the second «first account» of a race, so exactly one person becomes the admin.

**Tech Stack:** Next 16 App Router, React 19, tRPC 11 with TanStack Query 5, zod 4, CSS modules with `@saldo/ui`
tokens, Vitest with PGlite, Playwright with the Chromium virtual authenticator.

**Branch:** `redesign/3-7-access` (already checked out). Do not push.

**Order:** Plan 3.7a (core, strings, spec) is done (`0665e734`). Plan 3.7b (web sign in, recover, register, the
frame `AuthSplit`) must be done before Task 8 of this plan: Task 8 and Task 9 import its files. Tasks 1–7 do not need
3.7b. Plan 3.7d (phone first run) runs at the same time in the same checkout and touches `apps/mobile/**` only.
Plan 3.7e (cleanup and docs) is last.

**Source:** the POC spec §6.29, §17.1.3, §17.1.4 and §17.1.7 (amended by 3.7a), `docs/redesign.md` 3.7, the 3.7a
plan («Interfaces for plans 3.7b–3.7e») and the 3.7b plan («Interfaces for plan 3.7c»). The mockup
`docs/design/redesign-v2/accesso.html` (sources in `.src-accesso/accesso.js` and `css.css`) is gitignored. This
plan carries every value that the code needs.

## Rules for this plan

- **Allowed paths.** Change only these paths. Other agents work in the same checkout.
  - Create: `apps/web/src/i18n/onboardingMessages.ts`; `apps/web/src/server/setup/rateLimit.ts`;
    `apps/web/src/server/trpc/routers/{onboarding.ts,onboarding.test.ts,setup.ts,setup.test.ts}`;
    `apps/web/app/onboarding/{FirstRunFlow.tsx,FirstRunSteps.tsx,FirstRunImport.tsx,FirstRunPreview.tsx,firstRun.module.css}`;
    `apps/web/e2e/first-run.spec.ts`.
  - Modify: `apps/web/src/server/write/{onboarding.ts,onboarding.test.ts,import.ts}`;
    `apps/web/src/server/trpc/{init.ts,router.ts}`; `apps/web/src/server/auth/{registration.ts,registration.test.ts}`;
    `apps/web/src/i18n/authMessages.ts` (add the `setup` group and `common.start` only);
    `apps/web/src/ui/form/ChoiceTiles.tsx`;
    `apps/web/app/(app)/profile/import/{ColumnsStep.tsx,PreviewStep.tsx,ImportView.tsx}`;
    `apps/web/app/onboarding/{page.tsx,layout.tsx}`; `apps/web/app/setup/{page.tsx,layout.tsx,SetupFlow.tsx,setup.module.css}`;
    `apps/web/e2e/{support/onboarding.ts,01-setup.spec.ts,home-stats.spec.ts}`; this plan file.
  - Delete: `apps/web/app/onboarding/{OnboardingFlow.tsx,onboarding.module.css,actions.ts}`;
    `apps/web/app/setup/actions.ts`.
  - Read only: `apps/web/src/ui/auth/**` (3.7b), `apps/web/app/(auth)/**`, `apps/web/e2e/support/{members.ts,auth.ts}`,
    `apps/web/e2e/02-first-invite.spec.ts`, `packages/**`, `apps/mobile/**`.
- **No overlap with 3.7b.** 3.7b owns `/login`, `/recover`, `/register`, `/auth/mobile`, `src/ui/auth/**`,
  `authMessages` (3.7c adds one group, as 3.7b allows), `e2e/support/{auth.ts,members.ts}` and `e2e/auth.spec.ts`.
- **Commits.** Conventional Commits. Commit only your paths, with the path list after `--`. End each message with
  `-m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`. If `index.lock` blocks you, wait and retry. Do not
  use stash, reset, checkout or restore. Do not push.
- **Strings.** Every key this plan reads exists after 3.7a. Do not add or delete a key. A client island reads only
  its group: `onboardingMessages` for the first run, `authMessages` for `/setup`.
- **Client imports.** A client component imports `@saldo/i18n/format` and `@saldo/i18n/translate`, never the root
  `@saldo/i18n` (`src/ui/clientImports.test.ts`). It imports a server module only with `import type`.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **One test file.** Run `rtk proxy pnpm --filter web exec vitest run <path>`. Do not pass a file after `--` to
  `pnpm --filter web test`: that runs the whole suite.
- **Playwright.** Run `pnpm --filter web e2e <spec>`, without `--`. Before each run, run `pgrep -fl "playwright test"`.
  If another run is active, wait, or set `E2E_PORT` and `E2E_DB_PORT` to free ports.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run them unfiltered with
  `rtk proxy`. If you do not have `rtk`, drop the `rtk proxy` prefix.

## Decisions

Decided by the user (do not ask again):

- 2026-12-06: web CSV import and web recurrence editing are in scope; web `/profile` opens on Preferenze.
- 2026-12-06: «Annulla» window is 60 s; archived accounts are out of net worth; account «Entrate»/«Uscite» exclude
  transfers.

The planner took these decisions on 2026-12-06 (3.7a plan). **The user has not confirmed them yet.**

- **E6 Split layout.** One shared `AuthSplit` for login, recover, register, setup and first run. Below 900 px one
  column; the first-run preview goes above the form or hides.
- **E7 First-run steps.** How to start (fresh / import / restore) → period → cycle day (pay cycle only) → first
  account → balance → categories → done → Home with «Per iniziare».
- **E8 Default period = `month`.**
- **E9 Cycle days 1–28.** The server schema stops accepting 29–31 (this plan).
- **E10 Four account tiles.** Checking, debit card, cash, savings. The name follows the type until the user types one.
- **E11 Categories.** The 12 tiles of §4.2, all selected.
- **E12 Restore on the web.** The row shows one sentence: the restore happens in the phone app.
- **E13 Web import in the first run.** Period → currency → file → columns and preview → balances → done, written in
  one transaction by the finish procedure (this plan).
- **E14 `/setup`.** Restyle it in `AuthSplit`. Keep its four steps and strings. Move the server step to a tRPC
  procedure without a session, with the `setupNeeded` guard inside. Close the race of two first admins (this plan).
- **E15 Off Server Actions.** Onboarding finish → tRPC (this plan). Consent → tRPC in 3.7e.
- **E18 Error states.** Each error is an inline message on its step, with the focus on the message.
- **E19 Test helpers.** Change the helpers in the plan that changes the screens, and run the full suite.

From 3.7a, used here: A3 (the default names `accounts.namePlaceholder.<type>`), A4 (tile labels `accountTypes.*`),
A5 (the preview figure is a faint 0 under «Rimasto da spendere», with `home.dayOf`), A6 (the account takes the
colour of its type), A7 (`onboarding.doneImportBody_*`), A11 (`onboardingMessages`).

From 3.7b, used here: B1 (`AuthSplit` has no state; a client island can draw it), B2 (`asideNarrow="above"` for the
preview), B3 (the layouts keep `styles.page`; `.page:has([data-auth-split])` lets the frame fill the window), B4
(`InlineError`), B11 (`StepDots`, named `onboarding.step`).

Lessons from the 3.3–3.6 reviews that apply here: session scoping and a cross-user test; a rate limit and guard
tests on a procedure without a session; never trust a server field that the client chose (the server plans the
import again); the prefetch input equals the island input; focus on the step heading and on an error; rules in
core; list the keys that stop being read; Playwright without `--`.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **C1 One finish procedure.** `onboarding.finish` (`userProcedure`, mutation) takes `firstRunInputSchema`, a zod
  discriminated union on `path`. Both paths: `periodKind`, `cycleStartDay` (1–`CYCLE_START_DAY_MAX`), `currency`,
  `timeZone`. `fresh`: `accountName` (≤ `ACCOUNT_NAME_MAX`), `accountType` (`z.enum(FIRST_RUN_ACCOUNT_TYPES)`),
  `balanceBuffer`, `selectedCategoryKeys`. `import`: `text`, `mapping` (`importMappingSchema`), and `balances`
  (`{ name, buffer }[]`, at most `IMPORT_LIMITS.rows`). The answer is `{ ok: true, imported }`.
- **C2 The import preview.** `onboarding.importPreview` (mutation, as 3.6e E1: the file is up to 2 MB) takes
  `currency`, `timeZone`, `text`, `mapping`. It refuses `alreadyOnboarded` when settings exist. It plans with the
  user's own rows (`contextOf`, empty on a first run) and no choices. It answers the 3.6e `ImportPreview` plus
  `balances`: what each new account adds up to today.
- **C3 Opening balances.** The finish plans the file again inside the transaction. Each new account opens at the
  entered balance minus its imported history (`importedBalances`), as the phone (`seedFromImport`). An account with
  no entered balance keeps its history sum (opening 0). A name that the plan does not create is ignored. «Today» is
  the browser's zone, or the instance's zone when `Intl` does not know it. A file with no row to import is `empty`.
- **C4 Finish errors.** `alreadyOnboarded` (a phone or another tab finished first) sends the browser to `/home`. On
  the import path the other reasons read `csvImport.*` (`errorText` of 3.6e). On the fresh path they read
  `web.form.error_unexpected`.
- **C5 The 3.6e pieces.** The import step reuses `FileStep`, `ColumnsStep`, `PreviewStep` and `StepList`.
  `ColumnsStep` shows a text field for the default account when there is no account to pick (the phone does the
  same). `PreviewStep` gets `values` (default `true`): the first run passes `false`, because every value of the file
  is new. Its `onChoose` becomes optional.
- **C6 Currency on the fresh path.** No step of its own (core has none). The balance step shows
  `onboarding.currencyLine` and «Cambia» (`recurrence.change`), which opens the currency `Select`. The import path
  keeps its own currency step (`importCurrency`).
- **C7 The name field** starts with the default name of the type (3.7a `accountNameForType`). Its placeholder is the
  same default, so `onboarding.accountNamePlaceholder` stops being read on the web.
- **C8 The preview.** `AuthSplit`'s right column, with `asideNarrow="above"`. Below 900 px only its period part
  shows, as a small card above the form. On the import path it shows the period part only: the accounts and the
  categories come from the file.
- **C9 «Tutto pronto»** reads the period from `firstRunSummary` on both paths. It is the same range as
  `currentPeriod`.
- **C10 No query on `/onboarding`.** The island has no query, so the page prefetches nothing. Task 8 checks it.
- **C11 The setup procedure.** A new `publicProcedure` (`t.procedure`). `setup.saveServer` runs a rate limit first
  (a middleware before the input), then `unwrapWrite(saveSetupServer(...))`. The limit is 10 calls a minute for
  each caller address, in memory, like the MCP limiter. The address is Better Auth's `getIP` with the app's
  `ipAddressHeaders` and `trustedProxies`; no address shares the key `unknown`. A refusal is
  `TOO_MANY_REQUESTS` with reason `rateLimited`, and the page shows `setup.errors.unexpected`.
- **C12 A locked mode.** When the environment locks `REGISTRATION`, the page sends `invite` as a placeholder: the
  server skips a locked value, but its input check takes only the three wizard modes. Today a locked `first-user`
  fails that check.
- **C13 The first invite.** Step 4 calls `admin.invites.mint` with `ttlDays: FIRST_INVITE_TTL_DAYS`. The server
  formats `expiresOn` (`adminScope` works without settings), so the page no longer needs `locale`.
- **C14 The race of two first admins.** `completeRegistration` notes, before it writes the row, that the account is
  let in only because the instance is empty (`mode !== 'open'` and no account). If such an account then claims the
  member role, another «first account» won: the row is deleted and the call refuses with `registration_closed`.
  Under `open` the second account stays, as a member.
- **C15 `/setup` strings.** The island reads `authMessages` with the new `setup` group and `common.start`, in place
  of the `strings` record. Its dots use `onboarding.step`, as `StepDots` expects, so `common.stepOf` stops being read
  on the web. A closed passkey prompt shows `setup.cancelledBody` only (B4: one sentence).
- **C16 Files that go.** `app/onboarding/actions.ts` and `app/setup/actions.ts`. `next.config` keeps
  `serverActions`: consent still uses it until 3.7e.
- **C17 `01-setup` mints no invite.** `02-first-invite` needs an instance with no invite. The tRPC mint has its own
  tests (`admin/invites.test.ts`).
- **C18 Two tabs.** Two tabs that finish the import path together both pass the settings check, as two tabs on the
  fresh path do today (`onboarding.ts` comment). The second write adds the history again. This is accepted, as the
  second account of the fresh path is.
- **C19 `ChoiceTiles`** takes `columns` 2 and an optional `note`.

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/i18n/onboardingMessages.ts` | Create: the string group of the first run. |
| `apps/web/src/i18n/authMessages.ts` | Modify: add `setup` and `common.start` for `/setup`. |
| `apps/web/src/ui/form/ChoiceTiles.tsx` | Modify: `columns` 2, optional `note`. |
| `apps/web/app/(app)/profile/import/{ColumnsStep,PreviewStep,ImportView}.tsx` | Modify: free default account, `values`, export `errorText`. |
| `apps/web/src/server/write/import.ts` | Modify: `planWithPreview`, export `contextOf`, `importWrites` opening balances. |
| `apps/web/src/server/write/onboarding.ts` (+ test) | Rewrite: the first-run schemas, `previewFirstRunImport`, `finishWebOnboarding` for both paths. |
| `apps/web/src/server/trpc/routers/onboarding.ts` (+ test) | Create: `importPreview`, `finish`. |
| `apps/web/src/server/setup/rateLimit.ts` | Create: the limiter of `/setup`. |
| `apps/web/src/server/trpc/init.ts`, `router.ts` | Modify: `publicProcedure`; mount `onboarding` and `setup`. |
| `apps/web/src/server/trpc/routers/setup.ts` (+ test) | Create: `saveServer`. |
| `apps/web/src/server/auth/registration.ts` (+ test) | Modify: one first admin. |
| `apps/web/app/onboarding/*` | Rewrite: the island, its steps, the preview, the page, the layout. |
| `apps/web/app/setup/*` | Rewrite `SetupFlow.tsx`; modify the page, the layout, the CSS; delete `actions.ts`. |
| `apps/web/e2e/*` | The helper, `first-run.spec.ts`, `01-setup.spec.ts`, one line of `home-stats.spec.ts`. |

---

### Task 0: Preflight

**Files:** none.

- [x] **Step 1: Check the branch and the core exports**

Run: `rtk git status` and `rtk git log --oneline -5`
Expected: branch `redesign/3-7-access`. The log holds `0665e734 docs(plans): tick redesign 3.7a`.

Run: `/usr/bin/grep -c "firstRunSummary\|FIRST_RUN_ACCOUNT_TYPES\|CYCLE_START_DAY_CHOICES" packages/core/src/index.ts packages/core/src/views/firstRunSummary.ts packages/core/src/firstRunDraft.ts packages/core/src/cycle.ts`
Expected: no count of 0 for the last three files.

- [x] **Step 2: Know whether 3.7b is done**

Run: `ls apps/web/src/ui/auth/ apps/web/src/i18n/authMessages.ts`
Expected before Task 8: `AuthSplit.tsx`, `AuthArt.tsx`, `AuthKit.tsx`, `authUi.module.css`, and `authMessages.ts`.
If they are missing, do Tasks 1 (without Step 3), 2–7 now, and stop before Task 8 until 3.7b is done.

- [x] **Step 3: Record the web test baseline**

Run: `rtk proxy pnpm --filter web test`
Expected: no failed test. Write the numbers (passed, skipped, files) in «Report».

---

### Task 1: The string groups

**Files:**
- Create: `apps/web/src/i18n/onboardingMessages.ts`
- Modify: `apps/web/src/i18n/authMessages.ts` (3.7b)

No unit test: a string group is a mapping (AGENTS.md «Tests»). The typecheck checks the `Pick`s; Playwright reads the
strings on the page.

- [x] **Step 1: Write `onboardingMessages.ts`**

Create `apps/web/src/i18n/onboardingMessages.ts`:

```ts
import type { Messages } from '@saldo/i18n';

/**
 * What the first-run island reads (redesign 3.7c, 3.7a A11): the steps, the tiles, the preview of Home, and the
 * 3.6e import pieces of the import path (`csvImport`, `io.importSection`, `common.and`). `recurrence.change` is the
 * «Cambia» of the currency line (C6).
 */
export type OnboardingMessages = Pick<
  Messages,
  'onboarding' | 'period' | 'accountTypes' | 'seed' | 'common' | 'currencyPicker' | 'csvImport'
> & {
  accounts: Pick<Messages['accounts'], 'namePlaceholder'>;
  home: Pick<Messages['home'], 'remaining' | 'dayOf' | 'noMovementNote'>;
  recurrence: Pick<Messages['recurrence'], 'change'>;
  io: Pick<Messages['io'], 'importSection'>;
  web: Pick<Messages['web'], 'form' | 'status'>;
};

export function onboardingMessages(catalog: Messages): OnboardingMessages {
  return {
    onboarding: catalog.onboarding,
    period: catalog.period,
    accountTypes: catalog.accountTypes,
    seed: catalog.seed,
    common: catalog.common,
    currencyPicker: catalog.currencyPicker,
    csvImport: catalog.csvImport,
    accounts: { namePlaceholder: catalog.accounts.namePlaceholder },
    home: {
      remaining: catalog.home.remaining,
      dayOf: catalog.home.dayOf,
      noMovementNote: catalog.home.noMovementNote,
    },
    recurrence: { change: catalog.recurrence.change },
    io: { importSection: catalog.io.importSection },
    web: { form: catalog.web.form, status: catalog.web.status },
  };
}
```

- [x] **Step 2: Typecheck**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`. If `Messages['home']['remaining']` is not a string, open `packages/i18n/src/locales/it.ts`
near line 1404 and use the key of the `home` block that holds «Rimasto da spendere».

- [x] **Step 3: Add the `setup` group to `authMessages`**

Skip this step until 3.7b is done (Task 0 Step 2). In `apps/web/src/i18n/authMessages.ts`, make two changes and keep
everything else of 3.7b:

1. In `interface AuthMessages`, replace
   `common: Pick<Messages['common'], 'back' | 'continue' | 'loading' | 'retry'>;` with:

```ts
  common: Pick<Messages['common'], 'back' | 'continue' | 'loading' | 'retry' | 'start'>;
  /** `/setup` (redesign 3.7c, E14): its four steps keep their strings. */
  setup: Messages['setup'];
```

2. In `authMessages()`, add `start: catalog.common.start,` after `retry: catalog.common.retry,`, and add
   `setup: catalog.setup,` after the `common` object.

Also change the last sentence of the doc comment from «Plan 3.7c adds `setup` for `/setup`.» to «`setup` and
`common.start` are for `/setup` (plan 3.7c).»

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

- [x] **Step 4: Format and commit**

Run: `rtk proxy pnpm exec biome check --write apps/web/src/i18n/onboardingMessages.ts apps/web/src/i18n/authMessages.ts`
Expected: no `lint/…` line.

```bash
git add -- apps/web/src/i18n/onboardingMessages.ts
git commit -m "feat(web): the string groups of the first run and of setup" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/i18n/onboardingMessages.ts apps/web/src/i18n/authMessages.ts
```

If you skipped Step 3, leave `authMessages.ts` out of the path list, and do Step 3 at the start of Task 9.

---

### Task 2: The tiles and the 3.6e import pieces

**Files:**
- Modify: `apps/web/src/ui/form/ChoiceTiles.tsx` (whole file)
- Modify: `apps/web/app/(app)/profile/import/ColumnsStep.tsx:3-13`, `:90-98`
- Modify: `apps/web/app/(app)/profile/import/PreviewStep.tsx:40-53`, `:100-103`, `:172-187`
- Modify: `apps/web/app/(app)/profile/import/ImportView.tsx:42-43`

No new unit test: these are components (AGENTS.md «Tests»). `import.spec.ts` covers the profile import, and
`first-run.spec.ts` (Task 10) covers the first run.

- [x] **Step 1: `ChoiceTiles` with two columns and no note**

Replace the whole of `apps/web/src/ui/form/ChoiceTiles.tsx` with:

```tsx
// apps/web/src/ui/form/ChoiceTiles.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface ChoiceTile<V extends string> {
  value: V;
  title: string;
  /** The line under the title. The first-run account tiles have none (redesign 3.7c, C19). */
  note?: string;
  /** With an icon (the account types), the tile shows it instead of the radio dot. */
  icon?: IconName;
  colour?: string;
}

/**
 * Tiles that pick one value (mockup `.kind` and `.ptile`): the period kind in Preferenze and in the first run, the
 * account type of «Nuovo conto» and of the first run. `columns` is 2, 3 or 4 on the desktop; the phone uses at
 * most 2.
 */
export function ChoiceTiles<V extends string>({
  label,
  tiles,
  selected,
  onSelect,
  columns = 3,
}: {
  label: string;
  tiles: readonly ChoiceTile<V>[];
  selected: V | null;
  onSelect: (value: V) => void;
  columns?: 2 | 3 | 4;
}) {
  return (
    <div
      className={styles.tiles}
      role="radiogroup"
      aria-label={label}
      style={{ '--tile-columns': columns } as CSSProperties}
    >
      {tiles.map((tile) => (
        // biome-ignore lint/a11y/useSemanticElements: a styled button in a radiogroup, not a native radio input.
        <button
          key={tile.value}
          type="button"
          role="radio"
          aria-checked={tile.value === selected}
          className={styles.tile}
          onClick={() => onSelect(tile.value)}
        >
          {tile.icon === undefined ? (
            <span className={styles.tileDot} aria-hidden="true" />
          ) : (
            <span
              className={`${styles.tint} ${styles.tileIcon}`}
              style={{ '--chip-colour': tile.colour ?? 'var(--color-text)' } as CSSProperties}
              aria-hidden="true"
            >
              <Icon name={tile.icon} size={14} />
            </span>
          )}
          <span className={styles.tileTitle}>{tile.title}</span>
          {tile.note === undefined ? null : <span className={styles.tileNote}>{tile.note}</span>}
        </button>
      ))}
    </div>
  );
}
```

- [x] **Step 2: `ColumnsStep`: a typed default account when there is no account**

In `apps/web/app/(app)/profile/import/ColumnsStep.tsx`, replace line 3 with:

```tsx
import { ACCOUNT_NAME_MAX, IMPORT_FIELDS, type ImportField, type ImportMapping } from '@saldo/core';
```

After the line `import { Select, type SelectOption } from '../../../../src/ui/Select';` add:

```tsx
import { TextField } from '../../../../src/ui/TextField';
```

Replace lines 92–98 (the `<ChipGroup … />` and the `<p className={styles.note}>…</p>` under the «Opzioni» heading)
with:

```tsx
      {accounts.length === 0 ? (
        // The first run, or a user whose accounts are all archived: nothing to pick, so a name to type, as the
        // phone's wizard (redesign 3.7c, C5). A blank field is no default account.
        <TextField
          label={t('csvImport.defaultAccount')}
          placeholder={t('csvImport.defaultAccountPlaceholder')}
          value={mapping.defaultAccountName ?? ''}
          maxLength={ACCOUNT_NAME_MAX}
          autoComplete="off"
          onChange={(event) =>
            onMapping({
              ...mapping,
              defaultAccountName: event.target.value.trim() === '' ? null : event.target.value,
            })
          }
        />
      ) : (
        <>
          <ChipGroup
            label={t('csvImport.defaultAccount')}
            options={accounts.map((account) => ({ value: account.name, label: account.name }))}
            selected={mapping.defaultAccountName === null ? [] : [mapping.defaultAccountName]}
            onToggle={toggleAccount}
          />
          <p className={styles.note}>{t('csvImport.defaultAccountPlaceholder')}</p>
        </>
      )}
```

The server trims the name (`importMappingSchema`: `defaultAccountName` is `z.string().trim().min(1)`).

- [x] **Step 3: `PreviewStep`: no «Valori nel file» on request**

In `apps/web/app/(app)/profile/import/PreviewStep.tsx`, replace lines 40–53 (from `export function PreviewStep({`
to the `}) {` that closes the props) with:

```tsx
export function PreviewStep({
  env,
  preview,
  choices,
  busy,
  values = true,
  onChoose,
}: {
  env: ImportEnv;
  preview: ImportPreview;
  choices: ImportChoices;
  busy: boolean;
  /** «Valori nel file». The first run has no row to match a value to, so it hides them (redesign 3.7c, C5). */
  values?: boolean;
  onChoose?: (group: ImportChoiceGroup, key: string, target: ImportMatchTarget) => void;
}) {
```

Replace `if (!busy) onChoose(group, value.key, targetOf(next));` with:

```tsx
            if (!busy) onChoose?.(group, value.key, targetOf(next));
```

Replace lines 172–187 (from `<h3 className={styles.sectionTitle}>{t('csvImport.fileValues')}</h3>` to the `</div>`
that closes `styles.values`) with:

```tsx
      {values ? (
        <>
          <h3 className={styles.sectionTitle}>{t('csvImport.fileValues')}</h3>
          <div className={styles.values}>
            <section className={styles.valueColumn} aria-label={t('csvImport.fileCategories')}>
              <h4 className={styles.valueTitle}>{t('csvImport.fileCategories')}</h4>
              {preview.values.categories.expense.map((value) =>
                picker('expense', value, categoryOptions('expense')),
              )}
              {preview.values.categories.income.map((value) =>
                picker('income', value, categoryOptions('income')),
              )}
            </section>
            <section className={styles.valueColumn} aria-label={t('csvImport.fileAccounts')}>
              <h4 className={styles.valueTitle}>{t('csvImport.fileAccounts')}</h4>
              {preview.values.accounts.map((value) => picker('accounts', value, accountOptions))}
            </section>
          </div>
        </>
      ) : null}
```

- [x] **Step 4: Export `errorText`**

In `apps/web/app/(app)/profile/import/ImportView.tsx`, replace line 42–43:

```tsx
/** E13: a reason of the server as a sentence. */
function errorText(t: Translate, reason: string | null): string {
```

with:

```tsx
/** E13: a reason of the server as a sentence. The first run reads it too (redesign 3.7c, C4). */
export function errorText(t: Translate, reason: string | null): string {
```

- [x] **Step 5: Typecheck, test the import, format, commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/profile/import.test.ts`
Expected: every test passes.

Run: `rtk proxy pnpm exec biome check --write apps/web/src/ui/form/ChoiceTiles.tsx "apps/web/app/(app)/profile/import"`
Expected: no `lint/…` line.

```bash
git commit -m "feat(web): import pieces and tiles for the first run" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/ui/form/ChoiceTiles.tsx "apps/web/app/(app)/profile/import/ColumnsStep.tsx" "apps/web/app/(app)/profile/import/PreviewStep.tsx" "apps/web/app/(app)/profile/import/ImportView.tsx"
```

---

### Task 3: The import write, ready for opening balances

**Files:**
- Modify: `apps/web/src/server/write/import.ts:172-186` (`contextOf`), `:218-254` (`previewImport`), `:256-279`
  (`importWrites`)

The existing `routers/profile/import.test.ts` covers the preview and the apply. The opening balances get their test
in Task 4, through the first run that uses them.

- [x] **Step 1: Export `contextOf`**

In `apps/web/src/server/write/import.ts`, replace line 172–173:

```ts
/** The context of the plan: the session user's own rows only (A8). A choice outside them is ignored by core. */
function contextOf(
```

with:

```ts
/**
 * The context of the plan: the session user's own rows only (A8). A choice outside them is ignored by core. The
 * first run plans with it too, over rows that are still empty (redesign 3.7c, C2).
 */
export function contextOf(
```

- [x] **Step 2: Split the preview from its read**

Replace lines 216–254 (the doc comment of `previewImport` and the function) with:

```ts
/** The plan of a file over the user's rows, and its preview (§11.3 step 4). It writes nothing. */
export function planWithPreview(
  rows: string[][],
  mapping: ImportMapping,
  data: UserData,
  currency: CurrencyCode,
  matches: ImportMatchesInput | undefined,
): { plan: ImportPlan; preview: ImportPreview } {
  const context = contextOf(data, currency, matches);
  const plan = planImport(rows, mapping, context);
  return {
    plan,
    preview: {
      summary: {
        imported: plan.transactions.length,
        duplicates: plan.duplicates,
        errors: plan.errors.length,
      },
      newAccounts: plan.newAccounts,
      newCategories: plan.newCategories,
      newTags: plan.newTags,
      errors: plan.errors.slice(0, PREVIEW_ROWS),
      rows: plan.transactions.slice(0, PREVIEW_ROWS).map((row) => ({
        rowNumber: row.rowNumber,
        date: row.date,
        kind: row.kind,
        amount: row.amount,
        accountName: row.accountName,
        categoryName: row.categoryName,
        description: row.description,
      })),
      values: importFileValues(rows, mapping, context),
      candidates: importMatchCandidates(data),
    },
  };
}

/** «Anteprima» (§11.3 step 4): the plan of the file with the user's choices. It writes nothing. */
export async function previewImport(
  db: ServerDatabase,
  userId: string,
  input: ImportInput,
): Promise<PreviewResult> {
  const file = readImportFile(input.text, input.mapping);
  if (!file.ok) return file;
  const data = await readUserData(db, userId);
  if (data.settings === null) return { ok: false, error: 'notFound' };
  const { preview } = planWithPreview(
    file.rows,
    input.mapping,
    data,
    data.settings.currency,
    input.matches,
  );
  return { ok: true, preview };
}
```

- [x] **Step 3: Let `importWrites` open the new accounts at a balance**

Replace line 261:

```ts
export function importWrites(data: UserData, plan: ImportPlan, now: Date): EntityWrite[] {
```

with:

```ts
export function importWrites(
  data: UserData,
  plan: ImportPlan,
  now: Date,
  /**
   * The opening balance of each new account, by the name the plan gives it (the first run, redesign 3.7c, C3).
   * Without it, or without a name, an account opens at 0, as the profile import does.
   */
  options: { openingBalances?: ReadonlyMap<string, MinorUnits> } = {},
): EntityWrite[] {
```

In the same function, replace `openingBalance: 0,` with:

```ts
        openingBalance: options.openingBalances?.get(name) ?? 0,
```

- [x] **Step 4: Typecheck and run the import tests**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/profile/import.test.ts`
Expected: every test passes.

- [x] **Step 5: Format and commit**

Run: `rtk proxy pnpm exec biome check --write apps/web/src/server/write/import.ts`
Expected: no `lint/…` line.

```bash
git commit -m "refactor(web): import plan and preview for the first run" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/import.ts
```

---

### Task 4: The first-run write

**Files:**
- Rewrite: `apps/web/src/server/write/onboarding.ts`
- Rewrite: `apps/web/src/server/write/onboarding.test.ts`
- Modify (bridge until Task 8 deletes it): `apps/web/app/onboarding/actions.ts`

- [x] **Step 1: Write the failing tests**

Replace the whole of `apps/web/src/server/write/onboarding.test.ts` with:

```ts
import { mappingFor, parseCsv } from '@saldo/core';
import { accountTypeColorIndex } from '@saldo/ui';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { type FirstRunInput, finishWebOnboarding, previewFirstRunImport } from './onboarding';

let harness: TestDatabase;
const NOW = new Date('2026-09-29T10:00:00.000Z');
const OPTIONS = { locale: 'it' as const, now: NOW, defaultTimeZone: 'Europe/Rome' };

type FreshInput = Extract<FirstRunInput, { path: 'fresh' }>;
type ImportInput = Extract<FirstRunInput, { path: 'import' }>;

const FRESH: FreshInput = {
  path: 'fresh',
  periodKind: 'cycle',
  cycleStartDay: 27,
  currency: 'EUR',
  accountName: 'Conto corrente',
  accountType: 'checking',
  balanceBuffer: '1250.5',
  selectedCategoryKeys: ['groceries', 'restaurants'],
  timeZone: 'Europe/Rome',
};

/** A Spendee export: «Conto BPM» adds up to +1 457,50 €, «Contanti» to −3 €. Every row is before NOW. */
const CSV = [
  'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
  '2026-09-20T12:00:00+02:00,Conto BPM,Expense,Spesa,-42.50,EUR,Esselunga,casa,Ada',
  '2026-09-25T09:00:00+02:00,Conto BPM,Income,Stipendio,1500,EUR,Settembre,,Ada',
  '2026-09-26T10:00:00+02:00,Contanti,Expense,Bar,-3,EUR,Caffè,,Ada',
].join('\n');

/** One row, in another currency: nothing to import. */
const CSV_NOTHING = [
  'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
  '2026-09-26T10:00:00+02:00,Conto BPM,Expense,Spesa,-10,USD,Amazon,,Ada',
].join('\n');

function spendeeMapping(text: string) {
  const [headers = []] = parseCsv(text).rows;
  return mappingFor(headers, 'spendee');
}

const IMPORT: ImportInput = {
  path: 'import',
  periodKind: 'month',
  cycleStartDay: 27,
  currency: 'EUR',
  timeZone: 'Europe/Rome',
  text: CSV,
  mapping: spendeeMapping(CSV),
  balances: [{ name: 'Conto BPM', buffer: '2000' }],
};

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

describe('finishWebOnboarding: fresh', () => {
  it('writes settings, the first account and the seed with the ids every device uses', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(await finishWebOnboarding(harness.db, userId, FRESH, OPTIONS)).toEqual({
      ok: true,
      imported: 0,
    });
    const data = await readUserData(harness.db, userId);
    expect(data.settings).toMatchObject({
      periodKind: 'cycle',
      cycleStartDay: 27,
      currency: 'EUR',
      language: 'system',
      theme: 'system',
      timeZone: 'Europe/Rome',
      onboardingCompletedAt: NOW.toISOString(),
    });
    expect(data.accounts).toHaveLength(1);
    expect(data.accounts[0]).toMatchObject({
      name: 'Conto corrente',
      type: 'checking',
      openingBalance: 125050,
      icon: 'landmark',
    });
    const ids = data.categories.map((category) => category.id);
    expect(ids).toContain('seed-category-groceries');
    expect(ids).toContain('seed-category-supermarket');
    expect(ids).toContain('seed-category-restaurants');
    // Hidden seed rows are created regardless; unselected ones are not.
    expect(ids).toContain('seed-category-refunds');
    expect(ids).not.toContain('seed-category-home');
    expect(
      data.categories.find((category) => category.id === 'seed-category-groceries')?.name,
    ).toBe('Spesa');
  });

  /** 3.7a A3 and A6: `seed.firstAccount` is no longer the name of a blank first account. */
  it('names a blank account after its type, in the colour of its type', async () => {
    const { userId } = await createTestSession(harness.db);
    await finishWebOnboarding(
      harness.db,
      userId,
      { ...FRESH, accountName: '   ', accountType: 'cash' },
      OPTIONS,
    );
    const [account] = (await readUserData(harness.db, userId)).accounts;
    expect(account).toMatchObject({
      name: 'Contanti',
      type: 'cash',
      colorIndex: accountTypeColorIndex.cash,
    });
  });

  it('writes nothing over an account that already has settings', async () => {
    const { userId } = await createTestSession(harness.db);
    await finishWebOnboarding(harness.db, userId, FRESH, OPTIONS);
    expect(
      await finishWebOnboarding(harness.db, userId, { ...FRESH, currency: 'USD' }, OPTIONS),
    ).toEqual({ ok: false, error: 'alreadyOnboarded' });
    const data = await readUserData(harness.db, userId);
    expect(data.settings?.currency).toBe('EUR');
    expect(data.accounts).toHaveLength(1);
  });

  it('saves no time zone when the browser reported one Intl does not know', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(
      await finishWebOnboarding(harness.db, userId, { ...FRESH, timeZone: 'Mars/Olympus' }, OPTIONS),
    ).toEqual({ ok: true, imported: 0 });
    expect((await readUserData(harness.db, userId)).settings?.timeZone).toBeNull();
  });
});

describe('finishWebOnboarding: import (E13)', () => {
  it('writes settings, the hidden seed and the file, and opens each account at the balance given', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(await finishWebOnboarding(harness.db, userId, IMPORT, OPTIONS)).toEqual({
      ok: true,
      imported: 3,
    });
    const data = await readUserData(harness.db, userId);
    expect(data.settings).toMatchObject({ periodKind: 'month', currency: 'EUR' });
    expect(data.transactions).toHaveLength(3);
    // 2 000 € entered − 1 457,50 € of history; «Contanti» has no entry, so its history stands.
    expect(data.accounts.find((account) => account.name === 'Conto BPM')?.openingBalance).toBe(
      54250,
    );
    expect(data.accounts.find((account) => account.name === 'Contanti')?.openingBalance).toBe(0);
    const ids = data.categories.map((category) => category.id);
    expect(ids).toContain('seed-category-refunds');
    expect(ids).toContain('seed-category-gifts');
    expect(ids).not.toContain('seed-category-groceries');
    const names = data.categories.map((category) => category.name);
    expect(names).toEqual(expect.arrayContaining(['Spesa', 'Stipendio', 'Bar']));
  });

  it('refuses a file with no row to import, and writes nothing', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(
      await finishWebOnboarding(
        harness.db,
        userId,
        { ...IMPORT, text: CSV_NOTHING, mapping: spendeeMapping(CSV_NOTHING), balances: [] },
        OPTIONS,
      ),
    ).toEqual({ ok: false, error: 'empty' });
    expect((await readUserData(harness.db, userId)).settings).toBeNull();
  });

  it('refuses a balance with more decimals than the currency has', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(
      await finishWebOnboarding(
        harness.db,
        userId,
        { ...IMPORT, balances: [{ name: 'Conto BPM', buffer: '10.505' }] },
        OPTIONS,
      ),
    ).toEqual({ ok: false, error: 'invalid' });
    expect((await readUserData(harness.db, userId)).settings).toBeNull();
  });
});

describe('previewFirstRunImport (C2)', () => {
  it('previews the file before settings exist, with what each new account adds up to today', async () => {
    const { userId } = await createTestSession(harness.db);
    const result = await previewFirstRunImport(
      harness.db,
      userId,
      { currency: 'EUR', timeZone: 'Europe/Rome', text: CSV, mapping: spendeeMapping(CSV) },
      OPTIONS,
    );
    if (!result.ok) throw new Error(`preview refused: ${result.error}`);
    expect(result.preview.summary).toEqual({ imported: 3, duplicates: 0, errors: 0 });
    expect(result.preview.balances).toHaveLength(2);
    expect(result.preview.balances).toEqual(
      expect.arrayContaining([
        { name: 'Conto BPM', imported: 145750 },
        { name: 'Contanti', imported: -300 },
      ]),
    );
    expect((await readUserData(harness.db, userId)).settings).toBeNull();
  });
});
```

- [x] **Step 2: Run the tests to see them fail**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/write/onboarding.test.ts`
Expected: FAIL — `previewFirstRunImport` is not exported, and `finishWebOnboarding` takes other arguments.

- [x] **Step 3: Write the first-run write**

Replace the whole of `apps/web/src/server/write/onboarding.ts` with:

```ts
import {
  ACCOUNT_NAME_MAX,
  amountBufferToMinor,
  CURRENCY_CODES,
  type CurrencyCode,
  CYCLE_START_DAY_MAX,
  FIRST_RUN_ACCOUNT_TYPES,
  firstRunAccountName,
  getCurrency,
  IMPORT_LIMITS,
  importedBalances,
  type MinorUnits,
  newId,
  type OnboardingSeed,
  onboardingSeed,
  periodKindSchema,
  planImport,
  SEED_CATEGORIES,
  SETTINGS_ID,
  sanitizeAmountInput,
  type UserData,
} from '@saldo/core';
import { type AppLocale, catalogs, isTimeZone, makeTranslator } from '@saldo/i18n';
import { accountTypeColorIndex, accountTypeIcons } from '@saldo/ui';
import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { readUserData } from '../userData/read';
import { todayFor } from '../userData/today';
import {
  contextOf,
  type ImportError,
  type ImportPreview,
  importMappingSchema,
  importWrites,
  planWithPreview,
  readImportFile,
} from './import';
import { type EntityWrite, WriteRefused, writeInTransaction } from './writeChanges';

const SEED_KEYS = new Set(SEED_CATEGORIES.map((category) => category.nameKey));

/**
 * A balance as its field holds it: an optional `-` (a card may start in debt), up to 13 integer digits, an optional
 * `.` and up to 3 decimals. Empty is a balance of zero, as on the phone. `bufferToMinor` then holds it to the
 * decimals of the chosen currency.
 */
const balanceBufferSchema = z
  .string()
  .max(32)
  .refine((value) => /^-?(\d{1,13}(\.\d{0,3})?)?$/.test(value), 'Not an amount');

/** What both paths of the first run send (redesign 3.7, E7–E9). */
const firstRunCommon = {
  periodKind: periodKindSchema,
  /** E9: the grid offers 1–28, so the server takes nothing else. */
  cycleStartDay: z.number().int().min(1).max(CYCLE_START_DAY_MAX),
  currency: z.enum(CURRENCY_CODES),
  /** The browser's `Intl` zone (§17.1.5). One that `Intl` here does not know is saved as none. */
  timeZone: z.string().min(1).max(64),
};

/** «Da zero» (E10, E11): an account of one of the four tiles, its balance, the seed tiles kept. */
const firstRunFreshSchema = z.object({
  path: z.literal('fresh'),
  ...firstRunCommon,
  /** As typed: blank takes the default name of the type (3.7a A3). */
  accountName: z.string().max(ACCOUNT_NAME_MAX),
  accountType: z.enum(FIRST_RUN_ACCOUNT_TYPES),
  balanceBuffer: balanceBufferSchema,
  selectedCategoryKeys: z
    .array(z.string().refine((key) => SEED_KEYS.has(key), 'Not a seed category'))
    .max(SEED_CATEGORIES.length),
});

/** «Importa un export» (E13): the file, its mapping, and the balance the user gives each new account. */
const firstRunImportSchema = z.object({
  path: z.literal('import'),
  ...firstRunCommon,
  text: z.string().max(IMPORT_LIMITS.bytes),
  mapping: importMappingSchema,
  /** By the name that the plan gives each new account (C3). A name that the plan does not create is ignored. */
  balances: z
    .array(
      z.object({ name: z.string().max(IMPORT_LIMITS.cellLength), buffer: balanceBufferSchema }),
    )
    .max(IMPORT_LIMITS.rows),
});

/** «Inizia» of the first run (C1). */
export const firstRunInputSchema = z.discriminatedUnion('path', [
  firstRunFreshSchema,
  firstRunImportSchema,
]);
export type FirstRunInput = z.infer<typeof firstRunInputSchema>;

/** «Vedi anteprima» of the import path (C2): the file, before any balance. */
export const firstRunPreviewSchema = firstRunImportSchema.pick({
  currency: true,
  timeZone: true,
  text: true,
  mapping: true,
});
export type FirstRunPreviewInput = z.infer<typeof firstRunPreviewSchema>;

export type FirstRunError = 'alreadyOnboarded' | ImportError;

export type FirstRunResult = { ok: true; imported: number } | { ok: false; error: FirstRunError };

export interface FirstRunImportPreview extends ImportPreview {
  /** What each new account adds up to today, by the name the plan gives it: the balance step starts here (C3). */
  balances: { name: string; imported: MinorUnits }[];
}

export type FirstRunPreviewResult =
  | { ok: true; preview: FirstRunImportPreview }
  | { ok: false; error: FirstRunError };

export interface FirstRunOptions {
  /** The language of the seed names. The account has no settings yet, so the router passes the browser's. */
  locale: AppLocale;
  now: Date;
  /** `env().defaultTimeZone`: «today» when the browser's zone is one `Intl` here does not know. */
  defaultTimeZone: string;
}

/**
 * A buffer as minor units of `currency`, or null when the field of that currency could not have typed it (§5.1) or
 * it is not a safe integer.
 */
function bufferToMinor(buffer: string, currency: CurrencyCode): MinorUnits | null {
  const { minorDigits } = getCurrency(currency);
  const minor = amountBufferToMinor(buffer, minorDigits);
  if (
    buffer !== sanitizeAmountInput(buffer, minorDigits, { allowNegative: true }) ||
    !Number.isSafeInteger(minor)
  ) {
    return null;
  }
  return minor;
}

/** The rows of a seed: settings, the account when there is one, the categories with their seed ids. */
function seedWrites(seed: OnboardingSeed, timeZone: string, now: Date): EntityWrite[] {
  const meta = { createdAt: now.toISOString(), deletedAt: null };
  return [
    {
      entity: 'settings',
      id: SETTINGS_ID,
      data: { ...seed.settings, timeZone: isTimeZone(timeZone) ? timeZone : null, ...meta },
    },
    ...(seed.account === null
      ? []
      : [{ entity: 'account' as const, id: newId(), data: { ...seed.account, ...meta } }]),
    ...seed.categories.map((category) => ({
      entity: 'category' as const,
      id: category.id,
      data: { ...category, ...meta },
    })),
  ];
}

type Built = { writes: EntityWrite[]; imported: number } | { error: FirstRunError };

/**
 * One transaction for the whole first run (§17.1.3, E13). An account that already has settings is left alone: a
 * phone may have onboarded it meanwhile, and its rows win (§8.3).
 *
 * The settings check runs inside the write's transaction, but under the epoch's *share* lock, so two tabs finishing
 * at the same instant can both see none. That race is accepted (C18): the second write overwrites `settings` with
 * an equal row, converges on the same seed categories by id, and adds a second first account or a second history.
 */
async function writeFirstRun(
  db: ServerDatabase,
  userId: string,
  now: Date,
  build: (data: UserData) => Built,
): Promise<FirstRunResult> {
  try {
    return await writeInTransaction<FirstRunResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      if (data.settings !== null) {
        return { writes: [], result: { ok: false, error: 'alreadyOnboarded' } };
      }
      const built = build(data);
      if ('error' in built) return { writes: [], result: { ok: false, error: built.error } };
      return { writes: built.writes, result: { ok: true, imported: built.imported } };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}

/**
 * The import path's preview (C2). It plans with the user's own rows, as the finish does, so the two agree; on a
 * first run they are empty. It writes nothing.
 */
export async function previewFirstRunImport(
  db: ServerDatabase,
  userId: string,
  input: FirstRunPreviewInput,
  options: Pick<FirstRunOptions, 'now' | 'defaultTimeZone'>,
): Promise<FirstRunPreviewResult> {
  const file = readImportFile(input.text, input.mapping);
  if (!file.ok) return file;
  const data = await readUserData(db, userId);
  if (data.settings !== null) return { ok: false, error: 'alreadyOnboarded' };
  const { plan, preview } = planWithPreview(
    file.rows,
    input.mapping,
    data,
    input.currency,
    undefined,
  );
  const { today } = todayFor({ timeZone: input.timeZone }, options.defaultTimeZone, options.now);
  const imported = importedBalances(plan, today);
  return {
    ok: true,
    preview: {
      ...preview,
      balances: plan.newAccounts.map((name) => ({ name, imported: imported.get(name) ?? 0 })),
    },
  };
}

/**
 * «Inizia» on the web (§17.1.3, §6.29, redesign 3.7c C1). The fresh path writes settings, the first account and the
 * §4.2 seed, built by the same `onboardingSeed` the phone calls, so the seed categories carry the ids every device
 * gives them. The import path writes settings, the hidden seed rows and the file, planned again here from the file
 * and the mapping (never a plan from the client), with each new account opened at the balance the user gave (C3).
 */
export async function finishWebOnboarding(
  db: ServerDatabase,
  userId: string,
  input: FirstRunInput,
  options: FirstRunOptions,
): Promise<FirstRunResult> {
  const t = makeTranslator(catalogs[options.locale]);
  const base = {
    periodKind: input.periodKind,
    cycleStartDay: input.cycleStartDay,
    currency: input.currency,
    language: 'system' as const,
    theme: 'system' as const,
    completedAt: options.now.toISOString(),
    timeZone: input.timeZone,
    translate: (key: string) => t(`seed.${key}`),
  };

  if (input.path === 'fresh') {
    const openingBalance = bufferToMinor(input.balanceBuffer, input.currency);
    if (openingBalance === null) return { ok: false, error: 'invalid' };
    const seed = onboardingSeed({
      ...base,
      account: {
        name: firstRunAccountName(input.accountName, input.accountType, (type) =>
          t(`accounts.namePlaceholder.${type}`),
        ),
        type: input.accountType,
        openingBalance,
        icon: accountTypeIcons[input.accountType],
        colorIndex: accountTypeColorIndex[input.accountType],
      },
      selectedCategoryKeys: input.selectedCategoryKeys,
    });
    const writes = seedWrites(seed, input.timeZone, options.now);
    return writeFirstRun(db, userId, options.now, () => ({ writes, imported: 0 }));
  }

  const file = readImportFile(input.text, input.mapping);
  if (!file.ok) return file;
  const entered = new Map<string, MinorUnits>();
  for (const row of input.balances) {
    const minor = bufferToMinor(row.buffer, input.currency);
    if (minor === null) return { ok: false, error: 'invalid' };
    entered.set(row.name, minor);
  }
  const { today } = todayFor({ timeZone: input.timeZone }, options.defaultTimeZone, options.now);
  const seed = onboardingSeed({ ...base, account: null, selectedCategoryKeys: [] });
  return writeFirstRun(db, userId, options.now, (data) => {
    const plan = planImport(file.rows, input.mapping, contextOf(data, input.currency, undefined));
    if (plan.transactions.length === 0) return { error: 'empty' };
    const imported = importedBalances(plan, today);
    const openingBalances = new Map<string, MinorUnits>();
    for (const name of plan.newAccounts) {
      const history = imported.get(name) ?? 0;
      const opening = (entered.get(name) ?? history) - history;
      if (!Number.isSafeInteger(opening)) return { error: 'invalid' };
      openingBalances.set(name, opening);
    }
    return {
      writes: [
        ...seedWrites(seed, input.timeZone, options.now),
        ...importWrites(data, plan, options.now, { openingBalances }),
      ],
      imported: plan.transactions.length,
    };
  });
}
```

- [x] **Step 4: Keep the old page building until Task 8**

Replace the whole of `apps/web/app/onboarding/actions.ts` with this bridge. Task 8 deletes the file.

```ts
'use server';

import { headers } from 'next/headers';
import { webLocale } from '../../src/i18n/locale';
import { requireWebUser } from '../../src/server/auth/currentUser';
import { getDb } from '../../src/server/db/client';
import { env } from '../../src/server/env';
import {
  type FirstRunResult,
  finishWebOnboarding,
  firstRunInputSchema,
} from '../../src/server/write/onboarding';

/** A bridge until redesign 3.7c Task 8 deletes this file: the old flow sends the fresh draft without `path`. */
export async function finishOnboardingAction(draft: unknown): Promise<FirstRunResult> {
  const user = await requireWebUser();
  const parsed = firstRunInputSchema.safeParse(
    typeof draft === 'object' && draft !== null ? { ...draft, path: 'fresh' } : draft,
  );
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const locale = webLocale('system', (await headers()).get('accept-language'));
  return finishWebOnboarding(getDb(), user.id, parsed.data, {
    locale,
    now: new Date(),
    defaultTimeZone: env().defaultTimeZone,
  });
}
```

- [x] **Step 5: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/write/onboarding.test.ts`
Expected: 8 tests pass.

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

- [x] **Step 6: Format and commit**

Run: `rtk proxy pnpm exec biome check --write apps/web/src/server/write/onboarding.ts apps/web/src/server/write/onboarding.test.ts apps/web/app/onboarding/actions.ts`
Expected: no `lint/…` line.

```bash
git commit -m "feat(web): first-run write for the fresh and the import path" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/onboarding.ts apps/web/src/server/write/onboarding.test.ts apps/web/app/onboarding/actions.ts
```

---

### Task 5: The onboarding router

**Files:**
- Create: `apps/web/src/server/trpc/routers/onboarding.ts`
- Create: `apps/web/src/server/trpc/routers/onboarding.test.ts`
- Modify: `apps/web/src/server/trpc/router.ts` (whole file; Task 6 changes it again)

- [x] **Step 1: Write the failing tests**

Create `apps/web/src/server/trpc/routers/onboarding.test.ts`:

```ts
import { CYCLE_START_DAY_MAX, mappingFor, parseCsv } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { readUserData } from '../../userData/read';
import { firstRunInputSchema } from '../../write/onboarding';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const NOW = new Date('2026-09-29T10:00:00.000Z');

async function callerFor(bearer: string | null) {
  const headers = new Headers({ 'accept-language': 'it-IT' });
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: NOW }));
}

const FRESH = {
  path: 'fresh' as const,
  periodKind: 'month' as const,
  cycleStartDay: 27,
  currency: 'EUR' as const,
  accountName: '',
  accountType: 'checking' as const,
  balanceBuffer: '100',
  selectedCategoryKeys: ['groceries'],
  timeZone: 'Europe/Rome',
};

const CSV = [
  'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
  '2026-09-20T12:00:00+02:00,Conto BPM,Expense,Spesa,-42.50,EUR,Esselunga,,Ada',
].join('\n');

function preview() {
  const [headers = []] = parseCsv(CSV).rows;
  return {
    currency: 'EUR' as const,
    timeZone: 'Europe/Rome',
    text: CSV,
    mapping: mappingFor(headers, 'spendee'),
  };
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

describe('onboarding (redesign 3.7c)', () => {
  it('refuses a caller without a session', async () => {
    const anonymous = await callerFor(null);
    await expect(anonymous.onboarding.finish(FRESH)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    await expect(anonymous.onboarding.importPreview(preview())).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  /** E9: the grid offers 1–28. The old schema took 31. */
  it('takes a cycle day up to CYCLE_START_DAY_MAX and refuses the day after', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const caller = await callerFor(ada.bearer);
    await expect(
      caller.onboarding.finish({
        ...FRESH,
        periodKind: 'cycle',
        cycleStartDay: CYCLE_START_DAY_MAX + 1,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect((await readUserData(harness.db, ada.userId)).settings).toBeNull();
    await expect(
      caller.onboarding.finish({ ...FRESH, periodKind: 'cycle', cycleStartDay: CYCLE_START_DAY_MAX }),
    ).resolves.toEqual({ ok: true, imported: 0 });
  });

  /** E10: a credit card needs its days and a payment account, so it comes later, from «Nuovo conto». */
  it('takes only the four first-run account types', () => {
    expect(firstRunInputSchema.safeParse({ ...FRESH, accountType: 'savings' }).success).toBe(true);
    expect(firstRunInputSchema.safeParse({ ...FRESH, accountType: 'credit_card' }).success).toBe(
      false,
    );
    expect(firstRunInputSchema.safeParse({ ...FRESH, accountType: 'pocket' }).success).toBe(false);
  });

  it('writes only the session user’s first run, and refuses a second one', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    const asAda = await callerFor(ada.bearer);
    await expect(asAda.onboarding.finish(FRESH)).resolves.toEqual({ ok: true, imported: 0 });
    // Bob's first run is still open: the write is Ada's only.
    expect((await readUserData(harness.db, bob.userId)).settings).toBeNull();
    const asBob = await callerFor(bob.bearer);
    const bobPreview = await asBob.onboarding.importPreview(preview());
    expect(bobPreview.preview.balances).toEqual([{ name: 'Conto BPM', imported: -4250 }]);

    // A phone or another tab finished first: the reason travels to the client, and nothing changes.
    await expect(asAda.onboarding.finish({ ...FRESH, currency: 'USD' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: 'alreadyOnboarded',
    });
    await expect(asAda.onboarding.importPreview(preview())).rejects.toMatchObject({
      message: 'alreadyOnboarded',
    });
    expect((await readUserData(harness.db, ada.userId)).settings?.currency).toBe('EUR');
  });
});
```

- [x] **Step 2: Run the tests to see them fail**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/onboarding.test.ts`
Expected: FAIL — `appRouter` has no `onboarding`.

- [x] **Step 3: Write the router and mount it**

Create `apps/web/src/server/trpc/routers/onboarding.ts`:

```ts
import { webLocale } from '../../../i18n/locale';
import { env } from '../../env';
import {
  finishWebOnboarding,
  firstRunInputSchema,
  firstRunPreviewSchema,
  previewFirstRunImport,
} from '../../write/onboarding';
import { router, userProcedure } from '../init';
import { unwrapWrite } from '../writeFailed';

/**
 * The web first run (redesign 3.7c, E13, E15). Both are mutations: the preview carries the file (up to 2 MB), as
 * 3.6e's. The account has no settings yet, so the seed names take the browser's language.
 */
export const onboardingRouter = router({
  importPreview: userProcedure
    .input(firstRunPreviewSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(
        await previewFirstRunImport(ctx.db, ctx.user.id, input, {
          now: ctx.now,
          defaultTimeZone: env().defaultTimeZone,
        }),
      ),
    ),
  finish: userProcedure.input(firstRunInputSchema).mutation(async ({ ctx, input }) =>
    unwrapWrite(
      await finishWebOnboarding(ctx.db, ctx.user.id, input, {
        locale: webLocale('system', ctx.acceptLanguage),
        now: ctx.now,
        defaultTimeZone: env().defaultTimeZone,
      }),
    ),
  ),
});
```

Replace the whole of `apps/web/src/server/trpc/router.ts` with:

```ts
import { router } from './init';
import { accountsRouter } from './routers/accounts';
import { adminRouter } from './routers/admin';
import { budgetsRouter } from './routers/budgets';
import { homeRouter } from './routers/home';
import { onboardingRouter } from './routers/onboarding';
import { profileRouter } from './routers/profile';
import { searchRouter } from './routers/search';
import { statsRouter } from './routers/stats';
import { transactionsRouter } from './routers/transactions';

/** One router for each feature (spec §03). */
export const appRouter = router({
  accounts: accountsRouter,
  admin: adminRouter,
  budgets: budgetsRouter,
  home: homeRouter,
  onboarding: onboardingRouter,
  profile: profileRouter,
  search: searchRouter,
  stats: statsRouter,
  transactions: transactionsRouter,
});

export type AppRouter = typeof appRouter;
```

- [x] **Step 4: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/onboarding.test.ts`
Expected: 4 tests pass.

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

- [x] **Step 5: Format and commit**

Run: `rtk proxy pnpm exec biome check --write apps/web/src/server/trpc/routers/onboarding.ts apps/web/src/server/trpc/routers/onboarding.test.ts apps/web/src/server/trpc/router.ts`
Expected: no `lint/…` line.

```bash
git add -- apps/web/src/server/trpc/routers/onboarding.ts apps/web/src/server/trpc/routers/onboarding.test.ts
git commit -m "feat(web): onboarding router with the import preview and the finish" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/onboarding.ts apps/web/src/server/trpc/routers/onboarding.test.ts apps/web/src/server/trpc/router.ts
```

---

### Task 6: The setup procedure without a session

**Files:**
- Create: `apps/web/src/server/setup/rateLimit.ts`
- Create: `apps/web/src/server/trpc/routers/setup.ts`
- Create: `apps/web/src/server/trpc/routers/setup.test.ts`
- Modify: `apps/web/src/server/trpc/init.ts:22-23`
- Modify: `apps/web/src/server/trpc/router.ts` (Task 5 version)

- [x] **Step 1: Write the failing tests**

Create `apps/web/src/server/trpc/routers/setup.test.ts`:

```ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { resetSetupLimiterForTests, SETUP_REQUESTS_PER_MINUTE } from '../../setup/rateLimit';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const NOW = new Date('2026-12-06T09:00:00.000Z');

/** A caller from one address. Better Auth's `getIP` reads `x-forwarded-for` before its test fallback. */
async function callerFrom(address: string, bearer: string | null = null) {
  const headers = new Headers({ 'x-forwarded-for': address });
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: NOW }));
}

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
  resetSetupLimiterForTests();
});
afterAll(async () => {
  await harness.close();
});

describe('setup.saveServer (redesign 3.7c, E14)', () => {
  it('saves the server step without a session while the instance has no account', async () => {
    const caller = await callerFrom('10.0.0.1');
    await expect(caller.setup.saveServer({ name: 'Casa Rossi', mode: 'invite' })).resolves.toEqual(
      { ok: true },
    );
  });

  it('refuses every caller once an account exists, with a session or without', async () => {
    const ada = await createTestSession(harness.db, 'Ada', 'admin');
    for (const caller of [await callerFrom('10.0.0.2'), await callerFrom('10.0.0.3', ada.bearer)]) {
      await expect(caller.setup.saveServer({ name: 'Presa', mode: 'open' })).rejects.toMatchObject(
        { code: 'BAD_REQUEST', message: 'alreadySetUp' },
      );
    }
  });

  it('limits each address to SETUP_REQUESTS_PER_MINUTE calls a minute', async () => {
    await createTestSession(harness.db);
    const caller = await callerFrom('10.0.0.5');
    for (let call = 0; call < SETUP_REQUESTS_PER_MINUTE; call += 1) {
      await expect(caller.setup.saveServer({ name: '', mode: 'invite' })).rejects.toMatchObject({
        message: 'alreadySetUp',
      });
    }
    await expect(caller.setup.saveServer({ name: '', mode: 'invite' })).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
      message: 'rateLimited',
    });
    // Another address has a window of its own.
    const other = await callerFrom('10.0.0.6');
    await expect(other.setup.saveServer({ name: '', mode: 'invite' })).rejects.toMatchObject({
      message: 'alreadySetUp',
    });
  });
});
```

- [x] **Step 2: Run the tests to see them fail**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/setup.test.ts`
Expected: FAIL — `../../setup/rateLimit` does not exist.

- [x] **Step 3: Write the limiter**

Create `apps/web/src/server/setup/rateLimit.ts`:

```ts
import { getIP } from 'better-auth/api';
import { env } from '../env';
import { createFixedWindowLimiter } from '../mcp/rateLimit';

/**
 * Redesign 3.7c (C11): the calls of `/setup` that run without a session, for each caller address. Ten a minute is
 * far more than a person needs to save one step, and few enough to stop a script. In memory and per process, like
 * the MCP limiter and Better Auth's own (§18).
 */
export const SETUP_REQUESTS_PER_MINUTE = 10;

const limiter = createFixedWindowLimiter({ max: SETUP_REQUESTS_PER_MINUTE, windowMs: 60_000 });

/**
 * The caller address as Better Auth reads it for its own limits (`auth.ts`: `x-forwarded-for`, `TRUSTED_PROXIES`).
 * No trustworthy address shares the key `unknown`: the wizard is open only while the instance has no account.
 */
export function allowSetupRequest(headers: Headers, now: Date): boolean {
  const address =
    getIP(headers, {
      advanced: {
        ipAddress: { ipAddressHeaders: ['x-forwarded-for'], trustedProxies: env().trustedProxies },
      },
    }) ?? 'unknown';
  return limiter.allow(address, now.getTime()).allowed;
}

export function resetSetupLimiterForTests(): void {
  limiter.reset();
}
```

- [x] **Step 4: Add `publicProcedure`**

In `apps/web/src/server/trpc/init.ts`, after line 23 (`export const createCallerFactory = t.createCallerFactory;`)
add:

```ts

/**
 * A procedure with no session (redesign 3.7c, C11). Only `/setup` uses it, while the instance has no account. Each
 * one has a rate limit and a guard of its own: nothing here checks who calls.
 */
export const publicProcedure = t.procedure;
```

- [x] **Step 5: Write the router and mount it**

Create `apps/web/src/server/trpc/routers/setup.ts`:

```ts
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { allowSetupRequest } from '../../setup/rateLimit';
import { SETUP_MODES, saveSetupServer } from '../../setup/write';
import { publicProcedure, router } from '../init';
import { unwrapWrite, WriteFailed } from '../writeFailed';

/** The limit runs before the input check, so a malformed call counts too. */
const limitedProcedure = publicProcedure.use(({ ctx, next }) => {
  if (!allowSetupRequest(ctx.headers, ctx.now)) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: 'rateLimited',
      cause: new WriteFailed('rateLimited'),
    });
  }
  return next();
});

/**
 * `/setup` (0.3h, redesign 3.7c E14). No session exists yet: `saveSetupServer` refuses with `alreadySetUp` by
 * itself once an account exists, so the guard is inside the write, not in the procedure.
 */
export const setupRouter = router({
  saveServer: limitedProcedure
    .input(z.object({ name: z.string().max(60), mode: z.enum(SETUP_MODES) }))
    .mutation(async ({ ctx, input }) => unwrapWrite(await saveSetupServer(ctx.db, input, ctx.now))),
});
```

In `apps/web/src/server/trpc/router.ts`, add `import { setupRouter } from './routers/setup';` after the
`searchRouter` import, and add `setup: setupRouter,` after `search: searchRouter,`.

- [x] **Step 6: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/setup.test.ts src/server/setup/write.test.ts`
Expected: every test passes.

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

- [x] **Step 7: Format and commit**

Run: `rtk proxy pnpm exec biome check --write apps/web/src/server/setup/rateLimit.ts apps/web/src/server/trpc`
Expected: no `lint/…` line.

```bash
git add -- apps/web/src/server/setup/rateLimit.ts apps/web/src/server/trpc/routers/setup.ts apps/web/src/server/trpc/routers/setup.test.ts
git commit -m "feat(web): setup server step on tRPC with a rate limit" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/setup/rateLimit.ts apps/web/src/server/trpc/routers/setup.ts apps/web/src/server/trpc/routers/setup.test.ts apps/web/src/server/trpc/init.ts apps/web/src/server/trpc/router.ts
```

---

### Task 7: Exactly one first admin

**Files:**
- Modify: `apps/web/src/server/auth/registration.ts:5`, `:8`, `:99-101`, `:151-158`
- Modify: `apps/web/src/server/auth/registration.test.ts`

- [x] **Step 1: Write the failing test**

In `apps/web/src/server/auth/registration.test.ts`:

1. Replace line 6 (`import { MEMBER_ROLE } from './admin';`) with:

```ts
import type { RegistrationMode } from '../env';
import { ADMIN_ROLE, MEMBER_ROLE } from './admin';
```

2. Before the last line of the file (the `});` that closes `describe('completeRegistration', …)`), add:

```ts

  /**
   * Redesign 3.7c (E14, C14): two people open `/setup` on an empty instance and create an account at the same
   * moment. Both pass «no account yet» before either row exists. `claimRoleForNewUser` makes one of them the admin;
   * the other must not stay as a member nobody invited.
   */
  describe('two first accounts at once', () => {
    const racers = [
      { id: '22222222-2222-4222-8222-222222222222', name: 'Ada', email: 'ada@example.com' },
      { id: '33333333-3333-4333-8333-333333333333', name: 'Grace', email: 'grace@example.com' },
    ] as const;

    /**
     * Lockstep: the first racer writes its row only after the second has reached `createUser` (so both counted no
     * account), and the second writes only after the first has finished. The database work stays in order.
     */
    function lockstep(db: ServerDatabase) {
      const store = storeFor(db);
      let secondArrived: () => void = () => undefined;
      const arrived = new Promise<void>((resolve) => {
        secondArrived = resolve;
      });
      let firstDone: () => void = () => undefined;
      const done = new Promise<void>((resolve) => {
        firstDone = resolve;
      });
      const first: UserStore = {
        findUserById: store.findUserById,
        createUser: async (input) => {
          await arrived;
          return store.createUser(input);
        },
      };
      const second: UserStore = {
        findUserById: store.findUserById,
        createUser: async (input) => {
          secondArrived();
          await done;
          return store.createUser(input);
        },
      };
      return { first, second, firstDone };
    }

    async function race(mode: RegistrationMode) {
      const { first, second, firstDone } = lockstep(harness.db);
      const [ada, grace] = racers;
      const one = completeRegistration(harness.db, {
        mode,
        context: context({ name: ada.name, email: ada.email }),
        resolved: { id: ada.id, name: ada.name },
        store: first,
        now: new Date(),
      }).finally(firstDone);
      const two = completeRegistration(harness.db, {
        mode,
        context: context({ name: grace.name, email: grace.email }),
        resolved: { id: grace.id, name: grace.name },
        store: second,
        now: new Date(),
      });
      return Promise.allSettled([one, two]);
    }

    it.each(['invite', 'closed', 'first-user'] as const)(
      'under %s, one becomes the admin and the other is refused and removed',
      async (mode) => {
        const [one, two] = await race(mode);
        expect(one.status).toBe('fulfilled');
        expect(two.status).toBe('rejected');
        expect(two.status === 'rejected' ? two.reason : null).toMatchObject({
          body: { code: 'registration_closed' },
        });
        const rows = await harness.db.select({ id: user.id, role: user.role }).from(user);
        expect(rows).toEqual([{ id: racers[0].id, role: ADMIN_ROLE }]);
      },
    );

    it('under open, both accounts stay and one of them is the admin', async () => {
      const results = await race('open');
      expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
      const roles = (await harness.db.select({ role: user.role }).from(user))
        .map((row) => row.role)
        .sort();
      expect(roles).toEqual([ADMIN_ROLE, MEMBER_ROLE].sort());
    });
  });
```

- [x] **Step 2: Run the test to see it fail**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/auth/registration.test.ts`
Expected: FAIL — under `invite`, `closed` and `first-user` both registrations succeed and two rows stay.

- [x] **Step 3: Remove the second first account**

In `apps/web/src/server/auth/registration.ts`:

1. Replace line 5 with `import { claimRoleForNewUser, deleteUser, MEMBER_ROLE } from './admin';`.
2. Replace line 8 with `import { registrationAllowed, registrationRequiresInvite, userCount } from './policy';`.
3. After line 101 (the `}` that closes `if (!(await registrationAllowed(db, mode))) {` in `completeRegistration`)
   add:

```ts
  /**
   * Redesign 3.7c (E14, C14): an account let in only because the instance is empty — `/setup`'s first account under
   * `invite`, `closed` or `first-user`. Two such registrations can both pass this count before either row exists.
   * The one that does not become the admin is removed below, so exactly one person sets the instance up. `open`
   * lets everybody in, so its second account stays, as a member.
   */
  const admittedAsFirst = mode !== 'open' && (await userCount(db)) === 0;
```

4. Replace lines 151–158 (the `try { await claimRoleForNewUser(db, created.id); } catch (error) { … }` block) with:

```ts
  let role: string | null = null;
  try {
    role = await claimRoleForNewUser(db, created.id);
  } catch (error) {
    log('auth', 'the new account was written but its role was not claimed', {
      user: shortId(created.id),
      error: String(error),
    });
  }
  if (admittedAsFirst && role === MEMBER_ROLE) {
    // Another «first account» won the lock. This one holds no invite and was let in only by the empty instance,
    // which is no longer empty: remove it rather than leave a member nobody invited.
    await deleteUser(db, created.id);
    log('auth', 'a second first account lost the race for the instance and was removed', {
      user: shortId(created.id),
    });
    throw refuse('FORBIDDEN', 'registration_closed', 'This server is not accepting new accounts');
  }
```

Check the line numbers first with `rtk grep -n "registrationAllowed(db, mode)\|claimRoleForNewUser" apps/web/src/server/auth/registration.ts`.
If 3.7b moved them, apply the same changes at the new lines.

- [x] **Step 4: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/auth/registration.test.ts src/server/auth/admin.test.ts src/server/auth/registrationGate.test.ts`
Expected: every test passes, the four new ones too. «keeps the account when the role cannot be claimed» still
passes: it runs under `open`.

- [x] **Step 5: Format and commit**

Run: `rtk proxy pnpm exec biome check --write apps/web/src/server/auth/registration.ts apps/web/src/server/auth/registration.test.ts`
Expected: no `lint/…` line.

```bash
git commit -m "fix(web): one admin when two first accounts register together" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/auth/registration.ts apps/web/src/server/auth/registration.test.ts
```

---

### Task 8: The first-run island

**Files:**
- Create: `apps/web/app/onboarding/FirstRunFlow.tsx`, `FirstRunSteps.tsx`, `FirstRunImport.tsx`,
  `FirstRunPreview.tsx`, `firstRun.module.css`
- Rewrite: `apps/web/app/onboarding/page.tsx`, `apps/web/app/onboarding/layout.tsx`
- Delete: `apps/web/app/onboarding/OnboardingFlow.tsx`, `onboarding.module.css`, `actions.ts`
- Modify: `apps/web/e2e/support/onboarding.ts` (whole file), `apps/web/e2e/home-stats.spec.ts:153`

No unit test: the step rules are core's (3.7a tests), the write is Task 4's. `first-run.spec.ts` (Task 10) covers
the screens.

- [x] **Step 1: Check that 3.7b is done**

Run: `ls apps/web/src/ui/auth/AuthSplit.tsx apps/web/src/ui/auth/AuthKit.tsx apps/web/src/ui/auth/authUi.module.css`
Expected: the three files exist. If not, stop: 3.7b comes first.

Run: `rtk grep -n "export function\|asideNarrow" apps/web/src/ui/auth/AuthSplit.tsx apps/web/src/ui/auth/AuthKit.tsx`
Expected: `AuthSplit` with `instance`, `back`, `aside`, `asideNarrow`; `StepDots`, `BackButton`, `InlineError`. If a
prop differs, follow 3.7b's file and fix this plan in the same commit.

- [x] **Step 2: Write the styles**

Create `apps/web/app/onboarding/firstRun.module.css`:

```css
/*
 * Redesign 3.7 (accesso.html): the parts of the web first run. The frame and the shared classes (title, lede,
 * form, fields, done, check) are `src/ui/auth`. Colours, radii and font sizes come from the `@saldo/ui` tokens.
 */

/* «Come vuoi iniziare?» (mockup `.xopts`): a tap on a row goes on. */
.options {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
  color: var(--color-text);
  text-align: left;
}

.option:active {
  scale: 0.98;
}

@media (hover: hover) and (pointer: fine) {
  .option:hover {
    border-color: var(--color-border-strong);
  }
}

.optionIcon {
  flex: none;
  width: var(--layout-icon-box);
  height: var(--layout-icon-box);
  display: grid;
  place-items: center;
  border-radius: var(--radius-icon-box);
  background: var(--color-raised);
}

.optionText {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.optionTitle {
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-medium);
}

.optionHint {
  font-size: var(--font-size-footnote);
  line-height: 1.4;
  color: var(--color-text-muted);
}

.optionChevron {
  flex: none;
  color: var(--color-text-faint);
}

/* The restore sentence (E12). Always in the page, so a screen reader hears it when it fills. */
.note {
  min-height: 1lh;
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

.timeline {
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

/* The cycle days (mockup `.xdays`): seven a row. */
.days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.day {
  height: var(--layout-control-height);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-input);
  background: var(--color-card);
  font-size: var(--font-size-control);
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}

.day[aria-checked="true"] {
  border-color: var(--color-text);
  box-shadow: inset 0 0 0 1px var(--color-text);
  font-weight: var(--font-weight-semibold);
}

.currencyLine {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

.count {
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

/* The Home preview (mockup `preview()`), in the right column of the frame. */
.preview {
  width: 100%;
  max-width: 360px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.previewEyebrow {
  font-size: var(--font-size-caption);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-muted);
}

.previewCard {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: var(--layout-card-padding);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.previewRange {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

.previewLabel {
  margin-top: 4px;
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

/* A5: the faint 0 of a period with no row, as `HomeRemaining` draws it. */
.previewFigure {
  color: var(--color-text-faint);
}

.previewNote {
  font-size: var(--font-size-figure-note);
  line-height: 1.45;
  color: var(--color-text-faint);
}

.previewDetail {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--color-border);
}

.previewAccount {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--font-size-body);
}

.previewAccountName {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.previewIcons {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.previewMore {
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

.previewHint {
  font-size: var(--font-size-figure-note);
  line-height: 1.45;
  color: var(--color-text-faint);
}

/* Below 900 px the preview sits above the form (`asideNarrow="above"`): its period part only, a small card (C8). */
@media (max-width: 899px) {
  .preview {
    max-width: none;
  }

  .previewEyebrow,
  .previewNote,
  .previewDetail,
  .previewHint {
    display: none;
  }
}
```

- [x] **Step 3: Write the preview**

Create `apps/web/app/onboarding/FirstRunPreview.tsx`:

```tsx
import type { CurrencyCode, FirstRunSummary, LocalDate } from '@saldo/core';
import { type AppLocale, formatPeriodRange } from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import { accountTypeColorIndex, accountTypeIcons, type IconName } from '@saldo/ui';
import { AmountText } from '../../src/ui/AmountText';
import { IconBox } from '../../src/ui/IconBox';
import { ProgressBar } from '../../src/ui/ProgressBar';
import own from './firstRun.module.css';

/**
 * The live Home preview of the first run (redesign 3.7, E6, A5; mockup `preview()`). The figure is the faint 0 that
 * Home shows on a period with no row; the account row and the category icons follow the answers. On the import path
 * the accounts and the categories come from the file, so only the period part shows (C8).
 */
export function FirstRunPreview({
  t,
  locale,
  currency,
  today,
  summary,
  withAccount,
}: {
  t: Translate;
  locale: AppLocale;
  currency: CurrencyCode;
  today: LocalDate;
  summary: FirstRunSummary;
  withAccount: boolean;
}) {
  return (
    <section className={own.preview} aria-label={t('onboarding.previewTitle')}>
      <p className={own.previewEyebrow}>{t('onboarding.previewTitle')}</p>
      <div className={own.previewCard}>
        <p className={own.previewRange}>
          <span>{formatPeriodRange(summary.range, locale, today)}</span>
          <span>{t('home.dayOf', { elapsed: summary.elapsed, length: summary.length })}</span>
        </p>
        <p className={own.previewLabel}>{t('home.remaining')}</p>
        <span className={own.previewFigure}>
          <AmountText minor={0} currency={currency} locale={locale} size="heroCard" muted />
        </span>
        <ProgressBar ratio={0} />
        <p className={own.previewNote}>{t('home.noMovementNote')}</p>
        {withAccount ? (
          <div className={own.previewDetail}>
            <div className={own.previewAccount}>
              <IconBox
                name={accountTypeIcons[summary.account.type]}
                colorIndex={accountTypeColorIndex[summary.account.type]}
              />
              <span className={own.previewAccountName}>{summary.account.name}</span>
              <AmountText
                minor={summary.account.balance}
                currency={currency}
                locale={locale}
                size="body"
              />
            </div>
            {/* The icons repeat the categories step: a picture, not a list to read. */}
            <ul className={own.previewIcons} aria-hidden="true">
              {summary.categories.map((category) => (
                <li key={category.key}>
                  <IconBox name={category.icon as IconName} colorIndex={category.colorIndex} />
                </li>
              ))}
              {summary.moreCategories > 0 ? (
                <li className={own.previewMore}>
                  {t('onboarding.previewMore', { count: summary.moreCategories })}
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </div>
      <p className={own.previewHint}>{t('onboarding.previewHint')}</p>
    </section>
  );
}
```

- [x] **Step 4: Write the steps**

Create `apps/web/app/onboarding/FirstRunSteps.tsx`:

```tsx
'use client';

import {
  ACCOUNT_NAME_MAX,
  type CurrencyCode,
  CYCLE_START_DAY_CHOICES,
  FIRST_RUN_ACCOUNT_TYPES,
  type FirstRunAccountType,
  type FirstRunPath,
  getCurrency,
  type LocalDate,
  PERIOD_KINDS,
  PICKABLE_SEED_CATEGORIES,
  type PeriodKind,
  periodContaining,
} from '@saldo/core';
import { type AppLocale, formatDayMonth, formatMoneyParts } from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import { accountTypeColorIndex, accountTypeIcons, type IconName } from '@saldo/ui';
import { type ReactNode, type Ref, useState } from 'react';
import { AmountField } from '../../src/ui/AmountField';
import kit from '../../src/ui/auth/authUi.module.css';
import { Button } from '../../src/ui/Button';
import { ChipGroup } from '../../src/ui/form/ChipGroup';
import { ChoiceTiles } from '../../src/ui/form/ChoiceTiles';
import { Icon } from '../../src/ui/Icon';
import { paletteIndex } from '../../src/ui/IconBox';
import { Select } from '../../src/ui/Select';
import { TextField } from '../../src/ui/TextField';
import own from './firstRun.module.css';

/** A row of the currency `Select`, named on the server (`currencyName` is in the root of `@saldo/i18n`). */
export interface CurrencyOption {
  value: CurrencyCode;
  label: string;
  group: string;
}

/** What an amount field of `currency` needs: decimals, separator, symbol, and `0` or `0,00` as placeholder. */
export function amountFieldParts(currency: CurrencyCode, locale: AppLocale) {
  const { minorDigits } = getCurrency(currency);
  const parts = formatMoneyParts(0, currency, locale);
  return {
    minorDigits,
    decimalSeparator: parts.decimalSeparator,
    symbol: parts.symbol,
    symbolPosition: parts.symbolPosition,
    placeholder: minorDigits === 0 ? '0' : `0${parts.decimalSeparator}${'0'.repeat(minorDigits)}`,
  };
}

/** The heading of a step. It takes the focus when the step opens (E18, lesson «focus on the step heading»). */
export function StepHeading({
  title,
  body,
  headingRef,
}: {
  title: string;
  body?: string;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <>
      <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
        {title}
      </h1>
      {body === undefined ? null : <p className={kit.lede}>{body}</p>}
    </>
  );
}

const START_OPTIONS = [
  {
    value: 'fresh',
    icon: 'plus',
    title: 'onboarding.startFresh',
    hint: 'onboarding.startFreshHint',
  },
  {
    value: 'import',
    icon: 'inbox',
    title: 'onboarding.startImport',
    hint: 'onboarding.startImportHint',
  },
  {
    value: 'restore',
    icon: 'archive',
    title: 'onboarding.startRestore',
    hint: 'onboarding.startRestoreHint',
  },
] as const;

/** «Come vuoi iniziare?» (E7, E12). Restore is a phone action: its row shows one sentence and stays here. */
export function StartStep({
  t,
  heading,
  restoreAsked,
  onChoose,
  onRestore,
}: {
  t: Translate;
  heading: ReactNode;
  restoreAsked: boolean;
  onChoose: (path: FirstRunPath) => void;
  onRestore: () => void;
}) {
  return (
    <>
      {heading}
      <ul className={own.options}>
        {START_OPTIONS.map((option) => (
          <li key={option.value}>
            <button
              type="button"
              className={own.option}
              onClick={() => (option.value === 'restore' ? onRestore() : onChoose(option.value))}
            >
              <span className={own.optionIcon}>
                <Icon name={option.icon} size={18} />
              </span>
              <span className={own.optionText}>
                <span className={own.optionTitle}>{t(option.title)}</span>
                <span className={own.optionHint}>{t(option.hint)}</span>
              </span>
              <Icon name="chevR" size={16} className={own.optionChevron} />
            </button>
          </li>
        ))}
      </ul>
      <p className={own.note} role="status">
        {restoreAsked ? t('onboarding.restoreOnPhone') : ''}
      </p>
    </>
  );
}

/** «In questo momento va dal … al …»: the period that the answers give today. */
function Timeline({
  t,
  locale,
  periodKind,
  cycleStartDay,
  today,
}: {
  t: Translate;
  locale: AppLocale;
  periodKind: PeriodKind;
  cycleStartDay: number;
  today: LocalDate;
}) {
  const range = periodContaining({ kind: periodKind, startDay: cycleStartDay }, today);
  return (
    <p className={own.timeline}>
      {t(periodKind === 'cycle' ? 'onboarding.cycleTimeline' : 'onboarding.periodTimeline', {
        start: formatDayMonth(range.start, locale),
        end: formatDayMonth(range.end, locale),
      })}
    </p>
  );
}

/** «Come segui le spese?» (E8): the four kinds in `PERIOD_KINDS` order, two a row (mockup `.xkinds`). */
export function PeriodStep({
  t,
  locale,
  heading,
  periodKind,
  cycleStartDay,
  today,
  onKind,
}: {
  t: Translate;
  locale: AppLocale;
  heading: ReactNode;
  periodKind: PeriodKind;
  cycleStartDay: number;
  today: LocalDate;
  onKind: (kind: PeriodKind) => void;
}) {
  return (
    <>
      {heading}
      <ChoiceTiles
        label={t('onboarding.periodTitle')}
        columns={2}
        selected={periodKind}
        onSelect={onKind}
        tiles={PERIOD_KINDS.map((kind) => ({
          value: kind,
          title: t(`period.kind_${kind}`),
          note: t(`period.kindBody_${kind}`),
        }))}
      />
      <Timeline
        t={t}
        locale={locale}
        periodKind={periodKind}
        cycleStartDay={cycleStartDay}
        today={today}
      />
    </>
  );
}

/** «Quando inizia il tuo mese?» (E9): the days of `CYCLE_START_DAY_CHOICES`, seven a row (mockup `.xdays`). */
export function CycleDayStep({
  t,
  locale,
  heading,
  cycleStartDay,
  today,
  onDay,
}: {
  t: Translate;
  locale: AppLocale;
  heading: ReactNode;
  cycleStartDay: number;
  today: LocalDate;
  onDay: (day: number) => void;
}) {
  return (
    <>
      {heading}
      <div className={own.days} role="radiogroup" aria-label={t('onboarding.cycleTitle')}>
        {CYCLE_START_DAY_CHOICES.map((day) => (
          // biome-ignore lint/a11y/useSemanticElements: a styled button in a radiogroup, as `ChoiceTiles`.
          <button
            key={day}
            type="button"
            role="radio"
            aria-checked={day === cycleStartDay}
            className={own.day}
            onClick={() => onDay(day)}
          >
            {day}
          </button>
        ))}
      </div>
      <Timeline
        t={t}
        locale={locale}
        periodKind="cycle"
        cycleStartDay={cycleStartDay}
        today={today}
      />
    </>
  );
}

/** «Il tuo primo conto» (E10, A3, A4): four tiles, and the name that follows the type until the user types one. */
export function AccountStep({
  t,
  heading,
  accountType,
  accountName,
  defaultName,
  onType,
  onName,
}: {
  t: Translate;
  heading: ReactNode;
  accountType: FirstRunAccountType;
  accountName: string;
  defaultName: string;
  onType: (type: FirstRunAccountType) => void;
  onName: (name: string) => void;
}) {
  return (
    <>
      {heading}
      <div className={kit.fields}>
        <ChoiceTiles
          label={t('onboarding.accountType')}
          columns={2}
          selected={accountType}
          onSelect={onType}
          tiles={FIRST_RUN_ACCOUNT_TYPES.map((type) => ({
            value: type,
            title: t(`accountTypes.${type}`),
            icon: accountTypeIcons[type],
            colour: `var(--category-${paletteIndex(accountTypeColorIndex[type])})`,
          }))}
        />
        <TextField
          label={t('onboarding.accountName')}
          placeholder={defaultName}
          value={accountName}
          onChange={(event) => onName(event.target.value)}
          maxLength={ACCOUNT_NAME_MAX}
          autoComplete="off"
        />
      </div>
    </>
  );
}

/** The currency `Select` of the balance step (C6) and of the import path's currency step. */
export function CurrencySelect({
  t,
  currencies,
  currency,
  onCurrency,
}: {
  t: Translate;
  currencies: readonly CurrencyOption[];
  currency: CurrencyCode;
  onCurrency: (currency: CurrencyCode) => void;
}) {
  return (
    <Select
      label={t('onboarding.accountCurrency')}
      value={currency}
      options={currencies.map((option) => ({ ...option, hint: option.value }))}
      placeholder={t('onboarding.accountCurrency')}
      onChange={(value) => {
        const chosen = currencies.find((option) => option.value === value);
        if (chosen !== undefined) onCurrency(chosen.value);
      }}
    />
  );
}

/** «Quanto hai adesso?»: the balance, with the currency as a line and «Cambia» (C6). */
export function BalanceStep({
  t,
  locale,
  heading,
  currency,
  currencies,
  buffer,
  onBuffer,
  onCurrency,
}: {
  t: Translate;
  locale: AppLocale;
  heading: ReactNode;
  currency: CurrencyCode;
  currencies: readonly CurrencyOption[];
  buffer: string;
  onBuffer: (buffer: string) => void;
  onCurrency: (currency: CurrencyCode) => void;
}) {
  const [changing, setChanging] = useState(false);
  const name = currencies.find((option) => option.value === currency)?.label ?? currency;
  return (
    <>
      {heading}
      <div className={kit.fields}>
        <AmountField
          size="body"
          allowNegative
          sign=""
          label={t('onboarding.accountBalance')}
          buffer={buffer}
          onChange={onBuffer}
          {...amountFieldParts(currency, locale)}
        />
        {changing ? (
          <CurrencySelect
            t={t}
            currencies={currencies}
            currency={currency}
            onCurrency={onCurrency}
          />
        ) : (
          <p className={own.currencyLine}>
            <span>{t('onboarding.currencyLine', { name, code: currency })}</span>
            <Button variant="link" onClick={() => setChanging(true)}>
              {t('recurrence.change')}
            </Button>
          </p>
        )}
      </div>
    </>
  );
}

/** «Scegli le tue categorie» (E11): the 12 tiles of §4.2 as chips, every one on at first. */
export function CategoriesStep({
  t,
  heading,
  selected,
  onToggle,
}: {
  t: Translate;
  heading: ReactNode;
  selected: readonly string[];
  onToggle: (key: string) => void;
}) {
  return (
    <>
      {heading}
      <p className={own.count} aria-live="polite">
        {t('onboarding.categoriesSelected', { count: selected.length })}
      </p>
      <ChipGroup
        label={t('onboarding.categoriesTitle')}
        selected={selected}
        onToggle={onToggle}
        options={PICKABLE_SEED_CATEGORIES.map((category) => ({
          value: category.nameKey,
          label: t(`seed.${category.nameKey}`),
          icon: category.icon as IconName,
          colour: `var(--category-${paletteIndex(category.colorIndex)})`,
        }))}
      />
    </>
  );
}

/** «Tutto pronto»: the check, the heading and the summary sentence. No «Indietro»: the write is done (A2). */
export function DoneStep({ heading }: { heading: ReactNode }) {
  return (
    <div className={kit.done}>
      <span className={kit.check} aria-hidden="true">
        <Icon name="check" size={26} />
      </span>
      {heading}
    </div>
  );
}
```

- [x] **Step 5: Write the import steps**

Create `apps/web/app/onboarding/FirstRunImport.tsx`:

```tsx
'use client';

import type { ImportMapping } from '@saldo/core';
import type { ReactNode } from 'react';
import { type LoadedImportFile, NO_CHOICES } from '../../src/features/import/importFile';
import type { FirstRunImportPreview } from '../../src/server/write/onboarding';
import { AmountField } from '../../src/ui/AmountField';
import kit from '../../src/ui/auth/authUi.module.css';
import { ColumnsStep } from '../(app)/profile/import/ColumnsStep';
import { FileStep } from '../(app)/profile/import/FileStep';
import type { ImportEnv } from '../(app)/profile/import/ImportView';
import { PreviewStep } from '../(app)/profile/import/PreviewStep';
import { StepList } from '../(app)/profile/import/StepList';
import { amountFieldParts } from './FirstRunSteps';

/** The inner wizard of the file step (3.7a A1): File, Colonne, Anteprima, as 3.6e. */
export type ImportStage = 'file' | 'columns' | 'preview';

/** «Il tuo export» (E13): the 3.6e pieces, with no row to match a value to (C5). */
export function ImportFileStep({
  env,
  heading,
  stage,
  file,
  mapping,
  preview,
  busy,
  onLoad,
  onError,
  onMapping,
  onChangeFile,
}: {
  env: ImportEnv;
  heading: ReactNode;
  stage: ImportStage;
  file: LoadedImportFile | null;
  mapping: ImportMapping | null;
  preview: FirstRunImportPreview | null;
  busy: boolean;
  onLoad: (name: string, text: string) => void;
  onError: (reason: string) => void;
  onMapping: (mapping: ImportMapping) => void;
  onChangeFile: () => void;
}) {
  let body: ReactNode;
  if (stage === 'file' || file === null || mapping === null) {
    body = <FileStep env={env} file={file} onLoad={onLoad} onError={onError} />;
  } else if (stage === 'columns' || preview === null) {
    body = (
      <ColumnsStep
        env={env}
        file={file}
        mapping={mapping}
        accounts={[]}
        onMapping={onMapping}
        onChangeFile={onChangeFile}
      />
    );
  } else {
    body = (
      <PreviewStep env={env} preview={preview} choices={NO_CHOICES} busy={busy} values={false} />
    );
  }
  return (
    <>
      {heading}
      <StepList env={env} current={stage} />
      {body}
    </>
  );
}

/** «Quanto c’è adesso?» (C3): one field for each new account, filled with what its history adds up to. */
export function BalancesStep({
  env,
  heading,
  rows,
  balances,
  onBalance,
}: {
  env: ImportEnv;
  heading: ReactNode;
  rows: FirstRunImportPreview['balances'];
  balances: Readonly<Record<string, string>>;
  onBalance: (name: string, buffer: string) => void;
}) {
  const parts = amountFieldParts(env.currency, env.locale);
  return (
    <>
      {heading}
      <div className={kit.fields}>
        {rows.map((row) => (
          <AmountField
            key={row.name}
            size="body"
            allowNegative
            sign=""
            label={row.name}
            buffer={balances[row.name] ?? ''}
            onChange={(buffer) => onBalance(row.name, buffer)}
            {...parts}
          />
        ))}
      </div>
    </>
  );
}
```

- [x] **Step 6: Write the island**

Create `apps/web/app/onboarding/FirstRunFlow.tsx`:

```tsx
'use client';

import {
  type AccountType,
  accountNameForType,
  amountBufferToMinor,
  type CurrencyCode,
  FIRST_RUN_DEFAULTS,
  type FirstRunAccountType,
  type FirstRunPath,
  type FirstRunStep,
  firstRunStepAction,
  firstRunStepPosition,
  firstRunSteps,
  firstRunSummary,
  getCurrency,
  type ImportMapping,
  type LocalDate,
  minorToAmountBuffer,
  nextFirstRunStep,
  PICKABLE_SEED_CATEGORIES,
  type PeriodKind,
  previousFirstRunStep,
  sanitizeAmountInput,
} from '@saldo/core';
import { type AppLocale, formatDayMonth, formatMoney } from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTRPC } from '../../src/client/trpc';
import { type LoadedImportFile, loadImportFile } from '../../src/features/import/importFile';
import { reasonOf } from '../../src/features/transactions/useTransactionForm';
import type { OnboardingMessages } from '../../src/i18n/onboardingMessages';
import type { InstanceInfo } from '../../src/server/instance';
import type { FirstRunImportPreview } from '../../src/server/write/onboarding';
import { BackButton, InlineError, StepDots } from '../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../src/ui/auth/AuthSplit';
import kit from '../../src/ui/auth/authUi.module.css';
import { Button } from '../../src/ui/Button';
import { errorText, type ImportEnv } from '../(app)/profile/import/ImportView';
import { BalancesStep, ImportFileStep, type ImportStage } from './FirstRunImport';
import { FirstRunPreview } from './FirstRunPreview';
import {
  AccountStep,
  BalanceStep,
  CategoriesStep,
  type CurrencyOption,
  CurrencySelect,
  CycleDayStep,
  DoneStep,
  PeriodStep,
  StartStep,
  StepHeading,
} from './FirstRunSteps';

/** The browser's zone (§17.1.5), read when the user sends, never during a render. */
function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

interface Props {
  instance: InstanceInfo;
  locale: AppLocale;
  /** The server's «today» in the instance's zone: the user has no zone yet. */
  today: LocalDate;
  currencies: readonly CurrencyOption[];
  messages: OnboardingMessages;
}

/**
 * The web first run (redesign 3.7, E7–E13). The steps come from core (`firstRunSteps`, platform `'web'`); the
 * right column is the Home preview (`firstRunSummary`). The step before «Tutto pronto» writes through
 * `onboarding.finish`, in one transaction (A2, E13). No query: the page prefetches nothing (C10).
 */
export function FirstRunFlow({ instance, locale, today, currencies, messages }: Props) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const router = useRouter();
  const trpc = useTRPC();
  const importPreview = useMutation(trpc.onboarding.importPreview.mutationOptions());
  const finish = useMutation(trpc.onboarding.finish.mutationOptions());
  const defaultName = useCallback(
    (type: AccountType) => t(`accounts.namePlaceholder.${type}`),
    [t],
  );

  const [path, setPath] = useState<FirstRunPath>('fresh');
  const [step, setStep] = useState<FirstRunStep>('start');
  const [periodKind, setPeriodKind] = useState<PeriodKind>(FIRST_RUN_DEFAULTS.periodKind);
  const [cycleStartDay, setCycleStartDay] = useState(FIRST_RUN_DEFAULTS.cycleStartDay);
  const [currency, setCurrency] = useState<CurrencyCode>(FIRST_RUN_DEFAULTS.currency);
  const [accountType, setAccountType] = useState<FirstRunAccountType>(
    FIRST_RUN_DEFAULTS.accountType,
  );
  const [accountName, setAccountName] = useState(() =>
    defaultName(FIRST_RUN_DEFAULTS.accountType),
  );
  const [balanceBuffer, setBalanceBuffer] = useState('');
  const [selected, setSelected] = useState<readonly string[]>(
    FIRST_RUN_DEFAULTS.selectedCategoryKeys,
  );
  const [restoreAsked, setRestoreAsked] = useState(false);
  const [importStage, setImportStage] = useState<ImportStage>('file');
  const [file, setFile] = useState<LoadedImportFile | null>(null);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [preview, setPreview] = useState<FirstRunImportPreview | null>(null);
  const [balances, setBalances] = useState<Readonly<Record<string, string>>>({});
  const [imported, setImported] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const steps = useMemo(
    () => firstRunSteps({ platform: 'web', path, periodKind }),
    [path, periodKind],
  );
  const position = firstRunStepPosition(steps, step);
  const action = firstRunStepAction(steps, step);
  const busy = importPreview.isPending || finish.isPending;
  const { minorDigits } = getCurrency(currency);
  const env = useMemo(
    (): ImportEnv => ({
      t,
      count: (key, value, vars) => plural(t, locale, key, value, vars),
      locale,
      currency,
    }),
    [t, locale, currency],
  );
  const summary = firstRunSummary({
    periodKind,
    cycleStartDay,
    today,
    accountName,
    accountType,
    openingBalance: amountBufferToMinor(balanceBuffer, minorDigits),
    selectedCategoryKeys: selected,
    defaultName,
  });

  // The heading of each step and of each stage of the file step takes the focus (lesson «focus on the step
  // heading»). Not on the first render: the page has just loaded.
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const moved = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the step and the stage are the trigger, not a read.
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [step, importStage]);
  // An error takes the focus when it shows (E18).
  useEffect(() => {
    if (error !== null) errorRef.current?.focus();
  }, [error]);

  const go = (next: FirstRunStep | null) => {
    if (next === null) return;
    setError(null);
    setStep(next);
  };

  const choosePath = (next: FirstRunPath) => {
    setPath(next);
    setRestoreAsked(false);
    setError(null);
    setStep('period');
  };

  const canGoBack = step === 'importFile' || previousFirstRunStep(steps, step) !== null;
  const back = () => {
    if (busy) return;
    setError(null);
    if (step === 'importFile' && importStage !== 'file') {
      setImportStage(importStage === 'preview' ? 'columns' : 'file');
      return;
    }
    go(previousFirstRunStep(steps, step));
  };

  /** A refused write (C4): another device finished first, or a reason to show. */
  const failed = (reason: string | null) => {
    if (reason === 'alreadyOnboarded') {
      router.replace('/home');
      return;
    }
    setError(path === 'import' ? errorText(t, reason) : t('web.form.error_unexpected'));
  };

  const changeCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    // The figure keeps only the decimals the new currency has: the server refuses a buffer its field could not type.
    const { minorDigits: digits } = getCurrency(next);
    setBalanceBuffer((buffer) => sanitizeAmountInput(buffer, digits, { allowNegative: true }));
    // A preview in the old currency counts the wrong rows: plan again from «Colonne».
    setPreview(null);
    setImportStage((stage) => (stage === 'preview' ? 'columns' : stage));
  };

  const load = (name: string, text: string) => {
    const loaded = loadImportFile(name, text);
    if (!loaded.ok) {
      setError(errorText(t, loaded.error === 'empty' ? 'empty' : `limit_${loaded.error}`));
      return;
    }
    setError(null);
    setFile(loaded.file);
    setMapping(loaded.mapping);
    setPreview(null);
    setImportStage('columns'); // 3.6e E7: a good file opens «Colonne» at once.
  };

  const runPreview = () => {
    if (file === null || mapping === null) return;
    setError(null);
    importPreview.mutate(
      { currency, timeZone: browserTimeZone(), text: file.text, mapping },
      {
        onSuccess: (result) => {
          setPreview(result.preview);
          setImportStage('preview');
        },
        onError: (caught) => failed(reasonOf(caught)),
      },
    );
  };

  const openBalances = (shown: FirstRunImportPreview) => {
    // A balance typed before a step back stays; a new account starts at what its history adds up to (C3).
    setBalances((current) =>
      Object.fromEntries(
        shown.balances.map((row) => [
          row.name,
          current[row.name] ?? minorToAmountBuffer(row.imported, minorDigits),
        ]),
      ),
    );
    go(nextFirstRunStep(steps, step));
  };

  const finishRun = () => {
    const common = { periodKind, cycleStartDay, currency, timeZone: browserTimeZone() };
    const onSuccess = (result: { imported: number }) => {
      setImported(result.imported);
      go(nextFirstRunStep(steps, step));
    };
    const onError = (caught: unknown) => failed(reasonOf(caught));
    setError(null);
    if (path === 'fresh') {
      finish.mutate(
        {
          path: 'fresh',
          ...common,
          accountName,
          accountType,
          balanceBuffer,
          // In the grid's order, not the order they were tapped in.
          selectedCategoryKeys: PICKABLE_SEED_CATEGORIES.map((category) => category.nameKey).filter(
            (key) => selected.includes(key),
          ),
        },
        { onSuccess, onError },
      );
      return;
    }
    if (file === null || mapping === null) return;
    finish.mutate(
      {
        path: 'import',
        ...common,
        text: file.text,
        mapping,
        balances: Object.entries(balances).map(([name, buffer]) => ({ name, buffer })),
      },
      { onSuccess, onError },
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (action === 'home') {
      router.replace('/home');
      return;
    }
    if (action === 'finish') {
      finishRun();
      return;
    }
    if (step === 'importFile') {
      if (importStage === 'file') {
        if (file !== null) setImportStage('columns');
      } else if (importStage === 'columns') {
        runPreview();
      } else if (preview !== null) {
        openBalances(preview);
      }
      return;
    }
    go(nextFirstRunStep(steps, step));
  };

  const submitLabel =
    action === 'home'
      ? t('onboarding.goHome')
      : action === 'finish'
        ? t('common.start')
        : step === 'importFile' && importStage === 'columns'
          ? t('csvImport.seePreview')
          : t('common.continue');
  const submitDisabled =
    step === 'importFile' &&
    (importStage === 'file'
      ? file === null
      : importStage === 'columns'
        ? mapping === null || mapping.columns.date === null || mapping.columns.amount === null
        : preview === null || preview.summary.imported === 0);

  const heading = (title: string, body?: string) => (
    <StepHeading title={title} body={body} headingRef={headingRef} />
  );
  const range = {
    start: formatDayMonth(summary.range.start, locale),
    end: formatDayMonth(summary.range.end, locale),
  };

  let content: ReactNode;
  switch (step) {
    case 'start':
      content = (
        <StartStep
          t={t}
          heading={heading(t('onboarding.startTitle'), t('onboarding.startBody'))}
          restoreAsked={restoreAsked}
          onChoose={choosePath}
          onRestore={() => setRestoreAsked(true)}
        />
      );
      break;
    case 'period':
      content = (
        <PeriodStep
          t={t}
          locale={locale}
          heading={heading(t('onboarding.periodTitle'), t('onboarding.periodBody'))}
          periodKind={periodKind}
          cycleStartDay={cycleStartDay}
          today={today}
          onKind={setPeriodKind}
        />
      );
      break;
    case 'cycleDay':
      content = (
        <CycleDayStep
          t={t}
          locale={locale}
          heading={heading(t('onboarding.cycleTitle'), t('onboarding.cycleBody'))}
          cycleStartDay={cycleStartDay}
          today={today}
          onDay={setCycleStartDay}
        />
      );
      break;
    case 'account':
      content = (
        <AccountStep
          t={t}
          heading={heading(t('onboarding.accountTitle'), t('onboarding.accountBody'))}
          accountType={accountType}
          accountName={accountName}
          defaultName={defaultName(accountType)}
          onType={(type) => {
            setAccountName((name) =>
              accountNameForType({ name, from: accountType, to: type, defaultName }),
            );
            setAccountType(type);
          }}
          onName={setAccountName}
        />
      );
      break;
    case 'balance':
      content = (
        <BalanceStep
          t={t}
          locale={locale}
          heading={heading(t('onboarding.balanceTitle'), t('onboarding.balanceBody'))}
          currency={currency}
          currencies={currencies}
          buffer={balanceBuffer}
          onBuffer={setBalanceBuffer}
          onCurrency={changeCurrency}
        />
      );
      break;
    case 'categories':
      content = (
        <CategoriesStep
          t={t}
          heading={heading(t('onboarding.categoriesTitle'), t('onboarding.categoriesBody'))}
          selected={selected}
          onToggle={(key) =>
            setSelected((current) =>
              current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
            )
          }
        />
      );
      break;
    case 'importCurrency':
      content = (
        <>
          {heading(t('onboarding.importCurrencyTitle'), t('onboarding.importCurrencyBody'))}
          <CurrencySelect
            t={t}
            currencies={currencies}
            currency={currency}
            onCurrency={changeCurrency}
          />
        </>
      );
      break;
    case 'importFile':
      content = (
        <ImportFileStep
          env={env}
          heading={heading(t('onboarding.importFileTitle'), t('onboarding.importFileBody'))}
          stage={importStage}
          file={file}
          mapping={mapping}
          preview={preview}
          busy={busy}
          onLoad={load}
          onError={(reason) => setError(errorText(t, reason))}
          onMapping={setMapping}
          onChangeFile={() => setImportStage('file')}
        />
      );
      break;
    case 'importBalances':
      content = (
        <BalancesStep
          env={env}
          heading={heading(t('onboarding.importBalancesTitle'), t('onboarding.importBalancesBody'))}
          rows={preview?.balances ?? []}
          balances={balances}
          onBalance={(name, buffer) => setBalances((current) => ({ ...current, [name]: buffer }))}
        />
      );
      break;
    case 'done':
      content = (
        <DoneStep
          heading={heading(
            t('onboarding.doneTitle'),
            path === 'fresh'
              ? plural(t, locale, 'onboarding.doneBody', summary.categoryCount, {
                  account: summary.account.name,
                  amount: formatMoney(summary.account.balance, currency, locale),
                  ...range,
                })
              : plural(t, locale, 'onboarding.doneImportBody', imported, range),
          )}
        />
      );
      break;
    case 'permissions':
      // A phone step: `firstRunSteps` never gives it to the web.
      content = null;
      break;
  }

  return (
    <AuthSplit
      instance={instance}
      back={canGoBack ? <BackButton label={t('common.back')} onClick={back} /> : undefined}
      aside={
        <FirstRunPreview
          t={t}
          locale={locale}
          currency={currency}
          today={today}
          summary={summary}
          withAccount={path === 'fresh'}
        />
      }
      asideNarrow="above"
    >
      {position === null ? null : (
        <StepDots
          position={position}
          label={t('onboarding.step', { current: position.current, total: position.total })}
        />
      )}
      {/* One form, so Enter in a field is the big button of the step. */}
      <form className={kit.form} onSubmit={submit}>
        {content}
        {error === null ? null : <InlineError ref={errorRef} body={error} />}
        {step === 'start' ? null : (
          <Button
            type="submit"
            busy={busy}
            busyLabel={t('common.loading')}
            disabled={submitDisabled}
          >
            {submitLabel}
          </Button>
        )}
      </form>
    </AuthSplit>
  );
}
```

- [x] **Step 7: Rewrite the page and the layout**

Replace the whole of `apps/web/app/onboarding/page.tsx` with:

```tsx
import { COMMON_CURRENCY_CODES, CURRENCY_CODES, type CurrencyCode } from '@saldo/core';
import { catalogs, currencyName } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import { onboardingMessages } from '../../src/i18n/onboardingMessages';
import { userI18n } from '../../src/i18n/server';
import { requireWebUser } from '../../src/server/auth/currentUser';
import { env } from '../../src/server/env';
import { pageInstanceInfo } from '../../src/server/page/instanceSettings';
import { loadUserData } from '../../src/server/userData/load';
import { todayFor } from '../../src/server/userData/today';
import { FirstRunFlow } from './FirstRunFlow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * §17.1.3, redesign 3.7c: a web-first account's first screen. Every page under `(app)` sends an account with no
 * settings here (`readFrame`), and this one sends an onboarded account home — a phone may have finished it
 * meanwhile. The island has no query (C10): the page gives it plain data and its string group.
 */
export default async function OnboardingPage() {
  const user = await requireWebUser();
  const data = await loadUserData(user.id);
  if (data.settings !== null) redirect('/home');
  const { t, locale } = await userI18n(user.id);
  const instance = await pageInstanceInfo();
  // No settings, so no zone of theirs yet: the instance's, for the preview and the timeline only.
  const { today } = todayFor(null, env().defaultTimeZone, new Date());

  const common: readonly CurrencyCode[] = COMMON_CURRENCY_CODES;
  const currencies = [
    ...common.map((code) => ({ code, group: t('currencyPicker.common') })),
    ...CURRENCY_CODES.filter((code) => !common.includes(code)).map((code) => ({
      code,
      group: t('currencyPicker.all'),
    })),
  ].map(({ code, group }) => ({ value: code, label: currencyName(code, locale), group }));

  return (
    <FirstRunFlow
      instance={instance}
      locale={locale}
      today={today}
      currencies={currencies}
      messages={onboardingMessages(catalogs[locale])}
    />
  );
}
```

Replace the whole of `apps/web/app/onboarding/layout.tsx` with:

```tsx
import type { ReactNode } from 'react';
import { TRPCReactProvider } from '../../src/client/trpc';
import styles from '../(auth)/auth.module.css';

/**
 * Decision 11 of 0.3e-1, redesign 3.7c: no top bar, because onboarding comes before the app has anything to put in
 * one. `AuthSplit` fills the window (3.7b B3: `.page:has([data-auth-split])`). The island writes through tRPC, so
 * the layout gives it the client (the `(app)` layout does the same for the app pages).
 */
export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <TRPCReactProvider>
      <main className={styles.page}>{children}</main>
    </TRPCReactProvider>
  );
}
```

- [x] **Step 8: Delete the old flow**

Run: `git rm -- apps/web/app/onboarding/OnboardingFlow.tsx apps/web/app/onboarding/onboarding.module.css apps/web/app/onboarding/actions.ts`
Expected: three `rm` lines.

Run: `rtk grep -rn "finishOnboardingAction\|OnboardingFlow\|onboarding.module.css" apps/web/app apps/web/src apps/web/e2e`
Expected: no match.

- [x] **Step 9: Check that the page prefetches nothing (C10)**

Run: `rtk grep -rn "prefetch(\|HydrateClient\|useSuspenseQuery\|useQuery(" apps/web/app/onboarding`
Expected: no match. If you add a query later, prefetch it in `page.tsx` with the same input as the island.

- [x] **Step 10: Change the e2e helper and the one stale key**

Replace the whole of `apps/web/e2e/support/onboarding.ts` with:

```ts
import { expect, type Page } from '@playwright/test';
import type { Translate } from '@saldo/i18n';

/**
 * The default path through the first run (redesign 3.7c): «Da zero», the calendar month, a checking account with a
 * name and a balance, every category, «Inizia», then «Vai alla Home». Each step waits for its heading to take the
 * focus, so a fill never lands on the step before.
 */
export async function finishOnboarding(
  page: Page,
  t: Translate,
  account: { name: string; balance: string } = { name: 'Conto principale', balance: '1000' },
): Promise<void> {
  await page.getByRole('button', { name: t('onboarding.startFresh') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.periodTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('common.continue') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.accountTitle') })).toBeFocused();
  await page.getByLabel(t('onboarding.accountName')).fill(account.name);
  await page.getByRole('button', { name: t('common.continue') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.balanceTitle') })).toBeFocused();
  await page.getByLabel(t('onboarding.accountBalance')).fill(account.balance);
  await page.getByRole('button', { name: t('common.continue') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.categoriesTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('common.start') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.doneTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('onboarding.goHome') }).click();
}
```

In `apps/web/e2e/home-stats.spec.ts`, line 153, replace `t('seed.firstAccount')` with
`t('accounts.namePlaceholder.checking')`. The helper names the account «Conto principale», which is that key's
`it` value; `seed.firstAccount` stops being read (3.7a A3).

These specs call the helper, directly or through `createMember` (3.7b's `support/members.ts`): `01-setup`,
`accounts-goals`, `admin`, `auth`, `budgets-categories-tags`, `change-email`, `command-palette`, `empty-states`,
`home-stats`, `import`, `profile`, `recurrences`, `shell`, `transactions`. Task 10 runs all of them.

- [x] **Step 11: Typecheck, test, format**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`. A `ReactNode` switch with no `default` is fine: `FirstRunStep` has 11 members and the
switch names each one.

Run: `rtk proxy pnpm --filter web exec vitest run src/ui/clientImports.test.ts`
Expected: pass (no client file imports the root of `@saldo/i18n`).

Run: `rtk proxy pnpm exec biome check --write apps/web/app/onboarding apps/web/e2e/support/onboarding.ts apps/web/e2e/home-stats.spec.ts`
Expected: no `lint/…` line.

- [x] **Step 12: Try the default path**

Run: `pgrep -fl "playwright test"` (expected: no line), then `pnpm --filter web e2e 01-setup.spec.ts`
Expected: 1 passed. The setup project walks `/setup`, then the new `finishOnboarding`.

- [x] **Step 13: Commit**

```bash
git add -- apps/web/app/onboarding
git commit -m "feat(web): first run in the split frame with a live Home preview" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/app/onboarding apps/web/e2e/support/onboarding.ts apps/web/e2e/home-stats.spec.ts
```

---

### Task 9: `/setup` in the frame

**Files:**
- Rewrite: `apps/web/app/setup/SetupFlow.tsx`
- Modify: `apps/web/app/setup/page.tsx` (whole file), `apps/web/app/setup/layout.tsx` (whole file),
  `apps/web/app/setup/setup.module.css` (append)
- Delete: `apps/web/app/setup/actions.ts`
- Modify: `apps/web/e2e/01-setup.spec.ts:11-12`

No unit test: Tasks 6 and 7 test the server step and the race; `01-setup.spec.ts` walks the screens.

- [x] **Step 1: Check the string group**

Run: `rtk grep -n "setup: catalog.setup\|'start'" apps/web/src/i18n/authMessages.ts`
Expected: both lines. If not, do Task 1 Step 3 now and commit it with this task.

- [x] **Step 2: Add the mark class**

Append to `apps/web/app/setup/setup.module.css`:

```css

/* The mark of «Benvenuto» and «Il tuo account» (the old `.passkeyArt` of the auth column), redesign 3.7c. */
.mark {
  width: 72px;
  height: 72px;
  border-radius: var(--radius-dialog);
  background: var(--color-raised);
  display: grid;
  place-items: center;
  color: var(--color-text);
}
```

- [x] **Step 3: Rewrite the flow**

Replace the whole of `apps/web/app/setup/SetupFlow.tsx` with:

```tsx
'use client';

import { makeTranslator } from '@saldo/i18n/translate';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../src/client/authClient';
import { log } from '../../src/client/log';
import { useTRPC } from '../../src/client/trpc';
import {
  CANCELLED_MESSAGE,
  describeAuthError,
  fieldForErrorCode,
} from '../../src/features/auth/authErrors';
import { rememberPasskey } from '../../src/features/auth/lastPasskey';
import { registrationContextJson } from '../../src/features/auth/registrationBody';
import { reasonOf } from '../../src/features/transactions/useTransactionForm';
import type { AuthMessages } from '../../src/i18n/authMessages';
import type { RegistrationMode } from '../../src/server/env';
import type { InstanceInfo } from '../../src/server/instance';
import type { SetupMailStatus } from '../../src/server/setup/state';
import type { SetupMode } from '../../src/server/setup/write';
import { AuthArt } from '../../src/ui/auth/AuthArt';
import { BackButton, InlineError, StepDots } from '../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../src/ui/auth/AuthSplit';
import kit from '../../src/ui/auth/authUi.module.css';
import { Button } from '../../src/ui/Button';
import { Icon } from '../../src/ui/Icon';
import { type ListOption, OptionList } from '../../src/ui/OptionList';
import { TextField } from '../../src/ui/TextField';
import styles from './setup.module.css';

/** Benvenuto, Il tuo server, Il tuo account, Pronto. The dots count only the middle two. */
type Step = 0 | 1 | 2 | 3;

const DOTTED_STEPS = 2;
/** `instanceNameRowSchema`'s limit, checked here so the person is told before the round trip. */
const MAX_NAME_LENGTH = 60;
const COPIED_MS = 2000;

interface Props {
  instance: InstanceInfo;
  messages: AuthMessages;
  initialName: string;
  nameLocked: boolean;
  initialMode: RegistrationMode;
  modeLocked: boolean;
  modeChoices: readonly ListOption<RegistrationMode>[];
  /** «Impostati da REGISTRATION, INSTANCE_NAME», or null when nothing is locked. */
  lockedNote: string | null;
  mail: SetupMailStatus;
  /** The `setup.*` key of the email row, from `emailStatusKey` (a server module). */
  emailStatusKey: string;
  smtpSettingsHref: string;
  /** `FIRST_INVITE_TTL_DAYS`, from a server module (C13). */
  firstInviteTtlDays: number;
}

/** An error, the step it belongs to, and the field it is about. */
interface Refusal {
  step: Step;
  field: 'name' | 'email' | 'displayName' | null;
  title?: string;
  body: string;
}

interface Minted {
  code: string;
  link: string;
  expiresOn: string;
}

/**
 * 0.3h, redesign 3.7c (E14): the first-run wizard in the split frame, with the art column. Its four steps and its
 * strings stay. The server step writes through `setup.saveServer` (no session, rate limited), the first invite
 * through `admin.invites.mint`: the ceremony of step 3 signed this browser in as the admin.
 */
export function SetupFlow({
  instance,
  messages,
  initialName,
  nameLocked,
  initialMode,
  modeLocked,
  modeChoices,
  lockedNote,
  mail,
  emailStatusKey,
  smtpSettingsHref,
  firstInviteTtlDays,
}: Props) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const router = useRouter();
  const trpc = useTRPC();
  const saveServer = useMutation(trpc.setup.saveServer.mutationOptions());
  const mintInvite = useMutation(trpc.admin.invites.mint.mutationOptions());
  const [step, setStep] = useState<Step>(0);
  const [name, setName] = useState(initialName);
  const [mode, setMode] = useState<RegistrationMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [inviteLabel, setInviteLabel] = useState('');
  const [minted, setMinted] = useState<Minted | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = saveServer.isPending || mintInvite.isPending;

  useEffect(() => () => clearTimeout(timer.current), []);

  // The instance name the person is typing, or the resolved one when it is locked or empty.
  const shownInstanceName = nameLocked || name.trim() === '' ? instance.name : name.trim();
  const modeLabel = modeChoices.find((choice) => choice.value === mode)?.label ?? mode;

  // A new step swaps the heading and its fields: the focus goes to the new heading, not to the document.
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const moved = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the step is the trigger, not a read.
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  const shown = refusal !== null && refusal.step === step ? refusal : null;
  // An error takes the focus when it shows (E18).
  useEffect(() => {
    if (shown !== null) errorRef.current?.focus();
  }, [shown]);

  const go = (next: Step) => {
    setRefusal(null);
    setStep(next);
  };

  /** Step 2 → 3: save the server step, then move on. A locked value is skipped by the server. */
  const submitServer = () => {
    if (pending) return;
    if (!nameLocked && name.trim().length > MAX_NAME_LENGTH) {
      setRefusal({
        step: 1,
        field: 'name',
        title: t('setup.errors.invalid'),
        body: t('setup.nameTooLong'),
      });
      return;
    }
    // C12: the server skips a mode that the environment locks; `invite` only passes its input check.
    const sent: SetupMode = modeLocked || mode === 'first-user' ? 'invite' : mode;
    saveServer.mutate(
      { name: name.trim(), mode: sent },
      {
        onSuccess: () => go(2),
        onError: (caught) => {
          const reason = reasonOf(caught);
          if (reason === 'alreadySetUp') {
            // Somebody finished the wizard in another tab or on the phone: the door is `/login` now.
            router.replace('/login');
            return;
          }
          setRefusal({
            step: 1,
            field: null,
            body: t(reason === 'invalid' ? 'setup.errors.invalid' : 'setup.errors.unexpected'),
          });
        },
      },
    );
  };

  const refuseCeremony = (code: string | undefined) => {
    const message = describeAuthError(code);
    const field = fieldForErrorCode(code);
    const closed = message.titleKey === CANCELLED_MESSAGE.titleKey;
    setRefusal({
      step: 2,
      field: field === 'name' ? 'displayName' : field === 'email' ? 'email' : null,
      // A closed prompt is one sentence (3.7b B4), in the words of this wizard (C15).
      title: closed ? undefined : t(message.titleKey),
      body: closed ? t('setup.cancelledBody') : t(message.bodyKey),
    });
  };

  /** Step 3: the ceremony — the same call as `/register`, with no invite: the first account needs none. */
  const createAccount = async () => {
    setRefusal(null);
    if (displayName.trim().length === 0) {
      refuseCeremony('display_name_required');
      return;
    }
    if (!email.includes('@')) {
      refuseCeremony('email_required');
      return;
    }
    setBusy(true);
    const result = await authClient.passkey.addPasskey({
      context: registrationContextJson({
        name: displayName.trim(),
        email: email.trim(),
        invite: null,
      }),
      createSession: true,
      returnWebAuthnResponse: true,
    });
    setBusy(false);
    if (result.error !== null || result.data === null) {
      const failure = result.error;
      const code = failure === null ? undefined : 'code' in failure ? failure.code : undefined;
      log('auth', 'the server refused the first registration', { status: failure?.status, code });
      refuseCeremony(typeof code === 'string' ? code : undefined);
      return;
    }
    const credentialId = 'webauthn' in result ? result.webauthn?.response.id : undefined;
    if (credentialId !== undefined) rememberPasskey(credentialId);
    go(3);
  };

  /** Step 4 (decision 6, C13): the admin's first invite; the server formats its expiry. */
  const mint = () => {
    if (pending) return;
    mintInvite.mutate(
      { label: inviteLabel.trim(), ttlDays: firstInviteTtlDays },
      {
        onSuccess: (result) => {
          setRefusal(null);
          setMinted(result);
        },
        onError: (caught) =>
          setRefusal({
            step: 3,
            field: null,
            body: t(
              reasonOf(caught) === 'invalid' ? 'setup.errors.invalid' : 'setup.errors.unexpected',
            ),
          }),
      },
    );
  };

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };

  const errorLine =
    shown === null ? null : <InlineError ref={errorRef} title={shown.title} body={shown.body} />;
  const back =
    step === 1 || step === 2 ? (
      <BackButton
        label={t('common.back')}
        // Not while the server step is saving: its reply would move a person who went back.
        onClick={() => {
          if (!pending && !busy) go(step === 1 ? 0 : 1);
        }}
      />
    ) : undefined;

  return (
    <AuthSplit instance={instance} back={back} aside={<AuthArt t={t} />}>
      {step === 1 || step === 2 ? (
        <StepDots
          position={{ current: step, total: DOTTED_STEPS }}
          label={t('onboarding.step', { current: step, total: DOTTED_STEPS })}
        />
      ) : null}

      {step === 0 ? (
        <>
          <span className={styles.mark}>
            <Icon name="server" size={32} />
          </span>
          <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
            {t('setup.welcomeTitle')}
          </h1>
          <p className={kit.lede}>{t('setup.welcomeBody', { host: instance.host })}</p>
          <dl className={styles.summary}>
            <div className={styles.summaryRow}>
              <dt>{t('setup.version')}</dt>
              <dd>{instance.version}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>{t('setup.database')}</dt>
              <dd>
                <span className={styles.dot} aria-hidden="true" />
                {t('setup.databaseOk')}
              </dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>{t('setup.accounts')}</dt>
              <dd>{t('setup.accountsNone')}</dd>
            </div>
          </dl>
          <Button onClick={() => go(1)}>{t('common.start')}</Button>
          <p className={`${kit.hint} ${kit.centred}`}>{t('setup.welcomeHint')}</p>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
            {t('setup.serverTitle')}
          </h1>
          <p className={kit.lede}>{t('setup.serverBody')}</p>
          <form
            className={kit.form}
            onSubmit={(event) => {
              event.preventDefault();
              submitServer();
            }}
          >
            <div className={kit.fields}>
              <TextField
                label={t('setup.nameLabel')}
                placeholder={t('setup.namePlaceholder')}
                value={nameLocked ? instance.name : name}
                onChange={(event) => setName(event.target.value)}
                disabled={nameLocked}
                maxLength={MAX_NAME_LENGTH}
                autoComplete="organization"
                invalid={shown?.field === 'name'}
              />
              {/* `OptionList` names the group for assistive tech only; this is the visible label. */}
              <div className={styles.group}>
                <span className={styles.groupLabel}>{t('setup.registrationLabel')}</span>
                <OptionList
                  label={t('setup.registrationLabel')}
                  groups={[{ options: modeChoices }]}
                  selected={mode}
                  onSelect={setMode}
                  disabled={modeLocked}
                />
              </div>
              {lockedNote === null ? null : (
                <p className={styles.lockNote}>
                  <Icon name="shield" size={13} />
                  <span>{lockedNote}</span>
                </p>
              )}
            </div>
            {errorLine}
            <Button type="submit" busy={saveServer.isPending} busyLabel={t('common.loading')}>
              {t('common.continue')}
            </Button>
          </form>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <span className={styles.mark}>
            <Icon name="key" size={32} />
          </span>
          <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
            {t('setup.accountTitle')}
          </h1>
          <p className={kit.lede}>{t('setup.accountBody', { instance: shownInstanceName })}</p>
          <form
            className={kit.form}
            onSubmit={(event) => {
              event.preventDefault();
              void createAccount();
            }}
          >
            <div className={kit.fields}>
              <TextField
                label={t('setup.yourNameLabel')}
                placeholder={t('setup.yourNamePlaceholder')}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="given-name"
                maxLength={80}
                invalid={shown?.field === 'displayName'}
              />
              <TextField
                label={t('web.auth.emailLabel')}
                placeholder={t('web.auth.emailPlaceholder')}
                hint={t('web.auth.emailHint')}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                invalid={shown?.field === 'email'}
              />
            </div>
            {errorLine}
            <Button type="submit" icon="key" busy={busy} busyLabel={t('setup.waiting')}>
              {t('setup.createButton')}
            </Button>
          </form>
          <p className={`${kit.hint} ${kit.centred}`}>{t('setup.passkeyHint')}</p>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <div className={kit.done}>
            <span className={kit.check}>
              <Icon name="check" size={26} />
            </span>
            <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
              {t('setup.doneTitle')}
            </h1>
            <p className={kit.lede}>
              {t('setup.doneBody', { name: displayName.trim(), instance: shownInstanceName })}
            </p>
          </div>
          <dl className={styles.summary}>
            <div className={styles.summaryRow}>
              <dt>{t('setup.summaryInstance')}</dt>
              <dd>{shownInstanceName}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>{t('setup.summaryRegistration')}</dt>
              <dd>{modeLabel}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>{t('setup.summaryEmail')}</dt>
              <dd>
                {mail === 'none' ? (
                  <>
                    {t(emailStatusKey)} · <a href={smtpSettingsHref}>{t('setup.emailConfigure')}</a>
                  </>
                ) : (
                  <>
                    <span className={styles.dot} aria-hidden="true" />
                    {t(emailStatusKey)}
                  </>
                )}
              </dd>
            </div>
          </dl>
          {mode === 'invite' && minted === null ? (
            <form
              className={styles.invite}
              onSubmit={(event) => {
                event.preventDefault();
                mint();
              }}
            >
              <h2 className={styles.inviteTitle}>
                {t('setup.inviteTitle')} <small>· {t('setup.optional')}</small>
              </h2>
              <TextField
                label={t('setup.inviteFor')}
                placeholder={t('setup.inviteForPlaceholder')}
                value={inviteLabel}
                onChange={(event) => setInviteLabel(event.target.value)}
                maxLength={80}
                autoComplete="off"
              />
              {errorLine}
              <Button
                type="submit"
                variant="secondary"
                busy={mintInvite.isPending}
                busyLabel={t('common.loading')}
              >
                {t('setup.inviteCreate')}
              </Button>
            </form>
          ) : null}
          {mode === 'invite' && minted !== null ? (
            <div className={styles.invite}>
              <h2 className={styles.inviteTitle}>{t('setup.inviteCreated')}</h2>
              <p className={styles.code}>{minted.code}</p>
              <div className={styles.group}>
                <span className={styles.groupLabel}>{t('setup.inviteLink')}</span>
                <div className={styles.linkBox}>{minted.link}</div>
              </div>
              <Button variant="secondary" onClick={() => void copyLink(minted.link)}>
                {copied ? t('setup.copied') : t('setup.copyLink')}
              </Button>
              <p className={kit.hint}>{t('setup.inviteOnce', { date: minted.expiresOn })}</p>
            </div>
          ) : null}
          <Button
            onClick={() => {
              router.replace('/home');
              router.refresh();
            }}
          >
            {t('setup.go')}
          </Button>
        </>
      ) : null}
    </AuthSplit>
  );
}
```

- [x] **Step 4: Rewrite the page and the layout**

Replace the whole of `apps/web/app/setup/page.tsx` with:

```tsx
import { catalogs } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import {
  emailStatusKey,
  FIRST_INVITE_TTL_DAYS,
  isSetupMode,
  lockedNoteKey,
  SMTP_SETTINGS_PATH,
  setupModeChoices,
} from '../../src/features/setup/setupView';
import { authMessages } from '../../src/i18n/authMessages';
import { publicI18n } from '../../src/i18n/server';
import { getDb } from '../../src/server/db/client';
import { describeInstance } from '../../src/server/instance';
import { setupState } from '../../src/server/setup/state';
import { SetupFlow } from './SetupFlow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 0.3h, redesign 3.7c: the first-run wizard. It renders only while the instance has no account (`setupState`);
 * afterwards `/` decides, as it always did. The island reads `authMessages`; the page resolves only what needs a
 * server module: the mode rows, the locked note, the email status key.
 */
export default async function SetupPage() {
  const state = await setupState(getDb());
  if (!state.needed) redirect('/');
  const { t, locale } = await publicI18n();
  const instance = describeInstance(state.instanceName.value);
  const lockedKey = lockedNoteKey(state.lockedVariables);
  const { registration } = state;
  return (
    <SetupFlow
      instance={instance}
      messages={authMessages(catalogs[locale])}
      initialName={state.instanceName.source === 'default' ? '' : state.instanceName.value}
      nameLocked={state.instanceName.locked}
      // A value the list does not offer (`first-user`, unless the environment locks it) starts the list on the
      // recommended row rather than on none.
      initialMode={
        registration.locked || isSetupMode(registration.value) ? registration.value : 'invite'
      }
      modeLocked={registration.locked}
      modeChoices={setupModeChoices(registration.value, registration.locked).map((choice) => ({
        value: choice.value,
        label: t(choice.labelKey),
        subtitle: t(choice.noteKey),
        detail: choice.recommended ? t('setup.recommended') : undefined,
      }))}
      lockedNote={
        lockedKey === null ? null : t(lockedKey, { variables: state.lockedVariables.join(', ') })
      }
      mail={state.mail}
      emailStatusKey={emailStatusKey(state.mail)}
      smtpSettingsHref={SMTP_SETTINGS_PATH}
      firstInviteTtlDays={FIRST_INVITE_TTL_DAYS}
    />
  );
}
```

Replace the whole of `apps/web/app/setup/layout.tsx` with:

```tsx
import type { ReactNode } from 'react';
import { TRPCReactProvider } from '../../src/client/trpc';
import styles from '../(auth)/auth.module.css';

/**
 * 0.3h, redesign 3.7c: no top bar. `AuthSplit` fills the window (3.7b B3). The wizard writes through tRPC, so the
 * layout gives it the client.
 */
export default function SetupLayout({ children }: { children: ReactNode }) {
  return (
    <TRPCReactProvider>
      <main className={styles.page}>{children}</main>
    </TRPCReactProvider>
  );
}
```

- [x] **Step 5: Delete the Server Actions**

Run: `git rm -- apps/web/app/setup/actions.ts`
Expected: one `rm` line.

Run: `rtk grep -rn "saveSetupServerAction\|mintFirstInviteAction\|FirstInviteResult" apps/web`
Expected: no match.

- [x] **Step 6: Check the art column in the setup spec**

In `apps/web/e2e/01-setup.spec.ts`, after line 12
(`await expect(page.getByRole('heading', { name: t('setup.welcomeTitle') })).toBeVisible();`) add:

```ts
  // Redesign 3.7c (E14): the wizard sits in the split frame, with the art column of the auth pages.
  await expect(page.getByText(t('web.auth.artBody'))).toBeVisible();
```

Do not mint the first invite in this spec: `02-first-invite.spec.ts` needs an instance with no invite (C17).

- [x] **Step 7: Typecheck, test, format**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter web exec vitest run src/ui/clientImports.test.ts src/server/setup`
Expected: every test passes.

Run: `rtk proxy pnpm exec biome check --write apps/web/app/setup apps/web/e2e/01-setup.spec.ts`
Expected: no `lint/…` line.

- [x] **Step 8: Walk the wizard**

Run: `pgrep -fl "playwright test"` (expected: no line), then `pnpm --filter web e2e 01-setup.spec.ts 02-first-invite.spec.ts`
Expected: 2 passed.

- [x] **Step 9: Commit**

```bash
git commit -m "feat(web): setup wizard in the split frame on tRPC" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/app/setup apps/web/e2e/01-setup.spec.ts apps/web/src/i18n/authMessages.ts
```

Leave `authMessages.ts` out of the list when Task 1 already committed it.

---

### Task 10: The first-run cases and the full suite

**Files:**
- Create: `apps/web/e2e/first-run.spec.ts`

- [x] **Step 1: Write the cases**

Create `apps/web/e2e/first-run.spec.ts`:

```ts
import { CYCLE_START_DAY_CHOICES, currentPeriod, type PeriodKind } from '@saldo/core';
import { formatDayMonth, formatMoney, formatPeriodRange } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import { expect, test } from './fixtures';
import { localToday } from './support/ledger';
import { createMember } from './support/members';

/** The period that the answers give today, as the page writes it. */
function period(kind: PeriodKind, startDay: number) {
  const today = localToday();
  const { range } = currentPeriod({ kind, startDay }, today);
  return {
    today,
    range,
    start: formatDayMonth(range.start, 'it'),
    end: formatDayMonth(range.end, 'it'),
  };
}

/** A Spendee export with today's date (E13): «Carta BPM» adds up to −16,70 €, «Contanti casa» to +30 €. */
function walletsFile(): { name: string; mimeType: string; buffer: Buffer } {
  const day = localToday();
  const lines = [
    'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
    `${day}T12:00:00+01:00,Carta BPM,Expense,Food & Drink,-12.50,EUR,Pranzo da Mario,lavoro,Ada`,
    `${day}T09:00:00+01:00,Carta BPM,Expense,Food & Drink,-4.20,EUR,Caffè al bar,,Ada`,
    `${day}T18:00:00+01:00,Contanti casa,Income,Rimborsi vari,30,EUR,Rimborso cena,,Ada`,
  ];
  return { name: 'spendee.csv', mimeType: 'text/csv', buffer: Buffer.from(lines.join('\n'), 'utf8') };
}

test('first run from zero: restore line, pay cycle, a tile that names the account, preview, «Tutto pronto», Home', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Primo',
    email: 'first-run-fresh@e2e.test',
    skipOnboarding: true,
  });
  const { page } = member;
  await expect(page.getByRole('heading', { name: t('onboarding.startTitle') })).toBeVisible();

  // E12: the restore is a phone action. The row shows one sentence and the chooser stays.
  await page.getByRole('button', { name: t('onboarding.startRestore') }).click();
  await expect(page.getByRole('status')).toHaveText(t('onboarding.restoreOnPhone'));

  await page.getByRole('button', { name: t('onboarding.startFresh') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.periodTitle') })).toBeFocused();
  await page.getByRole('radio', { name: t('period.kind_cycle') }).click();
  await page.getByRole('button', { name: t('common.continue') }).click();

  // E9: the cycle day is a step of its own, with the days of core.
  await expect(page.getByRole('heading', { name: t('onboarding.cycleTitle') })).toBeFocused();
  const days = page.getByRole('radiogroup', { name: t('onboarding.cycleTitle') });
  await expect(days.getByRole('radio')).toHaveCount(CYCLE_START_DAY_CHOICES.length);
  await days.getByRole('radio', { name: '15', exact: true }).click();
  const cycle = period('cycle', 15);
  const preview = page.getByRole('region', { name: t('onboarding.previewTitle') });
  await expect(preview).toContainText(formatPeriodRange(cycle.range, 'it', cycle.today));
  await page.getByRole('button', { name: t('common.continue') }).click();

  // E10, A3: the name follows the type until the user types one.
  await expect(page.getByRole('heading', { name: t('onboarding.accountTitle') })).toBeFocused();
  const name = page.getByLabel(t('onboarding.accountName'));
  await expect(name).toHaveValue(t('accounts.namePlaceholder.checking'));
  await page
    .getByRole('radiogroup', { name: t('onboarding.accountType') })
    .getByRole('radio', { name: t('accountTypes.cash') })
    .click();
  await expect(name).toHaveValue(t('accounts.namePlaceholder.cash'));
  await expect(preview).toContainText(t('accounts.namePlaceholder.cash'));
  await page.getByRole('button', { name: t('common.continue') }).click();

  await expect(page.getByRole('heading', { name: t('onboarding.balanceTitle') })).toBeFocused();
  await page.getByLabel(t('onboarding.accountBalance')).fill('250');
  await page.getByRole('button', { name: t('common.continue') }).click();

  // E11: twelve chips, all on; one off leaves eleven.
  await expect(page.getByRole('heading', { name: t('onboarding.categoriesTitle') })).toBeFocused();
  // Exact: «Trasporti» holds «sport» too.
  await page.getByRole('button', { name: t('seed.sport'), exact: true }).click();
  await expect(page.getByText(t('onboarding.categoriesSelected', { count: 11 }))).toBeVisible();
  await page.getByRole('button', { name: t('common.start') }).click();

  await expect(page.getByRole('heading', { name: t('onboarding.doneTitle') })).toBeFocused();
  await expect(
    page.getByText(
      plural(t, 'it', 'onboarding.doneBody', 11, {
        account: t('accounts.namePlaceholder.cash'),
        amount: formatMoney(25000, 'EUR', 'it'),
        start: cycle.start,
        end: cycle.end,
      }),
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: t('onboarding.goHome') }).click();

  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('region', { name: t('home.startTitle') })).toBeVisible();
  // The first run is done: `/onboarding` sends the account home.
  await page.goto('/onboarding');
  await expect(page).toHaveURL(/\/home$/);
  await member.context.close();
});

test('first run from an export: currency, file, preview, balances, «Tutto pronto»', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, {
    name: 'Importa primo',
    email: 'first-run-import@e2e.test',
    skipOnboarding: true,
  });
  const { page } = member;

  await page.getByRole('button', { name: t('onboarding.startImport') }).click();
  await expect(page.getByRole('heading', { name: t('onboarding.periodTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('common.continue') }).click();

  await expect(page.getByRole('heading', { name: t('onboarding.importCurrencyTitle') })).toBeFocused();
  await page.getByRole('button', { name: t('common.continue') }).click();

  await expect(page.getByRole('heading', { name: t('onboarding.importFileTitle') })).toBeFocused();
  await page.locator('input[type=file]').setInputFiles(walletsFile());
  await expect(page.getByText(t('csvImport.recognised_spendee'))).toBeVisible();
  await page.getByRole('button', { name: t('csvImport.seePreview') }).click();
  await expect(
    page.getByText(t('csvImport.summary', { imported: 3, skipped: 0, errors: 0 })),
  ).toBeVisible();
  // C5: no «Valori nel file», every value of the file is new.
  await expect(page.getByText(t('csvImport.fileValues'))).toHaveCount(0);
  await page.getByRole('button', { name: t('common.continue') }).click();

  await expect(page.getByRole('heading', { name: t('onboarding.importBalancesTitle') })).toBeFocused();
  await expect(page.getByLabel('Contanti casa')).toBeVisible();
  await page.getByLabel('Carta BPM').fill('100');
  await page.getByRole('button', { name: t('common.start') }).click();

  const month = period('month', 27);
  await expect(page.getByRole('heading', { name: t('onboarding.doneTitle') })).toBeFocused();
  await expect(
    page.getByText(
      plural(t, 'it', 'onboarding.doneImportBody', 3, { start: month.start, end: month.end }),
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: t('onboarding.goHome') }).click();
  await expect(page).toHaveURL(/\/home$/);

  // One transaction wrote both accounts of the file.
  await page.goto('/accounts');
  await expect(page.getByRole('main').getByText('Carta BPM').first()).toBeVisible();
  await expect(page.getByRole('main').getByText('Contanti casa').first()).toBeVisible();
  await member.context.close();
});
```

- [x] **Step 2: Run the new spec**

Run: `pgrep -fl "playwright test"` (expected: no line), then `pnpm --filter web e2e first-run.spec.ts`
Expected: 2 passed (plus the setup project). If `page.getByRole('status')` finds more than one element, scope it:
`page.getByRole('main').getByRole('status')`.

- [x] **Step 3: Run the full suite**

Run: `pgrep -fl "playwright test"` (expected: no line), then `pnpm --filter web e2e`
Expected: every test passes. The 14 specs of Task 8 Step 10 use the new helper. Write the count in «Report».

- [x] **Step 4: Format and commit**

Run: `rtk proxy pnpm exec biome check --write apps/web/e2e/first-run.spec.ts`
Expected: no `lint/…` line.

```bash
git add -- apps/web/e2e/first-run.spec.ts
git commit -m "test(web): first-run cases for the fresh and the import path" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/e2e/first-run.spec.ts
```

---

### Task 11: Keys and files that stop being read

**Files:** this plan («Keys and files that stop being read»). Do not delete a key, a class or a file: plan 3.7e does.

- [x] **Step 1: Search the candidates**

Run each command and note the files that still read the key or the file:

```bash
rtk grep -rn "seed.firstAccount" apps packages/core
rtk grep -rn "onboarding.accountNamePlaceholder\|accountNamePlaceholder" apps
rtk grep -rn "common.stepOf" apps
rtk grep -rn "setup.cancelledTitle\|setup.errors.alreadySetUp" apps
rtk grep -rn "ui/Steps'" apps/web
rtk grep -rn "passkeyArt" apps/web
```

Expected on the web after this plan: no reader of `seed.firstAccount`, `onboarding.accountNamePlaceholder`,
`setup.cancelledTitle`, `setup.errors.alreadySetUp`; `common.stepOf` only on `/register` and `/auth/mobile` if 3.7b
kept it, and on the phone (`apps/mobile/src/components/Stepper.tsx`); `ui/Steps` with no reader once 3.7b is done;
`.passkeyArt` of `app/(auth)/auth.module.css` with no reader on `/setup`.

- [x] **Step 2: Write the results**

Fill «Keys and files that stop being read» below with what Step 1 found. A key that the phone still reads stays
out of the list: 3.7d reports it.

- [x] **Step 3: Commit**

```bash
git commit -m "docs(plans): keys that the web first run stops reading" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-7c-access-web-first-run.md
```

---

### Task 12: Gates and screens

**Files:** none (fixes go to the file they concern, inside the allowed paths).

- [x] **Step 1: Run the gates**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` line and no `× Some errors were emitted while running checks.`

Run: `rtk proxy pnpm typecheck`
Expected: every task successful, no `error TS`.

Run: `rtk proxy pnpm test`
Expected: no failed test. The web count is the Task 0 baseline plus the new tests (4 + 4 + 3 + 4, and the write
tests: 8 in place of 3).

- [x] **Step 2: Look at the screens**

Start the app with the web manual-run recipe (fresh database, `/setup`, a second account through an invite that
stops on `/onboarding`). Look at `/setup` steps 0–3 and the first run (both paths, every step and «Tutto pronto»)
at 1280, 1024, 899 and 390 px, in the light and the dark theme. Make sure that:

- no text clips and the console shows no error;
- the preview is the right column at 1280 and 1024 px, and a small card above the form at 899 and 390 px;
- the focus is on the step heading after each «Continua» and «Indietro», and on the error when one shows;
- the colours of the type tiles and of the chips match the preview icons.

- [x] **Step 3: Request the review and fill «Report»**

Use the **requesting-code-review** skill on the commits of this plan. Fix what it finds inside the allowed paths.
Then fill «Report» and commit this plan file:

```bash
git commit -m "docs(plans): tick redesign 3.7c" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-7c-access-web-first-run.md
```

---

## Self-review

- **Coverage.** First run on `/onboarding` from `firstRunSteps` (Task 8), chooser with restore (StartStep), period
  and cycle day from `CYCLE_START_DAY_CHOICES`, four tiles with the following name, balance, 12 categories, «Tutto
  pronto», Home with «Per iniziare» (Task 10). Preview from `firstRunSummary` (FirstRunPreview). Import path on the
  3.6e pieces, before settings, in one transaction (Tasks 2–4, 8). Finish on tRPC with `CYCLE_START_DAY_MAX` and a
  test, `FIRST_RUN_ACCOUNT_TYPES`, `firstRunAccountName`, colour per A6 (Tasks 4–5). `/setup` in `AuthSplit`, the
  server step on a procedure without a session with the guard inside, a rate limit, guard tests, the race closed
  with a test (Tasks 6, 7, 9). `onboardingMessages` (Task 1). No prefetch, focus on the heading (Task 8). Helpers,
  named specs, new cases (Tasks 8, 10). Unread keys (Task 11). No path of 3.7b except the allowed `setup` group.
- **Types.** `FirstRunInput`, `FirstRunPreviewInput`, `FirstRunImportPreview`, `FirstRunResult` are defined in Task
  4 and read in Tasks 5 and 8. `planWithPreview` and `contextOf` (Task 3) are read in Task 4. `ImportStage`,
  `CurrencyOption`, `amountFieldParts`, `StepHeading` are defined in Task 8 and read in the same task.
  `publicProcedure` (Task 6) is read in Task 6. `errorText` is exported in Task 2 and read in Task 8.

## Report

- Commits (hash and subject):
  - `82de900e` feat(web): the string groups of the first run and of setup
  - `6ef22fb0` feat(web): import pieces and tiles for the first run
  - `89b9a2d6` refactor(web): import plan and preview for the first run
  - `ef9bbb53` feat(web): first-run write for the fresh and the import path
  - `1f8285c7` feat(web): onboarding router with the import preview and the finish
  - `2bb03c5a` feat(web): setup server step on tRPC with a rate limit
  - `3799dff6` fix(web): one admin when two first accounts register together
  - `02bad28d` feat(web): first run in the split frame with a live Home preview
  - `e3cf0000` feat(web): setup wizard in the split frame on tRPC
  - `b364b124` test(web): first-run cases for the fresh and the import path
  - `d3110985` docs(plans): keys that the web first run stops reading
  - `7de28d76` fix(web): «Cambia» opens the currency list and keeps the focus
  - `db2c9160` fix(web): a new currency clears the balances of the import path
  - This commit: docs(plans): tick redesign 3.7c
- Test counts:
  - Web unit before: 136 files passed and 1 skipped; 742 tests passed and 3 skipped.
  - Web unit after: 138 files passed and 1 skipped; 758 tests passed and 3 skipped (+16: 5 write, 4 router, 3 setup,
    4 race).
  - The other packages (`pnpm test --force`): core 639, ui 34, i18n 43, mobile 264. All pass.
  - Playwright `first-run.spec.ts`: 2 passed, plus the setup project.
  - The full suite: 122 passed, 1 skipped, 0 failed (10.9 min). After the two fixes of Task 12 it ran again: 122
    passed, 1 skipped, 0 failed (9.8 min).
  - Both runs log one server error during `admin.spec.ts:158` (`admin.accounts.list`: «Connection terminated
    unexpectedly» from the e2e database server). No test fails, and this plan does not touch that code.
- Specs of other plans that this plan changed, and why: `home-stats.spec.ts` line 153 reads
  `accounts.namePlaceholder.checking` in place of `seed.firstAccount` (3.7a A3). `01-setup.spec.ts` checks the art
  column. The helper `support/onboarding.ts` walks the new steps. No other spec changed.
- The screens of Task 12 Step 2: a scratch Playwright script with a virtual authenticator, on its own ports. It
  walked `/setup` steps 0–3 (with the name error and the first invite) and both first-run paths (with the restore
  line, «Cambia», an empty file error and «Tutto pronto»). Each screen was taken at 1280, 1024, 899 and 390 px, in
  the light and the dark theme.
  - The console showed no error. No page scrolls sideways.
  - The preview is the right column at 1280 and 1024 px. At 899 and 390 px it is a small card above the form, with
    the period part only.
  - The focus is on the step heading after each «Continua» and «Indietro». It is on the error when one shows.
  - The type tiles, the chips and the preview icons have the same colours.
  - On the import preview at 390 px, the table scrolls inside its card, as on the profile import.
  - One defect: «Cambia» on the balance step left the focus on the page. `7de28d76` fixes it with `defaultOpen`.
- Anything that differs from this plan, and why:
  - `first-run.spec.ts`: the «Sport» chip needs `exact: true`, because «Trasporti» holds «sport». The plan text is
    fixed.
  - The review step ran without a subagent: the maintainer asked for no subagents in this run. A read of the diff
    found one defect. The balances of the import path kept the decimals of the old currency after a change of
    currency, and the server then refused them as `invalid`. `db2c9160` clears them with the preview.
  - `CurrencySelect` takes `defaultOpen` (`7de28d76`).
  - Task 11's results went into the commit of Task 10 (`b364b124`), because the plan file holds both. `d3110985`
    holds only the ticks of Task 11.

## Keys and files that stop being read

Plan 3.7e deletes these when their last reader goes. Fill in the results of Task 11.

Results of Task 11 (2026-12-06, `git grep` over `apps` and `packages/core`, the locales left out):

- Keys with no reader in the web app and on the phone: `seed.firstAccount`, `onboarding.accountNamePlaceholder`,
  `setup.cancelledTitle`, `setup.errors.alreadySetUp`.
- `common.stepOf`: no reader on the web. The phone still reads it (`apps/mobile/src/components/Stepper.tsx`), so it
  stays.
- Files with no reader: `apps/web/src/ui/Steps.tsx`, `apps/web/src/ui/Steps.module.css`.
- CSS classes of `apps/web/app/(auth)/auth.module.css` with no reader: `.fields`, `.form`, `.or`, `.rocky`,
  `.switchLine`, `.textLink`.
- CSS classes of `apps/web/app/(auth)/auth.module.css` that `/setup` and `/onboarding` stop reading, but other pages
  still read: `.column` (`/email-change`, `/email-verified`, `/oauth/consent`, `/recover/confirm`, `/auth/mobile`),
  `.done` and `.check` (`/email-change`, `/email-verified`), `.title` and `.lede` (the same pages and
  `/oauth/consent`), `.hint` and `.centred` (`/oauth/consent`), `.passkeyArt` (`ConsentStop.tsx`). `/setup` and
  `/onboarding` read only `.page` now (in their layouts).
