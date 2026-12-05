# Redesign v2 — 3.6d Profile: the web Admin pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the five Admin pages (Account, Inviti, Istanza, Impostazioni, MCP) to tRPC and to the redesign v2
look, inside the Profile frame of 3.6b. Fill the five `admin.*` stub routers. Remove the admin Server Actions and the
old panels.

**Architecture:** Each Admin page is a tRPC island. `page.tsx` calls `requireWebAdmin()`, prefetches the query of
the page and renders a client view in `<HydrateClient>`. The view reads its query with `useSuspenseQuery` and writes
with `useMutation`. After a write it calls `useProfileInvalidation().admin()`. Every procedure is an
`adminProcedure`, queries too. The procedures return sentences that the server builds (`adminScope`), because the
view models in `src/features/admin/` import server-only modules. The detail of an account opens in place with
`?u=<id>`, and «Nuovo invito» with `?new`. The URL follows with `history.replaceState`.

**Tech Stack:** Next 16 App Router, tRPC 11 (`@trpc/tanstack-react-query`), TanStack Query 5, React 19, CSS modules
with `@saldo/ui` tokens, Vitest with PGlite, Playwright.

**Branch:** `redesign/3-6-profile` (already checked out). Do not push.

**Order:** Plans 3.6a and 3.6b are done before this plan. 3.6b gives the frame (`ProfileFrame`), the kit
(`SettingsCard`, `SettingsRow`, `Crumb`), `useProfileInvalidation`, the admin layout and the five stub routers.
Plans 3.6c, 3.6d and 3.6e run at the same time in one checkout. Plan 3.6h (cleanup) is last.

**Source of the screens:** the mockup `docs/design/redesign-v2/profilo.html`, sources in
`docs/design/redesign-v2/.src-profilo/admin.js` (gitignored: the folder can be missing on your machine). Only the
variant `S.adv='menu'` is live. This plan carries every value that the code needs.

## Rules for this plan

- **Allowed paths.** Change only these paths. If a step needs another path, stop and report.
  - `apps/web/app/(app)/admin/**`, except `layout.tsx` and `loading.tsx`.
  - `apps/web/src/server/trpc/routers/admin/{accounts,invites,instance,settings,mcp}.ts`. Fill the 3.6b stubs. Keep
    the export names `adminAccountsRouter`, `adminInvitesRouter`, `adminInstanceRouter`, `adminSettingsRouter`,
    `adminMcpRouter`. You can add new test files in `routers/admin/`.
  - `apps/web/src/features/admin/**`, `apps/web/src/server/admin/**`, `apps/web/src/server/settings/**`,
    `apps/web/src/server/mail/**`.
  - `apps/web/src/i18n/adminMessages.ts`.
  - `apps/web/e2e/{admin,02-first-invite}.spec.ts`.
  - This plan file (tick the boxes, fill «Report»).
- **Never touch:** `routers/admin/index.ts`, `src/server/trpc/router.ts`, `src/client/invalidate.ts`, `src/ui/**`,
  `src/server/auth/**`, `app/api/**`, and the e2e `support/`, `fixtures.ts` and `env.ts`. Put a helper that a spec
  needs inside that spec file. Put a new UI component under `app/(app)/admin/**` or `src/features/admin/**`.
- **Keep stable for other plans.** 3.6b `profile.menu` reads these. Do not change their names or signatures:
  - `activeInviteCount` (`src/features/admin/invitesView.ts`) and `registrationChoices`
    (`src/features/admin/settingsView.ts`).
  - `readServerSettings` (`src/server/settings/serverSettings.ts`), `listAccounts` and `isAdmin`
    (`src/server/auth/admin.ts`, read only).
  - `mintInvite` and `INVITE_TTL_CHOICES` (`src/server/admin/invites.ts`): the REST route `/api/invites` calls them,
    and the e2e helper `mintInvite` posts to that route.
  - `MCP_ADMIN_PATH` and `instantFormatter`: `app/(app)/profile/connectors/page.tsx` imports them.
- **Parallel run.** 3.6c, 3.6d and 3.6e run at the same time in one checkout.
  - Commit with exact file paths only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
    <noreply@anthropic.com>" -- <files>`. Use `git add <path>` for a new file and `git rm <path>` for a deletion.
  - Never commit a directory that another plan writes in. Never use `git add -A`, `git commit -a`, `git stash`,
    `git reset`, `git checkout` or `git restore`.
  - An error in a file outside the allowlist is not yours. Write it in «Report» and do not fix it.
  - Playwright has one fixed port and one `.next` build. Before a run, do `pgrep -f "playwright test"`. If another
    run is active, wait until it stops.
- **Strings.** Never edit a locale file. A missing key means stop and report.
  - The keys `common.changesSaved` and `common.change` do not exist. This plan uses only existing keys (for a save,
    `admin.settings.saved`).
  - Before you use a key, check it with `rtk proxy rg -n "<leaf>:" packages/i18n/src/locales/en.ts`.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run them unfiltered, with
  `rtk proxy`. If you do not have `rtk`, drop the `rtk proxy` prefix.
  - `rtk proxy pnpm lint`: pass means no `lint/…` lines and no `× Some errors were emitted while running checks.`
  - `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter web test`.
  - `rtk proxy pnpm --filter web e2e -- admin.spec.ts 02-first-invite.spec.ts`.
  - Then the full suite: `rtk proxy pnpm typecheck --force` and `rtk proxy pnpm test --force`.
- **Vitest filter.** `pnpm --filter web test -- <path>` runs the whole suite: Vitest reads `--` as the end of its
  options. To run one file, use `rtk proxy pnpm --filter web test <path>` without `--`.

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

### Decisions of 3.6a and 3.6b that apply here

These are the planner's decisions too. **The user has not confirmed them.**

- **A11 Strings:** 96 new keys and 7 changed values. Later plans never edit the locale files. If a later plan needs a
  key that is missing, it stops and reports.
- **A14 SMTP test limit:** one test email for each admin every 10 seconds (`admin.settings.test.tooSoon`).
- **B1** One menu query, `profile.menu`, gives who, counts, hints and the Admin group. It asks `isAdmin` again on
  each call. The Admin group is links only: `requireWebAdmin` still guards the admin layout, and every admin
  procedure is an `adminProcedure`.
- **B2** The profile and admin layouts render the same client `ProfileFrame`. The admin layout keeps
  `requireWebAdmin` before it.
- **B6** The frame keeps the `PANEL_SLOT` element and the `:has(> [data-panel-switch])` rule. The Organise and Admin
  pages use `PanelSwitch` until 3.6c and 3.6d. 3.6h removes both.

Notes on how this plan applies some decisions:

- **D11:** the «Scade dopo» chips show 1, 7, 30 and 90 days. The mockup shows three chips; the server accepts four.
  The default is 7 (`DEFAULT_INVITE_TTL_DAYS`). The list query gives the choices, so the client has no copy of them.
- **D12:** a tap on a registration tile saves at once and shows the toast «Salvato.» (`admin.settings.saved`). The
  e2e test «saved only on «Salva»» changes to «saves on tap».
- **D13:** the URLs `/admin/accounts`, `/admin/invites`, `/admin/instance`, `/admin/settings` and `/admin/mcp` stay.
  The admin layout of 3.6b draws the frame. `/admin` still forwards to `/admin/accounts`.
- **D17:** `admin.settings.sendTest` takes no input. It reads the admin's address from the database. The 10-second
  limit is A14. The transport error is in the answer of an `adminProcedure` only, so only an admin sees it.
- **D18:** the code is in the answer of `admin.invites.mint` and nowhere else. The client holds it in the mutation
  state only (`gcTime: 0`), and calls `mutation.reset()` after «Fatto, l'ho copiato». No `setQueryData`, no query
  key, no URL. Task 6 runs the leak tests against `/api/trpc`. Task 13 adds a Playwright response listener.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **M1 Sentences from the server.** `accountsView.ts` and `invitesView.ts` import `server/auth/*` (Drizzle). A
  client component cannot import them. So each procedure resolves the `AdminMessage` values on the server with a new
  helper, `adminScope(ctx)` (`src/server/admin/scope.ts`). It gives `t`, `locale`, `timeZone`, `formatDate` and
  `say(message, style)`. The client gets plain strings. Static labels come from `AdminMessages` on the client.
- **M2 One query for each page.** `admin.accounts.list`, `admin.accounts.detail({ id })` (null when there is no such
  account), `admin.invites.list`, `admin.instance.get`, `admin.settings.get`, `admin.mcp.get`. URL state: `?u=` on
  Account, `?new` on Inviti. A bad value is ignored: the page shows the list. The page prefetches with the same
  input that the island reads.
- **M3 The minted code.** `useMutation(trpc.admin.invites.mint.mutationOptions({ gcTime: 0 }))`. The minted card
  reads `mint.data`. «Fatto» calls `mint.reset()`. The card renders above the list's `AsyncSection`, so a refetch of
  the list never unmounts it (the regression of `02-first-invite.spec.ts`).
- **M4 The test-email limit** lives in memory, in each process (`src/server/mail/testThrottle.ts`), keyed by the
  admin id. It counts every call that passes the guard, a failed send too. A refused call is `TOO_MANY_REQUESTS` with
  the reason `tooSoon`.
- **M5 Delete** gets the attachment store with `getStore()` (`src/server/storage`, read only), as the old Server
  Action did.
- **M6 The HTTP leak test** is a Vitest file in `routers/admin/`. It imports `GET` and `POST` of
  `app/api/trpc/[trpc]/route.ts` (read only) and calls them with a session cookie.
- **M7 `mcpAdminStats`** keeps `getDb()`. It is in `src/server/mcp/connectors.ts`, outside the allowlist. The test
  harness installs PGlite with `setDatabaseForTests`, so `getDb()` is the test database.
- **M8 Registration when the environment locks it.** The card shows the lock note and the value as a row, with no
  tiles. The vitest environment sets `REGISTRATION=open`, so the router tests see a locked mode.
- **M9 The first invite** keeps its form in the page (W11). With no invite, Inviti shows the card «Crea il primo
  invito» with the form inside it.
- **M10 The server decides the actions again.** Promote, revoke, restore and delete read the stored account and call
  `accountActions` (the same rule that shows the buttons). An action that the detail would not show is refused:
  `self` for one's own account, `conflict` otherwise. The client shows `admin.errors.notFound` («reload the page»)
  for `conflict`.
- **M11 The facts of an account**, in the mockup order: Email, Creato, Ultimo accesso, Passkey, Righe sincronizzate,
  Ruolo. There is no «Stato» fact: the card shows the chip «revocato» (`admin.accounts.revoked`). There is no «tu»
  chip, because no key exists for it (A11). One's own account shows `admin.accounts.selfNote` instead of actions.
- **M12 Invite rows have no detail.** The mockup rows are read only, with «×» on an active invite. `?i=` goes. The
  keys of the old invite panel stop being read (Task 14).
- **M13 The delete confirmation** asks for the email, or for the name when the address is synthetic (the existing
  `deleteConfirmation`). The detail sends the expected text, because the page already shows it. The server checks
  again with `deleteConfirmationMatches`.
- **M14 Confirms.** Promote, revoke, delete, invite revoke and SMTP remove ask first. Restore does not (the mockup
  restores at once). The MCP switch keeps its inline question before «off» (spec §17.4.3).
- **M15 Results.** Each successful write shows a toast. A refused write shows its sentence in the dialog, or in an
  alert in the card. A test email that went out shows the toast `admin.settings.test.sent`. A test email that did
  not go out shows an alert in the SMTP card.
- **M16 Account rows are links** (`/admin/accounts?u=<id>`) with a click handler that changes client state. A middle
  click opens a new tab, and the security e2e test still reads the `href`.
- **M17 No `readFrame` on Admin.** `readFrame` sends an account with no settings to `/onboarding`. An admin who never
  onboarded must still administer (§17.1.7). Each page calls `requireWebAdmin()` and `userI18n()`.
- **M18 Client helpers of Admin** live in `src/features/admin/`: `adminErrors.ts` (reason → sentence), `adminUrl.ts`
  (the URL codecs, pure) and `useUrlState.ts` (the hook). One crumb wrapper, `InPlaceCrumb.tsx`, lives in
  `app/(app)/admin/`.

## Ownership notes

These came up while writing this plan. They need no change in another plan:

- 3.6b `profile.menu` reads `features/admin` and `server/settings`. This plan keeps those exports (see «Keep
  stable»).
- `mcpAdminStats` is in `src/server/mcp/connectors.ts` (not in the allowlist). This plan reads it only (M7).
- The tRPC route and its test are in `app/api/**` (not in the allowlist). The HTTP test goes in `routers/admin/`
  (M6).
- `src/server/page/adminContext.ts` (not in the allowlist) has no reader after this plan. Task 14 lists it for 3.6h.
- `app/(app)/profile/connectors/page.tsx` (3.6b) imports `MCP_ADMIN_PATH` and `instantFormatter`. Keep both.

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/server/admin/scope.ts` | Create: `adminScope(ctx)` (M1). |
| `apps/web/src/server/mail/testThrottle.ts` (+ test) | Create: one test email for each admin every 10 s (A14). |
| `apps/web/src/server/trpc/routers/admin/accounts.ts` (+ `accounts.test.ts`) | Fill: `list`, `detail`, `promote`, `revoke`, `restore`, `delete`. |
| `apps/web/src/server/trpc/routers/admin/invites.ts` (+ `invites.test.ts`) | Fill: `list`, `mint`, `revoke`. |
| `apps/web/src/server/trpc/routers/admin/instance.ts` | Fill: `get`. |
| `apps/web/src/server/trpc/routers/admin/mcp.ts` (+ `instanceMcp.test.ts`) | Fill: `get`, `save`. |
| `apps/web/src/server/trpc/routers/admin/settings.ts` (+ `settings.test.ts`) | Fill: `get`, `saveName`, `saveRegistration`, `saveSmtp`, `removeSmtp`, `sendTest`. |
| `apps/web/src/server/trpc/routers/admin/guard.test.ts` | Create: the guard table of every admin procedure. |
| `apps/web/src/server/trpc/routers/admin/http.test.ts` | Create: no response of `/api/trpc` holds a code or the SMTP password. |
| `apps/web/src/i18n/adminMessages.ts` | Create: what the Admin islands read. |
| `apps/web/src/features/admin/{adminErrors,adminUrl,useUrlState}.ts` | Create: client helpers (M18). |
| `apps/web/app/(app)/admin/admin.module.css` | Replace: the styles of the new pages. |
| `apps/web/app/(app)/admin/InPlaceCrumb.tsx` | Create: «‹ Account», «‹ Inviti» without a navigation. |
| `apps/web/app/(app)/admin/accounts/{page,AccountsView}.tsx` | Replace: tRPC island. Delete `AccountActions.tsx`, `DeleteAccount.tsx`, `actions.ts`. |
| `apps/web/app/(app)/admin/invites/{page,InvitesView}.tsx` | Replace: tRPC island. Delete `FirstInvite.tsx`, `MintInvite.tsx`, `RevokeInvite.tsx`, `actions.ts`. |
| `apps/web/app/(app)/admin/instance/{page,InstanceView}.tsx` | Replace: tRPC island. |
| `apps/web/app/(app)/admin/settings/{page,SettingsView}.tsx` | Replace: tRPC island. Delete `NamePanel.tsx`, `RegistrationPanel.tsx`, `SmtpPanel.tsx`, `actions.ts`. |
| `apps/web/app/(app)/admin/mcp/{page,McpView}.tsx` | Replace: tRPC island. Delete `McpSwitch.tsx`, `actions.ts`, `mcp.module.css`. |
| `apps/web/e2e/admin.spec.ts`, `apps/web/e2e/02-first-invite.spec.ts` | Modify: the new pages. |

`apps/web/app/(app)/admin/page.tsx` (the forward to `/admin/accounts`) does not change.

---

### Task 1: The scope and the test-email limit

**Files:**
- Create: `apps/web/src/server/admin/scope.ts`
- Create: `apps/web/src/server/mail/testThrottle.ts`
- Test: `apps/web/src/server/mail/testThrottle.test.ts`

`adminScope` is glue: the router tests of Tasks 2–5 cover it. The limit is a rate limit, so it gets a unit test
(AGENTS.md «Tests», item 3).

- [x] **Step 1: Write the failing test of the limit**

```ts
// apps/web/src/server/mail/testThrottle.test.ts
import { describe, expect, it } from 'vitest';
import { createTestEmailThrottle, TEST_EMAIL_INTERVAL_MS } from './testThrottle';

const T0 = Date.parse('2026-12-05T10:00:00.000Z');

describe('test email limit (A14)', () => {
  it('lets one test through, then refuses the same admin for 10 seconds', () => {
    const throttle = createTestEmailThrottle();
    expect(throttle.allow('admin-1', T0)).toBe(true);
    expect(throttle.allow('admin-1', T0 + 1)).toBe(false);
    expect(throttle.allow('admin-1', T0 + TEST_EMAIL_INTERVAL_MS - 1)).toBe(false);
    expect(throttle.allow('admin-1', T0 + TEST_EMAIL_INTERVAL_MS)).toBe(true);
  });

  it('counts each admin alone', () => {
    const throttle = createTestEmailThrottle();
    expect(throttle.allow('admin-1', T0)).toBe(true);
    expect(throttle.allow('admin-2', T0)).toBe(true);
    expect(throttle.allow('admin-1', T0 + 1)).toBe(false);
  });

  it('forgets an admin whose window is over, so the map does not grow', () => {
    const throttle = createTestEmailThrottle();
    throttle.allow('admin-1', T0);
    throttle.allow('admin-2', T0 + TEST_EMAIL_INTERVAL_MS + 1);
    expect(throttle.size()).toBe(1);
  });

  it('refuses a clock that goes back inside the window', () => {
    const throttle = createTestEmailThrottle();
    expect(throttle.allow('admin-1', T0)).toBe(true);
    expect(throttle.allow('admin-1', T0 - 5_000)).toBe(false);
  });
});
```

- [x] **Step 2: Run it to see it fail**

Run: `rtk proxy pnpm --filter web test src/server/mail/testThrottle`
Expected: FAIL, `Cannot find module './testThrottle'`.

- [x] **Step 3: Write the limit**

```ts
// apps/web/src/server/mail/testThrottle.ts

/** A14: one test email for each admin every 10 seconds. */
export const TEST_EMAIL_INTERVAL_MS = 10_000;

export interface TestEmailThrottle {
  /** Whether this admin may send a test now. When it may, the call is counted. */
  allow(adminId: string, now: number): boolean;
  /** How many admins are remembered. */
  size(): number;
  reset(): void;
}

/**
 * The limit of «Invia email di prova» (D17, A14). It counts the caller, not the mailbox: the test goes to the admin's
 * own address, so one admin cannot flood anybody else. Every call that passes the guard counts, a failed send too,
 * so a wrong SMTP host cannot be used to hammer it.
 *
 * Pure: the clock is passed in. In memory and per process, like `mailThrottle`: a second replica has its own
 * counters. An admin whose window is over is dropped on the next call, so the map holds the admins of the last
 * 10 seconds only. A clock that goes back counts as inside the window.
 */
export function createTestEmailThrottle(intervalMs = TEST_EMAIL_INTERVAL_MS): TestEmailThrottle {
  const last = new Map<string, number>();
  return {
    allow(adminId, now) {
      for (const [id, at] of last) {
        if (now - at >= intervalMs) last.delete(id);
      }
      const previous = last.get(adminId);
      if (previous !== undefined && now - previous < intervalMs) return false;
      last.set(adminId, now);
      return true;
    },
    size: () => last.size,
    reset() {
      last.clear();
    },
  };
}

/** The process's one limit. */
export const testEmailThrottle: TestEmailThrottle = createTestEmailThrottle();
```

Note: a clock that goes back gives a negative `now - previous`, which is less than `intervalMs`: refused. The sweep
keeps that entry for the same reason.

- [x] **Step 4: Run the test to see it pass**

Run: `rtk proxy pnpm --filter web test src/server/mail/testThrottle`
Expected: PASS, 4 tests.

- [x] **Step 5: Write the scope**

```ts
// apps/web/src/server/admin/scope.ts
import { readSettings } from '@saldo/core';
import { type AppLocale, catalogs, makeTranslator, type Translate } from '@saldo/i18n';
import type { AdminMessage } from '../../features/admin/message';
import { instantFormatter, resolveMessage } from '../../features/admin/resolveMessage';
import { webLocale } from '../../i18n/locale';
import type { TrpcContext } from '../trpc/context';

export interface AdminScope {
  t: Translate;
  locale: AppLocale;
  timeZone: string;
  /** An ISO instant as a date in the admin's zone and language: `long` for a fact, `short` for a row. */
  formatDate: Record<'long' | 'short', (iso: string) => string>;
  /** A view's `AdminMessage` as the sentence to send (M1). */
  say: (message: AdminMessage, style?: 'long' | 'short') => string;
}

/**
 * What an admin procedure needs to speak (redesign 3.6d, M1): the admin's language and time zone, from the same
 * context that the finance procedures read. It does not need onboarding: an admin who never onboarded gets the
 * browser's language and the instance's default zone (§17.1.7), as `adminContext` gave the old pages.
 */
