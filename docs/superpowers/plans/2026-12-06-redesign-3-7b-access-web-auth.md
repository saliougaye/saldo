# Redesign v2 — 3.7b Access: web sign in, «Ho perso la passkey» and register Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give `/login`, `/recover`, `/register` and the phone's browser page `/auth/mobile` the redesign v2 look
(«Modulo e anteprima», `docs/redesign.md` 3.7): the shared `AuthSplit` frame with the art column, sign in without
an email field, the new recovery copy, register in the order invite → name and email → passkey, `?invite=` checked
at once, `?next=` after a sign-in, and inline errors that take the focus.

**Architecture:** One stateless frame, `AuthSplit` (`apps/web/src/ui/auth/`), draws the bar with the instance name,
the form column with the «Indietro» row and the version line, and the right column. A server page draws it, or a
client island draws it when the «Indietro» row depends on the island's state. `AuthArt` fills the right column.
`useRegistration` holds the register flow once for `/register` and `/auth/mobile`, on the core step rules
(`registerSteps`, `registerStepForError`). `sessionGate` adds `?next=`, and the pages follow it only through core
`safeReturnPath`. Each client island reads one string group, `authMessages`.

**Tech Stack:** Next 16 App Router, React 19, Better Auth (passkey, magic link, invite plugin), CSS modules with
`@saldo/ui` tokens, Vitest, Playwright with the Chromium virtual authenticator.

**Branch:** `redesign/3-7-access` (already checked out). Do not push.

**Order:** Plan 3.7a (core, strings, spec) is done before this plan. Plan 3.7d (phone first run) runs at the same
time as this plan, in the same checkout. Plan 3.7c (web first run and `/setup`) starts after this plan and reuses
`AuthSplit`. Plan 3.7e (cleanup and docs) is last.

**Source of the screens:** the mockup `docs/design/redesign-v2/accesso.html`, sources in
`docs/design/redesign-v2/.src-accesso/` (`accesso.js`, `css.css`). The folder is gitignored: it can be missing on
your machine. Only the `split` variant counts (`accesso.js:5`). This plan carries every value that the code needs.

## Rules for this plan

- **Allowed paths.** Change only the paths in «File ownership» marked 3.7b, and this plan file. If a step needs
  another path, stop and report.
- **Commits.** Commit with a pathspec only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
  <noreply@anthropic.com>" -- <paths>`. For a new file, run `git add -- <path>` first. For a deleted file, run
  `git rm -- <path>`. Do not use `git add -A`, `git commit -a`, `git stash`, `git reset`, `git checkout`,
  `git restore`. Other agents work in the same checkout. If `index.lock` blocks a command, wait and try again. Do
  not push.
- **Strings.** Do not edit a locale file. Every string is in the catalogs after 3.7a. If a key is missing, stop and
  report.
- **Core.** Do not edit `packages/core`. Every core export of this plan exists after 3.7a.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **One test file.** `pnpm --filter web test -- <name>` runs the whole suite. To run one file, use
  `pnpm --filter web exec vitest run <path>`.
- **Playwright.** `pnpm --filter web e2e -- <spec>` runs the whole suite. Pass the spec without `--`:
  `pnpm --filter web e2e auth.spec.ts`. If Chromium is missing, run `pnpm --filter web e2e:install` once.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run the gates unfiltered with
  `rtk proxy`. If you do not have `rtk`, drop the prefix.
- **Format.** After you write a file, run `rtk proxy pnpm exec biome check --write <the files of the task>`. It
  sorts the imports and wraps the lines. Then read the remaining output: a `lint/…` line is an error to fix.

## File ownership (3.7b, and what 3.7c and 3.7d may touch)

| Plan | Owns |
| --- | --- |
| 3.7b | Create: `apps/web/src/ui/auth/{AuthSplit.tsx,AuthSplit.module.css,AuthArt.tsx,AuthKit.tsx,authUi.module.css,RegisterScreen.tsx}`; `apps/web/src/i18n/authMessages.ts`; `apps/web/src/features/auth/{returnPath.ts,returnPath.test.ts,useRegistration.ts}`. Modify: `apps/web/src/features/auth/authErrors.ts`; `apps/web/src/server/http/{sessionGate.ts,sessionGate.test.ts}`; `apps/web/app/(auth)/auth.module.css` (append one rule only); `apps/web/app/(auth)/login/{page.tsx,LoginForm.tsx}`; `apps/web/app/(auth)/recover/{page.tsx,RecoverForm.tsx}` (not `confirm/`); `apps/web/app/(auth)/register/{page.tsx,RegisterFlow.tsx}`; `apps/web/app/auth/mobile/{page.tsx,MobileAuth.tsx}`; `apps/web/e2e/auth.spec.ts`; `apps/web/e2e/support/{auth.ts,members.ts}`; `apps/web/e2e/admin.spec.ts` (only the three blocks of Tasks 4 and 6). Delete: `apps/web/src/features/auth/registerSteps.ts`. |
| 3.7b reads, never edits | `apps/web/proxy.ts` (a test reads its `config.matcher`); `apps/web/src/ui/{Brand,Button,TextField,Alert,Icon}.tsx`; `packages/core/**`; `packages/i18n/**` |
| 3.7c (after 3.7b) | `apps/web/app/setup/**`, `apps/web/app/onboarding/**`, `apps/web/e2e/{01-setup.spec.ts,support/onboarding.ts}`, its own new files. It may add the `setup` group to `apps/web/src/i18n/authMessages.ts` and add parts to `apps/web/src/ui/auth/**` without changing the props of this plan. |
| 3.7d (in parallel) | `apps/mobile/**` only. No path of 3.7b. |
| 3.7e | Deletes the keys, the CSS classes and the asset that «Keys and files that stop being read» lists. |

Files that 3.7b does not touch and that keep their old column: `apps/web/app/(auth)/layout.tsx`,
`apps/web/app/(auth)/{email-verified,email-change,oauth}/**`, `apps/web/app/(auth)/recover/confirm/**`,
`apps/web/src/ui/Steps.tsx` (setup and onboarding read it until 3.7c).

## Decisions

Decided by the user (do not ask again):

- 2026-12-06: web CSV import and web recurrence editing are in scope; web `/profile` opens on Preferenze.
- 2026-12-06: «Annulla» window is 60 s (`UNDO_WINDOW_MS`); archived accounts are out of net worth; account
  «Entrate»/«Uscite» exclude transfers.

The planner took these decisions on 2026-12-06. **The user has not confirmed them yet.** If the user changes one,
the plans change with it. Q and C numbers refer to the 3.7 gap analysis. This plan implements E1–E6, E16 and E18,
and the helper part of E19.

- **E1 Register order = design (C1).** Invite code → name and email → passkey, on `/register` and on the phone's
  browser page `/auth/mobile`. The invite check stays on the server, before the email check. So «email already used»
  shows only behind a valid code and the existing rate limit. No early email check through tRPC.
- **E2 `/register?invite=CODE` (Q11).** Fill step 1 and check the code at once. A good code opens step 2. A bad code
  shows the refusal on step 1.
- **E3 Login (Q1, Q2, C2, C3, C14, Q10).** No email field, no Rocky. The button opens the passkey prompt. The version
  and the host stay as one small line under the form column. No welcome toast.
- **E4 Recovery copy (Q9, C9).** Keep 15 minutes and «verified address only». One answer for every address. Take
  the titles, the layout and the `{{email}}` of the design.
- **E5 Return path (Q12).** `sessionGate` adds `?next=` for app paths only. `/login` and `/register` follow it after
  the core check `safeReturnPath`. Default `/home`. Guard tests for open redirect.
- **E6 Split layout (C16, Q16).** One shared `AuthSplit` for login, recover, register, setup and first run. 1280 and
  1024 px: two columns. Below 900 px: one column; the art column hides; the first-run preview becomes a small card
  above the form or hides. 390 px: the phone frame.
- **E16 Phone sign in and register (C15).** They stay on the browser page `/auth/mobile`, restyled with the same
  frame and the E1 order. No native Expo sign-in screens.
- **E18 Error states.** Wrong invite code, email already used, passkey window closed: each one an inline message on
  its step, the focus on the message, and a Playwright case each (the virtual authenticator for the closed window).
- **E19 Test helpers.** Change `createMember` and the other helpers that the new register order breaks, in the
  commit that changes the screen. Run the full suite.

Lessons from the 3.3–3.6 reviews that apply here:

- Unauthenticated endpoints keep their rate limit and get guard tests. This plan adds no endpoint: the invite
  check, the ceremony and the magic link stay on Better Auth (`/api/auth/*`).
- URL parameters are lenient: a bad `next` or `invite` is ignored or refused on its step, never a failed page.
- Focus goes to the step heading on each step. An error message gets the focus.
- No rule in an app: the step order, the error owner and the safe `next` path come from `@saldo/core`.
- A client island gets only the string group that it reads (`authMessages`), or the page shows raw keys.
- List the i18n keys that stop being read. Only 3.7e deletes them.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **B1 One frame, two callers.** `AuthSplit` has no state. A server page draws it (`/login`, `/recover`), or a
  client island draws it when the «Indietro» row depends on the island (`/register`, `/auth/mobile`, and in 3.7c
  `/setup` and the first run). The frame draws the bar with `Brand` and the instance name (a person with an invite
  sees whose server it is), the version line under the form column (`AuthFooter`, E3), and the right column.
- **B2 Widths.** At 1280 px and wider: two equal columns. From 900 to 1279 px: two columns, 3 : 2 (the right column
  is narrower). Below 900 px: one column. The right column hides (`asideNarrow="hide"`, the default) or goes above
  the form (`asideNarrow="above"`, for the 3.7c preview). The `@media` rules write 1279 and 899.
- **B3 The layouts stay.** The `(auth)` layout and the layouts of `/setup` and `/onboarding` keep
  `<main className={styles.page}>`. One rule in `auth.module.css`, `.page:has([data-auth-split])`, stops the centred
  column on a page that draws the frame. The other auth pages and the error page of `/auth/mobile` keep their
  column (risk 12 of the gap analysis).
- **B4 The inline error.** `InlineError` is a block with `role="alert"` and `tabIndex={-1}`, in the accent colour, as
  the other inline errors of the app. The closed-window error is the one sentence of the mockup
  (`web.auth.cancelledBody`, no title). The other errors keep their title and body: the mockup does not draw them.
  On the code and the who steps, the error is under the fields, above the button. On sign in and on the passkey
  step, it is under the button, as in the mockup.
- **B5 No conditional UI.** Without the email field there is nothing for the passkey autofill to attach to. The
  page runs one ceremony, on the button. The e2e tests that waited for the autofill now press the button.
- **B6 `?next=`.** `sessionGate` builds `next` from the path and the query of the gated request, for every path that
  `safeReturnPath` accepts (`/home` too). `/login` and `/register` read it with `returnPathParam`. The links between
  the two pages carry it (`withReturnPath`). A new account goes to `next` too; the frame then sends it on to
  `/onboarding`, because it has no settings. The tRPC `UNAUTHORIZED` handler keeps plain `/login`: it is not in
  this scope.
- **B7 One register flow.** `useRegistration` (state, checks, ceremony, focus) and `RegisterScreen` (the three
  screens) serve `/register` and `/auth/mobile`. Today the two pages hold two copies that differ only in the last
  step. The web file `src/features/auth/registerSteps.ts` goes: core has the rule (3.7a A9).
- **B8 The phone's sign-in screen.** It keeps its own title and body (`web.auth.mobileSignIn*`). «Crea account»
  becomes the line «Non hai un account? Registrati», as on `/login`, and switches to register in place. The
  recovery hint stays a line of text: the mailed link opens in another browser.
- **B9 Closed registration.** When the server takes no new account, `/login` shows the quiet notice
  `web.auth.closedTitle` / `closedBody` in place of «Non hai un account? Registrati». The mockup draws an open
  server.
- **B10 The sent state of recovery.** It replaces the form with its own heading «Controlla la posta», which takes
  the focus. The body names the typed address, trimmed. The expired-link and recovery-off messages stay `Alert`s:
  they are not E18 errors.
- **B11 The step dots.** One image for a screen reader, named «Passo n di N» (`onboarding.step`). The visible
  «Passo n di N» line of today goes: the mockup has the dots only.
