# Redesign v2 — 3.6b Profile: the web frame and the Account and Connections pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the web Profile its redesign v2 frame: the grouped menu on the left and the page on the right,
`/profile` opening on Preferenze, the 1024 px and 834 px layouts, and the Admin group for admins. Add the `profile`
and `admin` tRPC routers with the stub sub-routers that plans 3.6c, 3.6d and 3.6e fill. Move Preferenze, Account,
Passkey, Connettori, Dati and Obiettivi to tRPC and to the new look.

**Architecture:** The profile layout and the admin layout render one client component, `ProfileFrame`
(`src/ui/profile/`). It reads `profile.menu` (who, counts, hints, the Admin group) and draws `SplitLayout` of kind
`menu`. Each page is a tRPC island that reads its own `profile.*` query. A write calls a `profile.*` mutation and
then `useProfileInvalidation()`. The old Server Actions of these pages go. `readPage`, `PanelSwitch` and the other
helpers stay until 3.6h, because the Organise and Admin pages still use them until 3.6c and 3.6d.

**Tech Stack:** Next 16 App Router, tRPC 11, TanStack Query 5, React 19, CSS modules with `@saldo/ui` tokens,
Vitest with PGlite, Playwright.

**Branch:** `redesign/3-6-profile` (already checked out). Do not push.

**Order:** Plan 3.6a is done before this plan (strings, `menuAsideSm`, `recurrenceListView`, `categoryListView`,
`tagListView`, `shownCycleStartDay`). Plans 3.6c, 3.6d, 3.6e, 3.6f and 3.6g start after this plan. Plan 3.6h is last.

**Source of the screens:** the mockup `docs/design/redesign-v2/profilo.html` (sources in
`docs/design/redesign-v2/.src-profilo/`, gitignored). If the folder is missing, use the values in this plan.

## Rules for this plan

- **Allowed paths.** Change only the paths of «File ownership» marked 3.6b, and this plan file. If a step needs
  another path, stop and report.
- **Commits.** Commit with a pathspec only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
  <noreply@anthropic.com>" -- <paths>`. Do not use `git add -A`, `git commit -a`, `git stash`, `git reset`,
  `git checkout`, `git restore`. For a new file, run `git add <path>` first. Do not push.
- **Strings.** Do not edit a locale file. Every string is in the catalogs after 3.6a. If a key is missing, stop and
  report.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run the gates unfiltered with
  `rtk proxy`. If you do not have `rtk`, drop the prefix.

## File ownership (for 3.6b and the plans after it)

Each plan changes only its own paths. A plan that needs a path of another plan stops and reports.

| Plan | Owns |
| --- | --- |
| 3.6b | `apps/web/src/server/trpc/{router.ts,context.ts}`; `apps/web/src/server/trpc/routers/profile/{index,menu,preferences,account,passkeys,connectors,goals}.ts` and their tests; `apps/web/src/server/trpc/routers/admin/index.ts`; `apps/web/src/client/invalidate.ts`; `apps/web/src/ui/profile/**`; `apps/web/src/ui/SplitLayout.{tsx,module.css}`; `apps/web/src/i18n/profileMessages.ts`; `apps/web/app/(app)/profile/{layout,page,loading}.tsx`, `SettingsPage.tsx`, `profile.module.css`; `apps/web/app/(app)/profile/{account,passkeys,preferences,connectors,data,goals}/**`; `apps/web/app/(app)/admin/{layout,loading}.tsx`; `apps/web/e2e/{profile,auth,change-email,shell}.spec.ts`; `apps/web/e2e/accounts-goals*.spec.ts` (the links to `/profile/goals` only) |
| 3.6b creates, 3.6c fills | `apps/web/src/server/trpc/routers/profile/{categories,tags,recurrences}.ts` (stubs) |
| 3.6c | `apps/web/app/(app)/profile/{categories,tags,recurrences}/**`; `routers/profile/{categories,tags,recurrences}.ts` and tests; `apps/web/src/server/write/{categories,tags,recurrences}.ts` and tests; `apps/web/src/features/{categories,tags,recurrences}/**`; `apps/web/src/i18n/{category,tag,recurrence}Messages.ts`; `apps/web/e2e/budgets-categories-tags.spec.ts`; `apps/web/e2e/recurrences.spec.ts` |
| 3.6b creates, 3.6d fills | `apps/web/src/server/trpc/routers/admin/{accounts,invites,instance,settings,mcp}.ts` (stubs) |
| 3.6d | `apps/web/app/(app)/admin/**` except `layout.tsx` and `loading.tsx`; `routers/admin/{accounts,invites,instance,settings,mcp}.ts` and tests; `apps/web/src/features/admin/**`; `apps/web/src/server/admin/**`; `apps/web/src/server/settings/**`; `apps/web/src/server/mail/**`; `apps/web/src/i18n/adminMessages.ts`; `apps/web/e2e/{admin,02-first-invite}.spec.ts` |
| 3.6b creates, 3.6e fills | `apps/web/src/server/trpc/routers/profile/import.ts` (stub) |
| 3.6e | `apps/web/app/(app)/profile/import/**`; `routers/profile/import.ts` and test; `apps/web/src/server/write/import.ts` and test; `apps/web/src/features/import/**`; `apps/web/src/i18n/importMessages.ts`; `apps/web/app/(app)/transactions/EmptyList.tsx`; `apps/web/app/(app)/stats/EmptyStats.tsx`; `apps/web/e2e/import.spec.ts` and its fixture |
| 3.6f | `apps/mobile/app/_layout.tsx` (it registers every 3.6 modal route, the ones of 3.6g too); `apps/mobile/app/profile.tsx`; `apps/mobile/app/profile/{period,currency,language,theme,timezone,preferences}.tsx`; `apps/mobile/app/{settings,category,tag}/**`; `apps/mobile/src/features/{profile,categories,tags}/**`; `apps/mobile/src/db/adminService.ts` and test; `apps/mobile/src/db/repositories/{categories,tags}.ts`; `apps/mobile/maestro/{settings,categories,tags,guide}.yaml` |
| 3.6g | `apps/mobile/app/{recurrences.tsx,recurrence/**,profile/import.tsx}`; `apps/mobile/src/features/{recurrences,import}/**`; `apps/mobile/src/features/transactions/{RecurrenceSheet*,recurrenceCopy.ts}`; `apps/mobile/src/db/recurrenceService.ts` and test; `apps/mobile/src/io/importService.ts` and test (it must write the planned `accountId` and `categoryId`); `apps/mobile/maestro/edit-recurring-following.yaml`; `apps/site/**` (the Recurring screen). Never `_layout.tsx`. |
| 3.6h | the deletions of D21, dead exports, unread keys, `docs/redesign.md` §1.6 and the 3.6 ticks |

The router layout that 3.6c, 3.6d and 3.6e fill:

```ts
// apps/web/src/server/trpc/routers/profile/index.ts
export const profileRouter = router({
  menu: profileMenuProcedure,          // 3.6b
  preferences: preferencesRouter,      // 3.6b: get, save
  account: accountRouter,              // 3.6b: get, rename, requestEmailChange, cancelEmailChange
  passkeys: passkeysRouter,            // 3.6b: list, rename, delete
  connectors: connectorsRouter,        // 3.6b: list, revoke
  goals: goalsRouter,                  // 3.6b: list
  categories: profileCategoriesRouter, // stub, 3.6c
  tags: profileTagsRouter,             // stub, 3.6c
  recurrences: profileRecurrencesRouter, // stub, 3.6c
  import: profileImportRouter,         // stub, 3.6e
});
// apps/web/src/server/trpc/routers/admin/index.ts — every procedure is an `adminProcedure`.
export const adminRouter = router({
  accounts: adminAccountsRouter, invites: adminInvitesRouter, instance: adminInstanceRouter,
  settings: adminSettingsRouter, mcp: adminMcpRouter, // stubs, 3.6d
});
```

`budgets` stays top level (3.5). A later plan replaces the body of its stub file and keeps the exported name.

The client hooks that 3.6c, 3.6d and 3.6e call after a write (`src/client/invalidate.ts`):

- `useFinanceInvalidation()` (exists): after a write that changes finance rows (categories, tags, recurrences,
  import).
- `useProfileInvalidation()` (new): `{ profile, admin, preferences }`. `profile()` refreshes every `profile.*` query
  (the menu counts too). `admin()` refreshes `admin.*` and `profile.menu`. `preferences()` refreshes `profile.*` and
  the finance routers (the period and the currency change every figure).

The kit that 3.6c, 3.6d and 3.6e use for their pages (`src/ui/profile/`): `SettingsCard`, `SettingsRow`, `Crumb`,
`profileCss` classes. The frame, the menu and `WhoCard` are for this plan only.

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

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **B1** One menu query, `profile.menu`, gives who, counts, hints and the Admin group. It asks `isAdmin` again on
  each call. The Admin group is links only: `requireWebAdmin` still guards the admin layout, and every admin
  procedure is an `adminProcedure`.
- **B2** The profile and admin layouts render the same client `ProfileFrame`. The admin layout keeps
  `requireWebAdmin` before it.
- **B3** At 760 px and more, `/profile` shows Preferenze with Preferenze current in the menu. Below 760 px,
  `/profile` is the menu as a list of groups (`data-index`), and each page shows alone with «‹ Profilo».
- **B4** The menu hints (address, passkeys, preferences, connectors, data, invites…) show only in the list below
  760 px. The wide menu shows counts only, as the mockup.
- **B5** `SplitLayout` kind `menu`: 300 px, then 260 px below 1200 px, then 232 px below 960 px
  (`--layout-menu-aside-sm`), then one column below 760 px.
- **B6** The frame keeps the `PANEL_SLOT` element and the `:has(> [data-panel-switch])` rule. The Organise and Admin
  pages use `PanelSwitch` until 3.6c and 3.6d. 3.6h removes both.
- **B7** Preferenze saves each choice on tap (D12 style). Theme and language call `router.refresh()` after the save,
  because the root layout sets `lang` and `data-theme`. The cycle day saves 500 ms after the last step of the
  stepper.
- **B8** Currency and time zone open in place, with `?edit=currency` and `?edit=timeZone`, and a crumb «‹
  Preferenze». Any other value of `edit` is ignored.
- **B9** Account: the name and the email open in place (`?edit=name`, `?edit=email`). The role row goes (the who
  card shows «Admin»). A card «Esci da questo browser» ends the page.
- **B10** Passkey: each row has «Rinomina» (in place) and «Elimina» (confirm). The last passkey cannot go.
- **B11** Connettori: each row shows its facts and «Revoca». The side panel goes. «Collega» keeps its content.
- **B12** Dati stays a server component on `readFrame`, with no query. It gains the card «Importa da CSV» that links to
  `/profile/import` (3.6e makes the page).