export async function adminScope(
  ctx: Pick<TrpcContext, 'userData' | 'today' | 'acceptLanguage' | 'now'>,
): Promise<AdminScope> {
  const [data, { timeZone }] = await Promise.all([ctx.userData(), ctx.today()]);
  const settings = readSettings(data.settings);
  const locale = webLocale(settings.language, ctx.acceptLanguage);
  const t = makeTranslator(catalogs[locale]);
  const format = (style: 'long' | 'short') =>
    instantFormatter({ timeZone, locale, now: ctx.now, style });
  const formatDate = { long: format('long'), short: format('short') };
  return {
    t,
    locale,
    timeZone,
    formatDate,
    say: (message, style = 'long') =>
      resolveMessage(message, { t, locale, formatDate: formatDate[style] }),
  };
}
```

Check two imports before you go on:

- `rtk proxy rg -n "export.*Translate|export.*AppLocale" packages/i18n/src/index.ts` — both come from the root.
  `apps/web/src/i18n/server.ts` imports them the same way.
- `rtk proxy rg -n "readSettings\(null" packages/core/src` or read `readSettings`: it must accept `null` (the
  `profile.menu` test of 3.6b «an admin who never onboarded» depends on it too).

- [x] **Step 6: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

```bash
git add apps/web/src/server/admin/scope.ts apps/web/src/server/mail/testThrottle.ts apps/web/src/server/mail/testThrottle.test.ts
git commit -m "feat(web): admin scope and the test email limit" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/admin/scope.ts apps/web/src/server/mail/testThrottle.ts apps/web/src/server/mail/testThrottle.test.ts
```

---

### Task 2: `admin.accounts`

**Files:**
- Modify: `apps/web/src/server/trpc/routers/admin/accounts.ts` (the 3.6b stub)
- Test: `apps/web/src/server/trpc/routers/admin/accounts.test.ts`

- [x] **Step 1: Write the failing tests**

```ts
// apps/web/src/server/trpc/routers/admin/accounts.test.ts
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { isAdmin } from '../../../auth/admin';
import { user } from '../../../db/schema';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';
import { adminAccountsRouter } from './accounts';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

/** English, so the resolved sentences are those of `en.ts`. */
async function callerFor(bearer: string) {
  const headers = new Headers({ authorization: bearer, 'accept-language': 'en' });
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
}

async function setEmail(userId: string, email: string) {
  await harness.db.update(user).set({ email, emailVerified: true }).where(eq(user.id, userId));
}