- **B12 The account line.** «Account per {name} · {email}» has no icon: the icon set has no person icon (the
  mockup's `user2`).
- **B13 The closed window in e2e.** `authenticator.setUserVerified(false)` makes Chromium reject `create` and `get`
  with `NotAllowedError`. The planner checked both in a scratch page on 2026-12-06. Better Auth hands the error on
  as `ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY`, which `describeAuthError` reads as «closed». The login test no longer
  patches `navigator.credentials.get`.
- **B14 `authMessages`** carries `common.retry` besides the 3.7a list: `/auth/mobile` shows «Riprova» when the
  handoff token fails.
- **B15 Clean-up later.** The CSS classes and the `/rocky/idle.png` asset that stop being read are listed for 3.7e,
  not deleted here.
- **B16 The art mark.** The right column shows the brand mark (`/brand/rocky-mark.png`) at 40 px, as the bar does.
  This is the app icon, not Rocky the mascot (D26 as 3.7a amends it).
- **B17 `?invite=` on a server without invites.** It is ignored: the server has no code step. A prefilled code is
  made upper case, as a typed code is.

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/features/auth/returnPath.ts` (+ test) | Create: `returnPathParam`, `withReturnPath`. |
| `apps/web/src/server/http/sessionGate.ts` (+ test) | Modify: `?next=`; the test also keeps `proxy.ts` equal to `RETURN_PATH_PREFIXES`. |
| `apps/web/src/i18n/authMessages.ts` | Create: the string group of the auth islands. |
| `apps/web/src/features/auth/authErrors.ts` | Modify: export `CANCELLED_MESSAGE`. |
| `apps/web/src/ui/auth/AuthSplit.tsx`, `AuthSplit.module.css` | Create: the frame. |
| `apps/web/src/ui/auth/AuthArt.tsx` | Create: the right column of sign in, recover, register and setup. |
| `apps/web/src/ui/auth/AuthKit.tsx`, `authUi.module.css` | Create: dots, «Indietro», the passkey box, the inline error, the account line, and the classes of the auth pages. |
| `apps/web/app/(auth)/auth.module.css` | Modify: append `.page:has([data-auth-split])`. |
| `apps/web/app/(auth)/login/page.tsx`, `LoginForm.tsx` | Modify: the frame, no email field, `next`. |
| `apps/web/app/(auth)/recover/page.tsx`, `RecoverForm.tsx` | Modify: the frame, the new copy, the sent heading. |
| `apps/web/src/features/auth/useRegistration.ts` | Create: the register flow. |
| `apps/web/src/ui/auth/RegisterScreen.tsx` | Create: the three register screens. |
| `apps/web/app/(auth)/register/page.tsx`, `RegisterFlow.tsx` | Modify: invite first, `?invite=` checked at once, `next`. |
| `apps/web/app/auth/mobile/page.tsx`, `MobileAuth.tsx` | Modify: the frame, invite first. |
| `apps/web/src/features/auth/registerSteps.ts` | Delete. |
| `apps/web/e2e/auth.spec.ts`, `e2e/support/auth.ts`, `e2e/support/members.ts`, `e2e/admin.spec.ts` | Modify: the new order, the button instead of the autofill, the new cases. |

---

### Task 1: The return path in the web app

**Files:**
- Create: `apps/web/src/features/auth/returnPath.ts`
- Test: `apps/web/src/features/auth/returnPath.test.ts`
- Modify: `apps/web/src/server/http/sessionGate.ts:1-13`
- Test: `apps/web/src/server/http/sessionGate.test.ts:1-31`

- [x] **Step 1: Make sure 3.7a is in**

Run: `git grep -nE "export (function safeReturnPath|const RETURN_PATH_PREFIXES|function registerStepForError|function registerStepPosition)" -- packages/core/src`
Expected: four lines, in `packages/core/src/returnPath.ts` and `packages/core/src/registerSteps.ts`.

Run: `git grep -n "passkeyWaitingTitle\|recoverSentBody\|namePlaceholder" -- packages/i18n/src/locales/it.ts`
Expected: three lines.

If a line is missing, stop and report: 3.7a is not done.

- [x] **Step 2: Write the failing test of `returnPath.ts`**

Create `apps/web/src/features/auth/returnPath.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { returnPathParam, withReturnPath } from './returnPath';

describe('returnPathParam (SECURITY GUARD: open redirect after a sign-in, E5)', () => {
  it('keeps the path of an app page, with its query', () => {
    expect(returnPathParam('/transactions?account=a1')).toBe('/transactions?account=a1');
  });

  it('takes the first value of a repeated parameter', () => {
    expect(returnPathParam(['/stats', '/home'])).toBe('/stats');
  });

  it.each<[string, string | string[] | undefined]>([
    ['nothing', undefined],
    ['an absolute URL', 'https://evil.example/home'],
    ['a protocol-relative URL', '//evil.example/home'],
    ['a backslash after the slash', '/\\evil.example'],
    ['the sign-in page', '/login'],
    ['a foreign first value', ['https://evil.example', '/home']],
  ])('refuses %s, so the page goes to /home', (_label, value) => {
    expect(returnPathParam(value)).toBeNull();
  });
});

describe('withReturnPath', () => {
  it('is the bare path when there is no return path', () => {
    expect(withReturnPath('/register', null)).toBe('/register');
  });

  it('carries the return path, encoded', () => {
    expect(withReturnPath('/register', '/stats?p=2026-11-01')).toBe(
      '/register?next=%2Fstats%3Fp%3D2026-11-01',
    );
  });

  it('drops a return path that is not safe', () => {
    expect(withReturnPath('/login', '//evil.example')).toBe('/login');
  });
});
```

- [x] **Step 3: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter web exec vitest run src/features/auth/returnPath.test.ts`
Expected: FAIL. Vitest cannot load `./returnPath`.

- [x] **Step 4: Write `returnPath.ts`**

Create `apps/web/src/features/auth/returnPath.ts`:

```ts
import { safeReturnPath } from '@saldo/core';

/**
 * `?next=` of `/login` and `/register` (redesign 3.7, E5, B6): the first value, when `safeReturnPath` accepts it.
 * Next gives an array for a repeated parameter. Anything else is ignored, never an error: null means `/home`.
 */
export function returnPathParam(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  return safeReturnPath(first);
}

/** A link between `/login` and `/register` that keeps the return path. It checks the path again. */
export function withReturnPath(path: '/login' | '/register', next: string | null): string {
  const safe = safeReturnPath(next);
  return safe === null ? path : `${path}?${new URLSearchParams({ next: safe }).toString()}`;
}
```

- [x] **Step 5: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter web exec vitest run src/features/auth/returnPath.test.ts`
Expected: PASS, `Tests  11 passed`.

- [x] **Step 6: Write the failing tests of `sessionGate`**

Replace the whole `apps/web/src/server/http/sessionGate.test.ts` with:

```ts
import { RETURN_PATH_PREFIXES } from '@saldo/core';
import { describe, expect, it } from 'vitest';
import { config } from '../../../proxy';
import { sessionGate } from './sessionGate';

const PUBLIC_URL = 'http://localhost:3000';

describe('sessionGate', () => {
  it('sends a visitor without a session cookie to /login, with the page as the return path', () => {
    const response = sessionGate(new Request(`${PUBLIC_URL}/home?p=2026-10-27`), PUBLIC_URL);
    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe(
      `${PUBLIC_URL}/login?next=%2Fhome%3Fp%3D2026-10-27`,
    );
  });

  it('builds the redirect on PUBLIC_URL, not on the host of the request', () => {
    const response = sessionGate(new Request('http://10.0.0.7:3000/stats'), PUBLIC_URL);
    expect(response?.headers.get('location')).toBe(`${PUBLIC_URL}/login?next=%2Fstats`);
  });

  it('SECURITY GUARD: puts no return path that could leave the site', () => {
    for (const raw of [`${PUBLIC_URL}//evil.example/home`, `${PUBLIC_URL}/home//evil.example`]) {
      const response = sessionGate(new Request(raw), PUBLIC_URL);
      expect(response?.headers.get('location')).toBe(`${PUBLIC_URL}/login`);
    }
  });

  it('lets a request with a session cookie through', () => {
    const request = new Request(`${PUBLIC_URL}/home`, {
      headers: { cookie: 'better-auth.session_token=abc.def' },
    });
    expect(sessionGate(request, PUBLIC_URL)).toBeNull();
  });

  it('lets the secure cookie of an HTTPS deployment through', () => {
    const request = new Request('https://saldo.example/home', {
      headers: { cookie: '__Secure-better-auth.session_token=abc.def' },
    });
    expect(sessionGate(request, 'https://saldo.example')).toBeNull();
  });
});

describe('the proxy matcher', () => {
  // Next reads `config.matcher` at build time, so it must stay a literal list. This test keeps it equal to the
  // pages that a sign-in may return to (E5, 3.7a A8).
  it('guards exactly the pages of RETURN_PATH_PREFIXES', () => {
    expect(config.matcher).toEqual(RETURN_PATH_PREFIXES.map((prefix) => `${prefix}/:path*`));
  });
});
```

- [x] **Step 7: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/http/sessionGate.test.ts`
Expected: FAIL in the first two tests: the location is `http://localhost:3000/login`, without `?next=`. The
matcher test and the cookie tests pass.

- [x] **Step 8: Write `sessionGate.ts`**

Replace the whole `apps/web/src/server/http/sessionGate.ts` with:

```ts
import { safeReturnPath } from '@saldo/core';
import { getSessionCookie } from 'better-auth/cookies';

/**
 * Spec §06: a fast first filter for the app pages. It only looks for the session cookie, so a
 * forged, expired or revoked cookie passes. The real check is `authenticate()`, in the tRPC context
 * and in `requireWebUser`. Never use this to decide access to data.
 *
 * The redirect is built on `PUBLIC_URL`: behind a reverse proxy the request's own host is internal.
 * Redesign 3.7 (E5, B6): it carries the page as `?next=`, only when `safeReturnPath` accepts it.
 */
export function sessionGate(request: Request, publicUrl: string): Response | null {
  if (getSessionCookie(request) !== null) return null;
  const asked = new URL(request.url);
  const login = new URL('/login', publicUrl);
  const next = safeReturnPath(`${asked.pathname}${asked.search}`);
  if (next !== null) login.searchParams.set('next', next);
  return Response.redirect(login, 307);
}
```

- [x] **Step 9: Run the tests to make sure they pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/http/sessionGate.test.ts src/features/auth/returnPath.test.ts`
Expected: PASS, `Tests  17 passed`.

- [x] **Step 10: Format and commit**

Run: `rtk proxy pnpm exec biome check --write apps/web/src/features/auth/returnPath.ts apps/web/src/features/auth/returnPath.test.ts apps/web/src/server/http/sessionGate.ts apps/web/src/server/http/sessionGate.test.ts`
Expected: no `lint/…` line.

```bash
git add -- apps/web/src/features/auth/returnPath.ts apps/web/src/features/auth/returnPath.test.ts
git commit -m "feat(web): the return path after a sign-in" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/features/auth/returnPath.ts apps/web/src/features/auth/returnPath.test.ts apps/web/src/server/http/sessionGate.ts apps/web/src/server/http/sessionGate.test.ts
```

---

### Task 2: The string group and the closed-window message

**Files:**
- Create: `apps/web/src/i18n/authMessages.ts`
- Modify: `apps/web/src/features/auth/authErrors.ts:45-60`

- [x] **Step 1: Write `authMessages.ts`**

Create `apps/web/src/i18n/authMessages.ts`:

```ts
import type { Messages } from '@saldo/i18n';

/**
 * What the auth islands read (redesign 3.7, 3.7a A11): `/login`, `/recover`, `/register` and `/auth/mobile`. The
 * whole `web.auth`, because the four pages share it. `common.retry` is the «Riprova» of a failed handoff on
 * `/auth/mobile` (B14). Plan 3.7c adds `setup` for `/setup`.
 */
export interface AuthMessages {
  web: { auth: Messages['web']['auth'] };
  sync: Pick<Messages['sync'], 'signIn' | 'cancelled'>;
  onboarding: Pick<Messages['onboarding'], 'step'>;
  common: Pick<Messages['common'], 'back' | 'continue' | 'loading' | 'retry'>;
}

export function authMessages(catalog: Messages): AuthMessages {
  return {
    web: { auth: catalog.web.auth },
    sync: { signIn: catalog.sync.signIn, cancelled: catalog.sync.cancelled },
    onboarding: { step: catalog.onboarding.step },
    common: {
      back: catalog.common.back,
      continue: catalog.common.continue,
      loading: catalog.common.loading,
      retry: catalog.common.retry,
    },
  };
}
```

- [x] **Step 2: Export the closed-window message**

In `apps/web/src/features/auth/authErrors.ts`, replace lines 45–60 (the comment of `describeAuthError` and the
function) with:

```ts
/**
 * A closed passkey prompt. The inline line of redesign 3.7 shows only its body, the one sentence of the mockup
 * (B4); the title stays for the phone's own copy.
 */
export const CANCELLED_MESSAGE: AuthMessage = {
  titleKey: 'sync.cancelled',
  bodyKey: 'web.auth.cancelledBody',
};

/**
 * The two i18n keys an error becomes. Deliberately not the server's `message`: it is English, written
 * for a log, and the page has seven languages. An unrecognised code is one sentence and the hint that
 * covers the commonest real cause — a browser with no passkey on it.
 */
export function describeAuthError(code: string | undefined): AuthMessage {
  if (code !== undefined && CANCELLED.has(code)) return CANCELLED_MESSAGE;
  return (
    (code === undefined ? undefined : BY_CODE[code]) ?? {
      titleKey: 'web.auth.genericError',
      bodyKey: 'web.auth.crossDeviceHint',
    }
  );
}
```

- [x] **Step 3: Typecheck, format and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm exec biome check --write apps/web/src/i18n/authMessages.ts apps/web/src/features/auth/authErrors.ts`
Expected: no `lint/…` line.

```bash
git add -- apps/web/src/i18n/authMessages.ts
git commit -m "feat(web): the string group of the auth pages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/i18n/authMessages.ts apps/web/src/features/auth/authErrors.ts
```

---

### Task 3: The frame and the kit

**Files:**
- Create: `apps/web/src/ui/auth/AuthSplit.tsx`, `apps/web/src/ui/auth/AuthSplit.module.css`
- Create: `apps/web/src/ui/auth/AuthArt.tsx`
- Create: `apps/web/src/ui/auth/AuthKit.tsx`, `apps/web/src/ui/auth/authUi.module.css`
- Modify: `apps/web/app/(auth)/auth.module.css` (append after line 140)

No unit test: these are components with no rule (AGENTS.md «Tests»). The Playwright cases of Tasks 4–7 cover them.

- [x] **Step 1: Write the frame**

Create `apps/web/src/ui/auth/AuthSplit.tsx`:

```tsx
import type { ReactNode } from 'react';
import type { InstanceInfo } from '../../server/instance';
import { AuthFooter, Brand } from '../Brand';
import styles from './AuthSplit.module.css';

/** Below 900 px: `hide` drops the right column; `above` puts it above the form (the first-run preview, 3.7c). */
export type AsideNarrow = 'hide' | 'above';

export interface AuthSplitProps {
  /** The bar shows its name (whose server this is); the line under the form shows the version and the host. */
  instance: InstanceInfo;
  /** The «Indietro» row: a `BackButton`, or nothing. The row keeps its height when it is empty. */
  back?: ReactNode;
  /** The right column: `AuthArt` on sign in, recover, register and setup; the Home preview on the first run. */
  aside: ReactNode;
  asideNarrow?: AsideNarrow;
  /** The question: its dots, heading, fields and buttons. */
  children: ReactNode;
}

/**
 * «Modulo e anteprima» (redesign 3.7, E6, B1–B3): the frame of `/login`, `/recover`, `/register`, `/auth/mobile`,
 * `/setup` and the first run. It has no state, so a server page or a client island can draw it. The `(auth)`
 * layout and the layouts of `/setup` and `/onboarding` stop centring their column when a page draws it
 * (`app/(auth)/auth.module.css`, `[data-auth-split]`).
 */
export function AuthSplit({ instance, back, aside, asideNarrow = 'hide', children }: AuthSplitProps) {
  return (
    <div className={styles.split} data-auth-split="" data-aside-narrow={asideNarrow}>
      <div className={styles.bar}>
        <Brand instanceName={instance.name} />
      </div>
      <div className={styles.formColumn}>
        <div className={styles.back}>{back}</div>
        <div className={styles.question}>{children}</div>
        <div className={styles.foot}>
          <AuthFooter version={instance.version} host={instance.host} />
        </div>
      </div>
      <aside className={styles.aside}>{aside}</aside>
    </div>
  );
}
```

Create `apps/web/src/ui/auth/AuthSplit.module.css`:

```css
/*
 * Redesign 3.7 (E6, B2): the frame of the auth pages (mockup `.xsplit`). The bar spans both columns. At 1280 px
 * and wider: two equal columns. From 900 to 1279 px: the right column is narrower. Below 900 px: one column, and
 * the right column hides or goes above the form (`data-aside-narrow`). A media query cannot read a custom
 * property, so 1279 and 899 are written here.
 */
.split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-rows: var(--layout-topbar-height) 1fr;
  grid-template-areas:
    "bar bar"
    "form aside";
  min-height: 100dvh;
}

.bar {
  grid-area: bar;
  display: flex;
  align-items: center;
  padding: 0 32px;
}

.formColumn {
  grid-area: form;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0 64px 32px;
}

/* The «Indietro» row (mockup `.xtop`): 36 px, empty or not, so the question does not jump. */
.back {
  min-height: 36px;
  display: flex;
  align-items: center;
}

.question {
  width: 100%;
  max-width: 440px;
  margin: 28px auto 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.foot {
  margin-top: auto;
  padding-top: 40px;
}

.aside {
  grid-area: aside;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  background: var(--color-raised);
}

@media (max-width: 1279px) {
  .split {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  }

  .formColumn {
    padding: 0 48px 32px;
  }
}

/* The phone frame (mockup `.xph`): one column, 20 px at the sides. */
@media (max-width: 899px) {
  .split {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: var(--layout-topbar-height) 1fr;
    grid-template-areas:
      "bar"
      "form";
  }

  .bar {
    padding: 0 20px;
  }

  .formColumn {
    padding: 0 20px 32px;
  }

  .question {
    margin-top: 8px;
  }

  .split[data-aside-narrow="hide"] .aside {
    display: none;
  }

  .split[data-aside-narrow="above"] {
    grid-template-rows: var(--layout-topbar-height) auto 1fr;
    grid-template-areas:
      "bar"
      "aside"
      "form";
  }

  .split[data-aside-narrow="above"] .aside {
    padding: 8px 20px 0;
    background: none;
  }
}
```

- [x] **Step 2: Write the art column**

Create `apps/web/src/ui/auth/AuthArt.tsx`:

```tsx
import type { Translate } from '@saldo/i18n/translate';
import { Icon } from '../Icon';
import kit from './authUi.module.css';

/**
 * The right column of sign in, recover, register and setup (mockup `.xart`): what Saldo offers. The mark is the
 * app icon, as in the bar (B16). A server page passes its `t`; a client island passes `makeTranslator(authMessages)`.
 */
export function AuthArt({ t }: { t: Translate }) {
  return (
    <div className={kit.art}>
      <span className={kit.artMark} aria-hidden="true" />
      <p className={kit.artName}>Saldo</p>
      <p className={kit.artBody}>{t('web.auth.artBody')}</p>
      <ul className={kit.artList}>
        <li>
          <Icon name="key" size={15} />
          {t('web.auth.artPasskey')}
        </li>
        <li>
          <Icon name="phone" size={15} />
          {t('web.auth.artSync')}
        </li>
        <li>
          <Icon name="shield" size={15} />
          {t('web.auth.artOwnServer')}
        </li>
      </ul>
    </div>
  );
}
```

- [x] **Step 3: Write the kit**

Create `apps/web/src/ui/auth/AuthKit.tsx`:

```tsx
import type { StepPosition } from '@saldo/core';
import type { Translate } from '@saldo/i18n/translate';
import type { Ref } from 'react';
import { type AuthMessage, CANCELLED_MESSAGE } from '../../features/auth/authErrors';
import { Icon } from '../Icon';
import kit from './authUi.module.css';

function dotClass(step: number, current: number): string | undefined {
  if (step < current) return `${kit.dot} ${kit.dotDone}`;
  if (step === current) return `${kit.dot} ${kit.dotOn}`;
  return kit.dot;
}

/**
 * The dots of a step flow (mockup `.xdots`): done, current, still to come. One image for a screen reader, named
 * «Passo n di N» (B11). `position` comes from core (`registerStepPosition`, `firstRunStepPosition`).
 */
export function StepDots({ position, label }: { position: StepPosition; label: string }) {
  return (
    <div className={kit.dots} role="img" aria-label={label}>
      {Array.from({ length: position.total }, (_, index) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: positional by nature
          key={`dot-${index}`}
          className={dotClass(index + 1, position.current)}
        />
      ))}
    </div>
  );
}

/** «Indietro» in the row above the question (mockup `.xback`). */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={kit.back} onClick={onClick}>
      <Icon name="chevL" size={16} />
      {label}
    </button>
  );
}

/** «Torna ad Accedi» under a form (mockup `.lnk.xl`). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <a className={kit.backLink} href={href}>
      <Icon name="chevL" size={14} />
      {label}
    </a>
  );
}

/** What the passkey button becomes while the browser prompt is open (mockup `.xpk`). */
export function PasskeyWait({ title, body }: { title: string; body: string }) {
  return (
    <div className={kit.wait} role="status">
      <Icon name="key" size={22} className={kit.waitIcon} />
      <b>{title}</b>
      <span>{body}</span>
    </div>
  );
}

/**
 * An error on its step (E18, B4, mockup `.xerr`). `tabIndex={-1}`: the page moves the focus here when it shows, and
 * `role="alert"` reads it out.
 */
export function InlineError({
  title,
  body,
  ref,
}: {
  title?: string;
  body: string;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className={kit.error} role="alert" tabIndex={-1}>
      {title === undefined ? null : <b>{title}</b>}
      <span>{body}</span>
    </div>
  );
}

/** An `AuthMessage` of `describeAuthError` as an inline error. A closed prompt is one sentence (B4). */
export function AuthErrorLine({
  message,
  t,
  ref,
}: {
  message: AuthMessage;
  t: Translate;
  ref?: Ref<HTMLDivElement>;
}) {
  const closed = message.titleKey === CANCELLED_MESSAGE.titleKey;
  return (
    <InlineError ref={ref} title={closed ? undefined : t(message.titleKey)} body={t(message.bodyKey)} />
  );
}

/** «Account per {name} · {email}» on the passkey step (mockup `.xacc`; no icon, B12). */
export function AccountLine({ text }: { text: string }) {
  return <p className={kit.account}>{text}</p>;
}
```

Create `apps/web/src/ui/auth/authUi.module.css`:

```css
/*
 * Redesign 3.7 (accesso.html): the parts of the auth pages, for 3.7b and 3.7c. Colours, radii and font sizes come
 * from the `@saldo/ui` tokens. The values in px are gaps and paddings of the mockup.
 */

.title {
  font-size: var(--font-size-title);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tighter);
}

.lede {
  margin: -4px 0 4px;
  font-size: var(--font-size-control);
  line-height: 1.55;
  color: var(--color-text-muted);
  text-wrap: pretty;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.fields {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hint {
  font-size: var(--font-size-figure-note);
  line-height: 1.5;
  color: var(--color-text-faint);
  text-wrap: pretty;
}

.centred {
  text-align: center;
}

.or {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--font-size-choice-note);
  color: var(--color-text-faint);
}

.or::before,
.or::after {
  content: "";
  flex: 1;
  height: 1px;
  background: var(--color-border);
}

.links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: var(--font-size-choice);
  color: var(--color-text-muted);
}

/* A link in a sentence: an `<a>` or a `<button>`. */
.link {
  color: var(--color-text);
  text-decoration: underline;
  text-decoration-color: var(--color-border-strong);
  text-underline-offset: 3px;
}

.strong {
  font-weight: var(--font-weight-medium);
}

.switchLine {
  margin-top: 6px;
  text-align: center;
  font-size: var(--font-size-choice);
  color: var(--color-text-muted);
}

.back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 30px;
  padding: 0 8px 0 4px;
  border-radius: var(--radius-icon-box);
  font-size: var(--font-size-choice);
  color: var(--color-text-muted);
}

@media (hover: hover) and (pointer: fine) {
  .back:hover {
    color: var(--color-text);
    background: var(--color-raised);
  }
}

.backLink {
  align-self: center;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: var(--font-size-choice);
  color: var(--color-text-muted);
}

.dots {
  display: flex;
  gap: 6px;
  margin-bottom: 2px;
}

.dot {
  width: 22px;
  height: 4px;
  border-radius: var(--radius-chart-mark);
  background: var(--color-track);
}

.dotDone {
  background: var(--color-text-muted);
}

.dotOn {
  background: var(--color-text);
}

.wait {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 18px;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-button);
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
  text-align: center;
}

.wait b {
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
}

.waitIcon {
  animation: authPulse 1s ease-in-out infinite alternate;
}

@keyframes authPulse {
  from {
    opacity: 0.45;
  }

  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .waitIcon {
    animation: none;
  }
}

.error {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--font-size-footnote);
  line-height: 1.45;
  color: var(--color-accent);
}

.error b {
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
}

.account {
  padding: 10px 12px;
  border-radius: var(--radius-input);
  background: var(--color-raised);
  font-size: var(--font-size-footnote);
  overflow-wrap: anywhere;
}

.done {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.check {
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--color-positive) 14%, transparent);
  color: var(--color-positive);
}

.art {
  max-width: 340px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.artMark {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-button);
  background:
    url("/brand/rocky-mark.png") center / 100% 100% no-repeat,
    var(--color-card);
}

.artName {
  font-size: var(--font-size-amount-key);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tighter);
}

.artBody {
  line-height: 1.5;
  color: var(--color-text-muted);
}

.artList {
  list-style: none;
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: var(--font-size-control);
}

.artList li {
  display: flex;
  align-items: center;
  gap: 10px;
}
```

- [x] **Step 4: Let the layouts give way to the frame**

Append to the end of `apps/web/app/(auth)/auth.module.css` (after line 140). Do not change the other rules: the
pages that do not draw the frame read them.

```css

/* Redesign 3.7 (B3): a page that draws `AuthSplit` (src/ui/auth) fills the window, and the frame sets its own
   padding. The other pages of this layout keep the centred column. The layouts of `/setup` and `/onboarding`
   use this class too, so plan 3.7c needs no rule of its own. */
.page:has([data-auth-split]) {
  display: block;
  /* Chromium aligns block children by `justify-items` too: `normal`, or the frame shrinks to its content. */
  place-items: normal;
  padding: 0;
}
```

- [x] **Step 5: Typecheck, format and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm exec biome check --write apps/web/src/ui/auth "apps/web/app/(auth)/auth.module.css"`
Expected: no `lint/…` line.

```bash
git add -- apps/web/src/ui/auth/AuthSplit.tsx apps/web/src/ui/auth/AuthSplit.module.css apps/web/src/ui/auth/AuthArt.tsx apps/web/src/ui/auth/AuthKit.tsx apps/web/src/ui/auth/authUi.module.css
git commit -m "feat(web): the frame of the auth pages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/ui/auth "apps/web/app/(auth)/auth.module.css"
```

---

### Task 4: `/login`

**Files:**
- Modify: `apps/web/app/(auth)/login/page.tsx:1-77` (whole file)
- Modify: `apps/web/app/(auth)/login/LoginForm.tsx:1-116` (whole file)
- Test: `apps/web/e2e/auth.spec.ts` (the `passkey sign-in` block, today lines 99–179)
- Test: `apps/web/e2e/admin.spec.ts` (today lines 215–217 and 774–775)

- [x] **Step 1: Write the Playwright cases first**

In `apps/web/e2e/auth.spec.ts`, replace the whole block `test.describe('passkey sign-in', () => { … });` (today
lines 99–179) with:

```ts
test.describe('passkey sign-in', () => {
  test('the login page has no email field: the button signs in and lands on /home (E3)', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Chiara', email: 'chiara@e2e.test' });
    const { page } = member;
    await signOut(page, t);
    await expect(page.getByRole('heading', { name: t('web.auth.signInTitle') })).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    // The art column says what Saldo offers (E6, 1280 px).
    await expect(page.getByText(t('web.auth.artBody'))).toBeVisible();

    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole('navigation', { name: t('web.shell.mainNav') })).toBeVisible();
    await member.context.close();
  });

  test('a signed-out browser is sent to the login page and comes back to the page it asked for (E5)', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Dario', email: 'dario@e2e.test' });
    const { page } = member;
    await signOut(page, t);
    await page.goto('/profile/passkeys');
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile%2Fpasskeys$/);
    await expect(page.getByRole('heading', { name: t('web.auth.signInTitle') })).toBeVisible();

    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/\/profile\/passkeys$/);

    // Signed in already: `/login` sends the browser straight to its return path.
    await page.goto('/login?next=%2Fstats');
    await expect(page).toHaveURL(/\/stats$/);
    await member.context.close();
  });

  test('SECURITY GUARD: a return path that leaves the site is ignored, and the sign-in lands on /home', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Nadia', email: 'nadia@e2e.test' });
    const { page } = member;
    await signOut(page, t);
    await page.goto('/login?next=%2F%2Fevil.example%2Fhome');
    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/home$/);
    await member.context.close();
  });

  test('a refused ceremony shows a line under the button, and the person can retry', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Dario', email: 'dario2@e2e.test' });
    const { page, authenticator } = member;
    await signOut(page, t);
    const signIn = page.getByRole('button', { name: t('sync.signIn') });

    // The device holds only a passkey that no account holds: the server turns the assertion down.
    const kept = await authenticator.credentials();
    await authenticator.remove();
    const stranger = await addVirtualAuthenticator(page);
    await stranger.add(unknownCredential());
    await signIn.click();
    await expect(alertWith(page, t('web.auth.genericError'))).toBeFocused();
    await expect(page).toHaveURL(/\/login$/);

    await stranger.remove();
    const own = await addVirtualAuthenticator(page);
    for (const credential of kept) await own.add(credential);
    await signIn.click();
    await expect(page).toHaveURL(/\/home$/);
    await member.context.close();
  });

  // Regression: closing the browser's passkey prompt rejects with `NotAllowedError`.
  // `@simplewebauthn/browser` wraps it as `WebAuthnError` with code
  // `ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY`, and Better Auth's client passes that code on. The person
  // saw the generic alert, not the closed-window message.
  test('a closed passkey prompt shows the one line of the mockup, with the focus on it (E18)', async ({
    browser,
    t,
  }) => {
    const member = await createMember(browser, t, { name: 'Dario', email: 'dario3@e2e.test' });
    const { page, authenticator } = member;
    await signOut(page, t);

    // What «Annulla» on the browser's prompt does: the authenticator does not verify the person, and
    // Chromium rejects with `NotAllowedError` (B13).
    await authenticator.setUserVerified(false);
    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(alertWith(page, t('web.auth.cancelledBody'))).toBeFocused();
    await expect(alertWith(page, t('sync.cancelled'))).toHaveCount(0);
    await expect(page).toHaveURL(/\/login$/);

    await authenticator.setUserVerified(true);
    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/\/home$/);
    await member.context.close();
  });

  test('the frame keeps the art column at 1024 px and hides it below 900 px (E6)', async ({
    page,
    t,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/login');
    await expect(page.getByText(t('web.auth.artBody'))).toBeVisible();

    await page.setViewportSize({ width: 834, height: 1112 });
    await expect(page.getByText(t('web.auth.artBody'))).toBeHidden();
    await expect(page.getByRole('button', { name: t('sync.signIn') })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText(t('web.auth.artBody'))).toBeHidden();
    await expect(page.getByRole('button', { name: t('sync.signIn') })).toBeVisible();
  });
});
```

In `apps/web/e2e/admin.spec.ts`, replace these lines (today 215–217):

```ts
    // The login page arms the passkey autofill as it loads, and the authenticator answers at once.
    await member.page.reload();
    await expect(member.page).toHaveURL(/\/home$/);