- **B13** Obiettivi reads `profile.goals.list` and restores with `accounts.restoreGoal` (3.5).
- **B14** `TrpcContext` gains `headers`: Better Auth needs them to rename and delete a passkey.
- **B15** Spec web-client-trpc §03 named a `profile.data` query. Dati has no query (B12), so the plan does not
  make it.

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/server/trpc/context.ts` | Modify: `headers`. |
| `apps/web/src/server/trpc/router.ts` | Modify: `profile`, `admin`. |
| `apps/web/src/server/trpc/routers/profile/index.ts` | Create: the profile router. |
| `apps/web/src/server/trpc/routers/profile/{categories,tags,recurrences,import}.ts` | Create: stubs. |
| `apps/web/src/server/trpc/routers/admin/index.ts` | Create: the admin router. |
| `apps/web/src/server/trpc/routers/admin/{accounts,invites,instance,settings,mcp}.ts` | Create: stubs. |
| `apps/web/src/server/trpc/routers/profile/menu.ts` (+ test) | Create: `profile.menu`. |
| `apps/web/src/server/trpc/routers/profile/preferences.ts` (+ test) | Create: `get`, `save`. |
| `apps/web/src/server/trpc/routers/profile/account.ts` (+ test) | Create: `get`, `rename`, `requestEmailChange`, `cancelEmailChange`. |
| `apps/web/src/server/trpc/routers/profile/passkeys.ts` | Create: `list`, `rename`, `delete`. |
| `apps/web/src/server/trpc/routers/profile/connectors.ts` | Create: `list`, `revoke`. |
| `apps/web/src/server/trpc/routers/profile/goals.ts` (+ test) | Create: `list`. |
| `apps/web/src/client/invalidate.ts` | Modify: `useProfileInvalidation`. |
| `apps/web/src/ui/SplitLayout.{tsx,module.css}` | Modify: the menu at 834 px. |
| `apps/web/src/ui/profile/{ProfileFrame,ProfileMenu,WhoCard,SettingsCard,SettingsRow,Crumb}.tsx`, `profile.module.css` | Create: the frame and the kit. |
| `apps/web/src/i18n/profileMessages.ts` | Create: the namespaces of the frame and the pages. |
| `apps/web/app/(app)/profile/{layout,page}.tsx`, `apps/web/app/(app)/admin/layout.tsx` | Modify: the frame; `/profile` = Preferenze. |
| `apps/web/app/(app)/profile/SettingsPage.tsx`, `profile.module.css` | Delete. |
| `apps/web/app/(app)/profile/preferences/**` | Modify: tRPC island. Delete `actions.ts`. |
| `apps/web/app/(app)/profile/account/**` | Modify: tRPC island. Delete `actions.ts`. |
| `apps/web/app/(app)/profile/passkeys/**` | Modify: tRPC island. Delete `actions.ts`. |
| `apps/web/app/(app)/profile/connectors/**` | Modify: tRPC island. Delete `actions.ts`. |
| `apps/web/app/(app)/profile/data/page.tsx` | Modify: `readFrame`, the import card. |
| `apps/web/app/(app)/profile/goals/**` | Modify: tRPC island. Delete `actions.ts`. |
| `apps/web/e2e/{profile,auth,change-email,shell}.spec.ts` | Modify: the new frame and pages. |

---

### Task 1: The context, the routers and the guard

**Files:**
- Modify: `apps/web/src/server/trpc/context.ts`, `apps/web/src/server/trpc/router.ts`
- Create: `apps/web/src/server/trpc/routers/profile/{index,categories,tags,recurrences,import}.ts`
- Create: `apps/web/src/server/trpc/routers/admin/{index,accounts,invites,instance,settings,mcp}.ts`
- Test: `apps/web/src/server/trpc/routers/profile/guard.test.ts`

- [x] **Step 1: Write the failing test**

```ts
// apps/web/src/server/trpc/routers/profile/guard.test.ts
import { TRPCError } from '@trpc/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterAll(async () => {
  await harness.close();
});

describe('profile router (redesign 3.6)', () => {
  it('refuses a call without a session', async () => {
    const caller = createCaller(
      await createContext({ headers: new Headers(), db: harness.db, now: FIXTURE_NOW }),
    );
    await expect(caller.profile.menu()).rejects.toThrow(TRPCError);
    await expect(caller.profile.menu()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('gives the request headers to the procedures', async () => {
    const headers = new Headers({ 'accept-language': 'en' });
    const ctx = await createContext({ headers, db: harness.db, now: FIXTURE_NOW });
    expect(ctx.headers.get('accept-language')).toBe('en');
  });
});
```

- [x] **Step 2: Run it to see it fail**

Run: `rtk proxy pnpm --filter web test -- routers/profile/guard`
Expected: FAIL. TypeScript reports `Property 'profile' does not exist` and `Property 'headers' does not exist`.

- [x] **Step 3: Add the headers to the context**

In `apps/web/src/server/trpc/context.ts`, add to `TrpcContext`, after `acceptLanguage`:

```ts
  /** The request headers. Better Auth reads the session from them to rename or delete a passkey (redesign 3.6). */
  headers: Headers;
```

and in the object that `createContext` returns, after `acceptLanguage: …,`, add `headers: input.headers,`.

- [x] **Step 4: Create the stubs**

Create each of these files with one export. The comment names the plan that fills it.

```ts
// apps/web/src/server/trpc/routers/profile/categories.ts
import { router } from '../../init';

/** Profilo → Categorie (redesign 3.6). Plan 3.6c fills it. */
export const profileCategoriesRouter = router({});
```

Make the same file for:

| File | Export | Comment |
| --- | --- | --- |
| `routers/profile/tags.ts` | `profileTagsRouter` | Profilo → Tag. Plan 3.6c fills it. |
| `routers/profile/recurrences.ts` | `profileRecurrencesRouter` | Profilo → Ricorrenti. Plan 3.6c fills it. |
| `routers/profile/import.ts` | `profileImportRouter` | Profilo → Dati → Importa. Plan 3.6e fills it. |
| `routers/admin/accounts.ts` | `adminAccountsRouter` | Admin → Account. Plan 3.6d fills it. Every procedure is an `adminProcedure`. |
| `routers/admin/invites.ts` | `adminInvitesRouter` | Admin → Inviti. Plan 3.6d. |
| `routers/admin/instance.ts` | `adminInstanceRouter` | Admin → Istanza. Plan 3.6d. |
| `routers/admin/settings.ts` | `adminSettingsRouter` | Admin → Impostazioni. Plan 3.6d. |
| `routers/admin/mcp.ts` | `adminMcpRouter` | Admin → MCP. Plan 3.6d. |

For the admin files the import path of `router` is `'../../init'` too.

- [x] **Step 5: Create the two routers and register them**

```ts
// apps/web/src/server/trpc/routers/admin/index.ts
import { router } from '../../init';
import { adminAccountsRouter } from './accounts';
import { adminInstanceRouter } from './instance';
import { adminInvitesRouter } from './invites';
import { adminMcpRouter } from './mcp';
import { adminSettingsRouter } from './settings';

/** Admin (redesign 3.6, D13): the pages under `/admin/*`. Every procedure is an `adminProcedure`. */
export const adminRouter = router({
  accounts: adminAccountsRouter,
  invites: adminInvitesRouter,
  instance: adminInstanceRouter,
  settings: adminSettingsRouter,
  mcp: adminMcpRouter,
});
```

`routers/profile/index.ts` needs the procedures of Tasks 4 and 6–10. Create it now with the stubs, and add each
procedure in its task:

```ts
// apps/web/src/server/trpc/routers/profile/index.ts
import { router } from '../../init';
import { profileCategoriesRouter } from './categories';
import { profileImportRouter } from './import';
import { profileRecurrencesRouter } from './recurrences';
import { profileTagsRouter } from './tags';

/** Profilo (redesign 3.6): the frame's menu and one sub-router for each page. */
export const profileRouter = router({
  categories: profileCategoriesRouter,
  tags: profileTagsRouter,
  recurrences: profileRecurrencesRouter,
  import: profileImportRouter,
});
```

In `apps/web/src/server/trpc/router.ts`, import both and add them in alphabetical order:

```ts
import { adminRouter } from './routers/admin';
import { profileRouter } from './routers/profile';
…
/** One router for each feature (spec §03). */
export const appRouter = router({
  accounts: accountsRouter,
  admin: adminRouter,
  budgets: budgetsRouter,
  home: homeRouter,
  profile: profileRouter,
  search: searchRouter,
  stats: statsRouter,
  transactions: transactionsRouter,
});
```

The guard test still fails: `profile.menu` comes in Task 4. Go on.

- [x] **Step 6: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: only the error of `guard.test.ts` about `menu`.

```bash
git add apps/web/src/server/trpc/routers/profile apps/web/src/server/trpc/routers/admin
git commit -m "feat(web): profile and admin tRPC routers" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/context.ts apps/web/src/server/trpc/router.ts apps/web/src/server/trpc/routers/profile apps/web/src/server/trpc/routers/admin
```

---

### Task 2: The invalidation of the profile

**Files:**
- Modify: `apps/web/src/client/invalidate.ts`

No unit test: a list of query paths. The Playwright specs of Task 13 show the refresh.

- [x] **Step 1: Add the hook**

Add `useMemo` to the React import and append:

```ts
export interface ProfileInvalidation {
  /** Every `profile.*` query, the menu counts too. */
  profile: () => Promise<void>;
  /** Every `admin.*` query and the menu (the Admin group shows counts and the instance name). */
  admin: () => Promise<void>;
  /** A preference changes every figure: the profile queries and the finance routers. */
  preferences: () => Promise<void>;
}

/**
 * Redesign 3.6: what a Profile or Admin write refreshes. A write that changes finance rows (categories, tags,
 * recurrences, an import) calls `useFinanceInvalidation()` too.
 */
export function useProfileInvalidation(): ProfileInvalidation {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const finance = useFinanceInvalidation();
  return useMemo(() => {
    const profile = () => queryClient.invalidateQueries(trpc.profile.pathFilter());
    return {
      profile,
      admin: async () => {
        await Promise.all([
          queryClient.invalidateQueries(trpc.admin.pathFilter()),
          queryClient.invalidateQueries(trpc.profile.menu.pathFilter()),
        ]);
      },
      preferences: async () => {
        await Promise.all([profile(), finance()]);
      },
    };
  }, [queryClient, trpc, finance]);
}
```

Update the comment of the file: «The list of the finance routers is here and nowhere else. The profile and admin
paths are here too.»

- [x] **Step 2: Typecheck**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: the `guard.test.ts` error only, and `trpc.profile.menu` does not exist yet. If TypeScript refuses
`trpc.profile.menu.pathFilter()`, do Task 4 Step 3 first and come back.

- [x] **Step 3: Commit**

```bash
git commit -m "feat(web): profile invalidation" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/client/invalidate.ts
```

---

### Task 3: The menu column at 834 px

**Files:**
- Modify: `apps/web/src/ui/SplitLayout.tsx`, `apps/web/src/ui/SplitLayout.module.css`

- [x] **Step 1: Change the CSS**

In `SplitLayout.module.css`, in `@media (max-width: 959px)`, remove `.menu,` from the selector list that sets one
column, and add in the same block:

```css
  /* Profilo keeps its menu at 834 px, narrower (redesign 3.6). */
  .menu {
    grid-template-columns: var(--layout-menu-aside-sm) minmax(0, 1fr);
  }
```

At the end of the file, add:

```css
/* `--layout-shell-breakpoint` (760): Profilo is one column, the frame shows the menu or the page. */
@media (max-width: 759px) {
  .menu {
    grid-template-columns: minmax(0, 1fr);
  }

  .menu .first {
    position: static;
  }
}
```

- [x] **Step 2: Change the comment**

In `SplitLayout.tsx`, replace the `menu` line of the comment with:
`- \`menu\` (Profilo): the sticky menu on the left, the page on the right. Two columns down to 760 px.`

- [x] **Step 3: Commit**

```bash
git commit -m "feat(web): the profile menu keeps two columns at 834 px" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/ui/SplitLayout.tsx apps/web/src/ui/SplitLayout.module.css
```

---

### Task 4: `profile.menu`

**Files:**
- Create: `apps/web/src/server/trpc/routers/profile/menu.ts`
- Test: `apps/web/src/server/trpc/routers/profile/menu.test.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/index.ts`

- [x] **Step 1: Write the failing test**

```ts
// apps/web/src/server/trpc/routers/profile/menu.test.ts
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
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

describe('profile.menu (redesign 3.6)', () => {
  it('gives a member the counts of the seed and no Admin group', async () => {
    const member = await createTestSession(harness.db, 'Ada');
    await seedOnboarded(harness.db, member.userId);
    const menu = await (await callerFor(member.bearer)).profile.menu();
    expect(menu.who).toMatchObject({ name: 'Ada', email: null, admin: false });
    expect(menu.counts.categories).toBeGreaterThan(0);
    expect(menu.counts.recurrences).toBe(0);
    expect(menu.admin).toBeNull();
  });

  it('gives an admin the Admin group, read from the database on each call', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    await seedOnboarded(harness.db, admin.userId);
    const menu = await (await callerFor(admin.bearer)).profile.menu();
    expect(menu.who.admin).toBe(true);
    expect(menu.admin).not.toBeNull();
    expect(menu.admin?.accounts).toBe(1);
  });

  it('works for an admin who never onboarded (no settings row)', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    const menu = await (await callerFor(admin.bearer)).profile.menu();
    expect(menu.counts).toEqual({ categories: 0, tags: 0, budgets: 0, recurrences: 0, goals: 0 });
    expect(menu.admin).not.toBeNull();
  });
});
```

- [x] **Step 2: Run it to see it fail**

Run: `rtk proxy pnpm --filter web test -- routers/profile/menu`
Expected: FAIL, `profile.menu` does not exist.

- [x] **Step 3: Write the procedure**