async function adminAndMember() {
  const admin = await createTestSession(harness.db, 'Root', 'admin');
  const member = await createTestSession(harness.db, 'Bob');
  return { admin, member, caller: await callerFor(admin.bearer) };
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

describe('admin.accounts.list (redesign 3.6d)', () => {
  it('gives every account with its line, its role and the counts', async () => {
    const { admin, member, caller } = await adminAndMember();
    await setEmail(member.userId, 'bob@example.test');
    const list = await caller.admin.accounts.list();
    expect(list.total).toBe(2);
    expect(list.revoked).toBe(0);
    const root = list.rows.find((row) => row.id === admin.userId);
    const bob = list.rows.find((row) => row.id === member.userId);
    expect(root).toMatchObject({ name: 'Root', admin: true, revoked: false });
    // A synthetic address is never shown (spec §06). The test session counts as a sign-in now.
    expect(root?.subtitle).toMatch(/^no email · last sign-in \S/);
    expect(bob).toMatchObject({ name: 'Bob', admin: false, initials: 'BO' });
    expect(bob?.subtitle).toMatch(/^bob@example\.test · last sign-in \S/);
  });
});

describe('admin.accounts.detail (redesign 3.6d)', () => {
  it('gives the facts in the mockup order (M11) and the actions of the stored row', async () => {
    const { member, caller } = await adminAndMember();
    await setEmail(member.userId, 'bob@example.test');
    const detail = await caller.admin.accounts.detail({ id: member.userId });
    expect(detail?.facts.map((fact) => fact.label)).toEqual([
      'Email',
      'Created',
      'Last sign-in',
      'Passkeys',
      'Synced rows',
      'Role',
    ]);
    expect(detail?.facts.find((fact) => fact.id === 'role')?.value).toBe('Member');
    expect(detail?.actions).toEqual({
      self: false,
      promote: true,
      revoke: true,
      restore: false,
      delete: true,
    });
    expect(detail?.deleteConfirmation).toEqual({
      label: 'Type their email to confirm',
      expected: 'bob@example.test',
    });
  });

  it('asks for the name when the address is synthetic (M13)', async () => {
    const { member, caller } = await adminAndMember();
    const detail = await caller.admin.accounts.detail({ id: member.userId });
    expect(detail?.deleteConfirmation).toEqual({
      label: 'Type their name to confirm',
      expected: 'Bob',
    });
    expect(detail?.email).toBeNull();
  });

  it('offers nothing on one\'s own account', async () => {
    const { admin, caller } = await adminAndMember();
    const detail = await caller.admin.accounts.detail({ id: admin.userId });
    expect(detail?.actions).toEqual({
      self: true,
      promote: false,
      revoke: false,
      restore: false,
      delete: false,
    });
  });

  it('gives null for an id that names no account', async () => {
    const { caller } = await adminAndMember();
    expect(await caller.admin.accounts.detail({ id: 'nobody' })).toBeNull();
  });
});

describe('admin.accounts writes (redesign 3.6d)', () => {
  it('revokes and restores a member', async () => {
    const { member, caller } = await adminAndMember();
    await caller.admin.accounts.revoke({ id: member.userId });
    expect((await caller.admin.accounts.detail({ id: member.userId }))?.revoked).toBe(true);
    await caller.admin.accounts.restore({ id: member.userId });
    expect((await caller.admin.accounts.detail({ id: member.userId }))?.revoked).toBe(false);
  });

  it('promotes a member', async () => {
    const { member, caller } = await adminAndMember();
    await caller.admin.accounts.promote({ id: member.userId });
    expect(await isAdmin(harness.db, member.userId)).toBe(true);
  });

  it('SECURITY GUARD: refuses to revoke one\'s own account', async () => {
    const { admin, caller } = await adminAndMember();
    await expect(caller.admin.accounts.revoke({ id: admin.userId })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      cause: { reason: 'self' },
    });
    expect((await caller.admin.accounts.detail({ id: admin.userId }))?.revoked).toBe(false);
  });

  it('SECURITY GUARD: refuses to delete one\'s own account, even with the right confirmation', async () => {
    const { admin, caller } = await adminAndMember();
    await expect(
      caller.admin.accounts.delete({ id: admin.userId, confirmation: 'Root' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', cause: { reason: 'self' } });
    expect(await caller.admin.accounts.detail({ id: admin.userId })).not.toBeNull();
  });

  it('SECURITY GUARD: keeps the last admin — no path leaves the instance without one', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    const caller = await callerFor(admin.bearer);
    await expect(caller.admin.accounts.revoke({ id: admin.userId })).rejects.toThrow();
    await expect(
      caller.admin.accounts.delete({ id: admin.userId, confirmation: 'Root' }),
    ).rejects.toThrow();
    expect(await isAdmin(harness.db, admin.userId)).toBe(true);
    // There is no demotion: the spec offers none (§17.1.7).
    expect(Object.keys(adminAccountsRouter._def.procedures).sort()).toEqual([
      'delete',
      'detail',
      'list',
      'promote',
      'restore',
      'revoke',
    ]);
  });

  it('SECURITY GUARD: refuses a delete with a wrong typed email, and the account stays', async () => {
    const { member, caller } = await adminAndMember();
    await setEmail(member.userId, 'bob@example.test');
    await expect(
      caller.admin.accounts.delete({ id: member.userId, confirmation: 'other@example.test' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', cause: { reason: 'emailMismatch' } });
    expect(await caller.admin.accounts.detail({ id: member.userId })).not.toBeNull();
  });

  it('deletes with the typed email, checked on the server, case and blanks aside', async () => {
    const { member, caller } = await adminAndMember();
    await setEmail(member.userId, 'bob@example.test');
    await caller.admin.accounts.delete({ id: member.userId, confirmation: '  BOB@example.test ' });
    expect(await caller.admin.accounts.detail({ id: member.userId })).toBeNull();
  });

  it('SECURITY GUARD: does not trust the button state (M10)', async () => {
    const { member, caller } = await adminAndMember();
    // Restore is not offered on an active account.
    await expect(caller.admin.accounts.restore({ id: member.userId })).rejects.toMatchObject({
      code: 'CONFLICT',
      cause: { reason: 'conflict' },
    });
    await caller.admin.accounts.revoke({ id: member.userId });
    // Promote and revoke are not offered on a revoked account.
    await expect(caller.admin.accounts.promote({ id: member.userId })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await expect(caller.admin.accounts.revoke({ id: member.userId })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    expect(await isAdmin(harness.db, member.userId)).toBe(false);
    // An unknown id is NOT_FOUND, not a crash.
    await expect(caller.admin.accounts.promote({ id: 'nobody' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
```

If `_def.procedures` is not a record of the procedure names in this tRPC version, use `_def.record` and note it in
«Report».

- [x] **Step 2: Run them to see them fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/accounts`
Expected: FAIL. TypeScript reports `Property 'list' does not exist` on `admin.accounts`.

- [x] **Step 3: Write the router**

Replace the whole stub:

```ts
// apps/web/src/server/trpc/routers/admin/accounts.ts
import { z } from 'zod';
import {
  type AccountActions,
  accountActions,
  accountCounts,
  accountFacts,
  accountRows,
  deleteConfirmation,
} from '../../../../features/admin/accountsView';
import { initials } from '../../../../ui/initials';
import {
  deleteAccount,
  promoteAccount,
  restoreAccount,
  revokeAccount,
} from '../../../admin/accounts';
import { adminScope } from '../../../admin/scope';
import { ADMIN_ROLE, accountDetail, accountDetails } from '../../../auth/admin';
import type { ServerDatabase } from '../../../db/types';
import { getStore } from '../../../storage';
import { adminProcedure, router } from '../../init';
import { unwrapWrite } from '../../writeFailed';

const idInput = z.object({ id: z.string().min(1).max(100) });

/** M11: the facts of the mockup, in its order. «Stato» is the chip of the card instead. */
const FACT_ORDER = ['email', 'created', 'lastSignIn', 'passkeys', 'syncedRows', 'role'] as const;

/** A refusal as the `TRPCError` that `unwrapWrite` throws: `self` is BAD_REQUEST, `conflict` CONFLICT. */
function refuse(reason: 'self' | 'conflict' | 'notFound'): never {
  return unwrapWrite({ ok: false, error: reason } as const);
}

/**
 * M10: the server decides again what the detail offers, from the stored row, with the rule that shows the buttons.
 * A click on a button that the page should not have shown (a stale page, a hand-made request) is refused.
 */
async function requireAction(
  db: ServerDatabase,
  actorId: string,
  id: string,
  action: Exclude<keyof AccountActions, 'self'>,
): Promise<void> {
  const detail = await accountDetail(db, id);
  if (detail === null) refuse('notFound');
  const actions = accountActions(actorId, detail);
  if (actions.self) refuse('self');
  if (!actions[action]) refuse('conflict');
}

/**
 * Admin → Account (§17.1.7, redesign 3.6d). Every procedure is an `adminProcedure`: the role is read again on each
 * call. The sentences are resolved here (M1).
 */
export const adminAccountsRouter = router({
  list: adminProcedure.query(async ({ ctx }) => {
    const [accounts, { t, say }] = await Promise.all([accountDetails(ctx.db), adminScope(ctx)]);
    const counts = accountCounts(accounts);
    return {
      total: counts.total,
      revoked: counts.revoked,
      rows: accountRows(accounts).map((row, index) => ({
        id: row.id,
        initials: row.initials,
        name: row.name,
        // The mockup's line: «email · ultimo accesso 12 nov».
        subtitle: `${row.email ?? t('admin.noEmail')} · ${say(row.lastSignIn, 'short')}`,
        admin: accounts[index]?.role === ADMIN_ROLE,
        revoked: row.revoked,
      })),
    };
  }),

  detail: adminProcedure.input(idInput).query(async ({ ctx, input }) => {
    const account = await accountDetail(ctx.db, input.id);
    if (account === null) return null;
    const { t, say } = await adminScope(ctx);
    const facts = accountFacts(account);
    const confirm = deleteConfirmation(account);
    const [row] = accountRows([account]);
    return {
      id: account.id,
      name: account.displayName,
      initials: initials(account.displayName),
      email: row?.email ?? null,
      admin: account.role === ADMIN_ROLE,
      revoked: account.revoked,
      syncedRows: account.syncedRows,
      facts: FACT_ORDER.flatMap((id) => {
        const fact = facts.find((entry) => entry.id === id);
        return fact === undefined ? [] : [{ id, label: t(fact.labelKey), value: say(fact.value) }];
      }),
      actions: accountActions(ctx.user.id, account),
      // M13: the page already shows this text; the server checks the typed one again.
      deleteConfirmation: { label: t(confirm.labelKey), expected: confirm.expected },
    };
  }),

  promote: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    await requireAction(ctx.db, ctx.user.id, input.id, 'promote');
    return unwrapWrite(await promoteAccount(ctx.db, ctx.user.id, input.id));
  }),

  revoke: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    await requireAction(ctx.db, ctx.user.id, input.id, 'revoke');
    return unwrapWrite(await revokeAccount(ctx.db, ctx.user.id, input.id, ctx.now));
  }),

  restore: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    await requireAction(ctx.db, ctx.user.id, input.id, 'restore');
    return unwrapWrite(await restoreAccount(ctx.db, ctx.user.id, input.id));
  }),

  delete: adminProcedure
    .input(idInput.extend({ confirmation: z.string().max(400) }))
    .mutation(async ({ ctx, input }) => {
      await requireAction(ctx.db, ctx.user.id, input.id, 'delete');
      return unwrapWrite(
        await deleteAccount(ctx.db, await getStore(), ctx.user.id, {
          id: input.id,
          confirmation: input.confirmation,
        }),
      );
    }),
});
```

Check before you run:

- `rtk proxy rg -n "export function initials" apps/web/src/ui/initials.ts` — a plain function, safe on the server
  (3.6b `profile.menu` imports it the same way). Reading a file of `src/ui` is allowed; changing it is not.
- `rtk proxy rg -n "export type ServerDatabase" apps/web/src/server/db/types.ts`.
- `refuse` must narrow `detail` after `if (detail === null) refuse('notFound');`. TypeScript narrows on a call to a
  function declaration with the explicit return type `never`. If it does not, write `return refuse('notFound');`.

- [x] **Step 4: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/accounts`
Expected: PASS, 13 tests.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/routers/admin/accounts.test.ts
git commit -m "feat(web): admin.accounts procedures" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/admin/accounts.ts apps/web/src/server/trpc/routers/admin/accounts.test.ts
```

---

### Task 3: `admin.invites`

**Files:**
- Modify: `apps/web/src/server/trpc/routers/admin/invites.ts` (the 3.6b stub)
- Test: `apps/web/src/server/trpc/routers/admin/invites.test.ts`

- [x] **Step 1: Write the failing tests**

```ts
// apps/web/src/server/trpc/routers/admin/invites.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { invites } from '../../../db/schema';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function adminCaller() {
  const admin = await createTestSession(harness.db, 'Root', 'admin');
  const headers = new Headers({ authorization: admin.bearer, 'accept-language': 'en' });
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

describe('admin.invites (redesign 3.6d)', () => {
  it('mints a code once, with its link, its QR and its expiry date', async () => {
    const caller = await adminCaller();
    const minted = await caller.admin.invites.mint({ label: 'Papà', ttlDays: 7 });
    expect(minted.code).toMatch(/^[A-Z0-9-]{16,}$/);
    expect(minted.link).toBe(
      `http://localhost:3000/register?invite=${encodeURIComponent(minted.code)}`,
    );
    expect(minted.qr.path.length).toBeGreaterThan(0);
    // FIXTURE_NOW is 29 Sep 2026; seven days later, in the admin's zone and language.
    expect(minted.expiresOn).toBe('October 6, 2026');
  });

  it('SECURITY GUARD: the list never holds a code or its hash', async () => {
    const caller = await adminCaller();
    const minted = await caller.admin.invites.mint({ label: 'Papà', ttlDays: 30 });
    const list = await caller.admin.invites.list();
    const [stored] = await harness.db.select({ codeHash: invites.codeHash }).from(invites);
    const text = JSON.stringify(list);
    expect(text).toContain('Papà');
    expect(text).not.toContain(minted.code);
    expect(text).not.toContain(minted.code.replaceAll('-', ''));
    expect(stored?.codeHash).toBeDefined();
    expect(text).not.toContain(stored?.codeHash ?? 'no hash');
    expect(text).not.toContain('codeHash');
  });

  it('lists the invites with their status, the active count and the form limits', async () => {
    const caller = await adminCaller();
    await caller.admin.invites.mint({ ttlDays: 1 });
    const list = await caller.admin.invites.list();
    expect(list.active).toBe(1);
    expect(list.rows[0]).toMatchObject({ label: 'No label', status: 'active', statusLabel: 'active' });
    expect(list.form).toEqual({ maxLabelLength: 80, ttlDays: [1, 7, 30, 90], defaultTtlDays: 7 });
  });

  it('refuses an expiry that the server does not offer (D11)', async () => {
    const caller = await adminCaller();
    await expect(caller.admin.invites.mint({ ttlDays: 365 })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      cause: { reason: 'invalid' },
    });
    expect((await caller.admin.invites.list()).rows).toHaveLength(0);
  });

  it('revokes an invite, and a second revoke is NOT_FOUND', async () => {
    const caller = await adminCaller();
    await caller.admin.invites.mint({ label: 'Marco', ttlDays: 7 });
    const [row] = (await caller.admin.invites.list()).rows;
    if (row === undefined) throw new Error('no invite');
    await caller.admin.invites.revoke({ id: row.id });
    const after = await caller.admin.invites.list();
    expect(after.rows[0]?.status).toBe('revoked');
    expect(after.active).toBe(0);
    await expect(caller.admin.invites.revoke({ id: 'nobody' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
```

If `expiresOn` differs only in the format of the date (the formatter of `@saldo/i18n` decides it), use the value
that `formatLongDate('2026-10-06', 'en')` gives. Do not change the formatter.

- [x] **Step 2: Run them to see them fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/invites`
Expected: FAIL, `Property 'mint' does not exist`.

- [x] **Step 3: Write the router**

```ts
// apps/web/src/server/trpc/routers/admin/invites.ts
import { z } from 'zod';
import { activeInviteCount, inviteRows } from '../../../../features/admin/invitesView';
import { INVITE_TTL_CHOICES, mintInvite, revokeInviteById } from '../../../admin/invites';
import { adminScope } from '../../../admin/scope';
import {
  DEFAULT_INVITE_TTL_DAYS,
  listInvites,
  MAX_INVITE_LABEL_LENGTH,
} from '../../../auth/invites';
import { env } from '../../../env';
import { adminProcedure, router } from '../../init';
import { unwrapWrite } from '../../writeFailed';

/**
 * Admin → Inviti (§17.1.7, redesign 3.6d). The database keeps the hash of a code, never the code: `listInvites`
 * does not select it. The code exists in the answer of `mint` and nowhere else (D18): the client keeps it in the
 * mutation state, never in a query.
 */
export const adminInvitesRouter = router({
  list: adminProcedure.query(async ({ ctx }) => {
    const [all, { t, say }] = await Promise.all([listInvites(ctx.db, ctx.now), adminScope(ctx)]);
    return {
      active: activeInviteCount(all),
      rows: inviteRows(all).map((row) => ({
        id: row.id,
        label: row.label ?? t('admin.invites.noLabel'),
        status: row.status,
        statusLabel: t(row.statusKey),
        muted: row.muted,
        subtitle: say(row.subtitle, 'short'),
      })),
      // The client has no copy of the server's limits (D11).
      form: {
        maxLabelLength: MAX_INVITE_LABEL_LENGTH,
        ttlDays: [...INVITE_TTL_CHOICES],
        defaultTtlDays: DEFAULT_INVITE_TTL_DAYS,
      },
    };
  }),

  /** `mintInvite` checks the input again with its own schema: an expiry it does not offer is `invalid`. */
  mint: adminProcedure
    .input(z.object({ label: z.string().max(1_000).optional(), ttlDays: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const minted = unwrapWrite(
        await mintInvite(ctx.db, ctx.user.id, input, ctx.now, env().publicUrl),
      );
      const { formatDate } = await adminScope(ctx);
      return {
        code: minted.code,
        link: minted.link,
        qr: minted.qr,
        expiresOn: formatDate.long(minted.expiresAt),
      };
    }),

  revoke: adminProcedure
    .input(z.object({ id: z.string().min(1).max(100) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await revokeInviteById(ctx.db, input.id, ctx.now)),
    ),
});
```

Check `rtk proxy rg -n "export const DEFAULT_INVITE_TTL_DAYS" apps/web/src/server/auth/invites.ts` — it is there
(value 7).

- [x] **Step 4: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/invites`
Expected: PASS, 5 tests.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/routers/admin/invites.test.ts
git commit -m "feat(web): admin.invites procedures" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/admin/invites.ts apps/web/src/server/trpc/routers/admin/invites.test.ts
```

---

### Task 4: `admin.instance` and `admin.mcp`

**Files:**
- Modify: `apps/web/src/server/trpc/routers/admin/instance.ts`, `apps/web/src/server/trpc/routers/admin/mcp.ts`
- Test: `apps/web/src/server/trpc/routers/admin/instanceMcp.test.ts`

- [x] **Step 1: Write the failing tests**

```ts
// apps/web/src/server/trpc/routers/admin/instanceMcp.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readServerSettings } from '../../../settings/serverSettings';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function adminCaller() {
  const admin = await createTestSession(harness.db, 'Root', 'admin');
  const headers = new Headers({ authorization: admin.bearer, 'accept-language': 'en' });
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

describe('admin.instance.get (redesign 3.6d)', () => {
  it('gives the five facts, resolved', async () => {
    const caller = await adminCaller();
    const { rows } = await caller.admin.instance.get();
    expect(rows.map((row) => row.label)).toEqual([
      'Version',
      'Sync',
      'Attachments',
      'Address',
      'Default time zone',
    ]);
    expect(rows.find((row) => row.id === 'address')?.value).toBe('http://localhost:3000');
    expect(rows.find((row) => row.id === 'storage')?.note).toMatch(/^ATTACHMENT_STORAGE=/);
  });
});

describe('admin.mcp (redesign 3.6d)', () => {
  it('gives the switch, the numbers and what to give a client', async () => {
    const caller = await adminCaller();
    const mcp = await caller.admin.mcp.get();
    expect(mcp.enabled).toBe(true);
    expect(mcp.locked).toBeNull();
    expect(mcp.stats.totalUsers).toBe(1);
    expect(mcp.stats.connectorsAuthorized).toBe(0);
    expect(mcp.offBody).toBe('No connector is authorized right now: nothing stops.');
    expect(mcp.endpoint).toBe('http://localhost:3000/mcp');
    // A loopback address: no warning about plain http.
    expect(mcp.insecure).toBeNull();
  });

  it('switches off and on again', async () => {
    const caller = await adminCaller();
    await caller.admin.mcp.save({ enabled: false });
    expect((await readServerSettings(harness.db)).mcpEnabled.value).toBe(false);
    expect((await caller.admin.mcp.get()).enabled).toBe(false);
    await caller.admin.mcp.save({ enabled: true });
    expect((await caller.admin.mcp.get()).enabled).toBe(true);
  });
});
```

- [x] **Step 2: Run them to see them fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/instanceMcp`
Expected: FAIL, `Property 'get' does not exist`.

- [x] **Step 3: Write `admin.instance`**

```ts
// apps/web/src/server/trpc/routers/admin/instance.ts
import { SYNC_SCHEMA_VERSION } from '@saldo/core';
import { instanceRows } from '../../../../features/admin/instanceView';
import { adminScope } from '../../../admin/scope';
import { env } from '../../../env';
import { API_VERSION, APP_VERSION } from '../../../version';
import { adminProcedure, router } from '../../init';

/** Admin → Istanza (§17.1.7, redesign 3.6d): what the server is, from the build and the environment. Read only. */
export const adminInstanceRouter = router({
  get: adminProcedure.query(async ({ ctx }) => {
    const { t, say } = await adminScope(ctx);
    const { attachmentStorage, publicUrl, defaultTimeZone } = env();
    const rows = instanceRows({
      version: APP_VERSION,
      apiVersion: API_VERSION,
      schemaVersion: SYNC_SCHEMA_VERSION,
      storageKind: attachmentStorage.kind,
      publicUrl,
      defaultTimeZone,
    });
    return {
      rows: rows.map((row) => ({
        id: row.id,
        label: t(row.labelKey),
        value: say(row.value),
        note: row.subtitle === null ? null : say(row.subtitle),
      })),
    };
  }),
});
```

- [x] **Step 4: Write `admin.mcp`**

```ts
// apps/web/src/server/trpc/routers/admin/mcp.ts
import { plural } from '@saldo/i18n/translate';
import { z } from 'zod';
import { insecurePublicUrl, lockedVariable, offWarning } from '../../../../features/admin/mcpView';
import {
  AUTHORIZATION_SERVER_PATH,
  mcpEndpoint,
  PROTECTED_RESOURCE_PATH,
} from '../../../../features/connectors/connectorsView';
import { adminScope } from '../../../admin/scope';
import { env } from '../../../env';
import { mcpAdminStats } from '../../../mcp/connectors';
import { readServerSettings } from '../../../settings/serverSettings';
import { saveMcpEnabled } from '../../../settings/write';
import { adminProcedure, router } from '../../init';
import { unwrapWrite } from '../../writeFailed';

/**
 * Admin → MCP (§17.4.3, redesign 3.6d): the switch, three aggregate numbers (no client names, no user's detail) and
 * what to give a client. `MCP_ENABLED` locks the switch; `saveMcpEnabled` decides it again (`locked`).
 * `mcpAdminStats` reads `getDb()` (M7).
 */
export const adminMcpRouter = router({
  get: adminProcedure.query(async ({ ctx }) => {
    const [server, stats, { t, locale }] = await Promise.all([
      readServerSettings(ctx.db),
      mcpAdminStats(ctx.now),
      adminScope(ctx),
    ]);
    const lock = lockedVariable(server.mcpEnabled);
    const warning = offWarning(stats);
    const { publicUrl } = env();
    return {
      enabled: server.mcpEnabled.value,
      locked: lock === null ? null : t('admin.mcp.locked', { variable: lock }),
      stats,
      offBody:
        warning.kind === 'none'
          ? t('admin.mcp.offNone')
          : plural(t, locale, 'admin.mcp.offBody', warning.users, {
              connectors: plural(t, locale, 'admin.mcp.connectors', warning.connectors),
            }),
      endpoint: mcpEndpoint(publicUrl),
      paths: [PROTECTED_RESOURCE_PATH, AUTHORIZATION_SERVER_PATH],
      insecure: insecurePublicUrl(publicUrl) ? t('admin.mcp.httpBody', { url: publicUrl }) : null,
    };
  }),

  save: adminProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveMcpEnabled(ctx.db, ctx.user.id, input.enabled, ctx.now)),
    ),
});
```

Check `rtk proxy rg -n "setDatabaseForTests" apps/web/src/server/test/harness.ts` (M7): it must be there, or
`mcpAdminStats` reads a real database. If it is not there, stop and report.

- [x] **Step 5: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/instanceMcp`
Expected: PASS, 3 tests.

- [x] **Step 6: Commit**

```bash
git add apps/web/src/server/trpc/routers/admin/instanceMcp.test.ts
git commit -m "feat(web): admin.instance and admin.mcp procedures" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/admin/instance.ts apps/web/src/server/trpc/routers/admin/mcp.ts apps/web/src/server/trpc/routers/admin/instanceMcp.test.ts
```

---

### Task 5: `admin.settings`

**Files:**
- Modify: `apps/web/src/server/trpc/routers/admin/settings.ts` (the 3.6b stub)
- Test: `apps/web/src/server/trpc/routers/admin/settings.test.ts`

The vitest environment sets `REGISTRATION=open` (`apps/web/vitest.config.mts`). So the registration mode is locked
in these tests (M8). The name, SMTP and MCP are not locked.

- [x] **Step 1: Write the failing tests**

```ts
// apps/web/src/server/trpc/routers/admin/settings.test.ts
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { serverSettings, user } from '../../../db/schema';
import { testEmailThrottle } from '../../../mail/testThrottle';
import { readServerSettings } from '../../../settings/serverSettings';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const PASSWORD = 'Pw-Segreta-4821';

async function callerAt(bearer: string, now: Date) {
  const headers = new Headers({ authorization: bearer, 'accept-language': 'en' });
  return createCaller(await createContext({ headers, db: harness.db, now }));
}

async function admin(email: string | null = null) {
  const session = await createTestSession(harness.db, 'Root', 'admin');
  if (email !== null) {
    await harness.db.update(user).set({ email, emailVerified: true }).where(eq(user.id, session.userId));
  }
  return { session, caller: await callerAt(session.bearer, FIXTURE_NOW) };
}

const SMTP = {
  host: 'smtp.example.test',
  port: '2525',
  user: 'postino',
  from: 'Saldo <saldo@example.test>',
  password: PASSWORD,
};

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  testEmailThrottle.reset();
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

describe('admin.settings.get (redesign 3.6d)', () => {
  it('gives the three settings, the registration locked by the environment (M8)', async () => {
    const { caller } = await admin();
    const settings = await caller.admin.settings.get();
    expect(settings.name).toMatchObject({ value: 'Saldo test', locked: null });
    expect(settings.registration.value).toBe('open');
    expect(settings.registration.locked).toContain('REGISTRATION=open');
    expect(settings.registration.choices.map((choice) => choice.value)).toEqual([
      'open',
      'first-user',
      'invite',
      'closed',
    ]);
    expect(settings.registration.choices[0]).toEqual({
      value: 'open',
      label: 'Open',
      note: 'anyone can create an account',
    });
    expect(settings.smtp).toEqual({ value: null, locked: null, hasRow: false });
  });

  it('SECURITY GUARD: never gives the SMTP password, only that there is one', async () => {
    const { caller } = await admin();
    await caller.admin.settings.saveSmtp(SMTP);
    const settings = await caller.admin.settings.get();
    expect(settings.smtp.value).toMatchObject({
      host: 'smtp.example.test',
      port: 2525,
      user: 'postino',
      passwordSet: true,
      passwordReadable: true,
    });
    expect(settings.smtp.hasRow).toBe(true);
    const [row] = await harness.db
      .select()
      .from(serverSettings)
      .where(eq(serverSettings.key, 'smtp'));
    const envelope = (row?.value as { password?: string } | undefined)?.password ?? 'none';
    const text = JSON.stringify(settings);
    expect(text).not.toContain(PASSWORD);
    expect(text).not.toContain(envelope);
  });
});

describe('admin.settings writes (redesign 3.6d)', () => {
  it('saves the name, and an empty name brings the default back', async () => {
    const { caller } = await admin();
    await caller.admin.settings.saveName({ name: 'Casa' });
    expect((await readServerSettings(harness.db)).instanceName.value).toBe('Casa');
    await caller.admin.settings.saveName({ name: '' });
    expect((await readServerSettings(harness.db)).instanceName.value).toBe('Saldo test');
  });

  it('refuses a registration mode that the environment sets (locked)', async () => {
    const { caller } = await admin();
    await expect(
      caller.admin.settings.saveRegistration({ mode: 'closed' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', cause: { reason: 'locked' } });
    expect((await readServerSettings(harness.db)).registration.value).toBe('open');
  });

  it('keeps the stored password when the field stays empty, and asks again for a new host', async () => {
    const { caller } = await admin();
    await caller.admin.settings.saveSmtp(SMTP);
    const { password: _password, ...withoutPassword } = SMTP;
    await caller.admin.settings.saveSmtp(withoutPassword);
    expect((await caller.admin.settings.get()).smtp.value?.passwordSet).toBe(true);
    await expect(
      caller.admin.settings.saveSmtp({ ...withoutPassword, host: 'smtp.other.test' }),
    ).rejects.toMatchObject({ cause: { reason: 'passwordRequired' } });
  });

  it('removes the SMTP configuration', async () => {
    const { caller } = await admin();
    await caller.admin.settings.saveSmtp(SMTP);
    await caller.admin.settings.removeSmtp();
    expect((await caller.admin.settings.get()).smtp.value).toBeNull();
  });
});

describe('admin.settings.sendTest (D17, A14)', () => {
  it('says so when the admin has no real address', async () => {
    const { caller } = await admin();
    expect(await caller.admin.settings.sendTest()).toEqual({ ok: false, error: 'syntheticEmail' });
  });

  it('says so when mail is not configured', async () => {
    const { caller } = await admin('root@example.test');
    expect(await caller.admin.settings.sendTest()).toEqual({ ok: false, error: 'notConfigured' });
  });

  it('SECURITY GUARD: allows one test for each admin every 10 seconds', async () => {
    const { session, caller } = await admin('root@example.test');
    await caller.admin.settings.sendTest();
    await expect(caller.admin.settings.sendTest()).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
      cause: { reason: 'tooSoon' },
    });
    const later = await callerAt(session.bearer, new Date(FIXTURE_NOW.getTime() + 10_000));
    expect(await later.admin.settings.sendTest()).toEqual({ ok: false, error: 'notConfigured' });
    // Another admin has a limit of its own.
    const other = await admin('other@example.test');
    expect(await other.caller.admin.settings.sendTest()).toEqual({
      ok: false,
      error: 'notConfigured',
    });
  });

  it('SECURITY GUARD: takes no recipient — the test goes to the admin\'s own address only', async () => {
    const { caller } = await admin();
    // An input is ignored: the procedure has no input parser, and the answer names the admin's case.
    const send = caller.admin.settings.sendTest as unknown as (input: unknown) => Promise<unknown>;
    expect(await send({ to: 'stranger@example.test' })).toEqual({
      ok: false,
      error: 'syntheticEmail',
    });
  });
});
```

If `readServerSettings(harness.db).instanceName.value` is not `'Saldo test'` with no row, use the value of
`WEBAUTHN_RP_NAME` in `vitest.config.mts`. It is the default name (§17.1.8).

- [x] **Step 2: Run them to see them fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/settings`
Expected: FAIL, `Property 'get' does not exist`.

- [x] **Step 3: Write the router**

```ts
// apps/web/src/server/trpc/routers/admin/settings.ts
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import {
  lockedVariables,
  registrationChoices,
  type SettingsInput,
  type SettingsPanelId,
} from '../../../../features/admin/settingsView';
import { adminScope } from '../../../admin/scope';
import { accountDetail } from '../../../auth/admin';
import { instanceInfo } from '../../../instance';
import { sendTestEmail } from '../../../mail/testEmail';
import { testEmailThrottle } from '../../../mail/testThrottle';
import { readServerSettings, smtpView } from '../../../settings/serverSettings';
import {
  removeSmtp,
  saveInstanceName,
  saveRegistration,
  saveSmtp,
} from '../../../settings/write';
import { adminProcedure, router } from '../../init';
import { unwrapWrite, WriteFailed } from '../../writeFailed';

/**
 * Admin → Impostazioni (§17.1.8, redesign 3.6d): the name, the registration mode and the mail server, on one page.
 * `locked` is decided in `settings/write.ts` from the environment, never from what the page showed. No answer holds
 * the SMTP password or its envelope: `get` reads `smtpView`, and every write answers `{ ok: true }`.
 */
export const adminSettingsRouter = router({
  get: adminProcedure.query(async ({ ctx }) => {
    const [server, smtp, { t }] = await Promise.all([
      readServerSettings(ctx.db),
      smtpView(ctx.db),
      adminScope(ctx),
    ]);
    const input: SettingsInput = {
      instanceName: server.instanceName,
      registration: server.registration,
      smtp,
    };
    // The lock note names the variables; the SMTP group never shows a value (the password is one of them).
    const lockText = (id: SettingsPanelId): string | null => {
      const variables = lockedVariables(id, input);
      if (variables.length === 0) return null;
      const names = variables
        .map((variable) =>
          variable.value === null ? variable.name : `${variable.name}=${variable.value}`,
        )
        .join(', ');
      return t(
        variables.length === 1 ? 'admin.settings.locked.body' : 'admin.settings.locked.bodyGroup',
        { variables: names },
      );
    };
    return {
      name: { value: server.instanceName.value, locked: lockText('name') },
      registration: {
        value: server.registration.value,
        locked: lockText('registration'),
        choices: registrationChoices().map((choice) => ({
          value: choice.value,
          label: t(choice.labelKey),
          note: t(choice.noteKey),
        })),
      },
      smtp: { value: smtp.value, locked: lockText('smtp'), hasRow: smtp.source === 'database' },
    };
  }),

  /** The empty string clears the name: it falls back to `WEBAUTHN_RP_NAME`. */
  saveName: adminProcedure
    .input(z.object({ name: z.string().max(200) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveInstanceName(ctx.db, ctx.user.id, input.name, ctx.now)),
    ),

  /** D12: the page calls it on a tap. The mode is checked in `saveRegistration`. */
  saveRegistration: adminProcedure
    .input(z.object({ mode: z.string().max(40) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveRegistration(ctx.db, ctx.user.id, input.mode, ctx.now)),
    ),

  /** `password`: absent keeps the stored one, a string replaces it, `null` removes it. */
  saveSmtp: adminProcedure
    .input(
      z.object({
        host: z.string().max(400),
        port: z.string().max(10),
        user: z.string().max(400),
        from: z.string().max(400),
        password: z.string().max(2_000).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveSmtp(ctx.db, ctx.user.id, input, ctx.now)),
    ),

  removeSmtp: adminProcedure.mutation(async ({ ctx }) =>
    unwrapWrite(await removeSmtp(ctx.db, ctx.user.id)),
  ),

  /**
   * D17: no recipient. The message goes to the admin's own address, read from the database now (the session's copy
   * may be older), in their language, with the saved configuration. A14: one call every 10 seconds for each admin.
   * On failure `detail` is the transport's own message: only an admin gets this answer.
   */
  sendTest: adminProcedure.mutation(async ({ ctx }) => {
    if (!testEmailThrottle.allow(ctx.user.id, ctx.now.getTime())) {
      throw new TRPCError({
        code: 'TOO_MANY_REQUESTS',
        message: 'tooSoon',
        cause: new WriteFailed('tooSoon'),
      });
    }
    const [{ t }, instance, account] = await Promise.all([
      adminScope(ctx),
      instanceInfo(ctx.db),
      accountDetail(ctx.db, ctx.user.id),
    ]);
    return sendTestEmail(ctx.db, { email: account?.email ?? ctx.user.email, t, instance });
  }),
});
```

Check before you run:

- `rtk proxy rg -n "export type Translate|Translate" apps/web/src/server/mail/testEmail.ts` — `sendTestEmail` takes
  the root `Translate`. `adminScope` gives the same type.
- `removeSmtp(db, actorId, source?)` takes no `now`. Read `src/server/settings/write.ts:151` if TypeScript disagrees.

- [x] **Step 4: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/settings`
Expected: PASS, 10 tests.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/routers/admin/settings.test.ts
git commit -m "feat(web): admin.settings procedures with the test email limit" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/admin/settings.ts apps/web/src/server/trpc/routers/admin/settings.test.ts
```

---

### Task 6: The guard table and the HTTP leak tests

**Files:**
- Test: `apps/web/src/server/trpc/routers/admin/guard.test.ts`
- Test: `apps/web/src/server/trpc/routers/admin/http.test.ts`

- [x] **Step 1: Write the guard table**

```ts
// apps/web/src/server/trpc/routers/admin/guard.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readServerSettings } from '../../../settings/serverSettings';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
type Caller = ReturnType<typeof createCaller>;

/**
 * One row for every admin procedure, queries too. The first test fails when a procedure has no row, so a new
 * procedure cannot ship without its guard check.
 */
const CALLS: Record<string, (caller: Caller) => Promise<unknown>> = {
  'admin.accounts.list': (c) => c.admin.accounts.list(),
  'admin.accounts.detail': (c) => c.admin.accounts.detail({ id: 'someone' }),
  'admin.accounts.promote': (c) => c.admin.accounts.promote({ id: 'someone' }),
  'admin.accounts.revoke': (c) => c.admin.accounts.revoke({ id: 'someone' }),
  'admin.accounts.restore': (c) => c.admin.accounts.restore({ id: 'someone' }),
  'admin.accounts.delete': (c) => c.admin.accounts.delete({ id: 'someone', confirmation: 'x' }),
  'admin.invites.list': (c) => c.admin.invites.list(),
  'admin.invites.mint': (c) => c.admin.invites.mint({ ttlDays: 7 }),
  'admin.invites.revoke': (c) => c.admin.invites.revoke({ id: 'someone' }),
  'admin.instance.get': (c) => c.admin.instance.get(),
  'admin.settings.get': (c) => c.admin.settings.get(),
  'admin.settings.saveName': (c) => c.admin.settings.saveName({ name: 'Rubato' }),
  'admin.settings.saveRegistration': (c) => c.admin.settings.saveRegistration({ mode: 'open' }),
  'admin.settings.saveSmtp': (c) =>
    c.admin.settings.saveSmtp({ host: 'evil.test', port: '25', user: '', from: 'a@evil.test' }),
  'admin.settings.removeSmtp': (c) => c.admin.settings.removeSmtp(),
  'admin.settings.sendTest': (c) => c.admin.settings.sendTest(),
  'admin.mcp.get': (c) => c.admin.mcp.get(),
  'admin.mcp.save': (c) => c.admin.mcp.save({ enabled: false }),
};

async function callerFor(headers: Headers): Promise<Caller> {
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

describe('SECURITY GUARD: every admin procedure (redesign 3.6d)', () => {
  it('has a row in this table', () => {
    const paths = Object.keys(appRouter._def.procedures).filter((path) => path.startsWith('admin.'));
    expect(paths.sort()).toEqual(Object.keys(CALLS).sort());
  });

  it.each(Object.entries(CALLS))('%s answers FORBIDDEN to a member', async (_path, call) => {
    const member = await createTestSession(harness.db, 'Bob');
    const caller = await callerFor(new Headers({ authorization: member.bearer }));
    await expect(call(caller)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it.each(Object.entries(CALLS))('%s answers UNAUTHORIZED without a session', async (_path, call) => {
    const caller = await callerFor(new Headers());
    await expect(call(caller)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('a member\'s refused writes change nothing', async () => {
    const member = await createTestSession(harness.db, 'Bob');
    const caller = await callerFor(new Headers({ authorization: member.bearer }));
    await expect(caller.admin.settings.saveName({ name: 'Rubato' })).rejects.toThrow();
    await expect(caller.admin.mcp.save({ enabled: false })).rejects.toThrow();
    await expect(caller.admin.accounts.promote({ id: member.userId })).rejects.toThrow();
    const settings = await readServerSettings(harness.db);
    expect(settings.instanceName.value).not.toBe('Rubato');
    expect(settings.mcpEnabled.value).toBe(true);
  });
});
```

If `appRouter._def.procedures` is not the flat record of dotted paths in this tRPC version, build the list from
`_def.record` and note it in «Report».

- [x] **Step 2: Write the HTTP leak tests (M6)**

```ts
// apps/web/src/server/trpc/routers/admin/http.test.ts
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { GET, POST } from '../../../../../app/api/trpc/[trpc]/route';
import { invites, serverSettings, user } from '../../../db/schema';
import { env } from '../../../env';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession, sessionCookie } from '../../../test/session';

let harness: TestDatabase;

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

/** A request to `/api/trpc` as the browser sends it: the cookie session, and the Origin header on a write. */
async function call(
  path: string,
  cookie: string,
  options: { input?: unknown; write?: boolean } = {},
): Promise<{ status: number; body: string }> {
  const origin = new URL(env().publicUrl).origin;
  if (options.write === true) {
    const response = await POST(
      new Request(`${origin}/api/trpc/${path}`, {
        method: 'POST',
        headers: { cookie, origin, 'content-type': 'application/json' },
        body: JSON.stringify(options.input ?? null),
      }),
    );
    return { status: response.status, body: await response.text() };
  }
  const query =
    options.input === undefined ? '' : `?input=${encodeURIComponent(JSON.stringify(options.input))}`;
  const response = await GET(new Request(`${origin}/api/trpc/${path}${query}`, { headers: { cookie } }));
  return { status: response.status, body: await response.text() };
}

describe('SECURITY GUARD: /api/trpc never answers an invite code or the SMTP password (D18)', () => {
  it('only the mint answer holds the code; the list holds neither the code nor its hash', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    const cookie = await sessionCookie(admin.token);
    const minted = await call('admin.invites.mint', cookie, {
      input: { label: 'Http', ttlDays: 7 },
      write: true,
    });
    expect(minted.status).toBe(200);
    const code = (JSON.parse(minted.body) as { result: { data: { code: string } } }).result.data.code;
    // The control: the one answer that must hold it, does.
    expect(minted.body).toContain(code);

    const list = await call('admin.invites.list', cookie);
    expect(list.status).toBe(200);
    expect(list.body).toContain('Http');
    expect(list.body).not.toContain(code);
    expect(list.body).not.toContain(code.replaceAll('-', ''));
    const [stored] = await harness.db.select({ codeHash: invites.codeHash }).from(invites);
    expect(list.body).not.toContain(stored?.codeHash ?? 'no hash');
  });

  it('no settings answer holds the SMTP password or its envelope', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    const cookie = await sessionCookie(admin.token);
    const password = 'Pw-Http-e2e-7310';
    const saved = await call('admin.settings.saveSmtp', cookie, {
      input: {
        host: 'smtp.http.test',
        port: '2525',
        user: 'postino',
        from: 'saldo@http.test',
        password,
      },
      write: true,
    });
    expect(saved.status).toBe(200);
    expect(saved.body).not.toContain(password);

    const settings = await call('admin.settings.get', cookie);
    expect(settings.body).toContain('smtp.http.test');
    expect(settings.body).not.toContain(password);
    const [row] = await harness.db
      .select()
      .from(serverSettings)
      .where(eq(serverSettings.key, 'smtp'));
    const envelope = (row?.value as { password?: string } | undefined)?.password ?? 'none';
    expect(settings.body).not.toContain(envelope);
  });

  it('a member gets 403 and none of an account\'s facts', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    await harness.db
      .update(user)
      .set({ email: 'root@http.test', emailVerified: true })
      .where(eq(user.id, admin.userId));
    const member = await createTestSession(harness.db, 'Bob');
    const answer = await call('admin.accounts.detail', await sessionCookie(member.token), {
      input: { id: admin.userId },
    });
    expect(answer.status).toBe(403);
    expect(answer.body).not.toContain('root@http.test');
    // The control: the admin's own request holds it.
    const own = await call('admin.accounts.detail', await sessionCookie(admin.token), {
      input: { id: admin.userId },
    });
    expect(own.body).toContain('root@http.test');
  });
});
```

- [x] **Step 3: Run both files**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/admin/guard src/server/trpc/routers/admin/http`
Expected: PASS. The guard file has 18 × 2 + 2 = 38 tests; the HTTP file has 3.

If a POST answers 403 `forbidden_origin`, the `origin` header does not match `env().publicUrl`. Print both and
fix the test, not the route (the route is not yours).

- [x] **Step 4: Commit**

```bash
git add apps/web/src/server/trpc/routers/admin/guard.test.ts apps/web/src/server/trpc/routers/admin/http.test.ts
git commit -m "test(web): admin guard table and the /api/trpc leak checks" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/admin/guard.test.ts apps/web/src/server/trpc/routers/admin/http.test.ts
```

---

### Task 7: The client helpers and the styles

**Files:**
- Create: `apps/web/src/i18n/adminMessages.ts`
- Create: `apps/web/src/features/admin/{adminErrors,adminUrl,useUrlState}.ts`
- Create: `apps/web/app/(app)/admin/InPlaceCrumb.tsx`
- Replace: `apps/web/app/(app)/admin/admin.module.css`

No unit test: a mapping, a URL codec and styles (AGENTS.md «Tests»). The Playwright specs of Task 13 cover them.

- [x] **Step 1: The messages**

```ts
// apps/web/src/i18n/adminMessages.ts
import type { Messages } from '@saldo/i18n';

/**
 * What the Admin islands read (redesign 3.6d): the `admin` namespace, the common words, and the few `web` lines
 * that the pages share with other pages (the section error, the form hints, the copy button of MCP).
 */
export type AdminMessages = Pick<Messages, 'common' | 'admin'> & {
  web: Pick<Messages['web'], 'status' | 'form' | 'connectors'>;
};

export function adminMessages(catalog: Messages): AdminMessages {
  return {
    common: catalog.common,
    admin: catalog.admin,
    web: {
      status: catalog.web.status,
      form: catalog.web.form,
      connectors: catalog.web.connectors,
    },
  };
}
```

- [x] **Step 2: The error sentences**

```ts
// apps/web/src/features/admin/adminErrors.ts
import type { Translate } from '@saldo/i18n/translate';
import { TRPCClientError } from '@trpc/client';
import { adminErrorStrings, settingsErrorStrings } from './errorStrings';

/** The reason of a refused write (`data.reason`); `null` for a network error. */
export function reasonOf(error: unknown): string | null {
  const reason = error instanceof TRPCClientError ? error.data?.reason : null;
  return typeof reason === 'string' ? reason : null;
}

/**
 * The sentence of a refused account or invite write. `conflict` (M10) means the page is older than the account: it
 * reads as `notFound`, «reload the page».
 */
export function adminErrorText(t: Translate, error: unknown): string {
  const lines = adminErrorStrings(t);
  switch (reasonOf(error)) {
    case 'self':
      return lines.self;
    case 'notFound':
    case 'conflict':
      return lines.notFound;
    case 'emailMismatch':
      return lines.emailMismatch;
    case 'invalid':
      return lines.invalid;
    default:
      return lines.unexpected;
  }
}

/** The sentence of a refused settings write, and of the test-email limit (A14). */
export function settingsErrorText(t: Translate, error: unknown): string {
  const lines = settingsErrorStrings(t);
  switch (reasonOf(error)) {
    case 'locked':
      return lines.locked;
    case 'invalid':
      return lines.invalid;
    case 'passwordRequired':
      return lines.passwordRequired;
    case 'tooSoon':
      return t('admin.settings.test.tooSoon');
    default:
      return lines.unexpected;
  }
}
```

`errorStrings.ts` imports only `type Translate` from `@saldo/i18n/translate`, so a client component can import this
file.

- [x] **Step 3: The URL codecs**

```ts
// apps/web/src/features/admin/adminUrl.ts

/** How a page state lives in the URL (M2). `own` names the parameters that the page reads; the others stay. */
export interface UrlCodec<S> {
  own: readonly string[];
  read: (search: URLSearchParams) => S;
  /** The query of the state, without `?`; empty for the plain page. */
  write: (state: S) => string;
}

export const ACCOUNTS_PATH = '/admin/accounts';
export const INVITES_PATH = '/admin/invites';

export type AccountsState = { kind: 'list' } | { kind: 'detail'; id: string };
export type InvitesState = { kind: 'list' } | { kind: 'new' };

/** A value of the URL: a short non-empty string, or nothing. A bad value shows the list (lenient, M2). */
function idParam(value: string | null): string | null {
  return value === null || value === '' || value.length > 100 ? null : value;
}

/** Account: `?u=<id>` opens that account in place. */
export const accountsCodec: UrlCodec<AccountsState> = {
  own: ['u'],
  read(search) {
    const id = idParam(search.get('u'));
    return id === null ? { kind: 'list' } : { kind: 'detail', id };
  },
  write(state) {
    return state.kind === 'detail' ? `u=${encodeURIComponent(state.id)}` : '';
  },
};

/** Inviti: `?new` opens «Nuovo invito» in place. */
export const invitesCodec: UrlCodec<InvitesState> = {
  own: ['new'],
  read(search) {
    return search.has('new') ? { kind: 'new' } : { kind: 'list' };
  },
  write(state) {
    return state.kind === 'new' ? 'new' : '';
  },
};

/** A page's `searchParams` as `URLSearchParams`, the first value of a repeated parameter. */
export function searchOf(params: Record<string, string | string[] | undefined>): URLSearchParams {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) search.set(name, first);
  }
  return search;
}
```

- [x] **Step 4: The URL hook**

```ts
// apps/web/src/features/admin/useUrlState.ts
'use client';

import { useSearchParams } from 'next/navigation';
import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { UrlCodec } from './adminUrl';

/** A click that a link should handle in this tab: not a middle click, not with a modifier (M16). */
export function isPlainClick(event: MouseEvent): boolean {
  return (
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
  );
}

/**
 * The state of an Admin page that lives in the URL (`?u=`, `?new`), changed in client state: a click sends no
 * navigation (tRPC spec §04). The URL follows with `history.replaceState`, so a reload or a shared link opens the
 * same state. A link to this page while it is open changes the URL, and the state then follows it, as
 * `useBudgetsUrl` does. `codec` must be a module constant.
 */
export function useUrlState<S>(codec: UrlCodec<S>): [S, (next: S) => void] {
  const searchParams = useSearchParams();
  const [state, setState] = useState<S>(() => codec.read(searchParams));
  const seen = useRef(codec.write(codec.read(searchParams)));

  useEffect(() => {
    const fromUrl = codec.read(searchParams);
    const key = codec.write(fromUrl);
    if (key === seen.current) return;
    seen.current = key;
    setState(fromUrl);
  }, [searchParams, codec]);

  useEffect(() => {
    const key = codec.write(state);
    if (key === seen.current) return;
    seen.current = key;
    const url = new URL(window.location.href);
    for (const name of codec.own) url.searchParams.delete(name);
    const query = [url.searchParams.toString(), key].filter((part) => part !== '').join('&');
    window.history.replaceState(null, '', query === '' ? url.pathname : `${url.pathname}?${query}`);
  }, [state, codec]);

  const select = useCallback((next: S) => setState(next), []);
  return [state, select];
}
```

- [x] **Step 5: The crumb in place**

```tsx
// apps/web/app/(app)/admin/InPlaceCrumb.tsx
'use client';

import { isPlainClick } from '../../../src/features/admin/useUrlState';
import { Crumb } from '../../../src/ui/profile/Crumb';

/**
 * «‹ Account», «‹ Inviti» (redesign 3.6d): the kit's `Crumb`, whose plain click goes back in client state, with no
 * navigation, so the list gets the focus back. The link stays a link: a middle click opens the list in a new tab.
 * Enter on the link is a click too, so the keyboard takes the same path.
 */
export function InPlaceCrumb({
  href,
  label,
  onBack,
}: {
  href: string;
  label: string;
  onBack: () => void;
}) {
  return (
    <span
      onClickCapture={(event) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        onBack();
      }}
    >
      <Crumb href={href} label={label} />
    </span>
  );
}
```

If Biome reports an a11y rule on the `span` (`noStaticElementInteractions` or `useKeyWithClickEvents`), add one
`biome-ignore` comment for each rule, with the reason «the click comes from the link inside».

- [x] **Step 6: The styles**

Replace the whole file. The old panels that still import it read classes that are gone; they go in Tasks 8–12.

```css
/* apps/web/app/(app)/admin/admin.module.css — the Admin pages of redesign 3.6d (mockup admin.js). */

.stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.skeleton {
  min-height: 320px;
  border-radius: var(--radius-card);
  background: var(--color-raised);
}

.plainCard {
  display: flex;
  flex-direction: column;
  padding: 4px var(--layout-card-padding);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.meta {
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}

.list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.list > li + li {
  border-top: 1px solid var(--color-border);
}

.listRow {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: var(--layout-min-hit-target);
  padding: 10px 0;
  color: var(--color-text);
  text-decoration: none;
}

a.listRow:hover {
  background: var(--color-raised);
}

.avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--layout-icon-box);
  height: var(--layout-icon-box);
  border-radius: var(--radius-pill);
  background: var(--color-raised);
  color: var(--color-text);
  font-size: var(--font-size-caption);
  font-weight: var(--font-weight-semibold);
}

.avatarLarge {
  composes: avatar;
  width: calc(var(--layout-icon-box) * 1.5);
  height: calc(var(--layout-icon-box) * 1.5);
  font-size: var(--font-size-body);
}

.iconBox {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--layout-icon-box-small);
  height: var(--layout-icon-box-small);
  border-radius: var(--radius-icon-box);
  background: var(--color-raised);
  color: var(--color-text-muted);
}

.rowText {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.rowTitle {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-medium);
}

.listRow[data-muted] .rowTitle {
  color: var(--color-text-muted);
}

.rowSub {
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chip {
  flex: none;
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--color-raised);
  color: var(--color-text);
  font-size: var(--font-size-caption);
  font-weight: var(--font-weight-medium);
}

.chipMuted {
  composes: chip;
  color: var(--color-text-muted);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.iconButton {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--layout-min-hit-target);
  height: var(--layout-min-hit-target);
  border: 0;
  border-radius: var(--radius-button);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}

.iconButton:hover {
  background: var(--color-raised);
  color: var(--color-text);
}

.who {
  display: flex;
  align-items: center;
  gap: 14px;
}

.whoText {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.facts {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 8px 24px;
  margin: 0;
}

.facts > div {
  display: contents;
}

.facts dt {
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}

.facts dd {
  margin: 0;
  font-size: var(--font-size-body);
  overflow-wrap: anywhere;
}

.note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}

.inlineForm {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--layout-form-gap);
}

.inlineForm > :first-child {
  flex: 1 1 240px;
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--layout-form-gap);
}

.full {
  grid-column: 1 / -1;
}

.foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.footSpacer {
  flex: 1;
}

.passwordSet {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: var(--layout-control-height);
  color: var(--color-text);
  font-size: var(--font-size-body);
}

.passwordSet > svg {
  color: var(--color-positive);
}

.minted {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 24px;
  align-items: start;
}

.mintedText {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.code {
  margin: 0;
  padding: 14px;
  border-radius: var(--radius-input);
  background: var(--color-raised);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--font-size-title);
  letter-spacing: 0.04em;
  overflow-wrap: anywhere;
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.qrBox {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 180px;
  margin: 0;
}

/* Dark on light in both themes (`--color-qr-*` do not follow the theme): an inverted code is not read by every scanner. */
.qr {
  width: 100%;
  height: auto;
  border-radius: var(--radius-input);
}

.qrLight {
  fill: var(--color-qr-light);
}

.qrDark {
  fill: var(--color-qr-dark);
}

.numbers {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin: 0;
}

.numbers > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.numbers dt {
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}

.numbers dd {
  margin: 0;
  font-size: var(--font-size-headline);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
}

.numbers small {
  margin-left: 4px;
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
  font-weight: var(--font-weight-regular);
}

.paths {
  margin: 0;
  padding-left: 18px;
  color: var(--color-text-muted);
  font-size: var(--font-size-footnote);
}

@media (max-width: 759px) {
  .minted,
  .grid,
  .numbers {
    grid-template-columns: 1fr;
  }

  .qrBox {
    justify-self: center;
  }
}
```

Check each token: `rtk proxy rg -o "\-\-(layout-icon-box-small|layout-min-hit-target|layout-control-height|layout-card-padding|layout-form-gap|radius-icon-box|font-weight-regular)" packages/ui/src/css.ts packages/ui/src/tokens.ts`.
A token that is missing: use a token that `apps/web/src/ui/form/form.module.css` uses for the same purpose, and note
it in «Report». Do not add a colour.

- [x] **Step 7: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

```bash
git add apps/web/src/i18n/adminMessages.ts apps/web/src/features/admin/adminErrors.ts apps/web/src/features/admin/adminUrl.ts apps/web/src/features/admin/useUrlState.ts "apps/web/app/(app)/admin/InPlaceCrumb.tsx"
git commit -m "feat(web): client helpers and styles of the admin pages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/i18n/adminMessages.ts apps/web/src/features/admin/adminErrors.ts apps/web/src/features/admin/adminUrl.ts apps/web/src/features/admin/useUrlState.ts "apps/web/app/(app)/admin/InPlaceCrumb.tsx" "apps/web/app/(app)/admin/admin.module.css"
```

---

### Task 8: Account

**Files:**
- Replace: `apps/web/app/(app)/admin/accounts/page.tsx`
- Create: `apps/web/app/(app)/admin/accounts/AccountsView.tsx`
- Delete: `apps/web/app/(app)/admin/accounts/{AccountActions.tsx,DeleteAccount.tsx,actions.ts}`

No unit test: a component (AGENTS.md «Tests»). Task 13 covers it with Playwright.

- [x] **Step 1: The page**

```tsx
// apps/web/app/(app)/admin/accounts/page.tsx
import { catalogs } from '@saldo/i18n';
import { accountsCodec, searchOf } from '../../../../src/features/admin/adminUrl';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { AccountsView } from './AccountsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin → Account (§17.1.7, redesign 3.6d): a tRPC island. `?u=<id>` opens that account in place, with «‹ Account».
 * The guard runs here and in every admin procedure (M17: no `readFrame`, an admin who never onboarded still
 * administers).
 */
export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [admin, params] = await Promise.all([requireWebAdmin(), searchParams]);
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.accounts.list.queryOptions());
  // The island reads the URL with the same codec: the server starts the query that it will mount (React #419).
  const state = accountsCodec.read(searchOf(params));
  if (state.kind === 'detail') prefetch(trpc.admin.accounts.detail.queryOptions({ id: state.id }));
  return (
    <HydrateClient>
      <AccountsView locale={locale} messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

- [x] **Step 2: The view**

```tsx
// apps/web/app/(app)/admin/accounts/AccountsView.tsx
'use client';

import type { AppLocale } from '@saldo/i18n/format';
import { makeTranslator, plural, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { adminErrorText } from '../../../../src/features/admin/adminErrors';
import { ACCOUNTS_PATH, accountsCodec } from '../../../../src/features/admin/adminUrl';
import { confirmationMatches } from '../../../../src/features/admin/confirmation';
import { isPlainClick, useUrlState } from '../../../../src/features/admin/useUrlState';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { Icon } from '../../../../src/ui/Icon';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from '../admin.module.css';
import { InPlaceCrumb } from '../InPlaceCrumb';

const LIST_HEADING = 'admin-accounts-heading';
const DETAIL_HEADING = 'admin-account-heading';

type Ask = 'promote' | 'revoke' | 'delete' | null;

/**
 * Admin → Account, redesign 3.6d: the list, and one account's detail in place of it (`?u=`). The island holds the
 * open account (in the URL); the list and the detail read their own queries (tRPC spec §04).
 */
export function AccountsView({ locale, messages }: { locale: AppLocale; messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const [state, select] = useUrlState(accountsCodec);
  // The row that takes the focus when the list comes back (WCAG 2.4.3).
  const returnTo = useRef<string | null>(null);
  const pendingFocus = useRef(false);

  const open = (id: string) => {
    pendingFocus.current = true;
    select({ kind: 'detail', id });
  };
  const close = (id: string | null) => {
    returnTo.current = id;
    select({ kind: 'list' });
  };
  const takeFocus = () => {
    const waiting = pendingFocus.current;
    pendingFocus.current = false;
    return waiting;
  };

  return (
    <AsyncSection
      key={state.kind === 'list' ? 'list' : state.id}
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      {state.kind === 'list' ? (
        <AccountsList t={t} locale={locale} onOpen={open} returnTo={returnTo} />
      ) : (
        <AccountDetail
          t={t}
          locale={locale}
          id={state.id}
          onClose={close}
          takeFocus={takeFocus}
        />
      )}
    </AsyncSection>
  );
}

function AccountsList({
  t,
  locale,
  onOpen,
  returnTo,
}: {
  t: Translate;
  locale: AppLocale;
  onOpen: (id: string) => void;
  returnTo: RefObject<string | null>;
}) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.admin.accounts.list.queryOptions());
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const id = returnTo.current;
    if (id === null) return;
    returnTo.current = null;
    list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)?.focus();
  }, [returnTo]);

  const meta = [
    plural(t, locale, 'admin.accounts.count', data.total),
    ...(data.revoked === 0 ? [] : [plural(t, locale, 'admin.accounts.revokedCount', data.revoked)]),
  ].join(' · ');

  return (
    <SettingsCard
      title={t('admin.nav.accounts')}
      headingId={LIST_HEADING}
      action={<span className={styles.meta}>{meta}</span>}
    >
      <ul className={styles.list} ref={list}>
        {data.rows.map((row) => (
          <li key={row.id}>
            {/* M16: a link, so a middle click and the security e2e test still have the address. */}
            <a
              className={styles.listRow}
              href={`${ACCOUNTS_PATH}?u=${encodeURIComponent(row.id)}`}
              data-row={row.id}
              onClick={(event) => {
                if (!isPlainClick(event)) return;
                event.preventDefault();
                onOpen(row.id);
              }}
            >
              <span className={styles.avatar} aria-hidden="true">
                {row.initials}
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>
                  {row.name}
                  {row.admin ? <span className={styles.chip}>{t('admin.roleAdmin')}</span> : null}
                </span>
                <span className={styles.rowSub}>{row.subtitle}</span>
              </span>
              {row.revoked ? (
                <span className={styles.chipMuted}>{t('admin.accounts.revoked')}</span>
              ) : null}
              <Icon name="chevR" size={16} />
            </a>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
}

function AccountDetail({
  t,
  locale,
  id,
  onClose,
  takeFocus,
}: {
  t: Translate;
  locale: AppLocale;
  id: string;
  onClose: (id: string | null) => void;
  takeFocus: () => boolean;
}) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const { data } = useSuspenseQuery(trpc.admin.accounts.detail.queryOptions({ id }));
  const promote = useMutation(trpc.admin.accounts.promote.mutationOptions());
  const revoke = useMutation(trpc.admin.accounts.revoke.mutationOptions());
  const restore = useMutation(trpc.admin.accounts.restore.mutationOptions());
  const remove = useMutation(trpc.admin.accounts.delete.mutationOptions());
  const [ask, setAsk] = useState<Ask>(null);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const busy = promote.isPending || revoke.isPending || remove.isPending;

  // The detail opens in place of the list: its title takes the focus that the click asked for (WCAG 2.4.3).
  useLayoutEffect(() => {
    if (takeFocus()) document.getElementById(DETAIL_HEADING)?.focus();
  }, [takeFocus]);

  const crumb = (
    <InPlaceCrumb href={ACCOUNTS_PATH} label={t('admin.nav.accounts')} onBack={() => onClose(id)} />
  );

  if (data === null) {
    return (
      <div className={styles.stack}>
        {crumb}
        <SettingsCard title={t('admin.nav.accounts')} headingId={DETAIL_HEADING}>
          <Alert quiet body={t('admin.errors.notFound')} />
        </SettingsCard>
      </div>
    );
  }

  const name = data.name;
  const openAsk = (next: Exclude<Ask, null>) => {
    setError(null);
    setTyped('');
    setAsk(next);
  };

  const confirm = async () => {
    if (ask === null) return;
    const done = ask;
    setError(null);
    try {
      if (done === 'promote') await promote.mutateAsync({ id });
      else if (done === 'revoke') await revoke.mutateAsync({ id });
      else await remove.mutateAsync({ id, confirmation: typed });
    } catch (failure) {
      setError(adminErrorText(t, failure));
      return;
    }
    setAsk(null);
    setTyped('');
    const toastKey =
      done === 'promote'
        ? 'admin.accounts.promotedToast'
        : done === 'revoke'
          ? 'admin.accounts.revokedToast'
          : 'admin.accounts.deletedToast';
    toast.show({ message: t(toastKey, { name }) });
    // A deleted account has no detail: go back first, so the refetch does not show «not found».
    if (done === 'delete') onClose(null);
    await invalidate.admin();
  };

  const doRestore = async () => {
    setError(null);
    try {
      await restore.mutateAsync({ id });
    } catch (failure) {
      setError(adminErrorText(t, failure));
      return;
    }
    toast.show({ message: t('admin.accounts.restoredToast', { name }) });
    await invalidate.admin();
  };

  const dialog =
    ask === 'promote'
      ? {
          title: t('admin.accounts.promoteTitle', { name }),
          body: t('admin.accounts.promoteNote'),
          confirm: t('admin.accounts.promoteConfirm'),
        }
      : ask === 'revoke'
        ? {
            title: t('admin.accounts.revokeTitle', { name }),
            body: t('admin.accounts.revokeNote'),
            confirm: t('admin.accounts.revokeConfirm'),
          }
        : {
            title: t('admin.accounts.deleteTitle', { name }),
            body: plural(t, locale, 'admin.accounts.deleteBody', data.syncedRows),
            confirm: t('admin.accounts.deleteConfirm'),
          };

  return (
    <div className={styles.stack}>
      {crumb}
      <SettingsCard title={name} headingId={DETAIL_HEADING}>
        <div className={styles.who}>
          <span className={styles.avatarLarge} aria-hidden="true">
            {data.initials}
          </span>
          <div className={styles.whoText}>
            <span className={styles.chips}>
              {data.admin ? <span className={styles.chip}>{t('admin.roleAdmin')}</span> : null}
              {data.revoked ? (
                <span className={styles.chipMuted}>{t('admin.accounts.revoked')}</span>
              ) : null}
            </span>
            {data.email === null ? null : <span className={styles.rowSub}>{data.email}</span>}
          </div>
        </div>
        <dl className={styles.facts}>
          {data.facts.map((fact) => (
            <div key={fact.id}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </SettingsCard>

      {data.actions.self ? (
        <p className={styles.note}>
          <Icon name="info" size={14} />
          {t('admin.accounts.selfNote')}
        </p>
      ) : (
        <>
          <div className={styles.plainCard}>
            {data.actions.promote ? (
              <SettingsRow title={t('admin.accounts.promote')} value={t('admin.accounts.promoteNote')}>
                <Button variant="secondary" onClick={() => openAsk('promote')}>
                  {t('admin.accounts.promote')}
                </Button>
              </SettingsRow>
            ) : null}
            {data.actions.revoke ? (
              <SettingsRow title={t('admin.accounts.revoke')} value={t('admin.accounts.revokeNote')}>
                <Button variant="secondary" onClick={() => openAsk('revoke')}>
                  {t('admin.accounts.revokeConfirm')}
                </Button>
              </SettingsRow>
            ) : null}
            {data.actions.restore ? (
              <SettingsRow title={t('admin.accounts.restore')}>
                <Button
                  variant="secondary"
                  busy={restore.isPending}
                  busyLabel={t('common.loading')}
                  onClick={() => void doRestore()}
                >
                  {t('common.restore')}
                </Button>
              </SettingsRow>
            ) : null}
          </div>
          {data.actions.delete ? (
            <SettingsCard title={t('admin.accounts.dangerZone')}>
              <SettingsRow title={t('admin.accounts.delete')} value={t('admin.accounts.deleteNote')}>
                <Button variant="secondary" onClick={() => openAsk('delete')}>
                  {t('common.delete')}
                </Button>
              </SettingsRow>
            </SettingsCard>
          ) : null}
        </>
      )}

      {error !== null && ask === null ? <Alert body={error} /> : null}

      <ConfirmDialog
        open={ask !== null}
        title={dialog.title}
        body={dialog.body}
        error={error ?? undefined}
        confirmLabel={dialog.confirm}
        cancelLabel={t('common.cancel')}
        busy={busy}
        busyLabel={t('common.loading')}
        confirmDisabled={
          ask === 'delete' && !confirmationMatches(typed, data.deleteConfirmation.expected)
        }
        onConfirm={() => void confirm()}
        onOpenChange={(next) => {
          if (busy || next) return;
          setAsk(null);
          setTyped('');
          setError(null);
        }}
      >
        {ask === 'delete' ? (
          <Field label={data.deleteConfirmation.label}>
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={typed}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={data.deleteConfirmation.expected}
                onChange={(event) => {
                  setTyped(event.target.value);
                  setError(null);
                }}
              />
            )}
          </Field>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
```

Check before you go on:

- `rtk proxy rg -n "export function SettingsCard|export function SettingsRow|export function Crumb" apps/web/src/ui/profile`
  — the props of 3.6b: `SettingsCard({ title, lead?, action?, headingId?, children })`, `SettingsRow({ title,
  value?, children? })`. If they differ, follow the real props and note it in «Report».
- `useSuspenseQuery` for `detail` gives `null` for an unknown id. The guard is `if (data === null)`.
- The keys: `rtk proxy rg -n "promoteConfirm|revokeConfirm|dangerZone|deleteNote|restoredToast|count_one|revokedCount_one" packages/i18n/src/locales/en.ts`.

- [x] **Step 3: Delete the old pieces**

```bash
git rm "apps/web/app/(app)/admin/accounts/AccountActions.tsx" "apps/web/app/(app)/admin/accounts/DeleteAccount.tsx" "apps/web/app/(app)/admin/accounts/actions.ts"
```

Run: `rtk proxy rg -n "AccountActions|DeleteAccount|accounts/actions" apps/web/app apps/web/src`
Expected: no output.

- [x] **Step 4: Typecheck, lint and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines in `app/(app)/admin/` and no `× Some errors were emitted while running checks.` A line
in a file of another plan is not yours: write it in «Report».

```bash
git add "apps/web/app/(app)/admin/accounts/AccountsView.tsx"
git commit -m "feat(web): admin accounts on tRPC in the profile frame" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/admin/accounts/page.tsx" "apps/web/app/(app)/admin/accounts/AccountsView.tsx" "apps/web/app/(app)/admin/accounts/AccountActions.tsx" "apps/web/app/(app)/admin/accounts/DeleteAccount.tsx" "apps/web/app/(app)/admin/accounts/actions.ts"
```

---

### Task 9: Inviti

**Files:**
- Replace: `apps/web/app/(app)/admin/invites/page.tsx`
- Create: `apps/web/app/(app)/admin/invites/InvitesView.tsx`
- Delete: `apps/web/app/(app)/admin/invites/{FirstInvite.tsx,MintInvite.tsx,RevokeInvite.tsx,actions.ts}`

- [x] **Step 1: The page**

```tsx
// apps/web/app/(app)/admin/invites/page.tsx
import { catalogs } from '@saldo/i18n';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { InvitesView } from './InvitesView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin → Inviti (§17.1.7, redesign 3.6d): a tRPC island. `?new` opens «Nuovo invito» in place, with «‹ Inviti».
 * The list and the form read the same query (`admin.invites.list`), so the page prefetches it for both states. The
 * code is never in this page's answer: it exists only in the answer of the mint (D18).
 */
export default async function AdminInvitesPage() {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.invites.list.queryOptions());
  return (
    <HydrateClient>
      <InvitesView locale={locale} messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

- [x] **Step 2: The view**

```tsx
// apps/web/app/(app)/admin/invites/InvitesView.tsx
'use client';

import type { AppLocale } from '@saldo/i18n/format';
import { makeTranslator, plural, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import {
  type FormEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { adminErrorText } from '../../../../src/features/admin/adminErrors';
import { INVITES_PATH, invitesCodec } from '../../../../src/features/admin/adminUrl';
import { useUrlState } from '../../../../src/features/admin/useUrlState';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import { Icon } from '../../../../src/ui/Icon';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { useToast } from '../../../../src/ui/ToastProvider';
import { VisuallyHidden } from '../../../../src/ui/VisuallyHidden';
import styles from '../admin.module.css';
import { InPlaceCrumb } from '../InPlaceCrumb';

/** The value of `data-row` for «Nuovo invito»: it takes the focus when the list comes back. */
const NEW_ROW = 'new';
const MINTED_HEADING = 'admin-invite-minted';
const QUIET_ZONE = 4;
const COPIED_MS = 2000;

interface MintInput {
  label: string;
  ttlDays: number;
}

/**
 * Admin → Inviti, redesign 3.6d: the list, «Nuovo invito» in place of it (`?new`), and the minted card. The card
 * reads the mutation's answer and nothing else (D18, M3): `gcTime: 0` drops it from the mutation cache as soon as
 * it is unused, and «Fatto» resets it. It renders above the list's `AsyncSection`, so the refetch that brings the
 * new row never unmounts it (`02-first-invite.spec.ts`).
 */
export function InvitesView({ locale, messages }: { locale: AppLocale; messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const trpc = useTRPC();
  const invalidate = useProfileInvalidation();
  const [state, select] = useUrlState(invitesCodec);
  const mint = useMutation(trpc.admin.invites.mint.mutationOptions({ gcTime: 0 }));
  const [mintedLabel, setMintedLabel] = useState('');
  const [mintError, setMintError] = useState<string | null>(null);
  const returnTo = useRef<string | null>(null);
  const pendingFocus = useRef(false);

  const create = async (input: MintInput) => {
    setMintError(null);
    try {
      await mint.mutateAsync({ label: input.label, ttlDays: input.ttlDays });
    } catch (failure) {
      setMintError(adminErrorText(t, failure));
      return;
    }
    setMintedLabel(input.label.trim());
    select({ kind: 'list' });
    // The list and the menu count get the new invite; the code stays in `mint.data` only.
    await invalidate.admin();
  };

  const takeFocus = () => {
    const waiting = pendingFocus.current;
    pendingFocus.current = false;
    return waiting;
  };

  if (mint.data !== undefined) {
    return (
      <MintedCard
        t={t}
        minted={mint.data}
        label={mintedLabel}
        onDone={() => {
          mint.reset();
          returnTo.current = NEW_ROW;
        }}
      />
    );
  }

  return (
    <AsyncSection
      key={state.kind}
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      {state.kind === 'new' ? (
        <NewInvite
          t={t}
          locale={locale}
          busy={mint.isPending}
          error={mintError}
          onCreate={create}
          onCancel={() => {
            setMintError(null);
            returnTo.current = NEW_ROW;
            select({ kind: 'list' });
          }}
          takeFocus={takeFocus}
        />
      ) : (
        <InvitesList
          t={t}
          locale={locale}
          busy={mint.isPending}
          mintError={mintError}
          onCreate={create}
          onNew={() => {
            setMintError(null);
            pendingFocus.current = true;
            select({ kind: 'new' });
          }}
          returnTo={returnTo}
        />
      )}
    </AsyncSection>
  );
}

/** The label and the expiry (D11), in «Nuovo invito» and in the first-invite card (M9). */
function MintFields({
  t,
  locale,
  label,
  onLabel,
  ttl,
  onTtl,
  form,
}: {
  t: Translate;
  locale: AppLocale;
  label: string;
  onLabel: (value: string) => void;
  ttl: number;
  onTtl: (value: number) => void;
  form: { maxLabelLength: number; ttlDays: number[] };
}) {
  return (
    <>
      <Field label={t('admin.invites.label')}>
        {(fieldId) => (
          <TextInput
            id={fieldId}
            value={label}
            maxLength={form.maxLabelLength}
            autoComplete="off"
            onChange={(event) => onLabel(event.target.value)}
          />
        )}
      </Field>
      <p className={styles.note}>{t('admin.invites.labelHint')}</p>
      <Field label={t('admin.invites.ttl')}>
        {() => (
          <ChipGroup
            label={t('admin.invites.ttl')}
            options={form.ttlDays.map((days) => ({
              value: String(days),
              label: plural(t, locale, 'admin.invites.ttlDays', days),
            }))}
            selected={[String(ttl)]}
            onToggle={(value) => onTtl(Number(value))}
          />
        )}
      </Field>
    </>
  );
}

function NewInvite({
  t,
  locale,
  busy,
  error,
  onCreate,
  onCancel,
  takeFocus,
}: {
  t: Translate;
  locale: AppLocale;
  busy: boolean;
  error: string | null;
  onCreate: (input: MintInput) => Promise<void>;
  onCancel: () => void;
  takeFocus: () => boolean;
}) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.admin.invites.list.queryOptions());
  const [label, setLabel] = useState('');
  const [ttl, setTtl] = useState(data.form.defaultTtlDays);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  return (
    <div className={styles.stack}>
      <InPlaceCrumb href={INVITES_PATH} label={t('admin.nav.invites')} onBack={onCancel} />
      <FormFrame
        title={t('admin.invites.new')}
        submitLabel={t('admin.invites.create')}
        onSubmit={() => void onCreate({ label, ttlDays: ttl })}
        onCancel={onCancel}
        busy={busy}
        headingRef={heading}
        strings={{
          close: t('common.close'),
          back: t('common.back'),
          cancel: t('common.cancel'),
          escHint: t('web.form.escHint'),
        }}
      >
        <MintFields
          t={t}
          locale={locale}
          label={label}
          onLabel={setLabel}
          ttl={ttl}
          onTtl={setTtl}
          form={data.form}
        />
        {error === null ? null : <Alert body={error} />}
      </FormFrame>
    </div>
  );
}

function InvitesList({
  t,
  locale,
  busy,
  mintError,
  onCreate,
  onNew,
  returnTo,
}: {
  t: Translate;
  locale: AppLocale;
  busy: boolean;
  mintError: string | null;
  onCreate: (input: MintInput) => Promise<void>;
  onNew: () => void;
  returnTo: RefObject<string | null>;
}) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const { data } = useSuspenseQuery(trpc.admin.invites.list.queryOptions());
  const revoke = useMutation(trpc.admin.invites.revoke.mutationOptions());
  const [asking, setAsking] = useState<{ id: string; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [ttl, setTtl] = useState(data.form.defaultTtlDays);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (returnTo.current === null) return;
    returnTo.current = null;
    root.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
  }, [returnTo]);

  const confirmRevoke = async () => {
    if (asking === null) return;
    setError(null);
    try {
      await revoke.mutateAsync({ id: asking.id });
    } catch (failure) {
      setError(adminErrorText(t, failure));
      return;
    }
    setAsking(null);
    toast.show({ message: t('admin.invites.revokedToast') });
    await invalidate.admin();
    // The «×» of that row is gone: the focus goes to «Nuovo invito».
    root.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
  };

  // M9 (W11): with no invite, the form is in the page, under «Crea il primo invito».
  if (data.rows.length === 0) {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (!busy) void onCreate({ label, ttlDays: ttl });
    };
    return (
      <div ref={root}>
        <SettingsCard title={t('admin.invites.createFirst')} lead={t('admin.invites.note')}>
          <form className={styles.stack} onSubmit={submit} noValidate>
            <MintFields
              t={t}
              locale={locale}
              label={label}
              onLabel={setLabel}
              ttl={ttl}
              onTtl={setTtl}
              form={data.form}
            />
            {mintError === null ? null : <Alert body={mintError} />}
            <div className={styles.foot}>
              <Button type="submit" busy={busy} busyLabel={t('common.loading')}>
                {t('admin.invites.create')}
              </Button>
            </div>
          </form>
        </SettingsCard>
      </div>
    );
  }

  return (
    <div ref={root}>
      <SettingsCard
        title={t('admin.nav.invites')}
        lead={t('admin.invites.note')}
        action={
          <Button icon="plus" data-row={NEW_ROW} onClick={onNew}>
            {t('admin.invites.new')}
          </Button>
        }
      >
        <ul className={styles.list}>
          {data.rows.map((row) => (
            <li key={row.id} className={styles.listRow} data-muted={row.muted ? '' : undefined}>
              <span className={styles.iconBox} aria-hidden="true">
                <Icon name="key" size={14} />
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{row.label}</span>
                <span className={styles.rowSub}>{row.subtitle}</span>
              </span>
              <span className={row.status === 'active' ? styles.chip : styles.chipMuted}>
                {row.statusLabel}
              </span>
              {row.status === 'active' ? (
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={t('admin.invites.revokeRow', { label: row.label })}
                  onClick={() => {
                    setError(null);
                    setAsking({ id: row.id, label: row.label });
                  }}
                >
                  <Icon name="x" size={15} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </SettingsCard>
      <ConfirmDialog
        open={asking !== null}
        title={t('admin.invites.revokeTitle', { label: asking?.label ?? '' })}
        body={t('admin.invites.revokeBody')}
        error={error ?? undefined}
        confirmLabel={t('admin.invites.revoke')}
        cancelLabel={t('common.cancel')}
        busy={revoke.isPending}
        busyLabel={t('common.loading')}
        onConfirm={() => void confirmRevoke()}
        onOpenChange={(next) => {
          if (next || revoke.isPending) return;
          setAsking(null);
          setError(null);
        }}
      />
    </div>
  );
}

function MintedCard({
  t,
  minted,
  label,
  onDone,
}: {
  t: Translate;
  minted: { code: string; link: string; qr: { size: number; path: string }; expiresOn: string };
  label: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The card replaces the page: its title takes the focus (WCAG 2.4.3).
  useLayoutEffect(() => {
    document.getElementById(MINTED_HEADING)?.focus();
  }, []);

  const copy = async (which: 'code' | 'link', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // A clipboard that the browser refuses changes nothing: the code is there to select.
      return;
    }
    setCopied(which);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), COPIED_MS);
  };

  const box = minted.qr.size + QUIET_ZONE * 2;
  return (
    <SettingsCard
      title={label === '' ? t('admin.invites.new') : t('admin.invites.mintedTitle', { label })}
      headingId={MINTED_HEADING}
    >
      <div className={styles.minted}>
        <div className={styles.mintedText}>
          <Alert title={t('admin.invites.copyNow')} body={t('admin.invites.copyNowBody')} />
          <p className={styles.code}>{minted.code}</p>
          <div className={styles.buttons}>
            <Button variant="secondary" icon="copy" onClick={() => void copy('code', minted.code)}>
              {copied === 'code' ? t('admin.invites.copied') : t('admin.invites.copyCode')}
            </Button>
            <Button variant="secondary" icon="copy" onClick={() => void copy('link', minted.link)}>
              {copied === 'link' ? t('admin.invites.copied') : t('admin.invites.copyLink')}
            </Button>
          </div>
          <p className={styles.note}>
            {t('admin.invites.expiresOn', { date: minted.expiresOn })}
          </p>
        </div>
        <figure className={styles.qrBox}>
          <svg
            className={styles.qr}
            viewBox={`0 0 ${box} ${box}`}
            role="img"
            aria-label={t('admin.invites.qrLabel')}
            shapeRendering="crispEdges"
          >
            <rect className={styles.qrLight} width={box} height={box} />
            <path
              className={styles.qrDark}
              transform={`translate(${QUIET_ZONE} ${QUIET_ZONE})`}
              d={minted.qr.path}
            />
          </svg>
          <figcaption className={styles.note}>{t('admin.invites.qrCaption')}</figcaption>
        </figure>
      </div>
      <VisuallyHidden>
        <span role="status">{copied === null ? '' : t('admin.invites.copied')}</span>
      </VisuallyHidden>
      <div className={styles.foot}>
        <Button onClick={onDone}>{t('admin.invites.done')}</Button>
      </div>
    </SettingsCard>
  );
}
```

Two things to check while you type it:

- In `MintFields`, the label hint is a `<p>` under the field. If `Field` has an `aside` or hint prop, use it
  instead (`rtk proxy rg -n "aside" apps/web/src/ui/form/Field.tsx`).
- `Field` gives `children` an id for the control. `ChipGroup` names itself with `label`, so it ignores that id.
  Check that `rtk proxy rg -n "function ChipGroup" -A20 apps/web/src/ui/form/ChipGroup.tsx` still has a
  `role="group"` with `aria-label`.
- `trpc.admin.invites.mint.mutationOptions({ gcTime: 0 })`: if the options proxy refuses `gcTime`, write
  `useMutation({ ...trpc.admin.invites.mint.mutationOptions(), gcTime: 0 })`.
- `Button` passes `data-row` to the DOM button (`...rest`). Check `rtk proxy rg -n "\.\.\.rest" apps/web/src/ui/Button.tsx`.

- [x] **Step 3: Delete the old pieces**

```bash
git rm "apps/web/app/(app)/admin/invites/FirstInvite.tsx" "apps/web/app/(app)/admin/invites/MintInvite.tsx" "apps/web/app/(app)/admin/invites/RevokeInvite.tsx" "apps/web/app/(app)/admin/invites/actions.ts"
```

Run: `rtk proxy rg -n "FirstInvite|MintInvite|RevokeInvite|invites/actions|MintActionResult" apps/web/app apps/web/src`
Expected: only `apps/web/src/server/admin/invites.ts` (the type `MintActionResult`). Write it in «Report» as dead
code for 3.6h; do not delete it here.

- [x] **Step 4: Typecheck, lint and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm lint`
Expected: no errors; no `lint/…` lines in `app/(app)/admin/`.

```bash
git add "apps/web/app/(app)/admin/invites/InvitesView.tsx"
git commit -m "feat(web): admin invites on tRPC, the code shown once" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/admin/invites/page.tsx" "apps/web/app/(app)/admin/invites/InvitesView.tsx" "apps/web/app/(app)/admin/invites/FirstInvite.tsx" "apps/web/app/(app)/admin/invites/MintInvite.tsx" "apps/web/app/(app)/admin/invites/RevokeInvite.tsx" "apps/web/app/(app)/admin/invites/actions.ts"
```

---

### Task 10: Istanza

**Files:**
- Replace: `apps/web/app/(app)/admin/instance/page.tsx`
- Create: `apps/web/app/(app)/admin/instance/InstanceView.tsx`

- [x] **Step 1: The page**

```tsx
// apps/web/app/(app)/admin/instance/page.tsx
import { catalogs } from '@saldo/i18n';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { InstanceView } from './InstanceView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Admin → Istanza (§17.1.7, redesign 3.6d): what the server is, read from the environment and the build. */
export default async function AdminInstancePage() {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.instance.get.queryOptions());
  return (
    <HydrateClient>
      <InstanceView messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

- [x] **Step 2: The view**

```tsx
// apps/web/app/(app)/admin/instance/InstanceView.tsx
'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import styles from '../admin.module.css';

/** Admin → Istanza, redesign 3.6d: the facts as a `dl` (mockup `aIst`). No write. */
export function InstanceView({ messages }: { messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <AsyncSection
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <InstanceFacts t={t} />
    </AsyncSection>
  );
}

function InstanceFacts({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.admin.instance.get.queryOptions());
  return (
    <SettingsCard
      title={t('admin.nav.instance')}
      action={<span className={styles.meta}>{t('admin.instance.trailing')}</span>}
    >
      <dl className={styles.facts}>
        {data.rows.map((row) => (
          <div key={row.id}>
            <dt>{row.label}</dt>
            <dd>
              {row.value}
              {row.note === null ? null : <span className={styles.rowSub}> · {row.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </SettingsCard>
  );
}
```

The e2e test reads `ATTACHMENT_STORAGE=none` and the address as exact texts. Keep the note in its own `span` and the
address as the whole text of its `dd` (the address row has no note).

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

```bash
git add "apps/web/app/(app)/admin/instance/InstanceView.tsx"
git commit -m "feat(web): admin instance on tRPC" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/admin/instance/page.tsx" "apps/web/app/(app)/admin/instance/InstanceView.tsx"
```

---

### Task 11: Impostazioni

**Files:**
- Replace: `apps/web/app/(app)/admin/settings/page.tsx`
- Create: `apps/web/app/(app)/admin/settings/SettingsView.tsx`
- Delete: `apps/web/app/(app)/admin/settings/{NamePanel.tsx,RegistrationPanel.tsx,SmtpPanel.tsx,actions.ts}`

- [x] **Step 1: The page**

```tsx
// apps/web/app/(app)/admin/settings/page.tsx
import { catalogs } from '@saldo/i18n';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { SettingsView } from './SettingsView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin → Impostazioni (§17.1.8, redesign 3.6d): three cards on one page, no panels. `?edit=` of the old page is
 * ignored. The SMTP password never reaches this page: the query gives only whether there is one.
 */
export default async function AdminSettingsPage() {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.settings.get.queryOptions());
  return (
    <HydrateClient>
      <SettingsView messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

- [x] **Step 2: The view**

```tsx
// apps/web/app/(app)/admin/settings/SettingsView.tsx
'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { type FormEvent, useMemo, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { reasonOf, settingsErrorText } from '../../../../src/features/admin/adminErrors';
import {
  DEFAULT_SMTP_PORT,
  MAX_INSTANCE_NAME_LENGTH,
} from '../../../../src/features/admin/settingsView';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { ChoiceTiles } from '../../../../src/ui/form/ChoiceTiles';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { Icon } from '../../../../src/ui/Icon';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from '../admin.module.css';

/** Admin → Impostazioni, redesign 3.6d (mockup `aSet`): «Nome del server», «Registrazioni», «Email (SMTP)». */
export function SettingsView({ messages }: { messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <AsyncSection
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <SettingsCards t={t} />
    </AsyncSection>
  );
}

function SettingsCards({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.admin.settings.get.queryOptions());
  // Each card starts again from what the server stored after a save: the key changes with it.
  return (
    <div className={styles.stack}>
      <NameCard key={data.name.value} t={t} name={data.name} />
      <RegistrationCard key={data.registration.value} t={t} registration={data.registration} />
      <SmtpCard key={JSON.stringify(data.smtp.value)} t={t} smtp={data.smtp} />
    </div>
  );
}

function LockNote({ t, text }: { t: Translate; text: string | null }) {
  return text === null ? null : <Alert quiet title={t('admin.settings.locked.title')} body={text} />;
}

function NameCard({ t, name }: { t: Translate; name: { value: string; locked: string | null } }) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const save = useMutation(trpc.admin.settings.saveName.mutationOptions());
  const [value, setValue] = useState(name.value);
  const [error, setError] = useState<string | null>(null);
  const locked = name.locked !== null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (locked || save.isPending) return;
    setError(null);
    try {
      await save.mutateAsync({ name: value });
    } catch (failure) {
      setError(settingsErrorText(t, failure));
      return;
    }
    toast.show({ message: t('admin.settings.saved') });
    // The menu group shows the name: `admin()` refreshes `profile.menu` too.
    await invalidate.admin();
  };

  return (
    <SettingsCard title={t('admin.settings.name.title')} lead={t('admin.settings.name.hint')}>
      <LockNote t={t} text={name.locked} />
      <form className={styles.inlineForm} onSubmit={(event) => void submit(event)} noValidate>
        <Field label={t('admin.settings.name.field')}>
          {(fieldId) => (
            <TextInput
              id={fieldId}
              value={value}
              maxLength={MAX_INSTANCE_NAME_LENGTH}
              autoComplete="off"
              disabled={locked}
              onChange={(event) => {
                setValue(event.target.value);
                setError(null);
              }}
            />
          )}
        </Field>
        {locked ? null : (
          <Button type="submit" busy={save.isPending} busyLabel={t('common.loading')}>
            {t('common.save')}
          </Button>
        )}
      </form>
      {error === null ? null : <Alert body={error} />}
    </SettingsCard>
  );
}

type Mode = 'open' | 'first-user' | 'invite' | 'closed';

function RegistrationCard({
  t,
  registration,
}: {
  t: Translate;
  registration: {
    value: Mode;
    locked: string | null;
    choices: { value: Mode; label: string; note: string }[];
  };
}) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const save = useMutation(trpc.admin.settings.saveRegistration.mutationOptions());
  const [selected, setSelected] = useState<Mode>(registration.value);
  const [error, setError] = useState<string | null>(null);
  const current = registration.choices.find((choice) => choice.value === registration.value);

  // D12: a tap saves. The tile shows the choice at once and goes back if the server refuses it.
  const choose = async (mode: Mode) => {
    if (mode === selected || save.isPending) return;
    const before = selected;
    setSelected(mode);
    setError(null);
    try {
      await save.mutateAsync({ mode });
    } catch (failure) {
      setSelected(before);
      setError(settingsErrorText(t, failure));
      return;
    }
    toast.show({ message: t('admin.settings.saved') });
    await invalidate.admin();
  };

  return (
    <SettingsCard
      title={t('admin.settings.registration.title')}
      lead={t('admin.settings.registration.subtitle')}
    >
      {registration.locked !== null ? (
        // M8: the environment decides; the page shows the value, with no tiles to tap.
        <>
          <LockNote t={t} text={registration.locked} />
          <SettingsRow title={current?.label ?? registration.value} value={current?.note} />
        </>
      ) : (
        <ChoiceTiles
          label={t('admin.settings.registration.title')}
          tiles={registration.choices.map((choice) => ({
            value: choice.value,
            title: choice.label,
            note: choice.note,
          }))}
          selected={selected}
          onSelect={(mode) => void choose(mode)}
          columns={4}
        />
      )}
      {error === null ? null : <Alert body={error} />}
    </SettingsCard>
  );
}

interface SmtpValue {
  host: string;
  port: number;
  user: string | null;
  from: string;
  passwordSet: boolean;
  passwordReadable: boolean;
}

/**
 * «Email (SMTP)». The stored password never reaches this card: it learns only whether there is one (`passwordSet`)
 * and whether the current key still opens it. «Sostituisci» shows an empty field; left empty, the password is kept,
 * which the server allows only while the host and the user do not change.
 */
function SmtpCard({
  t,
  smtp,
}: {
  t: Translate;
  smtp: { value: SmtpValue | null; locked: string | null; hasRow: boolean };
}) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const save = useMutation(trpc.admin.settings.saveSmtp.mutationOptions());
  const remove = useMutation(trpc.admin.settings.removeSmtp.mutationOptions());
  const test = useMutation(trpc.admin.settings.sendTest.mutationOptions());
  const initial = {
    host: smtp.value?.host ?? '',
    port: String(smtp.value?.port ?? DEFAULT_SMTP_PORT),
    user: smtp.value?.user ?? '',
    from: smtp.value?.from ?? '',
  };
  const [host, setHost] = useState(initial.host);
  const [port, setPort] = useState(initial.port);
  const [user, setUser] = useState(initial.user);
  const [from, setFrom] = useState(initial.from);
  const [secret, setSecret] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const locked = smtp.locked !== null;
  const password =
    smtp.value === null || !smtp.value.passwordSet
      ? 'none'
      : smtp.value.passwordReadable
        ? 'set'
        : 'unreadable';
  const showField = !locked && (password !== 'set' || replacing);
  const dirty =
    host !== initial.host ||
    port !== initial.port ||
    user !== initial.user ||
    from !== initial.from ||
    secret !== '';
  const canTest = smtp.value !== null && !dirty;

  const edit = (set: (value: string) => void) => (event: { target: { value: string } }) => {
    set(event.target.value);
    setProblem(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (locked || save.isPending) return;
    setProblem(null);
    // Typed: replace. Empty: keep, except with no user, when the password goes too (the server refuses one
    // without the other).
    const passwordInput = secret !== '' ? secret : user.trim() === '' ? null : undefined;
    try {
      await save.mutateAsync({
        host,
        port,
        user,
        from,
        ...(passwordInput === undefined ? {} : { password: passwordInput }),
      });
    } catch (failure) {
      setProblem(settingsErrorText(t, failure));
      // A new host or user needs the password again: show the field.
      if (reasonOf(failure) === 'passwordRequired') setReplacing(true);
      return;
    }
    toast.show({ message: t('admin.settings.saved') });
    // The card starts again from the stored values (its key changes), with the field empty.
    await invalidate.admin();
  };

  const sendTest = async () => {
    if (!canTest || test.isPending) return;
    setProblem(null);
    let result: Awaited<ReturnType<typeof test.mutateAsync>>;
    try {
      result = await test.mutateAsync();
    } catch (failure) {
      setProblem(settingsErrorText(t, failure));
      return;
    }
    if (result.ok) {
      toast.show({ message: t('admin.settings.test.sent', { email: result.to }) });
      return;
    }
    // M15: what went wrong stays in the card. The transport's detail reaches an admin only (D17).
    setProblem(
      result.error === 'failed'
        ? result.detail === ''
          ? t('admin.settings.test.failedNoDetail')
          : t('admin.settings.test.failed', { detail: result.detail })
        : result.error === 'syntheticEmail'
          ? t('admin.settings.test.syntheticEmail')
          : t('admin.settings.test.notConfigured'),
    );
  };

  const confirmRemove = async () => {
    setRemoveError(null);
    try {
      await remove.mutateAsync();
    } catch (failure) {
      setRemoveError(settingsErrorText(t, failure));
      return;
    }
    setRemoving(false);
    toast.show({ message: t('admin.settings.smtp.removedToast') });
    await invalidate.admin();
  };

  return (
    <SettingsCard
      title={t('admin.settings.smtp.title')}
      lead={t('admin.settings.smtp.note')}
      action={
        <span className={styles.meta}>
          {t(smtp.value === null ? 'admin.settings.smtp.notConfigured' : 'admin.settings.smtp.configured')}
        </span>
      }
    >
      <LockNote t={t} text={smtp.locked} />
      <form className={styles.stack} onSubmit={(event) => void submit(event)} noValidate>
        <div className={styles.grid}>
          <Field label={t('admin.settings.smtp.host')}>
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={host}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                disabled={locked}
                onChange={edit(setHost)}
              />
            )}
          </Field>
          <Field label={t('admin.settings.smtp.port')}>
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={port}
                inputMode="numeric"
                autoComplete="off"
                disabled={locked}
                onChange={edit(setPort)}
              />
            )}
          </Field>
          <Field label={t('admin.settings.smtp.user')}>
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={user}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                disabled={locked}
                onChange={edit(setUser)}
              />
            )}
          </Field>
          {showField || (locked && password === 'none') ? (
            <Field label={t('admin.settings.smtp.password')}>
              {(fieldId) => (
                <TextInput
                  id={fieldId}
                  type="password"
                  value={secret}
                  autoComplete="new-password"
                  autoCapitalize="off"
                  spellCheck={false}
                  disabled={locked}
                  placeholder="••••••••"
                  onChange={edit(setSecret)}
                />
              )}
            </Field>
          ) : (
            <div>
              <span className={styles.meta}>{t('admin.settings.smtp.password')}</span>
              <div className={styles.passwordSet}>
                <Icon name="check" size={14} />
                {t('admin.settings.smtp.passwordSet')}
                {locked ? null : (
                  <Button variant="link" onClick={() => setReplacing(true)}>
                    {t('admin.settings.smtp.replace')}
                  </Button>
                )}
              </div>
            </div>
          )}
          <div className={styles.full}>
            <Field label={t('admin.settings.smtp.from')}>
              {(fieldId) => (
                <TextInput
                  id={fieldId}
                  value={from}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  disabled={locked}
                  onChange={edit(setFrom)}
                />
              )}
            </Field>
          </div>
        </div>
        {locked ? null : (
          <p className={styles.note}>
            {password === 'unreadable'
              ? t('admin.settings.smtp.passwordUnreadable')
              : t('admin.settings.smtp.passwordHint')}
          </p>
        )}
        {problem === null ? null : <Alert body={problem} />}
        <div className={styles.foot}>
          {smtp.hasRow && !locked ? (
            <Button
              variant="secondary"
              onClick={() => {
                setRemoveError(null);
                setRemoving(true);
              }}
            >
              {t('admin.settings.smtp.remove')}
            </Button>
          ) : null}
          <span className={styles.footSpacer} />
          <Button
            variant="secondary"
            disabled={!canTest}
            busy={test.isPending}
            busyLabel={t('common.loading')}
            onClick={() => void sendTest()}
          >
            {canTest ? t('admin.settings.smtp.test') : t('admin.settings.smtp.testSaveFirst')}
          </Button>
          {locked ? null : (
            <Button type="submit" busy={save.isPending} busyLabel={t('common.loading')}>
              {t('common.save')}
            </Button>
          )}
        </div>
      </form>
      <ConfirmDialog
        open={removing}
        title={t('admin.settings.smtp.removeTitle')}
        body={t('admin.settings.smtp.removeBody')}
        error={removeError ?? undefined}
        confirmLabel={t('admin.settings.smtp.removeConfirm')}
        cancelLabel={t('common.cancel')}
        busy={remove.isPending}
        busyLabel={t('common.loading')}
        onConfirm={() => void confirmRemove()}
        onOpenChange={(next) => {
          if (next || remove.isPending) return;
          setRemoving(false);
        }}
      />
    </SettingsCard>
  );
}
```

Check before you go on:

- The type `Mode` must equal `RegistrationMode` (`src/server/env.ts`). If TypeScript says that the query gives
  another union, use `import type { RegistrationMode } from '../../../../src/server/env'` instead. A type import is
  erased; the client bundle does not load `env.ts`.
- `Button` has the `link` variant (`src/ui/Button.tsx`).
- `settingsView.ts` imports only types from the server. `rtk proxy rg -n "^import" apps/web/src/features/admin/settingsView.ts`
  must show `import type` on each server line, so that this client file can import `DEFAULT_SMTP_PORT`.

- [x] **Step 3: Delete the old pieces**

```bash
git rm "apps/web/app/(app)/admin/settings/NamePanel.tsx" "apps/web/app/(app)/admin/settings/RegistrationPanel.tsx" "apps/web/app/(app)/admin/settings/SmtpPanel.tsx" "apps/web/app/(app)/admin/settings/actions.ts"
```

Run: `rtk proxy rg -n "NamePanel|RegistrationPanel|SmtpPanel|settings/actions" apps/web/app apps/web/src`
Expected: no output.

- [x] **Step 4: Typecheck, lint and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm lint`
Expected: no errors; no `lint/…` lines in `app/(app)/admin/`.

```bash
git add "apps/web/app/(app)/admin/settings/SettingsView.tsx"
git commit -m "feat(web): admin settings on tRPC, registration saves on tap" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/admin/settings/page.tsx" "apps/web/app/(app)/admin/settings/SettingsView.tsx" "apps/web/app/(app)/admin/settings/NamePanel.tsx" "apps/web/app/(app)/admin/settings/RegistrationPanel.tsx" "apps/web/app/(app)/admin/settings/SmtpPanel.tsx" "apps/web/app/(app)/admin/settings/actions.ts"
```

---

### Task 12: MCP

**Files:**
- Replace: `apps/web/app/(app)/admin/mcp/page.tsx`
- Create: `apps/web/app/(app)/admin/mcp/McpView.tsx`
- Delete: `apps/web/app/(app)/admin/mcp/{McpSwitch.tsx,actions.ts,mcp.module.css}`

- [x] **Step 1: The page**

```tsx
// apps/web/app/(app)/admin/mcp/page.tsx
import { catalogs } from '@saldo/i18n';
import { adminMessages } from '../../../../src/i18n/adminMessages';
import { userI18n } from '../../../../src/i18n/server';
import { requireWebAdmin } from '../../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { McpView } from './McpView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Admin → MCP (§17.4.3, redesign 3.6d): the switch, the numbers and what to give a client. */
export default async function AdminMcpPage() {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.admin.mcp.get.queryOptions());
  return (
    <HydrateClient>
      <McpView messages={adminMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

- [x] **Step 2: The view**

```tsx
// apps/web/app/(app)/admin/mcp/McpView.tsx
'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { settingsErrorText } from '../../../../src/features/admin/adminErrors';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { CopyField } from '../../../../src/ui/CopyField';
import { Icon } from '../../../../src/ui/Icon';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { Switch } from '../../../../src/ui/Switch';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from '../admin.module.css';

/** Admin → MCP, redesign 3.6d (mockup `aMcp`). */
export function McpView({ messages }: { messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <AsyncSection
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <McpCards t={t} />
    </AsyncSection>
  );
}

/**
 * «Permetti i connettori». On saves at once; off asks first, inline, naming what stops (M14). After a save the
 * profile queries refresh too: Connettori says when MCP is off.
 */
function McpCards({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const { data } = useSuspenseQuery(trpc.admin.mcp.get.queryOptions());
  const save = useMutation(trpc.admin.mcp.save.mutationOptions());
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const write = async (enabled: boolean) => {
    if (save.isPending || data.locked !== null) return;
    setError(null);
    try {
      await save.mutateAsync({ enabled });
    } catch (failure) {
      setError(settingsErrorText(t, failure));
      return;
    }
    setConfirming(false);
    toast.show({ message: t('admin.settings.saved') });
    await Promise.all([invalidate.admin(), invalidate.profile()]);
  };

  return (
    <div className={styles.stack}>
      <SettingsCard title={t('admin.mcp.title')}>
        {data.locked === null ? null : (
          <p className={styles.note}>
            <Icon name="lock" size={14} />
            {data.locked}
          </p>
        )}
        <Switch
          label={t('admin.mcp.switchLabel')}
          note={t('admin.mcp.switchNote')}
          checked={data.enabled}
          disabled={data.locked !== null || save.isPending}
          onChange={(next) => {
            if (next) void write(true);
            else setConfirming(true);
          }}
        />
        {confirming ? (
          <>
            <Alert title={t('admin.mcp.offTitle')} body={data.offBody} />
            <div className={styles.foot}>
              <Button
                variant="secondary"
                disabled={save.isPending}
                onClick={() => setConfirming(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button busy={save.isPending} busyLabel={t('common.loading')} onClick={() => void write(false)}>
                {t('admin.mcp.turnOff')}
              </Button>
            </div>
          </>
        ) : null}
        {error === null ? null : <Alert body={error} />}
        <dl className={styles.numbers}>
          <div>
            <dt>{t('admin.mcp.usersWithConnectors')}</dt>
            <dd>
              {data.stats.usersWithConnectors}
              <small>{t('admin.mcp.outOf', { total: data.stats.totalUsers })}</small>
            </dd>
          </div>
          <div>
            <dt>{t('admin.mcp.connectorsAuthorized')}</dt>
            <dd>{data.stats.connectorsAuthorized}</dd>
          </div>
          <div>
            <dt>{t('admin.mcp.connectorsUsed')}</dt>
            <dd>{data.stats.connectorsUsedLast7Days}</dd>
          </div>
        </dl>
      </SettingsCard>
      <SettingsCard title={t('admin.mcp.clientTitle')} lead={t('admin.mcp.discovery')}>
        <CopyField
          value={data.endpoint}
          copyLabel={t('web.connectors.copy')}
          copiedLabel={t('web.connectors.copied')}
        />
        <ul className={styles.paths}>
          {data.paths.map((path) => (
            <li key={path}>
              <code>{path}</code>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          <Icon name="shield" size={14} />
          {t('admin.mcp.httpsNote')}
        </p>
        {data.insecure === null ? null : (
          <Alert quiet title={t('admin.mcp.httpTitle')} body={data.insecure} />
        )}
      </SettingsCard>
    </div>
  );
}
```

Check: `rtk proxy rg -n "copy: |copied: " packages/i18n/src/locales/en.ts` — `web.connectors.copy` and
`web.connectors.copied` exist (line about 2049). `AdminMessages` carries `web.connectors`.

- [x] **Step 3: Delete the old pieces**

```bash
git rm "apps/web/app/(app)/admin/mcp/McpSwitch.tsx" "apps/web/app/(app)/admin/mcp/actions.ts" "apps/web/app/(app)/admin/mcp/mcp.module.css"
```

Run: `rtk proxy rg -n "McpSwitch|mcp/actions|mcp.module.css|saveMcpEnabledAction" apps/web/app apps/web/src`
Expected: no output.

- [x] **Step 4: Check that no admin file reads the old helpers**

Run: `rtk proxy rg -n "adminContext|PanelSwitch|PanelLink|PanelNav|SettingsSection|SettingsBox|SummaryRow|FormFoot|TextField|Segmented|sharedProps|actionApplied|revalidatePath|use server" "apps/web/app/(app)/admin"`
Expected: no output.

- [x] **Step 5: Typecheck, lint, test and commit**

Run: `rtk proxy pnpm --filter web typecheck`, `rtk proxy pnpm lint`, `rtk proxy pnpm --filter web test`
Expected: no errors; no `lint/…` lines in your files; every web test passes. A failure in a file of another plan is
not yours: write it in «Report».

```bash
git add "apps/web/app/(app)/admin/mcp/McpView.tsx"
git commit -m "feat(web): admin mcp on tRPC" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/admin/mcp/page.tsx" "apps/web/app/(app)/admin/mcp/McpView.tsx" "apps/web/app/(app)/admin/mcp/McpSwitch.tsx" "apps/web/app/(app)/admin/mcp/actions.ts" "apps/web/app/(app)/admin/mcp/mcp.module.css"
```

---

### Task 13: Playwright

**Files:**
- Modify: `apps/web/e2e/admin.spec.ts`
- Modify: `apps/web/e2e/02-first-invite.spec.ts`

Do not touch `shell.spec.ts`, `support/`, `fixtures.ts` or `env.ts`.

- [x] **Step 1: The first invite**

Replace the whole file:

```ts
// apps/web/e2e/02-first-invite.spec.ts
import { expect, test } from './fixtures';
import { openAdmin } from './support/admin';

/**
 * Right after `01-setup`, before any spec mints an invite for its members: the only moment the
 * shared database has no invite, so this file runs second (Playwright takes the files in order).
 */
test('REGRESSION: the first invite minted in the page keeps its code on screen until «Fatto»', async ({
  browser,
  t,
}) => {
  // The mint revalidated `/admin`, the page came back with one row, and the form under the empty
  // state unmounted: the code, held only in its state, was never shown. Redesign 3.6d (M3): the
  // card reads the mutation, above the list, so the refetch of the list cannot unmount it.
  const { page } = await openAdmin(browser);
  await page.goto('/admin/invites');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: t('admin.invites.createFirst') })).toBeVisible();

  await main.getByLabel(t('admin.invites.label')).fill('Primo invito');
  await main.getByRole('button', { name: t('admin.invites.create') }).click();

  await expect(main.getByText(t('admin.invites.copyNow'))).toBeVisible();
  const code = main.locator('p', { hasText: /^[A-Z0-9-]{16,}$/ }).first();
  await expect(code).toBeVisible();
  // The list and the menu refetched behind the card: the Inviti item counts the new invite.
  const menu = page.getByRole('navigation', { name: t('profile.title') });
  await expect(
    menu.getByRole('link', { name: new RegExp(`^${t('admin.nav.invites')}`) }),
  ).toContainText('1');
  await expect(code).toBeVisible();

  await main.getByRole('button', { name: t('admin.invites.done') }).click();
  await expect(main.getByText(t('admin.invites.copyNow'))).toHaveCount(0);
  await expect(main.getByText(t('admin.invites.createFirst'))).toHaveCount(0);
  await expect(main.getByRole('listitem').filter({ hasText: 'Primo invito' })).toBeVisible();
});
```

If the wide menu shows no count for Inviti (3.6b B4 decides it), check the row instead: wait for
`main.getByRole('listitem')` to have count 0 while the card shows, then go on. Note it in «Report».

- [x] **Step 2: The helpers of `admin.spec.ts`**

Replace the part of the file from the first line to the end of `accountPanel` (lines 1–45 today) with:

```ts
import type { Page } from '@playwright/test';
import { clientHeaders, E2E_ORIGIN } from './env';
import { expect, test } from './fixtures';
import {
  type AuthorizationRequest,
  captureCallback,
  openAdmin,
  startAuthorization,
} from './support/admin';
import { createMember, type Member, mintInvite } from './support/members';
import { ADMIN } from './support/state';
import { literal } from './support/txPage';

/** Matches a name that starts with `text`, taken literally: «Email (SMTP)» has parentheses. */
function startsWith(text: string): RegExp {
  return new RegExp(`^${literal(text).source}`);
}

/**
 * What the browser of `page` gets for `href`: the document, or the RSC payload that a click asks for.
 * From the page, so that the request carries the browser's language as a real one does.
 */
async function fetchIn(
  page: Page,
  href: string,
  rsc: boolean,
): Promise<{ status: number; body: string }> {
  return page.evaluate(
    async (input) => {
      const response = await fetch(input.href, { headers: input.rsc ? { RSC: '1' } : {} });
      return { status: response.status, body: await response.text() };
    },
    { href, rsc },
  );
}

/** A tRPC write from the page, as the island sends it (same origin, so the Origin header is right). */
async function trpcWrite(
  page: Page,
  path: string,
  input: unknown,
): Promise<{ status: number; body: string }> {
  return page.evaluate(
    async (request) => {
      const response = await fetch(`/api/trpc/${request.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request.input),
      });
      return { status: response.status, body: await response.text() };
    },
    { path, input },
  );
}

/**
 * Every answer of `/api/trpc` that `page` receives from now on (D18). Call the returned function to read them all,
 * after the page has settled.
 */
function recordTrpc(page: Page): () => Promise<{ url: string; body: string }[]> {
  const answers: Promise<{ url: string; body: string }>[] = [];
  page.on('response', (response) => {
    const url = response.url();
    if (!url.includes('/api/trpc/')) return;
    answers.push(
      response.text().then(
        (body) => ({ url, body }),
        () => ({ url, body: '' }),
      ),
    );
  });
  return () => Promise.all(answers);
}

/** An account's row in Admin → Account: a link that names the name, the address and the role. */
function accountRow(page: Page, name: string) {
  return page.getByRole('link', { name: new RegExp(name) });
}

/** An invite's row in Admin → Inviti: a list item with its label. */
function inviteRow(page: Page, label: string) {
  return page.getByRole('main').getByRole('listitem').filter({ hasText: label });
}

/** A card of a settings page: a `section` named by its title. */
function card(page: Page, title: string) {
  return page.getByRole('main').getByRole('region', { name: title });
}
```

- [x] **Step 3: The accounts tests**

Replace the whole `test.describe('accounts', …)` block with:

```ts
test.describe('accounts', () => {
  test('the list shows the roles, and a row opens the facts of that account in place', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Elena Elenco',
      email: 'elena@e2e.test',
    });
    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/accounts');

    // D13: Admin shares Profile's frame; its menu group carries the instance name, and «Account» is the current item.
    const menu = page.getByRole('navigation', { name: t('profile.title') });
    await expect(menu.getByText(t('profile.groupAdmin', { name: ADMIN.instance }))).toBeVisible();
    await expect(
      menu.getByRole('link', { name: startsWith(t('admin.nav.accounts')) }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(accountRow(page, ADMIN.name)).toContainText(t('admin.roleAdmin'));
    await expect(accountRow(page, member.name)).toContainText(member.email);
    await expect(accountRow(page, member.name)).not.toContainText(t('admin.roleAdmin'));

    await accountRow(page, member.name).click();
    await expect(page).toHaveURL(/\/admin\/accounts\?u=/);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: member.name })).toBeFocused();
    await expect(main).toContainText(member.email);
    // The member registered with an invite the admin minted, labelled with the member's name.
    await expect(main).toContainText(
      t('admin.accounts.createdWithInvite', { date: '', invite: member.name }).replace(
        /^[,\s]+/,
        '',
      ),
    );
    await expect(
      main.getByRole('button', { name: t('admin.accounts.revokeConfirm'), exact: true }),
    ).toBeVisible();
    await expect(main.getByRole('button', { name: t('common.delete'), exact: true })).toBeVisible();

    // «‹ Account» goes back in place, and the row gets the focus back.
    await main.getByRole('link', { name: t('admin.nav.accounts'), exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/accounts$/);
    await expect(accountRow(page, member.name)).toBeFocused();
    await member.context.close();
    await admin.context.close();
  });

  test('an admin cannot revoke or delete their own account', async ({ browser, t }) => {
    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/accounts');
    await accountRow(page, ADMIN.name).click();
    const main = page.getByRole('main');
    await expect(main.getByText(t('admin.accounts.selfNote'))).toBeVisible();
    await expect(
      main.getByRole('button', { name: t('admin.accounts.revokeConfirm'), exact: true }),
    ).toHaveCount(0);
    await expect(main.getByRole('button', { name: t('common.delete'), exact: true })).toHaveCount(0);
    // The server does not trust the missing button either.
    const id = new URL(page.url()).searchParams.get('u') ?? '';
    const answer = await trpcWrite(page, 'admin.accounts.revoke', { id });
    expect(answer.status).toBe(400);
    await admin.context.close();
  });

  test('revoking signs the member out at once, and restoring lets the passkey in again', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Rita Revoca', email: 'rita@e2e.test' });
    await member.page.goto('/home');
    await expect(member.page).toHaveURL(/\/home$/);

    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/accounts');
    await accountRow(page, member.name).click();
    const main = page.getByRole('main');
    const revokeButton = main.getByRole('button', {
      name: t('admin.accounts.revokeConfirm'),
      exact: true,
    });
    const revokedChip = main.getByText(t('admin.accounts.revoked'), { exact: true });

    // Revoking asks first; cancelling changes nothing.
    await revokeButton.click();
    const dialog = page.getByRole('alertdialog', {
      name: t('admin.accounts.revokeTitle', { name: member.name }),
    });
    await dialog.getByRole('button', { name: t('common.cancel') }).click();
    await expect(dialog).toHaveCount(0);
    await expect(revokedChip).toHaveCount(0);

    await revokeButton.click();
    await dialog
      .getByRole('button', { name: t('admin.accounts.revokeConfirm'), exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByText(t('admin.accounts.revokedToast', { name: member.name })),
    ).toBeVisible();
    await expect(revokedChip).toBeVisible();
    const restoreButton = main.getByRole('button', { name: t('common.restore'), exact: true });
    await expect(restoreButton).toBeVisible();

    // The member's session is gone: the next page is the sign-in page, and the API says so.
    await member.page.goto('/home');
    await expect(member.page).toHaveURL(/\/login/);
    expect((await member.context.request.get('/api/me')).status()).toBe(401);

    // The passkey does not get a revoked account back in.
    await member.page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(member.page.getByRole('alert')).toBeVisible();
    await expect(member.page).toHaveURL(/\/login/);

    // Restore does not ask (M14).
    await restoreButton.click();
    await expect(
      page.getByText(t('admin.accounts.restoredToast', { name: member.name })),
    ).toBeVisible();
    await expect(revokedChip).toHaveCount(0);

    // The login page arms the passkey autofill as it loads, and the authenticator answers at once.
    await member.page.reload();
    await expect(member.page).toHaveURL(/\/home$/);
    expect((await member.context.request.get('/api/me')).status()).toBe(200);

    await member.context.close();
    await admin.context.close();
  });

  test('admin delete waits for the typed email, which the server checks too', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, {
      name: 'Dario Delete',
      email: 'dario.admin@e2e.test',
    });
    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/accounts');

    // The server checks the typed text, whatever the button shows (M13).
    const refused = await trpcWrite(page, 'admin.accounts.delete', {
      id: member.id,
      confirmation: 'altra@e2e.test',
    });
    expect(refused.status).toBe(400);
    expect(refused.body).toContain('emailMismatch');

    await accountRow(page, member.name).click();
    await page
      .getByRole('main')
      .getByRole('button', { name: t('common.delete'), exact: true })
      .click();
    const dialog = page.getByRole('alertdialog', {
      name: t('admin.accounts.deleteTitle', { name: member.name }),
    });
    const confirm = dialog.getByRole('button', { name: t('admin.accounts.deleteConfirm') });
    const field = dialog.getByLabel(t('admin.accounts.deleteTypeEmail'));
    await expect(confirm).toBeDisabled();
    await field.fill('altra@e2e.test');
    await expect(confirm).toBeDisabled();
    await field.fill(member.email);
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(
      page.getByText(t('admin.accounts.deletedToast', { name: member.name })),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/accounts$/);
    await expect(accountRow(page, member.name)).toHaveCount(0);
    expect((await member.context.request.get('/api/me')).status()).toBe(401);
    await member.context.close();
    await admin.context.close();
  });

  // SECURITY GUARD: a member who asks for an account's page, as a document or as the RSC payload of a click, gets
  // the not-found page; the query behind it answers 403. None of the facts reach the member.
  test('SECURITY GUARD: a member who asks for an account gets 404, the query 403, and none of its facts', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Mia Curiosa', email: 'mia@e2e.test' });
    const admin = await openAdmin(browser);
    await admin.page.goto('/admin/accounts');
    const href = (await accountRow(admin.page, ADMIN.name).getAttribute('href')) ?? '';
    expect(href).toMatch(/\?u=/);
    const id = new URL(href, E2E_ORIGIN).searchParams.get('u') ?? '';
    const query = `/api/trpc/admin.accounts.detail?input=${encodeURIComponent(JSON.stringify({ id }))}`;
    // The control: the same requests from the admin carry what the member must not get.
    const own = await fetchIn(admin.page, href, true);
    expect(own.body).toContain(ADMIN.email);
    expect((await fetchIn(admin.page, query, false)).body).toContain(ADMIN.email);
    await admin.context.close();

    for (const rsc of [false, true]) {
      const { status, body } = await fetchIn(member.page, href, rsc);
      // Next answers the RSC request of a `notFound()` with 200 and the not-found tree in the body.
      if (rsc) expect(body).toContain('NEXT_HTTP_ERROR_FALLBACK;404');
      else expect(status).toBe(404);
      expect(body).not.toContain(ADMIN.email);
      expect(body).not.toContain(t('admin.accounts.lastSignIn'));
      expect(body).not.toContain(t('admin.accounts.dangerZone'));
    }
    const answer = await fetchIn(member.page, query, false);
    expect(answer.status).toBe(403);
    expect(answer.body).not.toContain(ADMIN.email);
    await member.context.close();
  });
});
```

- [x] **Step 4: The invites tests**

Replace the whole `test.describe('invites', …)` block with:

```ts
test.describe('invites', () => {
  test('an invite is minted in place, listed, and refused for registration once revoked', async ({
    browser,
    t,
  }) => {
    const label = 'Zio Invitato';
    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/invites');
    await page.getByRole('button', { name: t('admin.invites.new') }).click();
    await expect(page).toHaveURL(/\/admin\/invites\?new$/);

    const form = page.getByRole('form', { name: t('admin.invites.new') });
    await expect(form.getByRole('heading', { name: t('admin.invites.new') })).toBeFocused();
    await form.getByLabel(t('admin.invites.label')).fill(label);
    await form.getByRole('button', { name: t('admin.invites.ttlDays_other', { count: 30 }) }).click();
    await form.getByRole('button', { name: startsWith(t('admin.invites.create')) }).click();

    // The code shows once, here and nowhere else.
    const main = page.getByRole('main');
    await expect(main.getByText(t('admin.invites.copyNow'))).toBeVisible();
    const code =
      (await main
        .locator('p', { hasText: /^[A-Z0-9-]{16,}$/ })
        .first()
        .textContent()) ?? '';
    expect(code).not.toBe('');
    await expect(main.getByRole('img', { name: t('admin.invites.qrLabel') })).toBeVisible();
    await main.getByRole('button', { name: t('admin.invites.done') }).click();
    await expect(page).toHaveURL(/\/admin\/invites$/);

    const row = inviteRow(page, label);
    await expect(row).toContainText(t('admin.invites.statusActive'));
    await expect(page.getByText(code)).toHaveCount(0);

    await row.getByRole('button', { name: t('admin.invites.revokeRow', { label }) }).click();
    const dialog = page.getByRole('alertdialog', {
      name: t('admin.invites.revokeTitle', { label }),
    });
    await dialog.getByRole('button', { name: t('admin.invites.revoke'), exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(t('admin.invites.revokedToast'))).toBeVisible();
    await expect(row).toContainText(t('admin.invites.statusRevoked'));
    await expect(row.getByRole('button')).toHaveCount(0);

    // A revoked code is refused on the invite step of the registration.
    const visitor = await browser.newContext({
      locale: 'it-IT',
      baseURL: E2E_ORIGIN,
      extraHTTPHeaders: clientHeaders(),
    });
    const register = await visitor.newPage();
    await register.goto('/register');
    await register.getByLabel(t('web.auth.nameLabel')).fill('Zio');
    await register.getByLabel(t('web.auth.emailLabel')).fill('zio@e2e.test');
    await register.getByRole('button', { name: t('common.continue') }).click();
    await register.getByLabel(t('web.auth.inviteLabel')).fill(code);
    await register.getByRole('button', { name: t('common.continue') }).click();
    // The invite step turns it down: the passkey step is never reached.
    await expect(
      register.getByRole('alert').filter({ hasText: t('web.auth.invalidInviteTitle') }),
    ).toBeVisible();

    await visitor.close();
    await admin.context.close();
  });

  test('a minted invite lets a person register, and the list then says who used it', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Ugo Usato', email: 'ugo@e2e.test' });
    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/invites');
    // `createMember` labels its invite with the member's name.
    const row = inviteRow(page, member.name);
    await expect(row).toContainText(t('admin.invites.statusUsed'));
    await expect(row).toContainText(member.email);
    await expect(row.getByRole('button')).toHaveCount(0);

    // An invite nobody used shows as active, with its «×».
    const label = 'Invito aperto';
    await mintInvite(label);
    await page.reload();
    await expect(inviteRow(page, label)).toContainText(t('admin.invites.statusActive'));
    await expect(
      inviteRow(page, label).getByRole('button', { name: t('admin.invites.revokeRow', { label }) }),
    ).toBeVisible();
    await member.context.close();
    await admin.context.close();
  });

  test('a label longer than the limit cannot be typed', async ({ browser, t }) => {
    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/invites?new');
    const field = page
      .getByRole('form', { name: t('admin.invites.new') })
      .getByLabel(t('admin.invites.label'));
    await field.fill('x'.repeat(200));
    const length = (await field.inputValue()).length;
    expect(length).toBeLessThan(200);
    await admin.context.close();
  });

  // SECURITY GUARD: an invite code is a bearer secret (D18). Only the answer of the mint holds it: no page answer,
  // no RSC payload and no other `/api/trpc` answer may hold it, the refetch after the mint included.
  test('SECURITY GUARD: no response of the invites page holds an invite code', async ({
    browser,
    t,
  }) => {
    const label = 'Codice Segreto';
    const fromApi = await mintInvite('Invito Api');
    const admin = await openAdmin(browser);
    const { page } = admin;
    const answers = recordTrpc(page);
    await page.goto('/admin/invites');
    await page.getByRole('button', { name: t('admin.invites.new') }).click();
    const form = page.getByRole('form', { name: t('admin.invites.new') });
    await form.getByLabel(t('admin.invites.label')).fill(label);
    await form.getByRole('button', { name: startsWith(t('admin.invites.create')) }).click();
    const main = page.getByRole('main');
    await expect(main.getByText(t('admin.invites.copyNow'))).toBeVisible();
    const minted =
      (await main
        .locator('p', { hasText: /^[A-Z0-9-]{16,}$/ })
        .first()
        .textContent()) ?? '';
    expect(minted).not.toBe('');

    await main.getByRole('button', { name: t('admin.invites.done') }).click();
    await expect(inviteRow(page, label)).toContainText(t('admin.invites.statusActive'));

    for (const url of ['/admin/invites', '/admin/invites?new']) {
      for (const rsc of [false, true]) {
        const { body } = await fetchIn(page, url, rsc);
        // The control: the response is the page, with the invite in it.
        expect(body).toContain(label);
        for (const code of [minted, fromApi]) {
          expect(body).not.toContain(code);
          expect(body).not.toContain(code.replaceAll('-', ''));
        }
      }
    }
    const seen = await answers();
    // The control: the mint answer was seen, and it is the one that holds the code.
    expect(seen.some((answer) => answer.url.includes('admin.invites.mint'))).toBe(true);
    for (const answer of seen) {
      if (answer.url.includes('admin.invites.mint')) continue;
      for (const code of [minted, fromApi]) {
        expect(answer.body).not.toContain(code);
        expect(answer.body).not.toContain(code.replaceAll('-', ''));
      }
    }
    await admin.context.close();
  });
});
```

- [x] **Step 5: The instance and settings tests**

Replace the whole `test.describe('instance and settings', …)` block with:

```ts
test.describe('instance and settings', () => {
  test('Istanza shows the build and what the environment sets', async ({ browser, t }) => {
    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/instance');
    await expect(page.getByRole('heading', { name: t('admin.nav.instance') })).toBeVisible();
    await expect(page.getByText(t('admin.instance.storageNone'))).toBeVisible();
    await expect(page.getByText('ATTACHMENT_STORAGE=none')).toBeVisible();
    await expect(page.getByText(E2E_ORIGIN, { exact: true })).toBeVisible();
    await admin.context.close();
  });

  test('the settings page shows its three cards, unlocked on this instance', async ({
    browser,
    t,
  }) => {
    const admin = await openAdmin(browser);
    const { page } = admin;
    await page.goto('/admin/settings');
    const name = card(page, t('admin.settings.name.title'));
    await expect(name.getByLabel(t('admin.settings.name.field'))).toHaveValue(ADMIN.instance);
    await expect(
      card(page, t('admin.settings.registration.title')).getByRole('radio'),
    ).toHaveCount(4);
    await expect(
      card(page, t('admin.settings.smtp.title')).getByLabel(t('admin.settings.smtp.host')),
    ).toBeVisible();
    await expect(page.getByText(t('admin.settings.locked.title'))).toHaveCount(0);
    await admin.context.close();
  });

  test('the instance name is saved, shown in the Admin menu group, and restored', async ({
    browser,
    t,
  }) => {
    const renamed = 'Casa Rinominata';
    const admin = await openAdmin(browser);
    const { page } = admin;
    const groupTitle = (value: string) =>
      page
        .getByText(t('profile.groupAdmin', { name: value }), { exact: true })
        .locator('visible=true');
    const rename = async (value: string) => {
      await page.goto('/admin/settings');
      const name = card(page, t('admin.settings.name.title'));
      await name.getByLabel(t('admin.settings.name.field')).fill(value);
      await name.getByRole('button', { name: t('common.save'), exact: true }).click();
      await expect(page.getByText(t('admin.settings.saved')).first()).toBeVisible();
    };
    try {
      await rename(renamed);
      await expect(groupTitle(renamed)).toBeVisible();
      await page.reload();
      await expect(groupTitle(renamed)).toBeVisible();
    } finally {
      await rename(ADMIN.instance);
    }
    await expect(groupTitle(ADMIN.instance)).toBeVisible();
    await admin.context.close();
  });

  test('the registration mode saves on tap (D12), and is restored', async ({ browser, t }) => {
    const admin = await openAdmin(browser);
    const { page } = admin;
    const tile = (label: string) =>
      card(page, t('admin.settings.registration.title')).getByRole('radio', {
        name: startsWith(label),
      });
    const choose = async (label: string) => {
      await tile(label).click();
      await expect(tile(label)).toHaveAttribute('aria-checked', 'true');
      await expect(page.getByText(t('admin.settings.saved')).first()).toBeVisible();
    };
    await page.goto('/admin/settings');
    try {
      await choose(t('admin.settings.registration.closed'));
      await page.reload();
      await expect(tile(t('admin.settings.registration.closed'))).toHaveAttribute(
        'aria-checked',
        'true',
      );
    } finally {
      // The setup wizard leaves the instance on «Solo con invito»: put it back, or later specs cannot join.
      await page.goto('/admin/settings');
      await choose(t('admin.settings.registration.invite'));
    }
    await page.reload();
    await expect(tile(t('admin.settings.registration.invite'))).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await admin.context.close();
  });

  // SECURITY GUARD: the stored password must not reach any answer: not the page, not its RSC payload, not an answer
  // of `/api/trpc`. The card learns only that there is one.
  test('SECURITY GUARD: no response of the settings page holds the SMTP password', async ({
    browser,
    t,
  }) => {
    const host = 'smtp.e2e.test';
    const password = 'Pw-Segreta-e2e-4821';
    const admin = await openAdmin(browser);
    const { page } = admin;
    const answers = recordTrpc(page);
    const smtp = () => card(page, t('admin.settings.smtp.title'));
    try {
      await page.goto('/admin/settings');
      await smtp().getByLabel(t('admin.settings.smtp.host')).fill(host);
      await smtp().getByLabel(t('admin.settings.smtp.port')).fill('2525');
      await smtp().getByLabel(t('admin.settings.smtp.user')).fill('postino');
      await smtp()
        .getByLabel(t('admin.settings.smtp.password'), { exact: true })
        .fill(password);
      await smtp().getByLabel(t('admin.settings.smtp.from')).fill('saldo@e2e.test');
      await smtp().getByRole('button', { name: t('common.save'), exact: true }).click();
      await expect(page.getByText(t('admin.settings.saved')).first()).toBeVisible();
      await expect(smtp().getByText(t('admin.settings.smtp.passwordSet'))).toBeVisible();

      for (const rsc of [false, true]) {
        const { body } = await fetchIn(page, '/admin/settings', rsc);
        // The control: the response is the page, with the saved mail settings in it.
        expect(body).toContain(host);
        expect(body).not.toContain(password);
      }
      const seen = await answers();
      expect(seen.some((answer) => answer.url.includes('admin.settings.get'))).toBe(true);
      for (const answer of seen) expect(answer.body).not.toContain(password);
    } finally {
      await page.goto('/admin/settings');
      const remove = smtp().getByRole('button', { name: t('admin.settings.smtp.remove') });
      // Nothing to remove when the save itself failed: the error of the test is the one to read.
      if ((await remove.count()) > 0) {
        await remove.click();
        await page
          .getByRole('alertdialog')
          .getByRole('button', { name: t('admin.settings.smtp.removeConfirm') })
          .click();
        await expect(smtp()).toContainText(t('admin.settings.smtp.notConfigured'));
      }
    }
    await admin.context.close();
  });

  // A setting the environment sets: its card names the variable and offers no «Salva».
  // The harness sets no variable that locks one of the three settings (it sets
  // ATTACHMENT_STORAGE and APP_REDIRECT_SCHEMES, which show on Istanza only). Needs a variable in
  // `serverEnv` (e.g. `REGISTRATION: 'invite'`) — see the final report. The router test covers the lock (M8).
  test.fixme('a setting locked by the environment shows as locked and cannot be saved', async () => {});
});
```

Keep the `test.describe('MCP and OAuth', …)` block as it is. Its two admin tests find the switch by role and name
(`admin.mcp.switchLabel`), the inline question by `admin.mcp.offTitle`, and the buttons `common.cancel` and
`admin.mcp.turnOff`. `McpView` keeps all of them.

In the same block, the test «a client is authorized on the consent page, listed in Profile, and revoked there»
opened the connector as a link with a side panel. The Connettori page of 3.6b has rows with «Revoca» and a confirm
dialog. Find the row as a `listitem` with the client name, click its button `web.connectors.revokeRow`, and confirm
with `web.connectors.revokeConfirm` in the `alertdialog` named `web.connectors.revokeTitle`.

- [x] **Step 6: Run the two specs**

First: `pgrep -f "playwright test"`. If it prints a process id, wait until it prints nothing.

Run: `rtk proxy pnpm --filter web e2e -- admin.spec.ts 02-first-invite.spec.ts`
Expected: every test passes, one `fixme` is skipped. The `setup` project runs first (a Playwright dependency).

If Playwright runs every spec file, the `--` reached Playwright as a separator that it ignores. Run
`rtk proxy pnpm --filter web exec playwright test admin.spec.ts 02-first-invite.spec.ts` instead.

A failing test of another spec file is not yours. Write it in «Report».

- [x] **Step 7: Commit**

```bash
git commit -m "test(web): admin e2e on the redesign pages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/e2e/admin.spec.ts apps/web/e2e/02-first-invite.spec.ts
```

---

### Task 14: What stops being read

**Files:**
- Modify: this plan file («Report»)

Do not delete a key or a file here: 3.6h does that.

- [x] **Step 1: The i18n keys**

These keys had readers only in the old admin panels, or in a part of a view model that no page shows now (M11,
M12). Check each one:

```bash
for key in "admin.title" "headCount" "statusActive" "statusRevoked" "statusRevokedReason" "'admin.accounts.status'" \
  "invites.empty'" "invites.created'" "createdBy" "createdByCli" "invites.expires'" "invites.usedBy'" "usedByUnknown" \
  "invites.revokedAt" "invites.code'" "codeGone" "lostHint" "settings.title" "settings.trailing" "lockedSubtitle" \
  "name.subtitle" "web.form.keyboardHint"; do
  echo "== $key"; rtk proxy rg -n --glob '!**/locales/**' --glob '!**/*.test.ts' "$key" apps/web packages/core 2>/dev/null
done
```

For each key, write one line in «Report»:

- «unread» when no file reads it;
- «read only by `<file>`» when a view model still builds it but no page shows it (for example `accountFacts` builds
  the `status` fact, which the detail drops);
- «still read by `<file>`» otherwise.

`web.form.keyboardHint` stays read by other forms; check it only to confirm that Admin no longer reads it.

- [x] **Step 2: The files that still read the old helpers**

Run each command. Write what it prints in «Report».

```bash
rtk proxy rg -ln "adminContext" apps/web/app apps/web/src
rtk proxy rg -ln "settingsRows|SETTINGS_PATH|SettingsRowView" apps/web/app apps/web/src
rtk proxy rg -ln "MintActionResult" apps/web/app apps/web/src
rtk proxy rg -ln "PanelSwitch|SettingsSection|SummaryRow|FormFoot|sharedProps|actionApplied" "apps/web/app/(app)/admin"
rtk proxy rg -ln "'use server'" "apps/web/app/(app)/admin"
```

Expected:

- `adminContext`: only `src/server/page/adminContext.ts` itself. It is dead code for 3.6h (the file is not in this
  plan's allowlist).
- `settingsRows`, `SETTINGS_PATH`, `SettingsRowView`: only `src/features/admin/settingsView.ts` and its test. Dead
  code for 3.6h.
- `MintActionResult`: only `src/server/admin/invites.ts`. Dead code for 3.6h.
- The two Admin checks: no output.

- [x] **Step 3: Commit the plan**

```bash
git commit -m "docs(plans): what 3.6d stops reading" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-05-redesign-3-6d-profile-web-admin.md
```

---

### Task 15: Gates

- [x] **Step 1: Lint**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.` A line in a file of another
plan is not yours: write it in «Report».

- [x] **Step 2: Web**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter web test`
Expected: no `error TS`; every test passes. Write the counts in «Report».

- [x] **Step 3: Playwright**

First: `pgrep -f "playwright test"`. Wait until it prints nothing.

Run: `rtk proxy pnpm --filter web e2e -- admin.spec.ts 02-first-invite.spec.ts`
Expected: every test passes, one `fixme` skipped. Write the counts in «Report».

- [x] **Step 4: The full suite**

Run: `rtk proxy pnpm typecheck --force` and `rtk proxy pnpm test --force`
Expected: every task successful, every package passes. A failure in a file of another plan is not yours: write it
in «Report».

- [x] **Step 5: The screens**

Open `/admin/accounts`, one account, `/admin/invites`, «Nuovo invito», a minted card, `/admin/instance`,
`/admin/settings` and `/admin/mcp` at 1440 px and at 500 px, in the light and the dark theme. Make sure that no text
clips and that the console shows no errors. Write what you saw in «Report».

- [x] **Step 6: Fill «Report», tick the boxes, commit this plan**

```bash
git commit -m "docs(plans): tick redesign 3.6d" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-05-redesign-3-6d-profile-web-admin.md
```

## Report

- Commits (hash and subject): `f35e1ade` feat(web): admin scope and the test email limit; `aec81724` feat(web):
  admin.accounts procedures; `aea6ed4a` feat(web): admin.invites procedures; `48780287` feat(web): admin.instance
  and admin.mcp procedures; `0d9a8cf5` feat(web): admin.settings procedures with the test email limit; `b4e302bd`
  test(web): admin guard table and the /api/trpc leak checks; `49e9182c` feat(web): client helpers and styles of
  the admin pages; `d53ad2f1` feat(web): admin accounts on tRPC in the profile frame; `0cb80eb3` feat(web): admin
  invites on tRPC, the code shown once; `033f57be` feat(web): admin instance on tRPC; `28474787` feat(web): admin
  settings on tRPC, registration saves on tap; `379d9114` feat(web): admin mcp on tRPC; `78c97cbe` test(web): admin
  e2e on the redesign pages; `10e7d446` fix(web): admin buttons take their own width; `7a9e6554` fix(web):
  ?edit=smtp shows the mail card alone; this commit.
- Test counts (`web` vitest: files and tests; the new admin router files): `web` 135 files passed, 1 skipped; 733
  tests passed, 3 skipped. New files: `testThrottle` 4, `accounts` 13, `invites` 5, `instanceMcp` 3, `settings` 10,
  `guard` 38, `http` 3. Full `pnpm typecheck --force`: 6 of 6 tasks. Full `pnpm test --force`: 8 of 8 tasks.
- Playwright results (`admin.spec.ts`, `02-first-invite.spec.ts`: passed, failed, skipped): 23 passed (with
  `setup` and one temporary screen test), 0 failed, 1 skipped (the `fixme`). After `7a9e6554`: `admin.spec.ts`,
  `02-first-invite.spec.ts`, `auth.spec.ts` and `change-email.spec.ts` 35 passed, 1 skipped. Full suite, first run:
  109 passed, 4 failed (`auth.spec.ts:234`, `:245`, `change-email.spec.ts:20`, `:84`: see `?edit=smtp` below), 2
  skipped. Full suite after the fix: 113 passed, 0 failed, 2 skipped.
- Keys that stop being read (Task 14 Step 1, one line for each key):
  - `admin.title`: no reader in the app. Read only by `e2e/shell.spec.ts` (it checks that the link is absent).
  - `admin.headCount_one`, `admin.headCount_other`: unread.
  - `admin.invites.statusActive`, `admin.invites.statusRevoked`: still read by `features/admin/invitesView.ts`.
  - `admin.accounts.status`, `admin.accounts.statusActive`, `admin.accounts.statusRevoked`,
    `admin.accounts.statusRevokedReason`: read only by `accountsView.ts` (`accountFacts` builds the `status` fact;
    the detail drops it, M11).
  - `admin.invites.empty`, `admin.invites.created`, `admin.invites.createdBy`, `admin.invites.createdByCli`,
    `admin.invites.expires`, `admin.invites.usedBy`, `admin.invites.usedByUnknown`, `admin.invites.revokedAt`,
    `admin.invites.code`, `admin.invites.codeGone`, `admin.invites.lostHint`: unread.
  - `admin.settings.title`, `admin.settings.trailing`: unread.
  - `admin.settings.lockedSubtitle`, `admin.settings.name.subtitle`: read only by `settingsView.ts`
    (`settingsRows`, dead code).
  - `web.form.keyboardHint`: still read by `transactions/TransactionForm.tsx`. Admin no longer reads it.
- Files that still read the old helpers (Task 14 Step 2):
  - `adminContext`: `src/server/page/adminContext.ts` and `app/(auth)/oauth/consent/page.tsx` (the consent page
    reads it for the language and the zone). `src/server/admin/scope.ts` names it in a comment only.
  - `settingsRows`, `SETTINGS_PATH`, `SettingsRowView`: only `src/features/admin/settingsView.ts` (and its test).
  - `MintActionResult`: only `src/server/admin/invites.ts`.
  - The two Admin checks: no output. No file under `app/(app)/admin` reads the old helpers or has `'use server'`.
- Dead code that 3.6h can delete: `settingsRows`, `SETTINGS_PATH`, `SettingsRowView` and `LOCKED_SUBTITLE`
  (`settingsView.ts`); `MintActionResult` (`server/admin/invites.ts`); `inviteStatusKey` and `usedByAddress` stay
  read by `invitesView.ts`. `src/server/page/adminContext.ts` is NOT dead: the consent page reads it.
  `adminUrl.ts` has its own `SETTINGS_PATH` (`?edit=smtp`, below); the one in `settingsView.ts` is the dead one.
- The screens of Task 15 Step 5: a temporary Playwright test (not committed) took the eight screens at 1440 and 500
  px, in the light and the dark theme. No text clips. The console showed no errors. The first screens showed
  full-width buttons (the `Button` default) in the card heads, the forms and the feet; `10e7d446` fixes it. At 500
  px the account detail shows two crumbs, «‹ Profilo» (the frame) and «‹ Account».
- Errors in files of other plans (lint, typecheck, tests, Playwright), not fixed:
  - `pnpm lint`: `apps/web/e2e/import.spec.ts` (plan 3.6e) is not formatted.
  - During the Playwright run, the server logged one `admin.accounts.list` failure: «Connection terminated
    unexpectedly» from the e2e database server, during the delete test. The test passed. It is the test database
    connection, not the procedure.
- Anything that differs from this plan, and why:
  - `admin.accounts.list` test: the test session counts as a sign-in now, so the line is «… · last sign-in <date>»,
    not «never signed in». `initials('Bob')` is `BO` (two letters for one name). The plan text is fixed. 13 tests,
    not 12.
  - `_def.procedures` is the flat record of dotted paths in this tRPC version. No change.
  - `.stack` uses a gap of 16 px (the gap of the Profile `.page`), not `--layout-section-gap-web` (56 px). The plan
    text is fixed. `.listRow[data-muted] .rowTitle` moved after `.rowTitle` (Biome `noDescendingSpecificity`).
  - `Button` is `width: 100%` by default. `admin.module.css` adds `.action`, and sets `width: auto` on the buttons
    of `.action`, `.inlineForm`, `.foot` and `.buttons`. «Nuovo invito» sits in a `span.action`.
  - `SettingsCard` names its `section` only with a `headingId`. The settings and MCP cards get one
    (`admin-settings-name`, `admin-settings-registration`, `admin-settings-smtp`, `admin-mcp-switch`,
    `admin-mcp-client`), so the e2e helper `card()` finds them as regions.
  - Content that is not a `SettingsRow` sits in `SettingsCardBody` (the facts, the minted card, the first-invite
    form, the settings forms, the MCP cards), for the padding of the kit.
  - Added decision: `?edit=smtp` shows the SMTP card alone, with «‹ Impostazioni» (`settingsCodec` in
    `adminUrl.ts`). The plan said that the page ignores `?edit=`. But the setup wizard links to
    `/admin/settings?edit=smtp`, and the e2e helper `configureSmtp` (`e2e/support/auth.ts`, not in this plan) opens
    that URL and clicks «Salva». With three cards, two buttons have that name, and four tests of `auth.spec.ts` and
    `change-email.spec.ts` failed. Another `edit` value shows the three cards.
  - The SMTP clean-up in `admin.spec.ts` waits for the card before it counts «Rimuovi configurazione». `count()` does not wait,
    and in the first full run the clean-up was skipped: `auth.spec.ts` then found mail turned on.
  - `admin.spec.ts` (MCP block): the connector revoke test uses the 3.6b Connettori rows («Revoca» and a confirm
    dialog), not the old side panel. Task 13 says so.