```

with:

```ts
    // Redesign 3.7 (E3): the login page has no autofill. The button opens the passkey prompt.
    await member.page.reload();
    await member.page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(member.page).toHaveURL(/\/home$/);
```

In the same file, replace these lines (today 774–775, in the test «a signed-out browser signs in first and is
then taken back to the consent page»):

```ts
    // The login page arms the passkey autofill as it loads, and the authenticator answers at once.
    await expect(page).toHaveURL(/\/oauth\/consent\?/);
```

with:

```ts
    // Redesign 3.7 (E3): the login page has no autofill. The button opens the passkey prompt, and the
    // signed query takes the browser back to the consent page.
    await expect(page).toHaveURL(/\/login\?/);
    await page.getByRole('button', { name: t('sync.signIn') }).click();
    await expect(page).toHaveURL(/\/oauth\/consent\?/);
```

- [x] **Step 2: Write the page**

Replace the whole `apps/web/app/(auth)/login/page.tsx` with:

```tsx
import { catalogs } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import { returnPathParam } from '../../../src/features/auth/returnPath';
import { authMessages } from '../../../src/i18n/authMessages';
import { publicI18n } from '../../../src/i18n/server';
import { currentUser } from '../../../src/server/auth/currentUser';
import { registrationAllowed } from '../../../src/server/auth/policy';
import { getDb } from '../../../src/server/db/client';
import { consentSearchParams } from '../../../src/server/mcp/consent';
import { oauthResumePath } from '../../../src/server/mcp/resume';
import {
  pageInstanceInfo,
  pageMailEnabled,
  pageRegistrationMode,
  pageSetupNeeded,
} from '../../../src/server/page/instanceSettings';
import { AuthArt } from '../../../src/ui/auth/AuthArt';
import { AuthSplit } from '../../../src/ui/auth/AuthSplit';
import { LoginForm } from './LoginForm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * §17.1.1: `/login` for a browser with no session. One already signed in has nothing to do here: it goes back to
 * an MCP authorization (§17.4.1), or to its return path (E5), or to `/home`. Redesign 3.7 (E3, E6): the split
 * frame, no Rocky, no email field; the version and the host are the line under the form.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await pageSetupNeeded()) redirect('/setup');
  const params = await searchParams;
  const resume = await oauthResumePath(consentSearchParams(params));
  const next = returnPathParam(params.next);
  if ((await currentUser()) !== null) redirect(resume ?? next ?? '/home');
  const { t, locale } = await publicI18n();
  const instance = await pageInstanceInfo();
  const canRegister = await registrationAllowed(getDb(), await pageRegistrationMode());
  const canRecover = await pageMailEnabled();
  return (
    <AuthSplit instance={instance} aside={<AuthArt t={t} />}>
      <LoginForm
        messages={authMessages(catalogs[locale])}
        resume={resume}
        next={next}
        canRegister={canRegister}
        canRecover={canRecover}
      />
    </AuthSplit>
  );
}
```

- [x] **Step 3: Write the form**

Replace the whole `apps/web/app/(auth)/login/LoginForm.tsx` with:

```tsx
'use client';