```ts
// apps/web/src/server/trpc/routers/profile/menu.ts
import {
  categoryListView,
  goalViews,
  readSettings,
  recurrenceListView,
  tagListView,
} from '@saldo/core';
import { LANGUAGE_NAMES } from '@saldo/i18n';
import { plural } from '@saldo/i18n/translate';
import { activeInviteCount } from '../../../../features/admin/invitesView';
import { registrationChoices } from '../../../../features/admin/settingsView';
import { initials } from '../../../../ui/initials';
import { isAdmin, listAccounts } from '../../../auth/admin';
import { isSyntheticEmail } from '../../../auth/email';
import { listInvites } from '../../../auth/invites';
import { listPasskeysForUser } from '../../../auth/passkeys';
import { describeInstance } from '../../../instance';
import { listConnectors } from '../../../mcp/connectors';
import { readServerSettings } from '../../../settings/serverSettings';
import { userProcedure } from '../../init';
import { financeScope } from '../../scope';

/**
 * The frame of Profilo (redesign 3.6, B1): who is signed in, the counts of «Organizza», the hints of the list below
 * 760 px, and the Admin group for an admin. The role is read again here: the session's copy is good for a render
 * only. An admin who never onboarded still gets the frame: the counts are those of an empty projection.
 */
export const profileMenuProcedure = userProcedure.query(async ({ ctx }) => {
  const scope = await financeScope(ctx, undefined);
  const { data, t, locale, today, def } = scope;
  const settings = readSettings(data.settings);
  const [admin, passkeys, connectors] = await Promise.all([
    isAdmin(ctx.db, ctx.user.id),
    listPasskeysForUser(ctx.db, ctx.user.id),
    listConnectors(ctx.user.id),
  ]);
  const categories = categoryListView({
    categories: data.categories,
    transactions: data.transactions,
    budgets: data.budgets,
  });
  const recurrences = recurrenceListView(data.recurrences, today);
  const email = isSyntheticEmail(ctx.user.email) ? null : ctx.user.email;

  let adminGroup: {
    instanceName: string;
    accounts: number;
    invites: number;
    invitesHint: string;
    registration: string | null;
    mcp: string;
  } | null = null;
  if (admin) {
    const [accounts, invites, server] = await Promise.all([
      listAccounts(ctx.db),
      listInvites(ctx.db, ctx.now),
      readServerSettings(ctx.db),
    ]);
    const active = activeInviteCount(invites);
    const choice = registrationChoices().find((item) => item.value === server.registration.value);
    adminGroup = {
      instanceName: describeInstance(server.instanceName.value).name,
      accounts: accounts.length,
      invites: active,
      invitesHint: plural(t, locale, 'web.profile.hintInvites', active),
      registration: choice === undefined ? null : t(choice.labelKey),
      mcp: t(server.mcpEnabled.value ? 'web.profile.hintOn' : 'web.profile.hintOff'),
    };
  }

  return {
    who: { name: ctx.user.displayName, email, initials: initials(ctx.user.displayName), admin },
    counts: {
      categories: [...categories.expense, ...categories.income].reduce(
        (sum, row) => sum + 1 + row.children.length,
        0,
      ),
      tags: tagListView(data.tags, data.transactions).length,
      budgets: data.budgets.filter((budget) => budget.deletedAt === null).length,
      recurrences: recurrences.activeCount,
      goals: goalViews(data.accounts, data.transactions, today, def).length,
    },
    hints: {
      account: email,
      passkeys: plural(t, locale, 'admin.accounts.passkeys', passkeys.length),
      preferences: [
        // «Sistema» would read twice beside the theme's: the language in use says more.
        LANGUAGE_NAMES[settings.language === 'system' ? locale : settings.language],
        t(`profile.${settings.theme}`),
        settings.currency,
      ].join(' · '),
      connectors:
        connectors.length === 0
          ? null
          : plural(t, locale, 'web.profile.hintConnectors', connectors.length),
      data: t('web.profile.hintData'),
      recurrences: plural(t, locale, 'profile.hintRecurrences', recurrences.activeCount),
    },
    admin: adminGroup,
  };
});
```

Before you run it, check each import against the code:

- `rtk proxy rg -n "export function describeInstance|export interface InstanceInfo" apps/web/src/server/instance.ts`
  — if `InstanceInfo` has no `name`, use the field that `SettingsPage.tsx` reads (`adminData[2].name`).
- `rtk proxy rg -n "export async function readServerSettings" apps/web/src/server/settings/serverSettings.ts` — it
  takes the database.
- `rtk proxy rg -n "export function initials" apps/web/src/ui/initials.ts` — a plain function, safe on the server.
- `listConnectors(userId)` reads `getDb()`, not `ctx.db`. In the PGlite test it must not run against a real
  database. If the test fails on it, add an optional `db` argument to `listConnectors` **only if**
  `apps/web/src/server/mcp/connectors.ts` is yours to change — it is not (3.6b does not own it). Then stop and
  report; do not change that file.

In `routers/profile/index.ts`, import `profileMenuProcedure` from `./menu` and add `menu: profileMenuProcedure,` as
the first entry.

- [x] **Step 4: Run the tests to see them pass**

Run: `rtk proxy pnpm --filter web test -- routers/profile`
Expected: PASS (the guard test and the menu test).

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/routers/profile/menu.ts apps/web/src/server/trpc/routers/profile/menu.test.ts apps/web/src/server/trpc/routers/profile/guard.test.ts
git commit -m "feat(web): profile.menu" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/profile
```

---

### Task 5: The frame and the kit

**Files:**
- Create: `apps/web/src/i18n/profileMessages.ts`
- Create: `apps/web/src/ui/profile/{ProfileFrame,ProfileMenu,WhoCard,SettingsCard,SettingsRow,Crumb}.tsx`
- Create: `apps/web/src/ui/profile/profile.module.css`

No unit test: components (AGENTS.md «Tests»). Task 13 covers them with Playwright.

- [x] **Step 1: The messages**

```ts
// apps/web/src/i18n/profileMessages.ts
import type { Messages } from '@saldo/i18n';

/**
 * What the Profile frame and its 3.6b pages read: whole namespaces, as the frame and six pages share them. 3.6c,
 * 3.6d and 3.6e pass their own messages to their islands.
 */
export type ProfileMessages = Pick<
  Messages,
  | 'common'
  | 'profile'
  | 'period'
  | 'settings'
  | 'timeZone'
  | 'currencyPicker'
  | 'goals'
  | 'categories'
  | 'tags'
  | 'budgets'
  | 'recurrence'
  | 'sync'
> & {
  accounts: Pick<Messages['accounts'], 'dayDecrease' | 'dayIncrease'>;
  admin: Pick<Messages['admin'], 'roleAdmin' | 'nav' | 'mcp'>;
  web: Pick<
    Messages['web'],
    'profile' | 'preferences' | 'passkeys' | 'connectors' | 'data' | 'account' | 'status' | 'form'
  >;
};

export function profileMessages(catalog: Messages): ProfileMessages {
  return {
    common: catalog.common,
    profile: catalog.profile,
    period: catalog.period,
    settings: catalog.settings,
    timeZone: catalog.timeZone,
    currencyPicker: catalog.currencyPicker,
    goals: catalog.goals,
    categories: catalog.categories,
    tags: catalog.tags,
    budgets: catalog.budgets,
    recurrence: catalog.recurrence,
    sync: catalog.sync,
    accounts: { dayDecrease: catalog.accounts.dayDecrease, dayIncrease: catalog.accounts.dayIncrease },
    admin: { roleAdmin: catalog.admin.roleAdmin, nav: catalog.admin.nav, mcp: catalog.admin.mcp },
    web: {
      profile: catalog.web.profile,
      preferences: catalog.web.preferences,
      passkeys: catalog.web.passkeys,
      connectors: catalog.web.connectors,
      data: catalog.web.data,
      account: catalog.web.account,
      status: catalog.web.status,
      form: catalog.web.form,
    },
  };
}
```

If a namespace name differs in `Messages` (TypeScript says so), use the real one and note it in «Report».

- [x] **Step 2: The styles**

Write `apps/web/src/ui/profile/profile.module.css` with the classes that the kit, the menu and the frame use:
`frame`, `back`, `menuCard`, `menuSkeleton`, `menu`, `group`, `groupTitle`, `items`, `item`, `itemIcon`,
`itemText`, `itemLabel`, `hint`, `chevron`, `count`, `signOut`, `who`, `avatar`, `whoText`, `whoName`, `whoEmail`,
`badge`, `page`, `slot`, `pageTitle`, `pageLead`, `pageSkeleton`, `card`, `cardHead`, `cardTitle`, `cardLead`,
`cardBody`, `row`, `rowText`, `rowTitle`, `rowValue`, `rowControl`, `action`, `note`, `crumb`. Below 760 px,
`.frame[data-index]` hides the page, and `.frame:not([data-index])` hides the menu and shows `.back`.

Take the values from the mockup (`docs/design/redesign-v2/.src-profilo/css.css`). Use only the variables that
exist: `--color-*`, `--font-size-*`, `--font-weight-*`, `--tracking-*`, `--radius-*`, `--layout-*` and
`--motion-*` of `@saldo/ui`. There is no `--space-*` token. Write a gap or a padding in `px`, as the other
modules of `apps/web` do. AGENTS.md: no hard-coded colours, radii or font sizes.

Run: `rtk proxy grep -o "var(--[a-z0-9-]*" apps/web/src/ui/profile/profile.module.css | sort -u`

Then make sure that `packages/ui/src/tokens.ts` holds each name. The names there are camelCase, and
`packages/ui/src/css.ts` makes the variables from them.

- [x] **Step 3: The kit**

```tsx
// apps/web/src/ui/profile/SettingsCard.tsx
import type { ReactNode } from 'react';
import styles from './profile.module.css';

/** One card of a Profile page (redesign 3.6): a title, an optional lead and an action, then its rows. */
export function SettingsCard({
  title,
  lead,
  action,
  headingId,
  children,
}: {
  title: string;
  lead?: string;
  action?: ReactNode;
  /** The id of the heading, for `aria-labelledby` and for the focus on open. */
  headingId?: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.card} aria-labelledby={headingId}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle} id={headingId} tabIndex={-1}>
          {title}
        </h2>
        {action}
      </div>
      {lead === undefined ? null : <p className={styles.cardLead}>{lead}</p>}
      {children}
    </section>
  );
}
```

```tsx
// apps/web/src/ui/profile/SettingsRow.tsx
import type { ReactNode } from 'react';
import styles from './profile.module.css';

/** One row of a card: its title, its value under it, and the control at the end. */
export function SettingsRow({
  title,
  value,
  children,
}: {
  title: string;
  value?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={styles.row}>
      <div className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        {value === undefined ? null : <span className={styles.rowValue}>{value}</span>}
      </div>
      {children}
    </div>
  );
}
```

```tsx
// apps/web/src/ui/profile/Crumb.tsx
import { AppLink as Link } from '../AppLink';
import { Icon } from '../Icon';
import styles from './profile.module.css';

/** «‹ Preferenze»: back to the page that opened an editor in place (redesign 3.6, B8). */
export function Crumb({ href, label }: { href: string; label: string }) {
  return (
    <Link className={styles.crumb} href={href}>
      <Icon name="chevL" size={16} />
      {label}
    </Link>
  );
}
```

```tsx
// apps/web/src/ui/profile/WhoCard.tsx
import styles from './profile.module.css';

/** The head of the menu: the initials, the name, the address and «Admin» for an admin. */
export function WhoCard({
  name,
  email,
  initials,
  adminLabel,
}: {
  name: string;
  email: string | null;
  initials: string;
  /** «Admin», or null for a member. */
  adminLabel: string | null;
}) {
  return (
    <div className={styles.who}>
      <span className={styles.avatar} aria-hidden="true">
        {initials}
      </span>
      <div className={styles.whoText}>
        <p className={styles.whoName}>
          {name}
          {adminLabel === null ? null : <span className={styles.badge}>{adminLabel}</span>}
        </p>
        {email === null ? null : <span className={styles.whoEmail}>{email}</span>}
      </div>
    </div>
  );
}
```

- [x] **Step 4: The menu**

```tsx
// apps/web/src/ui/profile/ProfileMenu.tsx
'use client';

import type { IconName } from '@saldo/ui';
import { usePathname } from 'next/navigation';
import { isCurrent } from '../../features/shell/nav';
import { AppLink as Link } from '../AppLink';
import { Icon } from '../Icon';
import styles from './profile.module.css';

export interface ProfileMenuItem {
  href: string;
  icon: IconName;
  label: string;
  count?: number;
  /** Shown only in the list below 760 px (B4). */
  hint?: string | null;
  /** A second path where this item is current: Preferenze on `/profile`, Dati on `/profile/import`. */
  alsoCurrentAt?: readonly string[];
}