import { makeTranslator } from '@saldo/i18n/translate';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../../src/client/authClient';
import { log } from '../../../src/client/log';
import { type AuthMessage, describeAuthError } from '../../../src/features/auth/authErrors';
import { rememberPasskey } from '../../../src/features/auth/lastPasskey';
import { withReturnPath } from '../../../src/features/auth/returnPath';
import type { AuthMessages } from '../../../src/i18n/authMessages';
import { Alert } from '../../../src/ui/Alert';
import { AuthErrorLine, PasskeyWait } from '../../../src/ui/auth/AuthKit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { Button } from '../../../src/ui/Button';

interface Props {
  messages: AuthMessages;
  /** §17.4.1: the authorize URL of an MCP client that sent this browser here, or null. */
  resume: string | null;
  /** E5: a return path that `safeReturnPath` accepted on the server, or null for `/home`. */
  next: string | null;
  canRegister: boolean;
  canRecover: boolean;
}

/**
 * `/login` (redesign 3.7, E3, B5): no email field and no autofill. The button opens the browser's passkey prompt;
 * the credentials are discoverable, so the page asks for no identifier. While the prompt is open the button
 * becomes a box. A closed prompt or a refusal is one line under it, and the focus goes there (E18).
 */
export function LoginForm({ messages, resume, next, canRegister, canRecover }: Props) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const router = useRouter();
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<AuthMessage | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (error !== null) errorRef.current?.focus();
  }, [error]);

  const signIn = async () => {
    setError(null);
    setWaiting(true);
    const result = await authClient.signIn.passkey({ returnWebAuthnResponse: true });
    if (result.error !== null || result.data === null) {
      const failure = result.error;
      const code = failure === null ? undefined : 'code' in failure ? failure.code : undefined;
      log('auth', 'the passkey ceremony failed', { status: failure?.status, code });
      setError(describeAuthError(typeof code === 'string' ? code : undefined));
      setWaiting(false);
      return;
    }
    const credentialId = 'webauthn' in result ? result.webauthn?.response.id : undefined;
    if (credentialId !== undefined) rememberPasskey(credentialId);
    // §17.4.1: an MCP authorization in progress. A full navigation, because the next stop is an API
    // route that redirects (to the consent page, or straight back to the client).
    if (resume !== null) {
      window.location.assign(resume);
      return;
    }
    // `replace`: the sign-in page must not come back on a hardware back from inside the app.
    router.replace(next ?? '/home');
  };

  return (
    <>
      <h1 className={kit.title}>{t('web.auth.signInTitle')}</h1>
      <p className={kit.lede}>{t('web.auth.signInBody')}</p>
      {waiting ? (
        <PasskeyWait
          title={t('web.auth.passkeyWaitingTitle')}
          body={t('web.auth.passkeyWaitingBody')}
        />
      ) : (
        <Button icon="key" onClick={() => void signIn()}>
          {t('sync.signIn')}
        </Button>
      )}
      {error === null ? null : <AuthErrorLine ref={errorRef} message={error} t={t} />}
      <p className={`${kit.hint} ${kit.centred}`}>{t('web.auth.crossDeviceHint')}</p>
      <div className={kit.or}>{t('web.auth.or')}</div>
      <div className={kit.links}>
        {canRecover ? (
          <a className={kit.link} href="/recover">
            {t('web.auth.recoverLink')}
          </a>
        ) : null}
        {canRecover && canRegister ? <span aria-hidden="true">·</span> : null}
        {canRegister ? (
          <span>
            {t('web.auth.noAccount')}{' '}
            <a className={`${kit.link} ${kit.strong}`} href={withReturnPath('/register', next)}>
              {t('web.auth.registerLink')}
            </a>
          </span>
        ) : null}
      </div>
      {/* B9: the mockup draws an open server. A closed one says so where the register link would be. */}
      {canRegister ? null : (
        <Alert quiet title={t('web.auth.closedTitle')} body={t('web.auth.closedBody')} />
      )}
    </>
  );
}
```

- [x] **Step 4: Typecheck and format**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm exec biome check --write "apps/web/app/(auth)/login" apps/web/e2e/auth.spec.ts apps/web/e2e/admin.spec.ts`
Expected: no `lint/…` line.

- [x] **Step 5: Run the specs of this task**

Run: `rtk proxy pnpm --filter web e2e auth.spec.ts admin.spec.ts`
Expected: every test passes. Read the list: a skipped test is not a pass. The register tests of `auth.spec.ts`
still use the old order, and they pass: `/register` changes in Task 6.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(web): sign in without an email field, in the redesign v2 frame" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(auth)/login/page.tsx" "apps/web/app/(auth)/login/LoginForm.tsx" apps/web/e2e/auth.spec.ts apps/web/e2e/admin.spec.ts
```

---

### Task 5: «Ho perso la passkey» (`/recover`)

**Files:**
- Modify: `apps/web/app/(auth)/recover/page.tsx:1-61` (whole file)
- Modify: `apps/web/app/(auth)/recover/RecoverForm.tsx:1-95` (whole file)
- Test: `apps/web/e2e/auth.spec.ts` (the recovery test, today line 269)

Do not touch `apps/web/app/(auth)/recover/confirm/**` or `src/features/auth/recoverView.ts`: the magic-link flow,
the confirm button, the 15 minutes and the one answer for every address stay (E4, risk 3).

- [x] **Step 1: Change the Playwright case first**

In `apps/web/e2e/auth.spec.ts`, in the test «a lost passkey: the link in the mail signs in once and asks for a new
passkey», replace this line:

```ts
      await expect(alertWith(page, t('web.auth.recoverSent'))).toBeVisible();
```

with:

```ts
      // B10: the sent state has its own heading, which takes the focus, and names the typed address.
      await expect(
        page.getByRole('heading', { name: t('web.auth.recoverSentTitle') }),
      ).toBeFocused();
      await expect(page.getByText(t('web.auth.recoverSentBody', { email }))).toBeVisible();
```

- [x] **Step 2: Write the page**

Replace the whole `apps/web/app/(auth)/recover/page.tsx` with:

```tsx
import { catalogs } from '@saldo/i18n';
import { recoverState } from '../../../src/features/auth/recoverView';
import { authMessages } from '../../../src/i18n/authMessages';
import { publicI18n } from '../../../src/i18n/server';
import { pageInstanceInfo, pageMailEnabled } from '../../../src/server/page/instanceSettings';
import { Alert } from '../../../src/ui/Alert';
import { AuthArt } from '../../../src/ui/auth/AuthArt';
import { BackLink } from '../../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../../src/ui/auth/AuthSplit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { RecoverForm } from './RecoverForm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * §17.1.4 (0.3f-3): the way back for somebody who lost their passkey, on an instance whose admin
 * configured SMTP. `?error=<code>` is where Better Auth sends a link that expired or was used.
 * Redesign 3.7 (E4, E6): the split frame and the copy of the mockup; the flow does not change.
 */
export default async function RecoverPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { t, locale } = await publicI18n();
  const instance = await pageInstanceInfo();
  const { error } = await searchParams;
  const state = recoverState({ mailEnabled: await pageMailEnabled(), error });
  return (
    <AuthSplit instance={instance} aside={<AuthArt t={t} />}>
      {state === 'unavailable' ? (
        <>
          <h1 className={kit.title}>{t('web.auth.recoverTitle')}</h1>
          <Alert title={t('web.auth.recoverOffTitle')} body={t('web.auth.recoverOffBody')} />
          <BackLink href="/login" label={t('web.auth.backToSignIn')} />
        </>
      ) : (
        <RecoverForm
          messages={authMessages(catalogs[locale])}
          expired={state === 'expiredLink'}
        />
      )}
    </AuthSplit>
  );
}
```

- [x] **Step 3: Write the form**

Replace the whole `apps/web/app/(auth)/recover/RecoverForm.tsx` with:

```tsx
'use client';

import { makeTranslator } from '@saldo/i18n/translate';
import { useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../../src/client/authClient';
import { log } from '../../../src/client/log';
import {
  RECOVERED_PATH,
  RECOVERY_ERROR_PATH,
  type RecoverAnswer,
  recoverAnswer,
} from '../../../src/features/auth/recoverView';
import type { AuthMessages } from '../../../src/i18n/authMessages';
import { Alert } from '../../../src/ui/Alert';
import { BackLink, InlineError } from '../../../src/ui/auth/AuthKit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { Button } from '../../../src/ui/Button';
import { TextField } from '../../../src/ui/TextField';

/**
 * Asks Better Auth for a magic link. The answer is the **same** whatever the address is and whatever the
 * endpoint said (`recoverAnswer`): the page must not tell which addresses have an account, nor which are
 * verified. Only a rate limit differs. The sent state names the typed address (E4, B10): that tells the person
 * nothing they did not type. The mailed link opens `/recover/confirm`; a dead link comes back to `/recover?error=…`.
 */
export function RecoverForm({ messages, expired }: { messages: AuthMessages; expired: boolean }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<RecoverAnswer | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (answer === 'sent') headingRef.current?.focus();
    if (answer === 'rateLimited') errorRef.current?.focus();
  }, [answer]);

  const submit = async () => {
    const address = email.trim();
    if (address === '') return;
    setAnswer(null);
    setBusy(true);
    const result = await authClient.signIn
      .magicLink({
        email: address,
        callbackURL: RECOVERED_PATH,
        errorCallbackURL: RECOVERY_ERROR_PATH,
      })
      .catch((): { error: { status?: number } } => ({ error: {} }));
    // Only the status reaches the log: never the address, never the body.
    if (result.error !== null)
      log('auth', 'the recovery request was not accepted', { status: result.error.status });
    setSentTo(address);
    setAnswer(recoverAnswer(result.error));
    setBusy(false);
  };

  if (answer === 'sent') {
    return (
      <>
        <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
          {t('web.auth.recoverSentTitle')}
        </h1>
        <p className={kit.lede}>{t('web.auth.recoverSentBody', { email: sentTo })}</p>
        <BackLink href="/login" label={t('web.auth.backToSignIn')} />
      </>
    );
  }

  return (
    <>
      <h1 className={kit.title}>{t('web.auth.recoverTitle')}</h1>
      {expired ? (
        <Alert title={t('web.auth.recoverExpiredTitle')} body={t('web.auth.recoverExpiredBody')} />
      ) : (
        <p className={kit.lede}>{t('web.auth.recoverBody')}</p>
      )}
      <form
        className={kit.form}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label={t('web.auth.emailLabel')}
          placeholder={t('web.auth.emailPlaceholder')}
          type="email"
          name="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {answer === 'rateLimited' ? (
          <InlineError ref={errorRef} body={t('web.auth.recoverRateLimited')} />
        ) : null}
        <Button type="submit" busy={busy} busyLabel={t('common.loading')}>
          {t('web.auth.recoverSubmit')}
        </Button>
      </form>
      <BackLink href="/login" label={t('web.auth.backToSignIn')} />
    </>
  );
}
```

- [x] **Step 4: Typecheck and format**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm exec biome check --write "apps/web/app/(auth)/recover/page.tsx" "apps/web/app/(auth)/recover/RecoverForm.tsx" apps/web/e2e/auth.spec.ts`
Expected: no `lint/…` line.

- [x] **Step 5: Run the spec**

Run: `rtk proxy pnpm --filter web e2e auth.spec.ts`
Expected: every test passes, the two recovery tests too.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(web): «Ho perso la passkey» in the redesign v2 frame" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(auth)/recover/page.tsx" "apps/web/app/(auth)/recover/RecoverForm.tsx" apps/web/e2e/auth.spec.ts
```

---

### Task 6: `/register`: the code first, then who, then the passkey

**Files:**
- Create: `apps/web/src/features/auth/useRegistration.ts`
- Create: `apps/web/src/ui/auth/RegisterScreen.tsx`
- Modify: `apps/web/app/(auth)/register/page.tsx:1-81` (whole file)
- Modify: `apps/web/app/(auth)/register/RegisterFlow.tsx:1-293` (whole file)
- Modify: `apps/web/e2e/support/members.ts:81-87`, `apps/web/e2e/support/auth.ts:8-23`
- Test: `apps/web/e2e/auth.spec.ts` (the `register with an invite` block, today lines 17–97)
- Test: `apps/web/e2e/admin.spec.ts` (today lines 360–364)

The helpers and the screen change in one commit (E19): `createMember` registers every member of 13 specs.

- [x] **Step 1: Change the helpers**

In `apps/web/e2e/support/auth.ts`, replace lines 8–23 with:

```ts
/** `/register`, the who step (step 2 where the server asks for a code): the name and the email, then «Continua». */
export async function fillIdentity(
  page: Page,
  t: Translate,
  who: { name: string; email: string },
): Promise<void> {
  await page.getByLabel(t('web.auth.nameLabel')).fill(who.name);
  await page.getByLabel(t('web.auth.emailLabel')).fill(who.email);
  await page.getByRole('button', { name: t('common.continue') }).click();
}

/** `/register`, step 1 (redesign 3.7, E1): the invite code, then «Continua». */
export async function fillInvite(page: Page, t: Translate, code: string): Promise<void> {
  await page.getByLabel(t('web.auth.inviteLabel')).fill(code);
  await page.getByRole('button', { name: t('common.continue') }).click();
}
```

In `apps/web/e2e/support/members.ts`, replace lines 81–87:

```ts
  await page.goto('/register');
  await page.getByLabel(t('web.auth.nameLabel')).fill(options.name);
  await page.getByLabel(t('web.auth.emailLabel')).fill(options.email);
  await page.getByRole('button', { name: t('common.continue') }).click();
  await page.getByLabel(t('web.auth.inviteLabel')).fill(code);
  await page.getByRole('button', { name: t('common.continue') }).click();
  await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
```

with:

```ts
  // Redesign 3.7 (E1): the invite code first, then the name and the email, then the passkey.
  await page.goto('/register');
  await page.getByLabel(t('web.auth.inviteLabel')).fill(code);
  await page.getByRole('button', { name: t('common.continue') }).click();
  await page.getByLabel(t('web.auth.nameLabel')).fill(options.name);
  await page.getByLabel(t('web.auth.emailLabel')).fill(options.email);
  await page.getByRole('button', { name: t('common.continue') }).click();
  await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
```

In `apps/web/e2e/admin.spec.ts`, in the test «an invite is minted in place, listed, and refused for registration
once revoked», replace these lines (today 360–364):

```ts
    await register.goto('/register');
    await register.getByLabel(t('web.auth.nameLabel')).fill('Zio');
    await register.getByLabel(t('web.auth.emailLabel')).fill('zio@e2e.test');
    await register.getByRole('button', { name: t('common.continue') }).click();
    await register.getByLabel(t('web.auth.inviteLabel')).fill(code);
```

with:

```ts
    await register.goto('/register');
    await register.getByLabel(t('web.auth.inviteLabel')).fill(code);
```

- [x] **Step 2: Write the register cases**

In `apps/web/e2e/auth.spec.ts`, replace the whole block `test.describe('register with an invite', () => { … });`
(today lines 17–97) with:

```ts
test.describe('register with an invite', () => {
  test('the steps are the code, then who, then the passkey (E1)', async ({
    page,
    t,
    authenticator,
  }) => {
    await page.goto('/register');
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
    await expect(
      page.getByRole('img', { name: t('onboarding.step', { current: 1, total: 3 }) }),
    ).toBeVisible();
    await expect(page.getByText(t('web.auth.artBody'))).toBeVisible();

    await fillInvite(page, t, await mintInvite('Ordine'));
    await expect(page.getByRole('heading', { name: t('web.auth.registerTitle') })).toBeFocused();
    await fillIdentity(page, t, { name: 'Ordine', email: 'ordine@e2e.test' });
    await expect(page.getByRole('heading', { name: t('web.auth.passkeyTitle') })).toBeFocused();
    await expect(
      page.getByText(
        t('web.auth.passkeyAccount', { name: 'Ordine', email: 'ordine@e2e.test' }),
      ),
    ).toBeVisible();

    // «Indietro» goes back one step and keeps what was typed.
    await page.getByRole('button', { name: t('common.back') }).click();
    await expect(page.getByLabel(t('web.auth.emailLabel'))).toHaveValue('ordine@e2e.test');
    await page.getByRole('button', { name: t('common.continue') }).click();
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    expect(await authenticator.credentials()).toHaveLength(1);
  });

  test('a wrong code is refused on the code step, with the focus on the message, and the person can retry (E18)', async ({
    page,
    t,
    authenticator,
  }) => {
    await page.goto('/register');
    await fillInvite(page, t, 'AAAA-BBBB-CCCC-DDDD');
    await expect(alertWith(page, t('web.auth.invalidInviteTitle'))).toBeFocused();
    await expect(page.getByLabel(t('web.auth.inviteLabel'))).toHaveAttribute('aria-invalid', 'true');
    // Still on the code step, with nothing spent: no passkey was asked for.
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
    expect(await authenticator.credentials()).toHaveLength(0);

    await fillInvite(page, t, await mintInvite('Marta'));
    await fillIdentity(page, t, { name: 'Marta', email: 'marta@e2e.test' });
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    expect(await authenticator.credentials()).toHaveLength(1);
  });

  test('an invite works once: a used code is refused', async ({ browser, page, t }) => {
    const code = await mintInvite('Una volta');

    const first = await browser.newContext({ locale: 'it-IT', extraHTTPHeaders: clientHeaders() });
    const firstPage = await first.newPage();
    await addVirtualAuthenticator(firstPage);
    await firstPage.goto('/register');
    await fillInvite(firstPage, t, code);
    await fillIdentity(firstPage, t, { name: 'Prima', email: 'prima@e2e.test' });
    await firstPage.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(firstPage).toHaveURL(/\/onboarding$/);
    await first.close();

    await page.goto('/register');
    await fillInvite(page, t, code);
    await expect(alertWith(page, t('web.auth.invalidInviteTitle'))).toBeVisible();
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
  });

  test('an invite link fills the code and checks it at once (E2)', async ({ page, t }) => {
    const code = await mintInvite('Link');
    await page.goto(`/register?invite=${encodeURIComponent(code)}`);
    await expect(page.getByRole('heading', { name: t('web.auth.registerTitle') })).toBeVisible();
    await page.getByRole('button', { name: t('common.back') }).click();
    await expect(page.getByLabel(t('web.auth.inviteLabel'))).toHaveValue(code.toUpperCase());
  });

  test('a bad invite link stays on the code step, with the refusal (E2)', async ({ page, t }) => {
    await page.goto('/register?invite=AAAA-BBBB-CCCC-DDDD');
    await expect(alertWith(page, t('web.auth.invalidInviteTitle'))).toBeFocused();
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
  });

  test('an email already in use is refused on the who step, behind a good code (E1, E18)', async ({
    browser,
    page,
    t,
    authenticator,
  }) => {
    const member = await createMember(browser, t, { name: 'Elena', email: 'elena.auth@e2e.test' });
    await member.context.close();

    await page.goto('/register');
    await fillInvite(page, t, await mintInvite('Elena bis'));
    await fillIdentity(page, t, { name: 'Elena bis', email: 'elena.auth@e2e.test' });
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();

    // The refusal comes back to the step that owns the email, with the field marked.
    await expect(alertWith(page, t('web.auth.emailTakenTitle'))).toBeFocused();
    await expect(page.getByRole('heading', { name: t('web.auth.registerTitle') })).toBeVisible();
    await expect(page.getByLabel(t('web.auth.emailLabel'))).toHaveAttribute('aria-invalid', 'true');
    expect(await authenticator.credentials()).toHaveLength(0);
  });

  test('the who step refuses an empty name and an invalid email', async ({ page, t }) => {
    await page.goto('/register');
    await fillInvite(page, t, await mintInvite('Nome'));
    await page.getByRole('button', { name: t('common.continue') }).click();
    await expect(alertWith(page, t('web.auth.nameRequiredTitle'))).toBeFocused();

    await page.getByLabel(t('web.auth.nameLabel')).fill('Nome');
    await page.getByLabel(t('web.auth.emailLabel')).fill('senza-chiocciola');
    await page.getByRole('button', { name: t('common.continue') }).click();
    // `type="email"`: the browser's own validation stops the form before the page's check runs.
    await expect(page.getByLabel(t('web.auth.emailLabel'))).toHaveJSProperty(
      'validity.valid',
      false,
    );
    await expect(page.getByRole('heading', { name: t('web.auth.registerTitle') })).toBeVisible();
    await expect(page.getByRole('heading', { name: t('web.auth.passkeyTitle') })).toHaveCount(0);
  });

  test('a closed passkey window shows one line on the passkey step, and the person can retry (E18)', async ({
    page,
    t,
    authenticator,
  }) => {
    await page.goto('/register');
    await fillInvite(page, t, await mintInvite('Chiusa'));
    await fillIdentity(page, t, { name: 'Chiusa', email: 'chiusa@e2e.test' });

    // What «Annulla» on the browser's prompt does (B13): Chromium rejects with `NotAllowedError`.
    await authenticator.setUserVerified(false);
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(alertWith(page, t('web.auth.cancelledBody'))).toBeFocused();
    await expect(page.getByRole('heading', { name: t('web.auth.passkeyTitle') })).toBeVisible();
    expect(await authenticator.credentials()).toHaveLength(0);

    await authenticator.setUserVerified(true);
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    expect(await authenticator.credentials()).toHaveLength(1);
  });
});
```

- [x] **Step 3: Write the register flow**

Create `apps/web/src/features/auth/useRegistration.ts`:

```ts
'use client';

import {
  type RegisterStep,
  registerStepAfter,
  registerStepBefore,
  registerStepForError,
  registerSteps,
} from '@saldo/core';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { authClient } from '../../client/authClient';
import { log } from '../../client/log';
import { type AuthMessage, describeAuthError, fieldForErrorCode } from './authErrors';
import { registrationContextJson } from './registrationBody';

/** The field that a refusal marks (`aria-invalid`). */
export type RegisterField = 'name' | 'email' | 'invite';

/** A refusal, the step it belongs to, and the field it is about («ogni errore sta nel passo dove nasce», §17.1.7). */
export interface Refusal {
  step: RegisterStep;
  field: RegisterField | null;
  message: AuthMessage;
}

export interface RegistrationOptions {
  requiresInvite: boolean;
  /** `/register?invite=CODE` (E2): step 1 is filled and checked at once. Empty: nothing to check. */
  initialInvite: string;
  /** After the ceremony left a session here. `credentialId` is the new passkey's, when the browser gave it. */
  onCreated: (credentialId: string | undefined) => void | Promise<void>;
}

export interface Registration {
  steps: readonly RegisterStep[];
  step: RegisterStep;
  name: string;
  email: string;
  invite: string;
  setName: (value: string) => void;
  setEmail: (value: string) => void;
  setInvite: (value: string) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  /** The refusal of the step on screen, or null. */
  shown: Refusal | null;
  /** The heading of each step: it takes the focus when the step changes. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** The refusal line: it takes the focus when it shows (E18). */
  errorRef: RefObject<HTMLDivElement | null>;
  refuse: (code: string | undefined) => void;
  clear: () => void;
  back: () => void;
  submitInvite: () => Promise<void>;
  submitIdentity: () => void;
  createPasskey: () => Promise<void>;
}

/**
 * «Registrati» on `/register` and on the phone's browser page `/auth/mobile` (redesign 3.7, E1, B7). The step order
 * and the owner of each refusal come from `@saldo/core`. The invite check here is a convenience: the server checks
 * the code again before the ceremony and before the email (`resolveRegistration`), and the registration spends it.
 */