export interface ProfileMenuGroup {
  title: string;
  items: readonly ProfileMenuItem[];
}

/** The grouped menu of Profilo (redesign 3.6). `aria-current` needs the path: a client component. */
export function ProfileMenu({ label, groups }: { label: string; groups: readonly ProfileMenuGroup[] }) {
  const path = usePathname();
  return (
    <nav className={styles.menu} aria-label={label}>
      {groups.map((group) => (
        <div key={group.title} className={styles.group}>
          <h2 className={styles.groupTitle}>{group.title}</h2>
          {group.items.map((item) => {
            const current =
              isCurrent(item.href, path) || (item.alsoCurrentAt ?? []).some((at) => at === path);
            return (
              <Link
                key={item.href}
                className={styles.item}
                href={item.href}
                aria-current={current ? 'page' : undefined}
              >
                <Icon name={item.icon} size={18} />
                <span className={styles.itemText}>
                  <span>{item.label}</span>
                  {item.hint == null ? null : <span className={styles.hint}>{item.hint}</span>}
                </span>
                {item.count === undefined ? null : <span className={styles.count}>{item.count}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
```

Check `isCurrent`: `rtk proxy rg -n "export function isCurrent" apps/web/src/features/shell/nav.ts`. A prefix match
makes `/profile` current on every page; the items here never use `/profile` as `href`, so that is fine.

- [x] **Step 5: The frame**

```tsx
// apps/web/src/ui/profile/ProfileFrame.tsx
'use client';

import { makeTranslator } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { type ReactNode, useMemo } from 'react';
import { useTRPC } from '../../client/trpc';
import type { ProfileMessages } from '../../i18n/profileMessages';
import { AppLink as Link } from '../AppLink';
import { AsyncSection } from '../AsyncSection';
import { Icon } from '../Icon';
import { PANEL_SLOT } from '../panelSlot';
import { SignOutButton } from '../SignOutButton';
import { SplitLayout } from '../SplitLayout';
import { type ProfileMenuGroup, ProfileMenu } from './ProfileMenu';
import styles from './profile.module.css';
import { WhoCard } from './WhoCard';

/** The page that is the list of groups below 760 px (B3). */
const INDEX_PATH = '/profile';

/**
 * Profilo's frame (redesign 3.6), which Admin shares (D13): the menu on the left and the page on the right. The
 * menu reads `profile.menu`; the page reads its own query. Below 760 px `/profile` is the menu alone, and a page
 * shows alone with «‹ Profilo».
 */
export function ProfileFrame({ messages, children }: { messages: ProfileMessages; children: ReactNode }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const index = usePathname() === INDEX_PATH;
  return (
    <div className={styles.frame} data-index={index ? '' : undefined}>
      <Link className={styles.back} href={INDEX_PATH} aria-label={t('web.profile.backLabel')}>
        <Icon name="chevL" size={16} />
        {t('profile.title')}
      </Link>
      <SplitLayout
        kind="menu"
        first={
          <div className={styles.menuColumn}>
            <AsyncSection
              skeleton={<div className={styles.menu} aria-hidden="true" />}
              strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
            >
              <Menu t={t} />
            </AsyncSection>
          </div>
        }
        second={
          <>
            <div className={styles.page}>{children}</div>
            {/* `PasskeyList` and the old `PanelSwitch` pages open their panel here (B6). 3.6h removes it. */}
            <div id={PANEL_SLOT} className={styles.slot} />
          </>
        }
      />
    </div>
  );
}

function Menu({ t }: { t: (key: string, vars?: Record<string, unknown>) => string }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.menu.queryOptions());
  const groups: ProfileMenuGroup[] = [
    {
      title: t('profile.groupAccount'),
      items: [
        { href: '/profile/account', icon: 'settings', label: t('profile.title'), hint: data.hints.account },
        { href: '/profile/passkeys', icon: 'key', label: t('web.passkeys.title'), hint: data.hints.passkeys },
        {
          href: '/profile/preferences',
          icon: 'wrench',
          label: t('settings.preferences'),
          hint: data.hints.preferences,
          alsoCurrentAt: [INDEX_PATH],
        },
      ],
    },
    {
      title: t('profile.groupOrganise'),
      items: [
        { href: '/profile/categories', icon: 'grip', label: t('categories.title'), count: data.counts.categories },
        { href: '/profile/tags', icon: 'tag', label: t('tags.title'), count: data.counts.tags },
        { href: '/profile/budgets', icon: 'target', label: t('budgets.title'), count: data.counts.budgets },
        {
          href: '/profile/recurrences',
          icon: 'repeat',
          label: t('recurrence.title'),
          count: data.counts.recurrences,
          hint: data.hints.recurrences,
        },
        { href: '/profile/goals', icon: 'piggy', label: t('goals.title'), count: data.counts.goals },
      ],
    },
    {
      title: t('profile.groupConnections'),
      items: [
        { href: '/profile/connectors', icon: 'plug', label: t('web.connectors.title'), hint: data.hints.connectors },
        {
          href: '/profile/data',
          icon: 'archive',
          label: t('web.data.title'),
          hint: data.hints.data,
          alsoCurrentAt: ['/profile/import'],
        },
      ],
    },
  ];
  if (data.admin !== null) {
    groups.push({
      title: t('profile.groupAdmin', { name: data.admin.instanceName }),
      items: [
        { href: '/admin/accounts', icon: 'shield', label: t('admin.nav.accounts'), count: data.admin.accounts },
        {
          href: '/admin/invites',
          icon: 'key',
          label: t('admin.nav.invites'),
          count: data.admin.invites,
          hint: data.admin.invitesHint,
        },
        { href: '/admin/instance', icon: 'info', label: t('admin.nav.instance'), hint: data.admin.instanceName },
        { href: '/admin/settings', icon: 'settings', label: t('admin.nav.settings'), hint: data.admin.registration },
        { href: '/admin/mcp', icon: 'plug', label: t('admin.mcp.title'), hint: data.admin.mcp },
      ],
    });
  }
  return (
    <>
      <WhoCard
        name={data.who.name}
        email={data.who.email}
        initials={data.who.initials}
        adminLabel={data.who.admin ? t('admin.roleAdmin') : null}
      />
      <ProfileMenu label={t('profile.title')} groups={groups} />
      <SignOutButton variant="row" icon="arrowUR" label={t('sync.signOut')} working={t('common.loading')} />
    </>
  );
}
```

Use the real type of `makeTranslator`'s result for `t` (import `type Translate` from `@saldo/i18n/translate`) instead
of the inline function type, if the inline type does not match. Move `SignOutButton` out of the
`AsyncSection` if the sign-out must work while the menu fails (it should): render it after the `AsyncSection`.

- [x] **Step 6: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

```bash
git add apps/web/src/ui/profile apps/web/src/i18n/profileMessages.ts
git commit -m "feat(web): the profile frame and its kit" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/ui/profile apps/web/src/i18n/profileMessages.ts
```

---

### Task 6: The layouts

**Files:**
- Modify: `apps/web/app/(app)/profile/layout.tsx`, `apps/web/app/(app)/admin/layout.tsx`
- Delete: `apps/web/app/(app)/profile/SettingsPage.tsx`, `apps/web/app/(app)/profile/profile.module.css`

- [x] **Step 1: The profile layout**

```tsx
// apps/web/app/(app)/profile/layout.tsx
import { catalogs } from '@saldo/i18n';
import type { ReactNode } from 'react';
import { profileMessages } from '../../../src/i18n/profileMessages';
import { userI18n } from '../../../src/i18n/server';
import { requireWebUser } from '../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { ProfileFrame } from '../../../src/ui/profile/ProfileFrame';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo (redesign 3.6): the frame and the page. It does not send an account that never onboarded to
 * `/onboarding`: an admin of such an account still administers the instance (§17.1.7).
 */
export default async function ProfileLayout({ children }: { children: ReactNode }) {
  const user = await requireWebUser();
  const { locale } = await userI18n(user.id);
  prefetch(trpc.profile.menu.queryOptions());
  return (
    <HydrateClient>
      <ProfileFrame messages={profileMessages(catalogs[locale])}>{children}</ProfileFrame>
    </HydrateClient>
  );
}
```

- [x] **Step 2: The admin layout**

```tsx
// apps/web/app/(app)/admin/layout.tsx
import { catalogs } from '@saldo/i18n';
import type { ReactNode } from 'react';
import { profileMessages } from '../../../src/i18n/profileMessages';
import { userI18n } from '../../../src/i18n/server';
import { requireWebAdmin } from '../../../src/server/auth/currentUser';
import { HydrateClient, prefetch, trpc } from '../../../src/server/trpc/server';
import { ProfileFrame } from '../../../src/ui/profile/ProfileFrame';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Admin keeps its routes and takes Profilo's frame (D13). The guard is here, before anything streams, and in every
 * admin procedure: a layout does not run for a request to `/api/trpc`.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireWebAdmin();
  const { locale } = await userI18n(admin.id);
  prefetch(trpc.profile.menu.queryOptions());
  return (
    <HydrateClient>
      <ProfileFrame messages={profileMessages(catalogs[locale])}>{children}</ProfileFrame>
    </HydrateClient>
  );
}
```

Check what `requireWebAdmin` returns: `rtk proxy rg -n "export async function requireWebAdmin" -A8
apps/web/src/server/auth/currentUser.ts`. If it returns nothing, call `requireWebUser()` after it for the id.

- [x] **Step 3: Delete the old frame**

```bash
git rm "apps/web/app/(app)/profile/SettingsPage.tsx" "apps/web/app/(app)/profile/profile.module.css"
```

Run: `rtk proxy rg -n "SettingsPage|profile.module.css" apps/web/app apps/web/src`
Expected: no output. `SubnavLayout`, `categoriesView` and `tagsView` keep other readers until 3.6c and 3.6h.

- [x] **Step 4: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

```bash
git commit -m "feat(web): profile and admin share the new frame" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/layout.tsx" "apps/web/app/(app)/admin/layout.tsx" "apps/web/app/(app)/profile/SettingsPage.tsx" "apps/web/app/(app)/profile/profile.module.css"
```

---

### Task 7: Preferenze

**Files:**
- Create: `apps/web/src/server/trpc/routers/profile/preferences.ts`, `preferences.test.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/index.ts`
- Create: `apps/web/app/(app)/profile/preferences/PreferencesView.tsx`
- Modify: `apps/web/app/(app)/profile/preferences/{page.tsx,useSaveSetting.ts,CurrencyPanel.tsx,TimeZonePanel.tsx,preferences.module.css}`
- Modify: `apps/web/app/(app)/profile/page.tsx`
- Delete: `apps/web/app/(app)/profile/preferences/{actions.ts,LanguagePanel.tsx,ThemePanel.tsx,PeriodPanel.tsx}`

- [x] **Step 1: Write the failing test**

```ts
// apps/web/src/server/trpc/routers/profile/preferences.test.ts
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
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

describe('profile.preferences (redesign 3.6)', () => {
  it('saves one preference and reads it back', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    const caller = await callerFor(session.bearer);
    await caller.profile.preferences.save({ key: 'periodKind', value: 'cycle' });
    await caller.profile.preferences.save({ key: 'cycleStartDay', value: 15 });
    const read = await (await callerFor(session.bearer)).profile.preferences.get();
    expect(read.settings).toMatchObject({ periodKind: 'cycle', cycleStartDay: 15 });
  });

  it('refuses a day above 28 and an unknown zone', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    const caller = await callerFor(session.bearer);
    await expect(caller.profile.preferences.save({ key: 'cycleStartDay', value: 31 })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
    await expect(caller.profile.preferences.save({ key: 'timeZone', value: 'Mars/Base' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('writes only the settings of the session user', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    await seedOnboarded(harness.db, ada.userId);
    await seedOnboarded(harness.db, bob.userId);
    await (await callerFor(ada.bearer)).profile.preferences.save({ key: 'currency', value: 'USD' });
    const bobRead = await (await callerFor(bob.bearer)).profile.preferences.get();
    expect(bobRead.settings.currency).not.toBe('USD');
  });

  it('refuses an account that never onboarded', async () => {
    const session = await createTestSession(harness.db);
    await expect(
      (await callerFor(session.bearer)).profile.preferences.save({ key: 'theme', value: 'dark' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
```

If the seed's currency is `USD`, use `GBP` in the cross-user case.

- [x] **Step 2: Run it to see it fail**

Run: `rtk proxy pnpm --filter web test -- routers/profile/preferences`
Expected: FAIL, `profile.preferences` does not exist.

- [x] **Step 3: Write the router**

```ts
// apps/web/src/server/trpc/routers/profile/preferences.ts
import { readSettings, shownCycleStartDay } from '@saldo/core';
import { canonicalTimeZone } from '@saldo/i18n';
import { saveSetting, settingInputSchema } from '../../../write/settings';
import { router, userProcedure } from '../../init';
import { invalidInput, unwrapWrite } from '../../writeFailed';

/** Profilo → Preferenze (§6.8, redesign 3.6): the stored values, and one value saved on each tap (B7). */
export const preferencesRouter = router({
  get: userProcedure.query(async ({ ctx }) => {
    const settings = readSettings((await ctx.userData()).settings);
    const { today } = await ctx.today();
    return {
      settings: {
        language: settings.language,
        theme: settings.theme,
        currency: settings.currency,
        periodKind: settings.periodKind,
        cycleStartDay: shownCycleStartDay(settings.cycleStartDay),
        // Under the id the time zone list holds it.
        timeZone: settings.timeZone == null ? null : canonicalTimeZone(settings.timeZone),
      },
      today,
    };
  }),
  save: userProcedure.input(settingInputSchema).mutation(async ({ ctx, input }) => {
    const result = await saveSetting(ctx.db, ctx.user.id, input, ctx.now);
    if (!result.ok && result.error === 'invalid') throw invalidInput();
    return unwrapWrite(result);
  }),
});
```

The input schema refuses a bad zone before the procedure runs, so tRPC answers `BAD_REQUEST` itself. In
`routers/profile/index.ts`, add `preferences: preferencesRouter,` after `menu`.

- [x] **Step 4: Run the test to see it pass**

Run: `rtk proxy pnpm --filter web test -- routers/profile/preferences`
Expected: PASS, 4 tests.

- [x] **Step 5: The save hook on tRPC**

Replace the whole of `apps/web/app/(app)/profile/preferences/useSaveSetting.ts`:

```ts
'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { SettingInput, SettingWriteError } from '../../../../src/server/write/settings';

/** `web.preferences.error_<error>` for every reason the save can give, and a failure without one. */
export type SettingErrors = Record<SettingWriteError | 'unexpected', string>;

/** The errors of the page, once for every control of Preferenze. */
export const SettingErrorsContext = createContext<SettingErrors | null>(null);

/**
 * Save on tap, as the phone (B7). The choice shows at once; the write follows. A refused save says why and the
 * control goes back to the stored value. Language and theme refresh the page after the save: the root layout sets
 * `lang` and `data-theme`.
 */
export function useSaveSetting<T>(value: T) {
  const errors = useContext(SettingErrorsContext);
  if (errors === null) throw new Error('useSaveSetting needs SettingErrorsContext');
  const trpc = useTRPC();
  const invalidate = useProfileInvalidation();
  const router = useRouter();
  const mutation = useMutation(trpc.profile.preferences.save.mutationOptions());
  // The choice made here, held against the value it replaced: once the server sends another value, the
  // override no longer applies.
  const [override, setOverride] = useState<{ from: T; to: T } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = override !== null && Object.is(override.from, value) ? override.to : value;

  const save = (input: SettingInput, next: T, onSaved?: () => void) => {
    setError(null);
    setOverride({ from: value, to: next });
    mutation.mutate(input, {
      onSuccess: async () => {
        onSaved?.();
        await invalidate.preferences();
        if (input.key === 'language' || input.key === 'theme') router.refresh();
      },
      onError: (failure) => {
        setOverride(null);
        const reason = reasonOf(failure);
        setError(
          reason === 'invalid' || reason === 'notFound' || reason === 'conflict'
            ? errors[reason]
            : errors.unexpected,
        );
      },
    });
  };

  return { shown, error, pending: mutation.isPending, save, clearError: () => setError(null) };
}
```

`CurrencyPanel.tsx` and `TimeZonePanel.tsx` call `useSaveSetting` with the same signature: they need no change,
except where they import `SettingErrorsShared`. Run `rtk proxy rg -n "SettingErrorsShared|sharedProps"
"apps/web/app/(app)/profile/preferences"` and replace each `SettingErrorsShared` with
`SettingErrorsContext.Provider`.

- [x] **Step 6: The page**

Write `PreferencesView.tsx`, the island. It reads `profile.preferences.get` and draws three cards. Below is the
whole file.

```tsx
// apps/web/app/(app)/profile/preferences/PreferencesView.tsx
'use client';

import {
  CYCLE_START_DAY_MAX,
  PERIOD_KINDS,
  type PeriodKind,
  periodContaining,
  type Settings,
} from '@saldo/core';
import { type AppLocale, formatCycleRange } from '@saldo/i18n/format';
import { makeTranslator } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import { languageOptions, themeOptions } from '../../../../src/features/profile/preferenceOptions';
import type { ProfileMessages } from '../../../../src/i18n/profileMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { ChoiceTiles } from '../../../../src/ui/form/ChoiceTiles';
import { DayStepper } from '../../../../src/ui/form/DayStepper';
import { Crumb } from '../../../../src/ui/profile/Crumb';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';
import { Segmented } from '../../../../src/ui/Segmented';
import { Select } from '../../../../src/ui/Select';
import { CurrencyPanel } from './CurrencyPanel';
import styles from './preferences.module.css';
import { TimeZonePanel } from './TimeZonePanel';
import { type SettingErrors, SettingErrorsContext, useSaveSetting } from './useSaveSetting';

/** `?edit=` of an editor that opens in place (B8). Any other value opens nothing. */
type Editor = 'currency' | 'timeZone';
const editorOf = (value: string | null): Editor | null =>
  value === 'currency' || value === 'timeZone' ? value : null;

/** The wait after the last step of the stepper before the day is saved (B7). */
const DAY_SAVE_DELAY_MS = 500;

export const PREFERENCES_HREF = '/profile/preferences';

/**
 * Profilo → Preferenze (§6.8, redesign 3.6): Periodo, Aspetto, Valuta e fuso orario. Each choice saves on tap.
 * Currency and time zone open their editor in place of the page.
 */
export function PreferencesView({ locale, messages }: { locale: AppLocale; messages: ProfileMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const errors: SettingErrors = {
    invalid: t('web.preferences.error_invalid'),
    notFound: t('web.preferences.error_notFound'),
    conflict: t('web.preferences.error_conflict'),
    unexpected: t('web.preferences.error_unexpected'),
  };
  return (
    <SettingErrorsContext.Provider value={errors}>
      <AsyncSection
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
      >
        <Body locale={locale} t={t} />
      </AsyncSection>
    </SettingErrorsContext.Provider>
  );
}

function Body({ locale, t }: { locale: AppLocale; t: ReturnType<typeof makeTranslator> }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.preferences.get.queryOptions());
  const editor = editorOf(useSearchParams().get('edit'));
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // The focus goes to the heading of what opened: the editor, or the page when the editor closes.
  useEffect(() => {
    heading.current?.focus();
  }, [editor]);

  if (editor === 'currency') {
    return (
      <>
        <Crumb href={PREFERENCES_HREF} label={t('settings.preferences')} />
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          {t('profile.currency')}
        </h1>
        <CurrencyPanelFor value={data.settings.currency} locale={locale} t={t} />
      </>
    );
  }
  if (editor === 'timeZone') {
    return (
      <>
        <Crumb href={PREFERENCES_HREF} label={t('settings.preferences')} />
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          {t('profile.timeZone')}
        </h1>
        <TimeZonePanelFor saved={data.settings.timeZone} locale={locale} t={t} />
      </>
    );
  }
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className={styles.title} id={headingId}>
        {t('settings.preferences')}
      </h1>
      <p className={styles.lead}>{t('settings.appliesToPhone')}</p>
      <PeriodCard settings={data.settings} today={data.today} locale={locale} t={t} />
      <AppearanceCard settings={data.settings} t={t} />
      <SettingsCard title={t('profile.currencyZoneSection')}>
        <SettingsRow title={t('profile.currency')} value={data.settings.currency}>
          <Link className={styles.change} href={`${PREFERENCES_HREF}?edit=currency`}>
            {t('common.edit')}
          </Link>
        </SettingsRow>
        <SettingsRow
          title={t('profile.timeZone')}
          value={<ZoneValue zone={data.settings.timeZone} t={t} />}
        >
          <Link className={styles.change} href={`${PREFERENCES_HREF}?edit=timeZone`}>
            {t('common.edit')}
          </Link>
        </SettingsRow>
      </SettingsCard>
    </>
  );
}

type T = ReturnType<typeof makeTranslator>;
type Shown = {
  language: Settings['language'];
  theme: Settings['theme'];
  currency: string;
  periodKind: PeriodKind;
  cycleStartDay: number;
  timeZone: string | null;
};

function PeriodCard({ settings, today, locale, t }: { settings: Shown; today: string; locale: AppLocale; t: T }) {
  const kind = useSaveSetting(settings.periodKind);
  const day = useSaveSetting(settings.cycleStartDay);
  // The stepper moves at once; the save waits for the last step (B7).
  const [pendingDay, setPendingDay] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);
  const shownDay = pendingDay ?? day.shown;
  const stepDay = (next: number) => {
    setPendingDay(next);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      day.save({ key: 'cycleStartDay', value: next }, next, () => setPendingDay(null));
    }, DAY_SAVE_DELAY_MS);
  };
  const preview = periodContaining({ kind: kind.shown, startDay: shownDay }, today);
  const dayLabel = useId();
  const error = kind.error ?? day.error;
  return (
    <SettingsCard title={t('period.title')} lead={t('settings.cycleFootnote')}>
      {error === null ? null : <Alert body={error} />}
      <ChoiceTiles
        label={t('period.title')}
        columns={4}
        selected={kind.shown}
        onSelect={(next) => {
          if (next !== kind.shown) kind.save({ key: 'periodKind', value: next }, next);
        }}
        tiles={PERIOD_KINDS.map((value) => ({
          value,
          title: t(`period.kind_${value}`),
          note: t(`period.kindBody_${value}`),
        }))}
      />
      {kind.shown === 'cycle' ? (
        <SettingsRow title={t('period.cycleStartDay')}>
          <span id={dayLabel} hidden>
            {t('period.cycleStartDay')}
          </span>
          <DayStepper
            value={shownDay}
            onChange={stepDay}
            min={1}
            max={CYCLE_START_DAY_MAX}
            decreaseLabel={t('accounts.dayDecrease')}
            increaseLabel={t('accounts.dayIncrease')}
            labelledBy={dayLabel}
          />
        </SettingsRow>
      ) : null}
      <div className={styles.preview}>
        <span className={styles.previewLabel}>{t('profile.periodPreview')}</span>
        <span className={styles.previewRange}>{formatCycleRange(preview, locale, today)}</span>
      </div>
    </SettingsCard>
  );
}

function AppearanceCard({ settings, t }: { settings: Shown; t: T }) {
  const language = useSaveSetting(settings.language);
  const theme = useSaveSetting(settings.theme);
  const error = language.error ?? theme.error;
  return (
    <SettingsCard title={t('common.appearance')}>
      {error === null ? null : <Alert body={error} />}
      <SettingsRow title={t('profile.language')}>
        <Select
          label={t('profile.language')}
          value={language.shown}
          placeholder={t('profile.system')}
          options={languageOptions(t('profile.system')).map((option) => ({
            value: option.value,
            label: option.label,
          }))}
          onChange={(next) => {
            const value = next as Settings['language'];
            if (value !== language.shown) language.save({ key: 'language', value }, value);
          }}
        />
      </SettingsRow>
      <SettingsRow title={t('profile.theme')}>
        <Segmented
          label={t('profile.theme')}
          value={theme.shown}
          options={themeOptions(t).map((option) => ({ value: option.value, label: option.label }))}
          onChange={(value) => {
            if (value !== theme.shown) theme.save({ key: 'theme', value }, value);
          }}
        />
      </SettingsRow>
    </SettingsCard>
  );
}

function ZoneValue({ zone, t }: { zone: string | null; t: T }) {
  // The device's zone is known only in the browser, after the first render.
  const [device, setDevice] = useState<string | null>(null);
  useEffect(() => {
    setDevice(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);
  const shown = zone ?? t('profile.system');
  if (device === null || zone === null) return <>{shown}</>;
  return (
    <>
      {shown} ·{' '}
      {device === zone ? t('profile.zoneSameAsDevice') : t('profile.zoneOtherThanDevice', { zone: device })}
    </>
  );
}
```

Then make `CurrencyPanelFor` and `TimeZonePanelFor` in the same file. Each one renders the existing panel with the
props that `page.tsx` builds today. Copy the `strings` objects of the `case 'currency'` and `case 'timeZone'`
branches of the current `page.tsx` into them, unchanged, with `t` from the island. `CurrencyPanel` needs
`options={currencyOptions(locale)}` (import it from `src/features/profile/preferenceOptions`). `TimeZonePanel`
needs `renderedAt={minuteOf(new Date())}` (import `minuteOf` from `src/features/profile/timeZoneRows`). Keep
`TimeZoneWarmup` on the main page, after the last card, as today.

Notes for this file:

- `PERIOD_KINDS`, `periodContaining`, `Settings` and `PeriodKind` exist in `@saldo/core` (the old `PeriodPanel`
  imports them). `formatCycleRange` is in `@saldo/i18n/format`. A client component cannot import the root of
  `@saldo/i18n`.
- Check the props of `Select` and `Segmented` against their files (`src/ui/Select.tsx`, `src/ui/Segmented.tsx`):
  the plan uses the props that they declare today. If `languageOptions` returns other field names, map them.
- The theme save refreshes the page (B7), so the root layout sets `data-theme` again.

Add to `preferences.module.css` the classes `title`, `lead`, `skeleton`, `change`, and keep `preview`,
`previewLabel`, `previewRange`. Use tokens only. Remove `dayGrid` and `day`.

- [x] **Step 7: The two pages**

Replace `apps/web/app/(app)/profile/preferences/page.tsx`:

```tsx
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { catalogs } from '@saldo/i18n';
import { profileMessages } from '../../../../src/i18n/profileMessages';
import { PreferencesView } from './PreferencesView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Profilo → Preferenze (§6.8, redesign 3.6): a tRPC island. `?edit=currency|timeZone` opens an editor in place. */
export default async function ProfilePreferencesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await readFrame(searchParams);
  prefetch(trpc.profile.preferences.get.queryOptions());
  return (
    <HydrateClient>
      <PreferencesView locale={locale} messages={profileMessages(catalogs[locale])} />
    </HydrateClient>
  );
}
```

Sort the imports as Biome wants (`rtk proxy pnpm lint` fixes the order with `--write` if you run
`rtk proxy pnpm exec biome check --write <file>`).

Replace `apps/web/app/(app)/profile/page.tsx` so that `/profile` is Preferenze (D16):

```tsx
export { dynamic, runtime } from './preferences/page';
export { default } from './preferences/page';
```

If Next refuses a re-exported `runtime` or `dynamic` (it reads them statically), write the two `export const`
lines in the file instead and keep `export { default } from './preferences/page';`.

- [x] **Step 8: Delete what the page no longer uses**

```bash
git rm "apps/web/app/(app)/profile/preferences/actions.ts" "apps/web/app/(app)/profile/preferences/LanguagePanel.tsx" "apps/web/app/(app)/profile/preferences/ThemePanel.tsx" "apps/web/app/(app)/profile/preferences/PeriodPanel.tsx"
```

Run: `rtk proxy rg -n "saveSettingAction|LanguagePanel|ThemePanel|PeriodPanel" apps/web/app apps/web/src`
Expected: no output.

Check `profileRows.ts` (`PREFERENCES_PATH`, `preferenceRows`): if nothing reads it now, leave it; 3.6h deletes
dead code. Write it in «Report».

- [x] **Step 9: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter web test -- routers/profile`
Expected: no errors; PASS.

```bash
git add "apps/web/app/(app)/profile/preferences/PreferencesView.tsx" apps/web/src/server/trpc/routers/profile/preferences.ts apps/web/src/server/trpc/routers/profile/preferences.test.ts
git commit -m "feat(web): Preferenze on tRPC, in the redesign v2 look" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/preferences" "apps/web/app/(app)/profile/page.tsx" apps/web/src/server/trpc/routers/profile
```

---

### Task 8: Account

**Files:**
- Create: `apps/web/src/server/trpc/routers/profile/account.ts`, `account.test.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/index.ts`
- Modify: `apps/web/app/(app)/profile/account/**`
- Delete: `apps/web/app/(app)/profile/account/actions.ts`

- [x] **Step 1: Write the failing test**

```ts
// apps/web/src/server/trpc/routers/profile/account.test.ts
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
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

describe('profile.account (redesign 3.6)', () => {
  it('renames the session user only', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    await (await callerFor(ada.bearer)).profile.account.rename({ name: 'Ada Lovelace' });
    expect((await (await callerFor(ada.bearer)).profile.account.get()).name).toBe('Ada Lovelace');
    expect((await (await callerFor(bob.bearer)).profile.account.get()).name).toBe('Bob');
  });

  it('refuses an empty name', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    await expect((await callerFor(ada.bearer)).profile.account.rename({ name: '   ' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('refuses an invalid address before it sends anything', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    await expect(
      (await callerFor(ada.bearer)).profile.account.requestEmailChange({ email: 'not an address' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });
});
```

Read `renameAccount` (`apps/web/src/server/auth/displayName.ts`) first. Use the error names that it returns in the
procedure. If an empty name is not an error there, change the second case to what `renameAccount` does and note it.

- [x] **Step 2: Run it to see it fail**

Run: `rtk proxy pnpm --filter web test -- routers/profile/account`
Expected: FAIL, `profile.account` does not exist.

- [x] **Step 3: Write the router**

Move the logic of `apps/web/app/(app)/profile/account/actions.ts` into procedures. The account is the session's,
never an id from the input.

```ts
// apps/web/src/server/trpc/routers/profile/account.ts
import { z } from 'zod';
import { renameAccount } from '../../../auth/displayName';
import { isSyntheticEmail, normaliseEmail } from '../../../auth/email';
import { cancelEmailChange, pendingEmailChange, startEmailChange } from '../../../auth/emailChange';
import { pageMailEnabled } from '../../../page/instanceSettings';
import { router, userProcedure } from '../../init';
import { invalidInput, unwrapWrite } from '../../writeFailed';

/** The reasons a change of address can be refused (the answer never says whether another account has it). */
type EmailChangeResult = { ok: true } | { ok: false; error: 'same' | 'later' | 'reauth' | 'failed' };

/** Profilo → Account (§17.1.7, redesign 3.6): the name, the address and a pending change. */
export const accountRouter = router({
  get: userProcedure.query(async ({ ctx }) => {
    const pending = await pendingEmailChange(ctx.db, ctx.user.id);
    return {
      name: ctx.user.displayName,
      email: isSyntheticEmail(ctx.user.email) ? null : ctx.user.email,
      emailVerified: ctx.user.emailVerified,
      pending,
      mailEnabled: await pageMailEnabled(),
    };
  }),
  rename: userProcedure
    .input(z.object({ name: z.string().max(200) }))
    .mutation(async ({ ctx, input }) => unwrapWrite(await renameAccount(ctx.db, ctx.user.id, input.name, ctx.now))),
  requestEmailChange: userProcedure
    .input(z.object({ email: z.string().max(320) }))
    .mutation(async ({ ctx, input }) => {
      const email = normaliseEmail(input.email);
      if (email === null) throw invalidInput();
      const result = await startEmailChange(ctx.db, {
        userId: ctx.user.id,
        currentEmail: ctx.user.email,
        newEmail: email,
        acceptLanguage: ctx.acceptLanguage,
        sessionCreatedAt: ctx.user.sessionCreatedAt,
        now: ctx.now,
      });
      let answer: EmailChangeResult = { ok: true };
      if (!result.ok) {
        answer = {
          ok: false,
          error:
            result.reason === 'unchanged'
              ? 'same'
              : result.reason === 'reauth'
                ? 'reauth'
                : result.reason === 'rate_limited'
                  ? 'later'
                  : 'failed',
        };
      }
      return unwrapWrite(answer);
    }),
  cancelEmailChange: userProcedure.mutation(async ({ ctx }) => {
    await cancelEmailChange(ctx.db, ctx.user.id);
    return { ok: true as const };
  }),
});
```

Check before you run it:

- `pendingEmailChange` signature: `rtk proxy rg -n "export async function pendingEmailChange" -A4
  apps/web/src/server/auth/emailChange.ts`. Return what the old `AccountSection` shows (the masked address).
- `renameAccount` returns `{ ok: false; error: … }` or another shape. `unwrapWrite` needs `error`. If it uses
  `reason`, map it: `result.ok ? result : { ok: false as const, error: result.reason }`.
- `pageMailEnabled` uses `getDb()` and React `cache`. If it fails in the PGlite test, replace it with
  `mailEnabled(ctx.db)` from `src/server/mail/mailer` (read only; 3.6b does not change that file).
- The old email row reads `emailRowState` (`src/features/profile/emailRow.ts`). Return its inputs here, so the
  island calls `emailRowState` the same way.

In `routers/profile/index.ts`, add `account: accountRouter,`.

- [x] **Step 4: Run the test to see it pass**

Run: `rtk proxy pnpm --filter web test -- routers/profile/account`
Expected: PASS, 3 tests.

- [x] **Step 5: The island**

Rewrite `apps/web/app/(app)/profile/account/` as a tRPC island, `AccountView.tsx`, read by `page.tsx` (same pattern
as Task 7 Step 7, query `profile.account.get`). The page has:

1. `SettingsCard` «Account» (`profile.title`) with two rows: «Nome» with the name and «Cambia» (`?edit=name`), and
   «Email» with the address, its state (`emailRowState`), and «Cambia» (`?edit=email`). Keep `VerifyEmailButton`
   in the email row when the state is `canVerify`.
2. With `?edit=name`: a `Crumb` «‹ Account» (`profile.title`, href `/profile/account`) and `NameForm`. With
   `?edit=email`: the crumb and `ChangeEmailForm`, with `profile.emailChangeNote` under the field. Any other value
   of `edit` shows the card.
3. A `SettingsCard` «Esci da questo browser» (`profile.signOutBrowser`, lead `profile.signOutBrowserNote`) with
   `SignOutButton` (`sync.signOut`).

Change `NameForm.tsx` and `ChangeEmailForm.tsx`: replace each Server Action call with the mutation
(`useMutation(trpc.profile.account.rename.mutationOptions())`, and the same for `requestEmailChange` and
`cancelEmailChange`). On success: `await invalidate.profile()` (`useProfileInvalidation`), `router.refresh()` (the
top bar shows the name), and go back to `/profile/account`. Take the error text from `reasonOf(error)` with the
keys the forms use today. Remove `actionApplied` and `FormFoot` from these forms: use the buttons of `FormFrame`
or two plain `Button`s, as `BudgetFormCard.tsx` does. Remove the role row (B9).

Delete `actions.ts` and `AccountSection.tsx` when nothing reads them:

```bash
git rm "apps/web/app/(app)/profile/account/actions.ts"
```

Run: `rtk proxy rg -n "renameAccountAction|requestEmailChangeAction|cancelEmailChangeAction" apps/web`
Expected: no output.

- [x] **Step 6: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

```bash
git add "apps/web/app/(app)/profile/account" apps/web/src/server/trpc/routers/profile/account.ts apps/web/src/server/trpc/routers/profile/account.test.ts
git commit -m "feat(web): Account on tRPC, in the redesign v2 look" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/account" apps/web/src/server/trpc/routers/profile
```

---

### Task 9: Passkey

**Files:**
- Create: `apps/web/src/server/trpc/routers/profile/passkeys.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/index.ts`
- Modify: `apps/web/app/(app)/profile/passkeys/**`
- Delete: `apps/web/app/(app)/profile/passkeys/actions.ts`

No router test: rename and delete go through Better Auth's endpoints, which need a WebAuthn session. The
Playwright spec (Task 13) covers them. The «last passkey» guard is in the procedure, as it was in the action.

- [x] **Step 1: Write the router**

```ts
// apps/web/src/server/trpc/routers/profile/passkeys.ts
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { canDeletePasskey, passkeyRows } from '../../../../features/passkeys/list';
import { auth } from '../../../auth/auth';
import { listPasskeysForUser } from '../../../auth/passkeys';
import { log } from '../../../log';
import { router, userProcedure } from '../../init';
import { WriteFailed } from '../../writeFailed';

/** Saldo's own label: the authenticator's name does not change (§17.1.7). */
const MAX_NAME_LENGTH = 60;

const refused = (reason: 'last_one' | 'failed') =>
  new TRPCError({ code: 'BAD_REQUEST', message: reason, cause: new WriteFailed(reason) });

/** Profilo → Passkey (§17.1.7, redesign 3.6): the list, a rename and a delete, never the last one. */
export const passkeysRouter = router({
  list: userProcedure.query(async ({ ctx }) => passkeyRows(await listPasskeysForUser(ctx.db, ctx.user.id))),
  rename: userProcedure
    .input(z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      try {
        // The endpoint checks that the passkey belongs to the session, so an id of another user is refused there.
        await auth().api.updatePasskey({
          body: { id: input.id, name: input.name.slice(0, MAX_NAME_LENGTH) },
          headers: ctx.headers,
        });
      } catch (error) {
        log('auth', 'renaming a passkey failed', { user: ctx.user.id, error: String(error) });
        throw refused('failed');
      }
      return { ok: true as const };
    }),
  delete: userProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => {
    const existing = await listPasskeysForUser(ctx.db, ctx.user.id);
    // The promise of §17.1.7: never the last one. A disabled button is only a courtesy.
    if (!canDeletePasskey(existing.length)) throw refused('last_one');
    try {
      await auth().api.deletePasskey({ body: { id: input.id }, headers: ctx.headers });
    } catch (error) {
      log('auth', 'deleting a passkey failed', { user: ctx.user.id, error: String(error) });
      throw refused('failed');
    }
    return { ok: true as const };
  }),
});
```

Check `passkeyRows`' arguments (`src/features/passkeys/list.ts`): it may need the session's passkey id for
`inUse`. Pass what `passkeys/page.tsx` passes today. In `routers/profile/index.ts`, add `passkeys: passkeysRouter,`.

- [x] **Step 2: The island**

Rewrite the page as `PasskeysView.tsx` (query `profile.passkeys.list`, page pattern of Task 7 Step 7). One
`SettingsCard` «Passkey» (`web.passkeys.title`, lead `web.passkeys.lead`). Each row: the name, the facts the list
shows today (provider, created, last used, «in uso»), «Rinomina» (`aria-label` `web.passkeys.renameRow`) and
«Elimina» (`aria-label` `web.passkeys.deleteRow`). «Rinomina» turns the name into a `TextField` with «Salva» and
«Annulla» in the row. «Elimina» opens `ConfirmDialog`. With one passkey, «Elimina» is disabled and the row shows
the reason the list shows today. After a write: `invalidate.profile()` and a toast (`transactions.changesSaved`: `common` has no such key). Keep the
button «Aggiungi passkey» and its WebAuthn ceremony as they are today (it uses `authClient`).

Delete `actions.ts`. If `PasskeyList.tsx` has no reader after the change, delete it too.

Run: `rtk proxy rg -n "renamePasskeyAction|deletePasskeyAction" apps/web`
Expected: no output.

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors.

```bash
git add "apps/web/app/(app)/profile/passkeys" apps/web/src/server/trpc/routers/profile/passkeys.ts
git commit -m "feat(web): Passkey on tRPC, in the redesign v2 look" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/passkeys" apps/web/src/server/trpc/routers/profile
```

---

### Task 10: Connettori

**Files:**
- Create: `apps/web/src/server/trpc/routers/profile/connectors.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/index.ts`
- Modify: `apps/web/app/(app)/profile/connectors/**`
- Delete: `apps/web/app/(app)/profile/connectors/actions.ts`

No router test: `listConnectors` and `revokeConnector` read `getDb()`, not the test database. Playwright covers the
page (`e2e/profile.spec.ts` or the MCP specs).

- [x] **Step 1: Write the router**

```ts
// apps/web/src/server/trpc/routers/profile/connectors.ts
import { readSettings } from '@saldo/core';
import { z } from 'zod';
import { connectorRows, connectorsNotice, mcpEndpoint } from '../../../../features/connectors/connectorsView';
import { isAdmin } from '../../../auth/admin';
import { env } from '../../../env';
import { log, shortId } from '../../../log';
import { listConnectors, revokeConnector } from '../../../mcp/connectors';
import { readServerSettings } from '../../../settings/serverSettings';
import { router, userProcedure } from '../../init';

/** Profilo → Connettori (§17.4.3, redesign 3.6): «Collega» and the authorized clients, each with «Revoca». */
export const connectorsRouter = router({
  list: userProcedure.query(async ({ ctx }) => {
    const [connectors, admin, server] = await Promise.all([
      listConnectors(ctx.user.id),
      isAdmin(ctx.db, ctx.user.id),
      readServerSettings(ctx.db),
    ]);
    const timeZone = readSettings((await ctx.userData()).settings).timeZone ?? env().defaultTimeZone;
    return {
      endpoint: mcpEndpoint(env().publicUrl),
      notice: connectorsNotice({
        enabled: server.mcpEnabled.value,
        lockedByEnv: server.mcpEnabled.source === 'env',
        admin,
      }),
      rows: connectorRows(connectors, ctx.now, timeZone),
    };
  }),
  /** The consent of the session user only: `revokeConnector` scopes by the user id. */
  revoke: userProcedure
    .input(z.object({ clientId: z.string().min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      await revokeConnector(ctx.user.id, input.clientId);
      log('mcp', 'connector revoked', { user: shortId(ctx.user.id), client: shortId(input.clientId) });
      return { ok: true as const };
    }),
});
```

Read the current `connectors/page.tsx` and `actions.ts` first. Use the same inputs that they give
`connectorsNotice`, `connectorRows` and `mcpEndpoint` (the field names of `Resolved` and of `env()` may differ:
`source`, `publicUrl`). Keep the log line of `actions.ts` as it is. In `routers/profile/index.ts`, add
`connectors: connectorsRouter,`.

- [x] **Step 2: The island**

Rewrite the page as `ConnectorsView.tsx` (query `profile.connectors.list`). Keep the card «Collega» (`ConnectPanel`
content: the tabs and the commands), now in a `SettingsCard`, or the notice when MCP is off. Then one
`SettingsCard` «Autorizzate» with one row for each connector: initial, name, host, scopes (`web.connectors.
scopeReadWrite` when it has both, else the scope names the page uses today), last use, calls, and «Revoca»
(`aria-label` `web.connectors.revokeRow`) with `ConfirmDialog`. The side panel and `?connector=` go (B11). After a
revoke: `invalidate.profile()` and a toast.

Delete `actions.ts`, and `RevokeConnector.tsx` if nothing reads it.

Run: `rtk proxy rg -n "revokeConnectorAction|CONNECTOR_PARAM" apps/web/app apps/web/src`
Expected: `CONNECTOR_PARAM` only in `connectorsView.ts` (3.6h removes it with `href` if it has no reader). Write it
in «Report».

- [x] **Step 3: Typecheck and commit**

```bash
git add "apps/web/app/(app)/profile/connectors" apps/web/src/server/trpc/routers/profile/connectors.ts
git commit -m "feat(web): Connettori on tRPC, in the redesign v2 look" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/connectors" apps/web/src/server/trpc/routers/profile
```

---

### Task 11: Dati and Obiettivi

**Files:**
- Modify: `apps/web/app/(app)/profile/data/page.tsx`
- Create: `apps/web/src/server/trpc/routers/profile/goals.ts`, `goals.test.ts`
- Modify: `apps/web/src/server/trpc/routers/profile/index.ts`
- Modify: `apps/web/app/(app)/profile/goals/**`
- Delete: `apps/web/app/(app)/profile/goals/actions.ts`

- [x] **Step 1: Dati**

In `data/page.tsx`, replace `readPage(searchParams)` with `readFrame(searchParams)`. The page reads only the
translator, the locale and the period from it (check: the download links need the current period range — `readFrame`
gives `today`, `def` and `period` through `pageState`). Draw two `SettingsCard`s:

1. «Esporta» (`io.exportSection`): the three download rows of today, each a `SettingsRow` with its link.
2. «Importa» (`io.importSection`): one row «Importa da CSV» (`transactions.importCsv`, value `web.data.csvImportHint`)
   with a link «Scegli un file» (`web.data.chooseFile`) to `/profile/import`. Plan 3.6e makes that page.

Keep the note `web.data.phoneNote` under the cards. Remove `SettingsSection`, `SettingsBox` and `SummaryRow` from
this page.

- [x] **Step 2: Write the failing test of the goals list**

```ts
// apps/web/src/server/trpc/routers/profile/goals.test.ts
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
import { saveGoal } from '../../../write/goals';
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

describe('profile.goals.list (redesign 3.6)', () => {
  it('lists the goals of the session user only', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    await seedOnboarded(harness.db, ada.userId);
    await seedOnboarded(harness.db, bob.userId);
    const result = await saveGoal(
      harness.db,
      ada.userId,
      {
        id: null,
        name: 'Giappone',
        icon: 'plane',
        colorIndex: 3,
        buffer: '1000',
        deadline: null,
        parentAccountId: 'acc-main',
        savedBuffer: '',
      },
      FIXTURE_NOW,
    );
    if (!result.ok) throw new Error('goal');
    const adaList = await (await callerFor(ada.bearer)).profile.goals.list();
    expect(adaList.open.map((goal) => goal.name)).toContain('Giappone');
    const bobList = await (await callerFor(bob.bearer)).profile.goals.list();
    expect(bobList.open.map((goal) => goal.name)).not.toContain('Giappone');
  });
});
```

- [x] **Step 3: Write the procedure**

Move the computation of `goals/page.tsx` (from `const items = goalViews(…)` to the `presets`) into the procedure.
It returns plain data and ready strings, because the island cannot import the root of `@saldo/i18n` (`goalOf`):

```ts
// apps/web/src/server/trpc/routers/profile/goals.ts
import { router, userProcedure } from '../../init';
import { financeScope } from '../../scope';

/**
 * Profilo → Obiettivi (§5.14, redesign 3.6, B13): the open goals with their ring, the closed ones with
 * «Ripristina». The goal forms live in Conti (3.5). Strings are made here: the island cannot import `goalOf`.
 */
export const goalsRouter = router({
  list: userProcedure.query(async ({ ctx }) => {
    const scope = await financeScope(ctx, undefined);
    // Move here, unchanged, the lines of `goals/page.tsx` that build `items`, `closed`, `canCreate`, `presets`
    // and the row texts (`goalOf(...)`), with `page.data` → `scope.data` and `page.t` → `scope.t`.
    // The return type: { open: OpenGoalRow[]; closed: ClosedGoalRow[]; canCreate: boolean; presets: PresetRow[] }.
    // `OpenGoalRow` has at least `id` and `name` (the test reads `name`).
  }),
});
```

Write the body from the moved lines, and give the return type the fields that the island draws: for
an open goal its id, name, icon, colour, progress for `TargetRing`, its tone, its money texts and its edit href
(`goalEditHref`); for a closed goal the fields of `closed` today; the presets with their hrefs (`goalPresetHref`).
The old redirects of `?new` and `?g` stay in `goals/page.tsx`, before the prefetch: they read `params` from
`readFrame`.

In `routers/profile/index.ts`, add `goals: goalsRouter,`.

- [x] **Step 4: The island**

Rewrite the page as `GoalsView.tsx` (query `profile.goals.list`). Keep today's look of the rows and the presets,
inside `SettingsCard` «Obiettivi» (`goals.title`, lead `goals.livesInAccounts`), with the link «Apri in Conti»
(`goals.openInAccounts`, to `/accounts`) as the card action. A closed goal row has «Ripristina»: it calls
`trpc.accounts.restoreGoal` and shows the toast with «Annulla», which calls `trpc.accounts.undoGoalRestore` with the
`undo` that the restore returned (3.5). After each write: `useFinanceInvalidation()` and `invalidate.profile()`.

Delete `actions.ts`, and `RestoreGoal.tsx` if nothing reads it.

Run: `rtk proxy rg -n "restoreGoalAction|refreshAfterWrite" "apps/web/app/(app)/profile/goals"`
Expected: no output.

- [x] **Step 5: Test, typecheck and commit**

Run: `rtk proxy pnpm --filter web test -- routers/profile` and `rtk proxy pnpm --filter web typecheck`
Expected: PASS; no errors.

```bash
git add "apps/web/app/(app)/profile/goals" apps/web/src/server/trpc/routers/profile/goals.ts apps/web/src/server/trpc/routers/profile/goals.test.ts
git commit -m "feat(web): Dati and Obiettivi in the redesign v2 look" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/data" "apps/web/app/(app)/profile/goals" apps/web/src/server/trpc/routers/profile
```

---

### Task 12: What stops being read

- [x] **Step 1: List the helpers**

Run each command and write the result in «Report». Do not delete these files: other pages read them until 3.6c,
3.6d and 3.6e, and 3.6h deletes them.

```bash
rtk proxy rg -ln "readPage\b" apps/web/app apps/web/src
rtk proxy rg -ln "PanelSwitch|sharedProps|actionApplied|refreshAfterWrite|SubnavLayout|SummaryRow|SettingsSection|FormFoot" apps/web/app apps/web/src
rtk proxy rg -ln "'use server'" apps/web/app
```

- [x] **Step 2: List the keys**

Write in «Report» the keys that the old pages read and the new ones do not. At least: `web.profile.groupAccount`,
`web.profile.groupOrganise`, `web.profile.groupConnections`, `web.profile.groupAdmin`, the role row of Account
(search `roleMember` and `roleRow` in the old `AccountSection.tsx` from git: `git show HEAD~10:…` is not needed —
use `git log -p --follow` on the deleted file), the panel titles of Preferenze. For each, check with
`rtk proxy rg -n "<key>" apps packages --glob '!**/locales/**'` that nothing reads it.

---

### Task 13: Playwright

**Files:**
- Modify: `apps/web/e2e/profile.spec.ts`, `apps/web/e2e/auth.spec.ts`, `apps/web/e2e/change-email.spec.ts`,
  `apps/web/e2e/shell.spec.ts`, and the `accounts-goals*` spec only where it opens `/profile/goals`

- [x] **Step 1: Read the specs**

Run: `rtk proxy rg -n "profile|Profil" apps/web/e2e/*.spec.ts | rtk proxy rg -v "^apps/web/e2e/(admin|budgets-categories-tags|recurrences|import)"`

Each test that opens a page of this plan changes. Keep each test's intent. Change only the selectors and the steps
of the new look: rows in cards instead of `SummaryRow`, editors in place instead of panels.

- [x] **Step 2: «Change the period»**

Rewrite the period test of `profile.spec.ts` (the test at about line 126). The new flow:

```ts
test('the period kind and the cycle day save as chosen and survive a reload', async ({ browser, t }) => {
  const member = await createMember(browser, t, { name: 'Prefs Periodo', email: 'prefs-period@e2e.test' });
  const { page } = member;
  await page.goto('/profile');
  // `/profile` opens on Preferenze (D16), with Preferenze current in the menu.
  await expect(page.getByRole('heading', { level: 1, name: t('settings.preferences') })).toBeVisible();
  await expect(page.getByRole('link', { name: t('settings.preferences') })).toHaveAttribute('aria-current', 'page');

  const kinds = page.getByRole('radiogroup', { name: t('period.title'), exact: true });
  const kind = (key: 'month' | 'cycle') =>
    kinds.getByRole('radio', { name: new RegExp(`^${t(`period.kind_${key}`)}`) });
  const later = page.getByRole('button', { name: t('accounts.dayIncrease') });
  const preview = page.getByText(t('profile.periodPreview')).locator('xpath=following-sibling::*[1]');

  await expect(kind('month')).toBeChecked();
  await expect(later).toHaveCount(0);
  const before = await preview.textContent();

  await kind('cycle').click();
  await expect(kind('cycle')).toBeChecked();
  // From day 1 to day 3: two steps, one save 500 ms after the last one.
  await later.click();
  await later.click();
  await expect(preview).not.toHaveText(before ?? '');
  const saved = page.waitForResponse((response) => response.url().includes('profile.preferences.save'));
  await saved;

  const day = page.getByRole('group', { name: t('period.cycleStartDay') }).locator('output');
  await expect(day).toHaveText('3');

  await page.reload();
  await expect(kind('cycle')).toBeChecked();
  await expect(day).toHaveText('3');

  await kind('month').click();
  await expect(kind('month')).toBeChecked();
  await expect(later).toHaveCount(0);
  await member.context.close();
});
```

`ChoiceTiles` draws a `radiogroup` named by its `label`. `DayStepper` draws a `group` named by `labelledBy`, with
the value in an `<output>`. The response URL of a batched tRPC call holds every procedure name:
`includes('profile.preferences.save')` works for a batch too. Start `waitForResponse` before the second click if the
save comes back too fast; the 500 ms delay makes that unlikely.

- [x] **Step 3: The other cases of this plan**

Cover each of these at least once, in the spec that already tests the page:

- Below 760 px (`page.setViewportSize({ width: 390, height: 844 })`): `/profile` shows the groups with hints and no
  page; a page shows «‹ Profilo» and no menu. Replace the test «below 760 px» (about line 352).
- At 834 px: the menu and the page are side by side (the menu's box is left of the page's box).
- A member sees no Admin group; an admin sees it with the instance name (`profile.groupAdmin`).
- Theme: choose «Scuro», `html` gets `data-theme="dark"`; choose «Sistema», the attribute goes.
- Language: choose English; the heading becomes `en('settings.preferences')`.
- Currency: «Cambia» opens the editor in place with «‹ Preferenze»; cancel keeps it; confirm saves it.
- Account: rename in place; the who card and the top bar show the new name. The address change flow of
  `change-email.spec.ts` with the new form.
- Passkey: rename in place. «Elimina» is disabled with one passkey.
- Dati: the card «Importa da CSV» links to `/profile/import`.
- `auth.spec.ts` (about line 181) and `shell.spec.ts`: change only the selectors of the Profile frame.

- [x] **Step 4: Run the specs of this plan**

Run: `rtk proxy pnpm --filter web e2e -- profile.spec.ts auth.spec.ts change-email.spec.ts shell.spec.ts`
Expected: every test passes. Read the list of results: a skipped test is not a pass.

- [x] **Step 5: Commit**

```bash
git commit -m "test(web): Profile frame and pages in Playwright" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/e2e
```

Use the exact file paths that you changed in the pathspec, not the folder, if another plan changes specs in the
same checkout at the same time.

---

### Task 14: Gates and screens

- [x] **Step 1: Lint, typecheck, tests**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.`

Run: `rtk proxy pnpm typecheck --force`
Expected: no `error TS`.

Run: `rtk proxy pnpm test --force`
Expected: every package passes. Write the `web` count in «Report».

- [ ] **Step 2: Look at the screens**

Start the web app (`docs/self-hosting.md` or the memory recipe of the repository). Open `/profile`,
`/profile/account`, `/profile/passkeys`, `/profile/connectors`, `/profile/data`, `/profile/goals` and
`/admin/accounts` (as an admin) at 1440, 1024, 834 and 390 px, in the light and the dark theme. Make sure that:

- the menu is 300, 260 and 232 px wide at 1440, 1024 and 834 px, and there is one column at 390 px;
- no text clips, and the console shows no error;
- the Organise and Admin pages that still use `PanelSwitch` open their panels (B6).

Write what you saw in «Report».

- [x] **Step 3: Tick the boxes, fill «Report», commit this plan**

```bash
git commit -m "docs(plans): tick redesign 3.6b" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-05-redesign-3-6b-profile-web-frame.md
```

## Report

- Commits (hash and subject): `b15c288a` feat(web): profile and admin tRPC routers; `8836df42` feat(web): the profile
  menu keeps two columns at 834 px; `abe713c5` feat(web): profile invalidation; `b67a5cce` feat(web):
  profile.menu; `2472a10c` feat(web): the profile frame and its kit; `60c96376` feat(web): profile and admin share
  the new frame; `5d61cc1d` feat(web): Preferenze on tRPC, in the redesign v2 look; `90e75ca5` feat(web): Account on
  tRPC, in the redesign v2 look; `e18d359f` feat(web): Passkey on tRPC, in the redesign v2 look; `586445bc`
  feat(web): Connettori on tRPC, in the redesign v2 look; `c8f14bb1` feat(web): Dati and Obiettivi in the redesign v2
  look; `96531102` test(web): Profile frame and pages in Playwright; `3df44b65` fix(web): no prefetch of the Profile
  pages that 3.6c and 3.6e make; `5c652df0` test(web): goals spec waits for networkidle again; this commit.
- Test counts (`web`), Playwright results of Task 13: `web` 624 passed, 3 skipped (126 files). Task 13: 49 of 49
  passed (`profile`, `auth`, `change-email`, `shell`, `accounts-goals`). Full suite: 114 passed, 1 skipped, 1 failed. The failure is `admin.spec.ts:576` (plan 3.6d): it
  opens the connector as a link with a side panel, and the new Connettori page has rows with «Revoca».
- Files that still read `readPage`: `profile/{categories,tags}/page.tsx`, `(auth)/oauth/consent/page.tsx`,
  `onboarding/page.tsx`, `src/server/page/{adminContext,context,frame}.ts`. Files that still read `PanelSwitch`,
  `sharedProps`, `actionApplied`, `refreshAfterWrite`, `SubnavLayout`, `SummaryRow`, `SettingsSection` or `FormFoot`:
  `admin/{accounts,instance,invites,mcp,settings}/**`, `profile/{budgets,categories,tags}/**`,
  `src/features/budgets/budgetRow.tsx`, `src/features/categories/{archiveView,formView}.ts`,
  `src/server/auth/admin.ts`, and the helpers themselves. `ProfileFrame.tsx` names `PanelSwitch` in a comment only.
- Server Actions left in `apps/web/app`: `admin/{accounts,invites,mcp,settings}/actions.ts`,
  `profile/{categories,tags}/actions.ts`, `(auth)/oauth/consent/actions.ts`, `onboarding/actions.ts`,
  `setup/actions.ts`. This plan removed the actions of Preferenze, Account, Passkey, Connettori and Obiettivi.
- Keys that stop being read (no reader in `apps` or `packages` outside the locales): `admin.role`,
  `profile.cycleDay`, `web.connectors.{factAuthorized,factCalls,factLastUsed,factReturnsTo,factScopes,panelNote}`,
  `web.passkeys.{addedLabel,notSynced,providerLabel,synced}`,
  `web.profile.{groupAccount,groupConnections,groupOrganise}`. Read only by `admin.spec.ts` (plan 3.6d):
  `web.profile.groupAdmin` and `web.connectors.revoke`. The menu reads `profile.group*` instead of
  `web.profile.group*`.
- Dead code that 3.6h can delete: `src/features/profile/profileRows.ts`, `CONNECTOR_PARAM` and `href` in
  `connectorsView.ts`, `app/(app)/profile/panelSlot.ts` (no reader), `SummaryRow` and `SettingsSection` after 3.6c and
  3.6d.
- The screens of Task 14 Step 2: not done in this session. Playwright checks 390 px (one column, «‹ Profilo») and
  834 px (menu left of the page). The widths of 1440 and 1024 px and the dark theme are not checked.
- Anything that differs from this plan, and why:
  - `common.change` does not exist. The rows use `common.edit` («Modifica»). The plan text is fixed.
  - `common.changesSaved` does not exist. The toasts use `transactions.changesSaved`. The plan text is fixed.
  - The CSS block of Task 6 used `--space-*` tokens, which do not exist. The module uses `px` for gaps and padding,
    and tokens for the rest. The plan now lists the classes and the rule, not the block.
  - `preferenceOptions.ts`, `AmountText` and `goalOf` import the root of `@saldo/i18n`, so a client island cannot
    use them. The Preferenze page sends the language and currency lists; `profile.goals.list` sends ready strings.
  - `editorOf` is in `preferences/preferencesEditor.ts`: the server page cannot call a function of a client module.
  - `SettingsCard` gained an optional `title`, `headingRef` and `SettingsCardBody`. The change adds props only.
  - Dati has an `h1` (`web.data.title`) and uses `profileCss.note`. `data.module.css` is deleted.
  - Obiettivi: the card action is «Apri in Conti», as the mockup. The old «Nuovo obiettivo» link goes; an empty page
    keeps the presets and «Crea un obiettivo». `accounts-goals.spec.ts` clicks «Crea un obiettivo» now.
  - The menu links to `/profile/recurrences` (plan 3.6c), and Dati links to `/profile/import` (plan 3.6e). Until
    those pages exist, the links answer 404. The prefetch of a 404 never settles, so `networkidle` never came on a
    Profile page, and four specs of other plans timed out. Both links have `prefetch={false}` (a new `prefetch`
    field of `ProfileMenuItem`). Plans 3.6c and 3.6e remove it.
  - The currency and time zone search tests retry the fill until the page reacts: a fill before hydration is lost.
  - The time zone test no longer counts RSC requests: the editor opens with `?edit=timeZone`, a navigation.
  - `admin.spec.ts` (plan 3.6d) revokes a connector through the old side panel (about line 642). The new Connettori
    page has no panel, so that test fails until 3.6d changes it.