export function useRegistration({
  requiresInvite,
  initialInvite,
  onCreated,
}: RegistrationOptions): Registration {
  const steps = registerSteps(requiresInvite);
  const [step, setStep] = useState<RegisterStep>(steps[0] ?? 'identity');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [invite, setInviteValue] = useState(initialInvite.toUpperCase());
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const shown = refusal !== null && refusal.step === step ? refusal : null;

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  // The step whose heading had the focus last. A new step moves the focus to its heading. A refusal moves it to
  // the refusal line, also when the refusal sends the person back to an earlier step.
  const focusedStep = useRef(step);
  useEffect(() => {
    if (shown !== null) {
      focusedStep.current = step;
      errorRef.current?.focus();
      return;
    }
    if (focusedStep.current === step) return;
    focusedStep.current = step;
    headingRef.current?.focus();
  }, [step, shown]);

  const refuse = (code: string | undefined) => {
    const owner = registerStepForError(code, steps);
    setRefusal({ step: owner, field: fieldForErrorCode(code), message: describeAuthError(code) });
    setStep(owner);
    setBusy(false);
  };

  const clear = () => setRefusal(null);

  const back = () => {
    setRefusal(null);
    const previous = registerStepBefore(steps, step);
    if (previous !== null) setStep(previous);
  };

  /**
   * Step 1. §17.1.7: the code is checked before anything else, so nobody types their name or puts a finger on a
   * sensor to be told afterwards that the code was wrong.
   */
  const submitInvite = async () => {
    setRefusal(null);
    setBusy(true);
    const { error } = await authClient.$fetch<{ valid: boolean }>('/invite/check', {
      method: 'POST',
      body: { invite },
    });
    setBusy(false);
    if (error !== null) {
      const code = 'code' in error ? error.code : undefined;
      log('auth', 'the check endpoint did not accept the invite code', {
        status: error.status,
        code,
      });
      // Only the endpoint's own answer means «this code is wrong». A rate limit, a 500 or a browser
      // that could not reach the server say nothing about the code, and refusing here would trap
      // somebody holding a valid one on a step with no way out. `resolveUser` checks it again before
      // the ceremony, so letting them through costs nothing: the gate is there, not here.
      if (code === 'invalid_invite' || error.status === 403) {
        refuse('invalid_invite');
        return;
      }
    }
    setStep(registerStepAfter(steps, 'invite') ?? 'identity');
  };

  /** The who step. The server validates both too; this only names the field before the next screen. */
  const submitIdentity = () => {
    setRefusal(null);
    if (name.trim().length === 0) {
      refuse('display_name_required');
      return;
    }
    if (!email.includes('@')) {
      refuse('email_required');
      return;
    }
    setStep(registerStepAfter(steps, 'identity') ?? 'passkey');
  };

  /** The passkey step: the ceremony. `createSession: true` leaves this browser signed in. */
  const createPasskey = async () => {
    setRefusal(null);
    setBusy(true);
    log('auth', 'creating a passkey for a new account', { withInvite: requiresInvite });
    const result = await authClient.passkey.addPasskey({
      context: registrationContextJson({
        name: name.trim(),
        email: email.trim(),
        invite: requiresInvite ? invite : null,
      }),
      createSession: true,
      returnWebAuthnResponse: true,
    });
    if (result.error !== null || result.data === null) {
      const failure = result.error;
      const code = failure === null ? undefined : 'code' in failure ? failure.code : undefined;
      log('auth', 'the server refused the registration', { status: failure?.status, code });
      refuse(typeof code === 'string' ? code : undefined);
      return;
    }
    await onCreated('webauthn' in result ? result.webauthn?.response.id : undefined);
  };

  // E2: a code in the link is checked once, as the page opens, through the same rate-limited endpoint.
  const checkedOnLoad = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per page, with the code that the link carried.
  useEffect(() => {
    if (checkedOnLoad.current) return;
    checkedOnLoad.current = true;
    if (requiresInvite && initialInvite.trim() !== '') void submitInvite();
  }, []);

  return {
    steps,
    step,
    name,
    email,
    invite,
    setName,
    setEmail,
    setInvite: (value) => setInviteValue(value.toUpperCase()),
    busy,
    setBusy,
    shown,
    headingRef,
    errorRef,
    refuse,
    clear,
    back,
    submitInvite,
    submitIdentity,
    createPasskey,
  };
}
```

Create `apps/web/src/ui/auth/RegisterScreen.tsx`:

```tsx
'use client';

import { registerStepPosition } from '@saldo/core';
import type { Translate } from '@saldo/i18n/translate';
import type { ReactNode } from 'react';
import type { Registration } from '../../features/auth/useRegistration';
import { Button } from '../Button';
import { TextField } from '../TextField';
import { AccountLine, AuthErrorLine, PasskeyWait, StepDots } from './AuthKit';
import kit from './authUi.module.css';

interface Props {
  flow: Registration;
  t: Translate;
  /** «Accedi» after «Hai già un account?»: a link on `/register`, a button that changes mode on `/auth/mobile`. */
  signIn: ReactNode;
  /** `/auth/mobile` once the ceremony left a session: «Riprova» asks for the handoff token again (§9.3). */
  retry?: { label: string; onClick: () => void };
}

function PasskeyControl({ flow, t, retry }: Pick<Props, 'flow' | 't' | 'retry'>) {
  if (retry !== undefined) {
    return (
      <Button icon="key" busy={flow.busy} busyLabel={t('common.loading')} onClick={retry.onClick}>
        {retry.label}
      </Button>
    );
  }
  if (flow.busy) {
    return (
      <PasskeyWait
        title={t('web.auth.passkeyWaitingTitle')}
        body={t('web.auth.passkeyWaitingBody')}
      />
    );
  }
  return (
    <Button icon="key" onClick={() => void flow.createPasskey()}>
      {t('web.auth.passkeyButton')}
    </Button>
  );
}

/**
 * The three screens of «Registrati» (redesign 3.7, E1, B7): the invite code (only where the server asks for one),
 * the name and the email, the passkey. `/register` and `/auth/mobile` draw the same screens. A refusal shows on its
 * step, and `useRegistration` moves the focus to it (E18, B4).
 */
export function RegisterScreen({ flow, t, signIn, retry }: Props) {
  const position = registerStepPosition(flow.steps, flow.step);
  const dots =
    position === null ? null : (
      <StepDots
        position={position}
        label={t('onboarding.step', { current: position.current, total: position.total })}
      />
    );
  const error =
    flow.shown === null ? null : (
      <AuthErrorLine ref={flow.errorRef} message={flow.shown.message} t={t} />
    );
  const switchLine = (
    <p className={kit.switchLine}>
      {t('web.auth.haveAccount')} {signIn}
    </p>
  );

  if (flow.step === 'invite') {
    return (
      <>
        {dots}
        <h1 className={kit.title} ref={flow.headingRef} tabIndex={-1}>
          {t('web.auth.inviteTitle')}
        </h1>
        <p className={kit.lede}>{t('web.auth.inviteBody')}</p>
        <form
          className={kit.form}
          onSubmit={(event) => {
            event.preventDefault();
            void flow.submitInvite();
          }}
        >
          <TextField
            label={t('web.auth.inviteLabel')}
            placeholder={t('web.auth.invitePlaceholder')}
            hint={t('web.auth.inviteHint')}
            value={flow.invite}
            onChange={(event) => flow.setInvite(event.target.value)}
            mono
            invalid={flow.shown?.field === 'invite'}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={32}
          />
          {error}
          <Button type="submit" busy={flow.busy} busyLabel={t('common.loading')}>
            {t('common.continue')}
          </Button>
        </form>
        {switchLine}
      </>
    );
  }

  if (flow.step === 'identity') {
    return (
      <>
        {dots}
        <h1 className={kit.title} ref={flow.headingRef} tabIndex={-1}>
          {t('web.auth.registerTitle')}
        </h1>
        <p className={kit.lede}>{t('web.auth.registerBody')}</p>
        {/* A form, so Enter in either field is «Continua»: the browser's own behaviour. */}
        <form
          className={kit.form}
          onSubmit={(event) => {
            event.preventDefault();
            flow.submitIdentity();
          }}
        >
          <div className={kit.fields}>
            <TextField
              label={t('web.auth.nameLabel')}
              placeholder={t('web.auth.namePlaceholder')}
              value={flow.name}
              onChange={(event) => flow.setName(event.target.value)}
              autoComplete="name"
              maxLength={80}
              invalid={flow.shown?.field === 'name'}
            />
            <TextField
              label={t('web.auth.emailLabel')}
              placeholder={t('web.auth.emailPlaceholder')}
              hint={t('web.auth.emailHint')}
              value={flow.email}
              onChange={(event) => flow.setEmail(event.target.value)}
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              invalid={flow.shown?.field === 'email'}
            />
          </div>
          {error}
          <Button type="submit">{t('common.continue')}</Button>
        </form>
        {switchLine}
      </>
    );
  }

  return (
    <>
      {dots}
      <h1 className={kit.title} ref={flow.headingRef} tabIndex={-1}>
        {t('web.auth.passkeyTitle')}
      </h1>
      <p className={kit.lede}>{t('web.auth.passkeyBody')}</p>
      <AccountLine
        text={t('web.auth.passkeyAccount', { name: flow.name.trim(), email: flow.email.trim() })}
      />
      <PasskeyControl flow={flow} t={t} retry={retry} />
      {error}
      {retry === undefined ? (
        <p className={`${kit.hint} ${kit.centred}`}>{t('web.auth.passkeyPhoneHint')}</p>
      ) : null}
    </>
  );
}
```

- [x] **Step 4: Write the page and the island**

Replace the whole `apps/web/app/(auth)/register/page.tsx` with:

```tsx
import { catalogs } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import { returnPathParam, withReturnPath } from '../../../src/features/auth/returnPath';
import { authMessages } from '../../../src/i18n/authMessages';
import { publicI18n } from '../../../src/i18n/server';
import { currentUser } from '../../../src/server/auth/currentUser';
import { registrationAllowed, registrationRequiresInvite } from '../../../src/server/auth/policy';
import { getDb } from '../../../src/server/db/client';
import {
  pageInstanceInfo,
  pageRegistrationMode,
  pageSetupNeeded,
} from '../../../src/server/page/instanceSettings';
import { AuthArt } from '../../../src/ui/auth/AuthArt';
import { RegisterFlow } from './RegisterFlow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `/register` (redesign 3.7, E1, E2): the invite code first, where the server asks for one. `/register?invite=CODE`
 * fills step 1 and checks it at once: that is what the link in an invite message opens. `?next=` (E5) is followed
 * after the ceremony only when `safeReturnPath` accepts it.
 */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await pageSetupNeeded()) redirect('/setup');
  const params = await searchParams;
  const next = returnPathParam(params.next);
  if ((await currentUser()) !== null) redirect(next ?? '/home');
  const mode = await pageRegistrationMode();
  if (!(await registrationAllowed(getDb(), mode))) redirect(withReturnPath('/login', next));
  const requiresInvite = await registrationRequiresInvite(getDb(), mode);
  const { t, locale } = await publicI18n();
  const instance = await pageInstanceInfo();
  const invite = Array.isArray(params.invite) ? params.invite[0] : params.invite;
  return (
    <RegisterFlow
      requiresInvite={requiresInvite}
      initialInvite={invite ?? ''}
      next={next}
      instance={instance}
      messages={authMessages(catalogs[locale])}
      aside={<AuthArt t={t} />}
    />
  );
}
```

Replace the whole `apps/web/app/(auth)/register/RegisterFlow.tsx` with:

```tsx
'use client';

import { registerStepBefore } from '@saldo/core';
import { makeTranslator } from '@saldo/i18n/translate';
import { useRouter } from 'next/navigation';
import { type ReactNode, useMemo } from 'react';
import { rememberPasskey } from '../../../src/features/auth/lastPasskey';
import { withReturnPath } from '../../../src/features/auth/returnPath';
import { useRegistration } from '../../../src/features/auth/useRegistration';
import type { AuthMessages } from '../../../src/i18n/authMessages';
import type { InstanceInfo } from '../../../src/server/instance';
import { BackButton } from '../../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../../src/ui/auth/AuthSplit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { RegisterScreen } from '../../../src/ui/auth/RegisterScreen';

interface Props {
  requiresInvite: boolean;
  initialInvite: string;
  /** E5: a return path that `safeReturnPath` accepted on the server, or null for `/home`. */
  next: string | null;
  instance: InstanceInfo;
  messages: AuthMessages;
  /** `AuthArt`, drawn by the server page. */
  aside: ReactNode;
}

/** The island of `/register`: the register flow in the split frame, with «Indietro» from step 2. */
export function RegisterFlow({
  requiresInvite,
  initialInvite,
  next,
  instance,
  messages,
  aside,
}: Props) {
  const router = useRouter();
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const flow = useRegistration({
    requiresInvite,
    initialInvite,
    onCreated: (credentialId) => {
      if (credentialId !== undefined) rememberPasskey(credentialId);
      // `replace`: the register page must not come back on «back». A new account has no settings yet,
      // so the frame sends `/home` (or the return path) on to `/onboarding`.
      router.replace(next ?? '/home');
    },
  });
  const back =
    registerStepBefore(flow.steps, flow.step) === null ? null : (
      <BackButton label={t('common.back')} onClick={flow.back} />
    );
  return (
    <AuthSplit instance={instance} back={back} aside={aside}>
      <RegisterScreen
        flow={flow}
        t={t}
        signIn={
          <a className={`${kit.link} ${kit.strong}`} href={withReturnPath('/login', next)}>
            {t('web.auth.signInLink')}
          </a>
        }
      />
    </AuthSplit>
  );
}
```

- [x] **Step 5: Typecheck and format**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`. `MobileAuth.tsx` still imports `src/features/auth/registerSteps.ts`: Task 7 changes it.

Run: `rtk proxy pnpm exec biome check --write apps/web/src/features/auth/useRegistration.ts apps/web/src/ui/auth/RegisterScreen.tsx "apps/web/app/(auth)/register" apps/web/e2e/auth.spec.ts apps/web/e2e/admin.spec.ts apps/web/e2e/support/auth.ts apps/web/e2e/support/members.ts`
Expected: no `lint/…` line.

- [x] **Step 6: Run the specs of this task**

Run: `rtk proxy pnpm --filter web e2e auth.spec.ts admin.spec.ts`
Expected: every test passes. Read the list: a skipped test is not a pass.

- [x] **Step 7: Commit**

```bash
git add -- apps/web/src/features/auth/useRegistration.ts apps/web/src/ui/auth/RegisterScreen.tsx
git commit -m "feat(web): register with the invite code first, in the redesign v2 frame" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/features/auth/useRegistration.ts apps/web/src/ui/auth/RegisterScreen.tsx "apps/web/app/(auth)/register/page.tsx" "apps/web/app/(auth)/register/RegisterFlow.tsx" apps/web/e2e/auth.spec.ts apps/web/e2e/admin.spec.ts apps/web/e2e/support/auth.ts apps/web/e2e/support/members.ts
```

---

### Task 7: The phone's browser page `/auth/mobile`

**Files:**
- Modify: `apps/web/app/auth/mobile/page.tsx:1-147` (whole file)
- Modify: `apps/web/app/auth/mobile/MobileAuth.tsx:1-402` (whole file)
- Delete: `apps/web/src/features/auth/registerSteps.ts`
- Test: `apps/web/e2e/auth.spec.ts` (append one block)

The page keeps the server-side check of `redirect_uri` and `state` before any ceremony (§9.3, risk 6), the
one-time token and the «Riprova» of a failed handoff (risk 9). Its error page (`problem()`) keeps the old column.

- [x] **Step 1: Write the Playwright case first**

Append to the end of `apps/web/e2e/auth.spec.ts`:

```ts
test.describe("the phone's browser page", () => {
  test('registers in the same order at phone width and hands back to the app (E16)', async ({
    page,
    t,
    authenticator,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/auth/mobile?redirect_uri=saldo%3A%2F%2Fauth&state=e2e-state&mode=register');
    await expect(page.getByRole('heading', { name: t('web.auth.inviteTitle') })).toBeVisible();
    // E6: no art column at phone width.
    await expect(page.getByText(t('web.auth.artBody'))).toBeHidden();

    await fillInvite(page, t, await mintInvite('Telefono'));
    await fillIdentity(page, t, { name: 'Telefono', email: 'telefono@e2e.test' });
    await page.getByRole('button', { name: t('web.auth.passkeyButton') }).click();
    // The page mints the one-time token and opens `saldo://…`, which the test browser cannot follow.
    await expect(page.getByRole('heading', { name: t('web.auth.mobileDoneTitle') })).toBeVisible();
    expect(await authenticator.credentials()).toHaveLength(1);
  });
});
```

- [x] **Step 2: Write the page**

Replace the whole `apps/web/app/auth/mobile/page.tsx` with:

```tsx
import { catalogs } from '@saldo/i18n';
import { authMessages } from '../../../src/i18n/authMessages';
import { publicI18n } from '../../../src/i18n/server';
import { registrationAllowed, registrationRequiresInvite } from '../../../src/server/auth/policy';
import { validateRedirectUri } from '../../../src/server/auth/redirect';
import { getDb } from '../../../src/server/db/client';
import { env } from '../../../src/server/env';
import { ApiError } from '../../../src/server/http/errors';
import { log } from '../../../src/server/log';
import {
  pageInstanceInfo,
  pageMailEnabled,
  pageRegistrationMode,
} from '../../../src/server/page/instanceSettings';
import { Alert } from '../../../src/ui/Alert';
import { AuthArt } from '../../../src/ui/auth/AuthArt';
import { Brand } from '../../../src/ui/Brand';
import authStyles from '../../(auth)/auth.module.css';
import { MobileAuth } from './MobileAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SearchParams {
  redirect_uri?: string;
  state?: string;
  mode?: string;
}

/**
 * §9.3 step 4. The parameters are validated **here**, server-side, before any ceremony can start: an
 * unvalidated `redirect_uri` is the one thing in this flow that could hand the handoff token to
 * somebody else. Redesign 3.7 (E16, B8): the split frame at phone width, and the register order of `/register`.
 */
export default async function MobileAuthPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { t, locale } = await publicI18n();
  const instance = await pageInstanceInfo();
  const params = await searchParams;
  const redirectUri = params.redirect_uri ?? '';
  const state = params.state ?? '';

  const problem = (message: string) => (
    <main className={authStyles.page}>
      <div className={authStyles.column}>
        <Brand instanceName={instance.name} />
        <Alert title={t('web.auth.linkUnusableTitle')} body={message} />
      </div>
    </main>
  );

  if (redirectUri === '' || state === '') {
    log('auth', 'a sign-in link arrived without a redirect or a state');
    return problem(t('web.auth.linkMissing'));
  }
  try {
    validateRedirectUri(redirectUri, env().appRedirectSchemes);
  } catch (error) {
    // The one rejection a self-hoster hits by configuration rather than by mistake: a build whose
    // scheme is not in APP_REDIRECT_SCHEMES gets here and the phone only sees a dead page.
    log(
      'auth',
      `a sign-in link was refused: ${redirectUri.split(':')[0]} is not an allowed scheme`,
      {
        allowed: env().appRedirectSchemes,
      },
    );
    return problem(error instanceof ApiError ? error.message : t('web.auth.genericError'));
  }

  const mode = await pageRegistrationMode();
  const canRegister = await registrationAllowed(getDb(), mode);
  const requiresInvite = await registrationRequiresInvite(getDb(), mode);
  log('auth', 'serving the sign-in page', {
    registration: mode,
    canRegister,
    requiresInvite,
  });
  return (
    <main className={authStyles.page}>
      <MobileAuth
        redirectUri={redirectUri}
        state={state}
        canRegister={canRegister}
        requiresInvite={requiresInvite}
        canRecover={await pageMailEnabled()}
        initialMode={params.mode === 'register' && canRegister ? 'register' : 'login'}
        instance={instance}
        messages={authMessages(catalogs[locale])}
        aside={<AuthArt t={t} />}
      />
    </main>
  );
}
```

- [x] **Step 3: Write the island**

Replace the whole `apps/web/app/auth/mobile/MobileAuth.tsx` with:

```tsx
'use client';

import { registerStepBefore } from '@saldo/core';
import { makeTranslator } from '@saldo/i18n/translate';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../../src/client/authClient';
import { log } from '../../../src/client/log';
import { type AuthMessage, describeAuthError } from '../../../src/features/auth/authErrors';
import { useRegistration } from '../../../src/features/auth/useRegistration';
import type { AuthMessages } from '../../../src/i18n/authMessages';
import type { InstanceInfo } from '../../../src/server/instance';
import { AuthErrorLine, BackButton, PasskeyWait } from '../../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../../src/ui/auth/AuthSplit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { RegisterScreen } from '../../../src/ui/auth/RegisterScreen';
import { Button } from '../../../src/ui/Button';
import { Icon } from '../../../src/ui/Icon';

interface Props {
  redirectUri: string;
  state: string;
  canRegister: boolean;
  requiresInvite: boolean;
  canRecover: boolean;
  initialMode: 'login' | 'register';
  instance: InstanceInfo;
  messages: AuthMessages;
  /** `AuthArt`, drawn by the server page. It hides at phone width (E6). */
  aside: ReactNode;
}

/**
 * §9.3 steps 4–5. The ceremony runs here because the app has no `navigator.credentials`; on success a
 * one-time token is minted and travels back in the deep link, single use, one minute, stored hashed.
 * The app cannot read this browser's cookie, which is the whole reason the token exists.
 * Redesign 3.7 (E16, B7, B8): the frame and the register flow of `/register`.
 */
export function MobileAuth({
  redirectUri,
  state,
  canRegister,
  requiresInvite,
  canRecover,
  initialMode,
  instance,
  messages,
  aside,
}: Props) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<AuthMessage | null>(null);
  /** Set once the ceremony has left a session here: from then on the only thing left is the handoff. */
  const [signedIn, setSignedIn] = useState(false);
  const [handedOff, setHandedOff] = useState(false);
  const loginHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const loginErrorRef = useRef<HTMLDivElement | null>(null);

  /**
   * The two lines that explain most failed ceremonies before anything is clicked: WebAuthn needs a
   * secure context, and a browser without a platform authenticator cannot run it at all. Both look
   * like "the button does nothing" from the phone.
   */
  useEffect(() => {
    log('auth', 'the sign-in page is ready', {
      mode: initialMode,
      canRegister,
      requiresInvite,
      redirectScheme: redirectUri.split(':')[0],
      secureContext: window.isSecureContext,
      webauthn: typeof window.PublicKeyCredential !== 'undefined',
      origin: window.location.origin,
    });
  }, [initialMode, canRegister, requiresInvite, redirectUri]);

  useEffect(() => {
    if (loginError !== null) loginErrorRef.current?.focus();
  }, [loginError]);

  /** The ceremony left this browser holding a session; the app gets a one-time token instead. */
  const handOff = async (fail: (code: string) => void) => {
    log('auth', 'the ceremony left a session here, minting the handoff token');
    setSignedIn(true);
    const { data, error } = await authClient.oneTimeToken.generate();
    if (error !== null || data === null) {
      log('auth', 'the server would not mint a handoff token', {
        status: error?.status,
        message: error?.message,
      });
      // The ceremony succeeded: the account exists and this browser is signed in. Sending the person
      // back to «Crea la passkey» would be a dead end, because that button can only answer `email_taken`
      // from here. The only thing missing is the token, so the only thing offered is minting it again.
      fail('handoff_failed');
      return;
    }
    const url = new URL(redirectUri);
    url.searchParams.set('ott', data.token);
    url.searchParams.set('state', state);
    // The scheme only. The whole point of the token is that nothing but the app ever reads it, and a
    // console is somewhere it would be readable.
    log('auth', `handing back to ${url.protocol}//${url.host}${url.pathname}`);
    setHandedOff(true);
    window.location.href = url.toString();
  };

  const flow = useRegistration({
    requiresInvite,
    initialInvite: '',
    onCreated: () => handOff((code) => flow.refuse(code)),
  });

  // A change of mode swaps the whole screen: the focus goes to the new heading.
  const shownMode = useRef(mode);
  useEffect(() => {
    if (shownMode.current === mode) return;
    shownMode.current = mode;
    (mode === 'register' ? flow.headingRef : loginHeadingRef).current?.focus();
  }, [mode, flow.headingRef]);

  const failLogin = (code: string | undefined) => {
    setLoginError(describeAuthError(code));
    setSigningIn(false);
  };

  const signIn = async () => {
    setLoginError(null);
    setSigningIn(true);
    log('auth', 'asking the browser for a passkey');
    const { error } = await authClient.signIn.passkey();
    if (error !== null) {
      const code = 'code' in error ? error.code : undefined;
      log('auth', 'the passkey ceremony failed', { status: error.status, code });
      failLogin(typeof code === 'string' ? code : undefined);
      return;
    }
    await handOff(failLogin);
  };

  const retryLogin = async () => {
    setLoginError(null);
    setSigningIn(true);
    await handOff(failLogin);
  };

  if (handedOff) {
    return (
      <AuthSplit instance={instance} aside={aside}>
        <div className={kit.done}>
          <span className={kit.check}>
            <Icon name="check" size={26} />
          </span>
          <h1 className={kit.title}>{t('web.auth.mobileDoneTitle')}</h1>
          <p className={kit.lede}>{t('web.auth.mobileDoneBody')}</p>
        </div>
      </AuthSplit>
    );
  }

  if (mode === 'login') {
    const control = () => {
      if (signedIn) {
        return (
          <Button
            icon="key"
            busy={signingIn}
            busyLabel={t('common.loading')}
            onClick={() => void retryLogin()}
          >
            {t('common.retry')}
          </Button>
        );
      }
      if (signingIn) {
        return (
          <PasskeyWait
            title={t('web.auth.passkeyWaitingTitle')}
            body={t('web.auth.passkeyWaitingBody')}
          />
        );
      }
      return (
        <Button icon="key" onClick={() => void signIn()}>
          {t('sync.signIn')}
        </Button>
      );
    };
    return (
      <AuthSplit instance={instance} aside={aside}>
        <h1 className={kit.title} ref={loginHeadingRef} tabIndex={-1}>
          {t('web.auth.mobileSignInTitle')}
        </h1>
        <p className={kit.lede}>{t('web.auth.mobileSignInBody')}</p>
        {control()}
        {loginError === null ? null : (
          <AuthErrorLine ref={loginErrorRef} message={loginError} t={t} />
        )}
        {/* Only where the server can mail; the ceremony this page waits for cannot be finished by a link
            opened in another browser, so the way back is a line of text, not a link. */}
        {canRecover ? (
          <p className={`${kit.hint} ${kit.centred}`}>
            {t('web.auth.recoverMobileHint', { host: instance.host })}
          </p>
        ) : null}
        {canRegister ? (
          <>
            <div className={kit.or}>{t('web.auth.or')}</div>
            <p className={kit.links}>
              <span>
                {t('web.auth.noAccount')}{' '}
                <button
                  type="button"
                  className={`${kit.link} ${kit.strong}`}
                  disabled={signingIn}
                  onClick={() => {
                    setLoginError(null);
                    flow.clear();
                    setMode('register');
                  }}
                >
                  {t('web.auth.registerLink')}
                </button>
              </span>
            </p>
          </>
        ) : null}
      </AuthSplit>
    );
  }

  const back =
    registerStepBefore(flow.steps, flow.step) === null ? null : (
      <BackButton label={t('common.back')} onClick={flow.back} />
    );
  return (
    <AuthSplit instance={instance} back={back} aside={aside}>
      <RegisterScreen
        flow={flow}
        t={t}
        signIn={
          <button
            type="button"
            className={`${kit.link} ${kit.strong}`}
            onClick={() => {
              flow.clear();
              setMode('login');
            }}
          >
            {t('web.auth.signInLink')}
          </button>
        }
        retry={
          signedIn
            ? {
                label: t('common.retry'),
                onClick: () => {
                  flow.clear();
                  flow.setBusy(true);
                  void handOff((code) => flow.refuse(code));
                },
              }
            : undefined
        }
      />
    </AuthSplit>
  );
}
```

- [x] **Step 4: Delete the old step rule**

Run: `git grep -n "features/auth/registerSteps" -- apps/web`
Expected: no line.

Run: `git rm -- apps/web/src/features/auth/registerSteps.ts`

- [x] **Step 5: Typecheck, unit tests and format**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter web test`
Expected: every file passes. `src/server/auth/registrationContext.test.ts` and
`src/features/auth/registrationBody.test.ts` still pass: the context string does not change.

Run: `rtk proxy pnpm exec biome check --write apps/web/app/auth/mobile apps/web/e2e/auth.spec.ts`
Expected: no `lint/…` line.

- [x] **Step 6: Run the spec**

Run: `rtk proxy pnpm --filter web e2e auth.spec.ts`
Expected: every test passes, the new phone case too.

- [x] **Step 7: Commit**

```bash
git commit -m "feat(web): the phone's sign-in page in the redesign v2 frame, invite first" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/app/auth/mobile/page.tsx apps/web/app/auth/mobile/MobileAuth.tsx apps/web/src/features/auth/registerSteps.ts apps/web/e2e/auth.spec.ts
```

---

### Task 8: The full Playwright suite

These specs use `createMember` (the register order of Task 6) or `finishOnboarding` (unchanged here; 3.7c changes
it). The `setup` project (`01-setup.spec.ts`) runs before all of them. Every spec except `02-first-invite.spec.ts`
depends on the helpers:

| Spec | Helper |
| --- | --- |
| `01-setup.spec.ts` | `finishOnboarding` |
| `accounts-goals.spec.ts` | `createMember` |
| `admin.spec.ts` | `createMember`, and its own register steps (Task 6) |
| `auth.spec.ts` | `createMember`, `fillInvite`, `fillIdentity` |
| `budgets-categories-tags.spec.ts` | `createMember` |
| `change-email.spec.ts` | `createMember` |
| `command-palette.spec.ts` | `createMember` |
| `empty-states.spec.ts` | `createMember` |
| `home-stats.spec.ts` | `createMember` |
| `import.spec.ts` | `createMember` |
| `profile.spec.ts` | `createMember` |
| `recurrences.spec.ts` | `createMember` |
| `shell.spec.ts` | `createMember`; it opens `/login` signed out (now `/login?next=…`, the regex has no `$`) |
| `transactions.spec.ts` | `createMember` |

- [x] **Step 1: Make sure no spec still waits for the autofill or the old order**

Run: `git grep -n "autofill\|fill('Zio')\|nameLabel')).fill(options" -- apps/web/e2e`
Expected: no line.

- [x] **Step 2: Run the full suite**

Run: `rtk proxy pnpm --filter web e2e`
Expected: every test passes. Read the list of results: a skipped test is not a pass. Write the counts in
«Report».

If a spec of another plan fails, read its failure before you change anything. A failure that this plan caused
(the register order, the button instead of the autofill, `?next=` in a URL that a test matches with `$`) is
yours: fix it in the smallest way, in that spec only, and name the change in «Report». Any other failure: stop
and report.

- [x] **Step 3: Commit the fixes, if any**

Commit only the spec files that you changed, with their exact paths:

```bash
git commit -m "test(web): the e2e suite follows the redesign v2 register and sign in" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <the exact spec paths>
```

---

### Task 9: Keys and files that stop being read

Do not delete anything here: 3.7e does (B15).

- [x] **Step 1: The keys**

Run each command. A key with no line outside the locales has no reader:

```bash
git grep -nE "recoverSent([^A-Za-z]|$)" -- apps packages ':!**/locales/**'
git grep -n "sync.createAccount" -- apps packages ':!**/locales/**'
git grep -n "common.stepOf" -- apps packages ':!**/locales/**'
git grep -n "sync.cancelled" -- apps packages ':!**/locales/**'
git grep -n "web.auth.passkeyAccount" -- apps packages ':!**/locales/**'
```

Expected: no line for `recoverSent` (3.7a A10: `recoverSentBody` replaces it). `sync.createAccount` stays read by
the phone (`apps/mobile/src/features/server/ServerSignIn.tsx`). `common.stepOf` stays read by `/setup` (3.7c) and
the phone. `sync.cancelled` stays read by `authErrors.ts` and the phone. `web.auth.passkeyAccount` is read now
(`RegisterScreen.tsx`). Write the result in «Keys and files that stop being read» below.

- [x] **Step 2: The CSS classes and the asset**

Run each command:

```bash
for c in rocky textLink switchLine done passkeyArt secondaryLink hint centred or column title lede form fields check; do printf '%s: ' "$c"; git grep -lE "styles\.$c\b|authStyles\.$c\b" -- apps/web/app apps/web/src | tr '\n' ' '; echo; done
git grep -n "rocky/idle" -- apps/web
```

Expected: no file for `rocky`, `textLink`, `switchLine` and `done` (they were read only by the login page, the old
register flow and the old phone page). No line for `rocky/idle`. Write the result below. A class that a file still
reads stays.

---

### Task 10: Gates and screens

- [x] **Step 1: Lint, typecheck, tests**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.` If Biome reports only the
order of imports or the format, run `rtk proxy pnpm exec biome check --write <the files it names>`, run the lint
again, and commit the fix with a pathspec (`style(web): …`).

Run: `rtk proxy pnpm typecheck --force`
Expected: every task successful, no `error TS`.

Run: `rtk proxy pnpm test --force`
Expected: every package passes. Write the `web` count in «Report».

- [x] **Step 2: Look at the screens**

Start the web app (`docs/self-hosting.md`, or the memory recipe of the repository). Open `/login`, `/recover`,
`/register`, `/register?invite=AAAA-BBBB-CCCC-DDDD` and `/auth/mobile?redirect_uri=saldo%3A%2F%2Fauth&state=x` at
1280, 1024, 834 and 390 px, in the light and the dark theme (the system setting: the auth pages have no saved
theme). Make sure that:

- at 1280 the columns are equal; at 1024 the right column is narrower; at 834 and 390 there is one column and no
  art column;
- the bar shows the brand and the instance name; the version line is under the form column;
- the dots, the «Indietro» row, the waiting box (press a passkey button and leave the prompt open), the inline
  errors and the account line match the mockup;
- no text clips, and the console shows no error;
- `/email-verified`, `/email-change`, `/recover/confirm?token=x` and `/oauth/consent` keep their old centred column
  (B3).

Write what you saw in «Report».

- [x] **Step 3: Tick the boxes, fill «Report», commit this plan**

```bash
git commit -m "docs(plans): tick redesign 3.7b" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-7b-access-web-auth.md
```

## Report

Filled in on 2026-12-06.

- Commits (hash and subject):
  - `4226f009` feat(web): the return path after a sign-in
  - `b187a6de` feat(web): the string group of the auth pages
  - `f1cf8e59` feat(web): the frame of the auth pages
  - `cc43b547` feat(web): sign in without an email field, in the redesign v2 frame
  - `48d6b0f0` feat(web): «Ho perso la passkey» in the redesign v2 frame
  - `61fb8117` feat(web): register with the invite code first, in the redesign v2 frame
  - `6504b836` feat(web): the phone's sign-in page in the redesign v2 frame, invite first
  - `c723076c` fix(web): the auth frame fills the window under a centring layout
  - the commit of this plan: docs(plans): tick redesign 3.7b
- Test counts:
  - `web` unit: 136 files passed, 1 skipped; 742 tests passed, 3 skipped. `pnpm test --force`: 8 of 8 tasks
    pass (core 639, ui 34, i18n 43, mobile 264, web 742).
  - Playwright, Task 4: `auth.spec.ts` + `admin.spec.ts` 34 passed, 1 skipped. Task 5: `auth.spec.ts` 14 passed.
    Task 6: 38 passed, 1 skipped. Task 7: `auth.spec.ts` 19 passed. After the frame fix: `auth.spec.ts` 19 passed.
  - Full suite, Task 8: 120 passed, 1 skipped, 0 failed. The skipped test is the `test.fixme` of
    `admin.spec.ts` («a setting locked by the environment…»): it was skipped before this plan.
- Specs of other plans that this plan changed, and why: none. The full suite passed with the helpers of Task 6.
- The screens of Task 10 Step 2: a scratch Playwright script (not committed) ran the setup with a virtual
  authenticator on its own database and server, then took screenshots of `/login`, `/recover`, `/register`,
  `/register?invite=AAAA-BBBB-CCCC-DDDD`, a good `?invite=`, the who step with an error, the passkey step, the
  closed window, the waiting box, and `/auth/mobile` (sign in and register), at 1280, 1024, 834 and 390 px, in the
  light and the dark scheme.
  - At 1280 px the columns are 640 and 640 px. At 1024 px they are 614 and 410 px. At 834 and 390 px there is one
    column and no art column. No page scrolls sideways, and no element clips its text.
  - The bar shows the brand and «· Casa E2E». The version line is at the foot of the form column. The dots, the
    «Indietro» row, the waiting box, the inline errors and the account line show as the plan describes. A long
    email wraps in the account line.
  - The console shows one error in each run: the 403 of `/api/auth/invite/check` for the bad code. That is the
    expected refusal, not a page error.
  - `/email-verified` and `/recover/confirm?token=x` keep the old centred column. `/email-change` and
    `/oauth/consent` send a browser with no session to `/login`, so the script saw the frame there.
  - `/recover` shows the «recovery off» state only: the screen server has no SMTP. The e2e recovery test covers the
    form and the sent heading.
  - The first run showed a bug: the frame was centred and only as wide as its content. See below.
- Anything that differs from this plan, and why:
  - Task 3, `AuthKit.tsx`: `dotClass` returns `string | undefined`. A CSS module class is `string | undefined`
    under `noUncheckedIndexedAccess`, so `return kit.dot` did not typecheck. The plan text is fixed.
  - Task 3, `auth.module.css`: `.page:has([data-auth-split])` also sets `place-items: normal`. Chromium applies
    `justify-items` to the children of a block container, so `place-items: center` of the layout still centred the
    frame and shrank it to its content. The Playwright cases did not see it: they check visibility, not width.
    Fixed in `c723076c`. The plan text is fixed. The layouts of `/setup` and `/onboarding` get the fix too.
  - Task 8 Step 1: the grep is not empty. It finds the two comments «the login page has no autofill» that Task 4
    adds to `admin.spec.ts`, and `support/members.ts:85`, which is the name field in the new order (after the
    code). No spec waits for the autofill or uses the old order.
  - Task 9 Step 2: the command does not work on macOS (`git grep -E` has no `\b`). The results below come from a
    check of the files that import `auth.module.css`.

## Keys and files that stop being read

Plan 3.7e deletes these when their last reader goes. Fill in the results of Task 9.

- Keys (expected): `web.auth.recoverSent`.
- CSS classes of `apps/web/app/(auth)/auth.module.css` (expected): `.rocky`, `.textLink`, `.switchLine`, `.done`.
- Asset (expected): `apps/web/public/rocky/idle.png`.

Results of Task 9 (2026-12-06):

- Keys: `web.auth.recoverSent` has no reader. `sync.createAccount` stays read by the phone
  (`ServerSignIn.tsx`). `common.stepOf` stays read by `/setup` and the phone (`Stepper.tsx`). `sync.cancelled`
  stays read by `authErrors.ts`, `authMessages.ts`, `/setup` and the phone. `web.auth.passkeyAccount` is read by
  `RegisterScreen.tsx`.
- CSS classes with no reader: `.rocky`, `.textLink`, `.switchLine`, `.or`. `.done` is still read by
  `/email-change`, `/email-verified` and `/setup`: it stays. `.or` was read only by the old login page and the old
  phone page.
- Asset with no reader: `apps/web/public/rocky/idle.png`.
- The command of Task 9 Step 2 is wrong on macOS: `git grep -E` does not know `\b`, so every class shows no file.
  Use `git grep -P`, and check only the files that import `auth.module.css` (other modules have a `title` too).

## Interfaces for plan 3.7c

Plan 3.7c (web first run and `/setup`) reuses these. They exist after this plan. 3.7c may add parts to
`apps/web/src/ui/auth/` but must not change these props.

| Name | Path | Shape |
| --- | --- | --- |
| `AuthSplit` | `apps/web/src/ui/auth/AuthSplit.tsx` | `({ instance: InstanceInfo; back?: ReactNode; aside: ReactNode; asideNarrow?: 'hide' \| 'above'; children: ReactNode })`. No state: a server page or a client island draws it. It draws the bar (`Brand` with `instance.name`), the «Indietro» row (36 px, kept when empty), the question column (max 440 px), the version line (`AuthFooter`), and the right column. Below 900 px the right column hides (`hide`, default) or goes above the form (`above`, for the first-run preview). |
| `AsideNarrow` | same file | `'hide' \| 'above'` |
| `AuthArt` | `apps/web/src/ui/auth/AuthArt.tsx` | `({ t: Translate })`: the right column of sign in, recover, register — and `/setup` (E14). |
| `StepDots` | `apps/web/src/ui/auth/AuthKit.tsx` | `({ position: StepPosition; label: string })`: pass `firstRunStepPosition(...)` and `t('onboarding.step', position)`. |
| `BackButton` | same file | `({ label: string; onClick: () => void })`: put it in `AuthSplit`'s `back`. |
| `BackLink` | same file | `({ href: string; label: string })` |
| `PasskeyWait` | same file | `({ title: string; body: string })`: `/setup`'s passkey step can use `web.auth.passkeyWaitingTitle` / `Body`. |
| `InlineError` | same file | `({ title?: string; body: string; ref?: Ref<HTMLDivElement> })`: `role="alert"`, `tabIndex={-1}`; focus it when it shows. |
| `AuthErrorLine` | same file | `({ message: AuthMessage; t: Translate; ref?: Ref<HTMLDivElement> })`: an error of `describeAuthError`; a closed prompt shows only its body. |
| `AccountLine` | same file | `({ text: string })` |
| Classes | `apps/web/src/ui/auth/authUi.module.css` | `title`, `lede`, `form`, `fields`, `hint`, `centred`, `or`, `links`, `link`, `strong`, `switchLine`, `done`, `check` (and the private classes of the kit). |
| The layout rule | `apps/web/app/(auth)/auth.module.css` | `.page:has([data-auth-split])`: the layouts of `/setup` and `/onboarding` use `styles.page`, so a page that draws `AuthSplit` fills the window with no change to those layouts. |
| `authMessages` | `apps/web/src/i18n/authMessages.ts` | `AuthMessages` = `web.auth` (whole), `sync.signIn`, `sync.cancelled`, `onboarding.step`, `common.back`, `common.continue`, `common.loading`, `common.retry`. 3.7c adds `setup` for `/setup`. |
| `CANCELLED_MESSAGE` | `apps/web/src/features/auth/authErrors.ts` | `{ titleKey: 'sync.cancelled', bodyKey: 'web.auth.cancelledBody' }` |
| `returnPathParam`, `withReturnPath` | `apps/web/src/features/auth/returnPath.ts` | `(value: string \| string[] \| undefined) => string \| null`; `(path: '/login' \| '/register', next: string \| null) => string` |
| e2e helpers | `apps/web/e2e/support/auth.ts`, `support/members.ts` | `fillInvite` is step 1, `fillIdentity` is the who step. `createMember` registers in the new order, then waits for `/onboarding` and calls `finishOnboarding` (3.7c changes `support/onboarding.ts` only). |
