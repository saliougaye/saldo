# Redesign v2 — 3.7e Access: review fixes and cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the seven findings of the 3.7 review, move the MCP consent answer to tRPC, remove the last Server
Action and the `serverActions` config, move the import duplicate check into core, delete what 3.7 left without a
reader, fix the spec leftovers, and close `docs/redesign.md` §3.7 and §1.6.

**Architecture:** Three phases. Phase A adds four pure rules to `@saldo/core`, test first. Phase B has two tracks
that run at the same time: the web track and the phone track. Each track calls the new core rules and fixes its
own findings. Phase C deletes dead code, fixes the docs and runs every gate. No phase changes a screen, except in the
error cases that the findings name.

**Tech Stack:** pnpm, Biome, TypeScript, Vitest, Jest (phone), Playwright, tRPC 11, Better Auth, Astro (`apps/site`).

**Branch:** `redesign/3-7-access` (already checked out). Do not push.

**Sources:**
- `docs/redesign.md` §1.6, §3.7, §4, §5.
- The «Report» and «Keys that stop being read» sections of
  `docs/superpowers/plans/2026-12-06-redesign-3-7{a,b,c,d}-*.md`.
- The 3.7 decisions file, above all E15:
  `/private/tmp/claude-501/-Users-saliougaye-sandbox-saldo/ac3e6294-7f64-4169-a510-1609990a89c2/scratchpad/3-7-decisions.md`.
- The 3.7 review, with 7 findings (R1–R7 in this plan):
  `/private/tmp/claude-501/-Users-saliougaye-sandbox-saldo/ac3e6294-7f64-4169-a510-1609990a89c2/scratchpad/3-7-review.md`.

## Order

| Phase | Tasks | Who | Runs |
| --- | --- | --- | --- |
| A (core) | 1–5 | one agent | first, alone |
| B (web) | 6–13 | one agent | after A, at the same time as B (phone) |
| B (phone) | 14–16 | one agent | after A, at the same time as B (web) |
| C (cleanup) | 17–23 | one agent | after both B tracks are committed |

Only the web track runs Playwright in phase B. Only one Playwright run may be active at a time.

## Rules for this plan

- **Re-run every search before you delete.** Review fixes of 3.7 can land on this branch before this plan runs.
  Each deletion step gives a search. Run it again just before you delete, and read each hit. A file, a class or a
  key goes only when the search finds no reader. A hit in a comment counts: change the comment.
- **Allowed paths, phase A (core):**
  - Modify: `packages/core/src/money.ts`, `packages/core/src/money.test.ts`, `packages/core/src/returnPath.ts`,
    `packages/core/src/returnPath.test.ts`, `packages/core/src/io/importPlan.ts`,
    `packages/core/src/io/importPlan.test.ts`, `packages/core/src/io/fingerprint.ts`,
    `packages/core/src/io/fingerprint.test.ts`; this plan file.
- **Allowed paths, phase B (web):**
  - Create: `apps/web/src/server/trpc/routers/consent.ts`, `apps/web/src/server/trpc/routers/consent.test.ts`,
    `apps/web/app/(auth)/oauth/consent/layout.tsx`.
  - Modify: `apps/web/app/onboarding/FirstRunFlow.tsx`;
    `apps/web/src/server/write/{onboarding.ts,import.ts,settings.ts,settings.test.ts}`;
    `apps/web/src/server/trpc/routers/profile/preferences.test.ts`;
    `apps/web/src/server/auth/{registration.ts,registration.test.ts,policy.ts}`;
    `apps/web/src/server/setup/{write.ts,write.test.ts}`; `apps/web/src/server/trpc/{init.ts,router.ts}`;
    `apps/web/src/server/trpc/routers/{setup.ts,setup.test.ts}`; `apps/web/app/setup/SetupFlow.tsx`;
    `apps/web/e2e/01-setup.spec.ts` (one comment); `apps/web/app/(auth)/oauth/consent/ConsentForm.tsx`;
    `apps/web/src/features/consent/consentView.ts` (one comment); this plan file.
  - Delete: `apps/web/src/server/setup/rateLimit.ts`.
- **Allowed paths, phase B (phone):**
  - Modify: `apps/mobile/app/(onboarding)/balance.tsx`,
    `apps/mobile/src/features/onboarding/importOnboarding.ts`, `apps/mobile/src/io/importService.ts`.
  - The phone track does **not** edit this plan file: two agents would commit each other's ticks. It reports its
    results in its last reply. Task 17 copies them here.
- **Allowed paths, phase C (cleanup):**
  - Delete: `apps/web/app/(auth)/oauth/consent/actions.ts`, `apps/web/src/ui/Steps.tsx`,
    `apps/web/src/ui/Steps.module.css`, `apps/web/public/rocky/idle.png`, and a leftover of `AccountTypeGrid` under
    `apps/mobile/src/**` if Task 20 finds one.
  - Modify: `apps/web/next.config.ts`; `apps/web/app/(auth)/auth.module.css`; the comment files of Task 18;
    `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts` (unread keys only);
    `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`; `docs/superpowers/specs/2026-11-19-web-client-trpc.html`;
    `docs/redesign.md`; this plan file.
- **Behaviour.** Only Tasks 6–16 change behaviour, and only as each task says. A deletion never changes
  behaviour. If a deletion would change behaviour, stop and report.
- **Commits.** Conventional Commits. Commit with a pathspec only:
  `git commit -m "<subject>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <paths>`.
  Before the first commit of a new file, run `git add -- <that path>`. Remove a file with `git rm -- <that path>`.
  Never use `git add -A`, `git add .`, `git commit -a`, `git stash`, `git reset`, `git checkout` or `git restore`.
  If `index.lock` blocks a commit, wait a few seconds and try again. Do not push.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **One test file.** Core: `rtk proxy pnpm --filter @saldo/core exec vitest run <path>`. Web:
  `rtk proxy pnpm --filter web exec vitest run <path>`. Phone: `rtk proxy pnpm --filter mobile test -- <path>`.
  Do not pass a file after `--` to `pnpm --filter web test`: that runs the whole suite.
- **Playwright.** Run `rtk proxy pnpm --filter web e2e <spec file name>`, without `--`. Before each run, run
  `pgrep -fl "playwright test"`. If another run is active, wait.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run them unfiltered with
  `rtk proxy`. If you do not have `rtk`, drop the `rtk proxy` prefix.
- **Searches.** Use `git grep` over `apps` and `packages`. Leave out `apps/mobile/.expo`. macOS `grep` has no `-P`
  and `git grep -E` has no `\b`: use the patterns that the steps give.
- **Docs.** Write new doc text in STE (AGENTS.md «Writing docs»).

## Decisions

Decided by the user (do not ask again):

- 2026-12-06: web CSV import and web recurrence editing are in scope; web `/profile` opens on Preferenze.
- 2026-12-06: the «Annulla» window is 60 s; archived accounts are out of net worth; account «Entrate»/«Uscite»
  exclude transfers.

From the 3.7 decisions file. The planner took them on 2026-12-06. **The user has not confirmed them yet.**

- **E15** Onboarding and consent leave Server Actions. Onboarding moved in 3.7c. Consent moves here, with no visible
  change, so §1.6 closes and the `serverActions` config goes. The auth routes that set a cookie stay route handlers.
- **E14** `/setup` uses tRPC. This plan changes how (H11).
- **E5, A8** The safe return path. This plan makes it stricter (H9).

## Decisions made while writing this plan

The planner took these decisions on 2026-12-06. **The user has not confirmed them.**

- **H1 Consent procedure.** `consent.answer` is a `userProcedure` in a new `routers/consent.ts`. Its input is
  `{ query, accept, scopes }`. It calls `submitConsent` unchanged, with `ctx.user.id`. The form calls it through the
  plain client (`useTRPCClient().consent.answer.mutate`), not through `useMutation`. Why: the global `MutationCache`
  handler sends `UNAUTHORIZED` to `/login`, and that `/login` has no signed query. With the plain client every
  refusal shows «failed» on the page, as today. No visible change.
- **H2 Provider.** A new `app/(auth)/oauth/consent/layout.tsx` wraps the page in `TRPCReactProvider` and draws
  nothing else. The `(auth)` layout keeps the frame.
- **H3 Query size.** `query` is at most 16 384 characters. Node refuses a request line above 16 KB, so a real
  signed query is never longer.
- **H4 «Another user's request».** The plugin signs the OAuth parameters, not the session (`signParams` in
  `@better-auth/oauth-provider` 1.7.7). So a signed query is not bound to a user. The guard is that the input has no
  user id, and the consent row is the session user's. The test sends Ada's query as Bob and checks that only Bob has
  a row.
- **H5 «Bad or expired request id».** Consent has no request id. The signed query (`sig`, `exp`) is the request. The
  tests send a tampered, an unsigned, a meaningless and an expired query. Each one goes back to the consent page and
  writes nothing.
- **H6 CSP.** `form-action 'self'` stays on the app pages. Only its comment changes. No behaviour change.
- **H7 Comments.** Every comment that names a Server Action changes, so `git grep -i "server action"` finds only
  history in the specs and plans.
- **H8 R1 rule.** `balanceBufferForCurrency(buffer, currency)` in `packages/core/src/money.ts`. It keeps the sign and
  only the decimals that the currency has. The web and the phone call it on a currency change.
- **H9 R2 rule.** `safeReturnPath` refuses `%2e`, `%2f` and `%5c` (any case) in the path part. The query and the
  hash keep them. No app path needs an encoded dot, slash or backslash, so a refusal is simpler than a decode.
- **H10 R3 rule.** `completeRegistration` reads the account count once. The «first account» decision and the
  «invite required» decision use that one number (`inviteRequired` in `policy.ts`). A first account that loses the
  race spends no invite, so its code stays usable. The person is refused and can register again with the code.
- **H11 R4 choice.** `setup.saveServer` accepts only the admin. The wizard checks step 2 in the browser, and saves it
  right after the passkey ceremony of step 3 signs the browser in. Why this option: the racer who loses has no
  session (3.7c removes the account before the passkey and the session exist), so it can never write. «Refuse once
  an admin with completed setup exists» does not help: both racers save before any account exists. The procedure
  has no count guard: an admin can change the same two settings in `/admin/settings`. The rows get
  `updated_by` = the admin. Visible change: a save error shows on step 3 after the passkey, not on step 2. Then the
  button retries the save only, not the ceremony.
- **H12 R5.** After H11 no `/setup` call runs without a session. The `/setup` limiter (`setup/rateLimit.ts`) and
  `publicProcedure` lose their last reader, and go. The remaining calls without a session are Better Auth's own,
  with Better Auth's limiter and the same `X-Forwarded-For` rule. No start-up warning is added. These lines of
  `docs/self-hosting.md` tell the admin to set `TRUSTED_PROXIES`: line 45 (the Configuration table), lines 88–90
  (step 5 and its warning), lines 830–835 (the rate-limit note and its warning).
- **H13 R6 rule.** `importOpeningBalances(plan, today, current)` in `packages/core/src/io/importPlan.ts`. It walks
  `plan.newAccounts`. A name without a typed balance keeps its history, so its opening balance is 0. It returns null
  when a result is not a safe integer. The web answers `invalid`. The phone throws a `RangeError` (its keypad caps
  the digits, so this cannot happen).
- **H14 R7.** No new test: AGENTS.md says no tests for constants. The cases of `settings.test.ts` and
  `preferences.test.ts` use `CYCLE_START_DAY_MAX` in place of 28, 29 and 31.
- **H15 Duplicate check.** `storedFingerprints(accounts, transactions)` in `packages/core/src/io/fingerprint.ts`.
  The web calls it in `contextOf`. The phone keeps `existingFingerprints(repos)` as a one-line loader that passes
  the repositories' live rows to core. Its two tests stay: they prove the loader on a real database.
- **H16 Spec history.** The «As built» lines of the POC spec are history. A line that names a deleted function gets
  a short note, not a rewrite. The token `panelWidth` (§17.1.7) is not a function, so it stays.
- **H17 Ticks.** §3.7 Web, Expo and Both get a tick. Tests stays open with the note of §3.3–3.6. §1.6 gets a tick.

## File structure

| Path | Phase | Change |
| --- | --- | --- |
| `packages/core/src/money.ts`, `money.test.ts` | A | Add `balanceBufferForCurrency` (R1). |
| `packages/core/src/returnPath.ts`, `returnPath.test.ts` | A | Refuse encoded dot, slash, backslash (R2). |
| `packages/core/src/io/importPlan.ts`, `importPlan.test.ts` | A | Add `importOpeningBalances` (R6). |
| `packages/core/src/io/fingerprint.ts`, `fingerprint.test.ts` | A | Add `storedFingerprints`. |
| `apps/web/app/onboarding/FirstRunFlow.tsx` | B web | Call `balanceBufferForCurrency` (R1). |
| `apps/web/src/server/write/onboarding.ts` | B web | Call `importOpeningBalances` (R6). |
| `apps/web/src/server/write/import.ts` | B web | Call `storedFingerprints`; delete `knownFingerprints`. |
| `apps/web/src/server/write/settings.ts` + 2 tests | B web | `CYCLE_START_DAY_MAX` (R7). |
| `apps/web/src/server/auth/{registration.ts,policy.ts}` + test | B web | One count (R3). |
| `apps/web/src/server/setup/write.ts`, `trpc/routers/setup.ts`, `app/setup/SetupFlow.tsx` + tests | B web | Admin-only server step (R4, R5). |
| `apps/web/src/server/setup/rateLimit.ts`, `trpc/init.ts` | B web | Delete the limiter and `publicProcedure`. |
| `apps/web/src/server/trpc/routers/consent.ts` + test, `router.ts` | B web | `consent.answer`. |
| `apps/web/app/(auth)/oauth/consent/{layout.tsx,ConsentForm.tsx}` | B web | The form calls tRPC. |
| `apps/mobile/app/(onboarding)/balance.tsx` | B phone | Call `balanceBufferForCurrency` (R1). |
| `apps/mobile/src/features/onboarding/importOnboarding.ts` | B phone | Call `importOpeningBalances` (R6). |
| `apps/mobile/src/io/importService.ts` | B phone | Call `storedFingerprints`. |
| `apps/web/app/(auth)/oauth/consent/actions.ts`, `apps/web/next.config.ts` | C | Delete the action and the config. |
| Comments that name a Server Action | C | Modify. |
| `packages/i18n/src/locales/*.ts` | C | Delete 5 keys. |
| `apps/web/app/(auth)/auth.module.css`, `src/ui/Steps.*`, `public/rocky/idle.png` | C | Delete. |
| POC spec, tRPC spec | C | Fix the leftovers. |
| `docs/redesign.md` | C | Tick §3.7 and §1.6. |

---

## Phase A — core

### Task 1: Preflight

- [x] **Step 1: Read the sources**

Read the review file and the four «Report» sections:

```bash
cat /private/tmp/claude-501/-Users-saliougaye-sandbox-saldo/ac3e6294-7f64-4169-a510-1609990a89c2/scratchpad/3-7-review.md
for plan in docs/superpowers/plans/2026-12-06-redesign-3-7{a,b,c,d}-*.md; do
  echo "== $plan"
  sed -n '/^## Report/,$p' "$plan"
done
```

- [x] **Step 2: Check the state of the branch**

Run: `git log --oneline -15` and `git status --short`

Expected: the 3.7a–3.7d commits are there (`docs(plans): tick redesign 3.7c` or later), and nothing is staged. If
a commit after `6ec949d9` touches a file of this plan, read its diff before you start, and adjust each step that
the diff changes. Write what you adjusted in «Report».

- [x] **Step 3: Check the one Server Action**

Run: `git grep -n "'use server'" -- apps packages`

Expected: only `apps/web/app/(auth)/oauth/consent/actions.ts:1`. If another file shows, stop and report: a review
fix added a Server Action, and §1.6 cannot close.

### Task 2 (core, R1): `balanceBufferForCurrency`

**Files:**
- Modify: `packages/core/src/money.ts` (after `amountBufferToMinor`, line 90)
- Test: `packages/core/src/money.test.ts`

- [x] **Step 1: Write the failing test**

In `packages/core/src/money.test.ts`, add `balanceBufferForCurrency` to the import from `./money` (keep the names in
alphabetical order). Add this block after the `describe('sanitizeAmountInput with allowNegative', …)` block:

```ts
describe('balanceBufferForCurrency', () => {
  // Review 3.7, finding 1: the phone kept «12.50» after a change to JPY, and stored ¥12.
  it('drops the decimals that the new currency does not have', () => {
    expect(balanceBufferForCurrency('12.50', 'JPY')).toBe('12');
    expect(balanceBufferForCurrency('-12.5', 'JPY')).toBe('-12');
  });

  it('keeps the decimals that the new currency has, and the sign', () => {
    expect(balanceBufferForCurrency('12.50', 'KWD')).toBe('12.50');
    expect(balanceBufferForCurrency('-12.505', 'EUR')).toBe('-12.50');
    expect(balanceBufferForCurrency('-', 'JPY')).toBe('-');
    expect(balanceBufferForCurrency('', 'JPY')).toBe('');
  });
});
```

- [x] **Step 2: Run the test to make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/money.test.ts`
Expected: FAIL, `balanceBufferForCurrency is not a function` (or not exported).

- [x] **Step 3: Write the rule**

In `packages/core/src/money.ts`, after the closing `}` of `amountBufferToMinor` (line 90), add:

```ts

/**
 * A balance buffer after a change of currency (review 3.7, finding 1). It keeps the sign and only the decimals that
 * the new currency has, so the stored amount is the amount on the screen. The web and the phone first run call it.
 */
export function balanceBufferForCurrency(buffer: string, currency: CurrencyCode): string {
  return sanitizeAmountInput(buffer, getCurrency(currency).minorDigits, { allowNegative: true });
}
```

- [x] **Step 4: Run the test to make sure that it passes**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/money.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(core): the balance buffer after a change of currency" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/money.ts packages/core/src/money.test.ts
```

### Task 3 (core, R2): `safeReturnPath` refuses encoded dot segments

**Files:**
- Modify: `packages/core/src/returnPath.ts:29-47`
- Test: `packages/core/src/returnPath.test.ts:16-38`

- [x] **Step 1: Write the failing tests**

In `packages/core/src/returnPath.test.ts`, add these rows at the end of the `it.each` list of «refuses %s», after
`['a double slash inside the path', '/home//evil.example'],`:

```ts
    // Review 3.7, finding 2: a browser reads %2e as a dot, so these left the app pages.
    ['an encoded dot-dot segment', '/home/%2e%2e/setup'],
    ['a mixed encoded dot-dot segment', '/home/.%2E/api/auth/sign-out'],
    ['two encoded dot-dot segments', '/home/%2e%2e/%2e%2e/login?x'],
    ['an encoded dot segment', '/home/%2E./x'],
    ['an encoded slash in the path', '/home/a%2fb'],
    ['an encoded backslash in the path', '/home/a%5Cb'],
```

Add this row to the «accepts the app path %s» list, after `'/transactions?ref=https://example.com',`:

```ts
    '/transactions?ref=a%2Fb',
```

- [x] **Step 2: Run the tests to make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/returnPath.test.ts`
Expected: FAIL for the six new «refuses» rows (`expected '/home/%2e%2e/setup' to be null`, and so on).

- [x] **Step 3: Write the check**

In `packages/core/src/returnPath.ts`, replace lines 29–47 (the comment of `safeReturnPath` and the function) with:

```ts
/**
 * An encoded dot, slash or backslash (review 3.7, finding 2). A browser reads `%2e` as `.`, so `/home/%2e%2e/setup`
 * opens `/setup`. No app path needs one, so the path part refuses all three. The query keeps them.
 */
const ENCODED_PATH_CHARACTER = /%(2e|2f|5c)/i;

/**
 * The `?next=` value that `/login` and `/register` may follow after a sign-in, or null (E5, A8). Only a path of
 * this site under an app page passes: no scheme, no `//`, no `.` or `..` segment, no encoded dot, slash or
 * backslash. Null means «go to `/home`». The query and the hash stay as they are.
 */
export function safeReturnPath(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > RETURN_PATH_MAX_LENGTH) {
    return null;
  }
  if (!raw.startsWith('/') || hasUnsafeCharacter(raw)) return null;
  const queryAt = raw.search(/[?#]/);
  const path = queryAt < 0 ? raw : raw.slice(0, queryAt);
  if (path.includes('//') || ENCODED_PATH_CHARACTER.test(path)) return null;
  if (path.split('/').some((segment) => segment === '.' || segment === '..')) return null;
  const underApp = RETURN_PATH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  return underApp ? raw : null;
}
```

- [x] **Step 4: Run the tests to make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/returnPath.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git commit -m "fix(core): the return path refuses encoded dot segments" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/returnPath.ts packages/core/src/returnPath.test.ts
```

### Task 4 (core, R6): `importOpeningBalances`

**Files:**
- Modify: `packages/core/src/io/importPlan.ts` (after `importedBalances`, line 368)
- Test: `packages/core/src/io/importPlan.test.ts:10`, and the `describe('importedBalances', …)` block (ends at
  line 440)

- [x] **Step 1: Write the failing tests**

In `packages/core/src/io/importPlan.test.ts`, line 10, add `importOpeningBalances` to the import:

```ts
import {
  type ImportContext,
  type ImportPlan,
  importedBalances,
  importOpeningBalances,
  planImport,
} from './importPlan';
```

Inside the `describe('importedBalances', …)` block, after the test «leaves out what is still scheduled, as a
balance does (§5.3)» and before the `});` that closes the block (line 440), add:

```ts

  // Review 3.7, finding 6: the web and the phone each wrote this rule. It is the one rule of both apps now.
  it('opens each new account at the typed balance minus its history (§6.22)', () => {
    const plan = importPlan([
      row('My Money', 'income', 7000, '2026-08-12'),
      row('My Money', 'expense', 500, '2026-08-12'),
      row('Carta', 'expense', 1399, '2026-08-15'),
      row('My Money', 'expense', 200, '2026-09-18'),
    ]);
    const openings = importOpeningBalances(
      plan,
      '2026-09-17',
      new Map([
        ['My Money', 10000],
        ['Not in the file', 5],
      ]),
    );
    // My Money: 10000 − 6500 (the scheduled 200 is not history yet). Carta and Vuoto: no typed balance, so the
    // history is the balance and the opening is 0. A name that the plan does not create is left out.
    expect(openings).toEqual(
      new Map([
        ['My Money', 3500],
        ['Carta', 0],
        ['Vuoto', 0],
      ]),
    );
  });

  it('answers null when an opening balance is not a safe integer', () => {
    const plan = importPlan([row('Carta', 'expense', 1399, '2026-08-15')]);
    expect(
      importOpeningBalances(plan, '2026-09-17', new Map([['Carta', Number.MAX_SAFE_INTEGER]])),
    ).toBeNull();
  });
```

- [x] **Step 2: Run the tests to make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/io/importPlan.test.ts`
Expected: FAIL, `importOpeningBalances is not a function`.

- [x] **Step 3: Write the rule**

In `packages/core/src/io/importPlan.ts`, after the closing `}` of `importedBalances` (line 368), add:

```ts

/**
 * The opening balance of each new account of an import (§6.22, §6.29): the balance that the user says the account
 * holds today, minus what its imported history adds up to. So the history stays as the file has it, and today's
 * balance is the one the bank shows. A name without a typed balance keeps its history as its balance: its opening
 * balance is 0. Null when a result is not a safe integer. The web and the phone first run use it (review 3.7,
 * finding 6).
 */
export function importOpeningBalances(
  plan: ImportPlan,
  today: LocalDate,
  current: ReadonlyMap<string, MinorUnits>,
): Map<string, MinorUnits> | null {
  const imported = importedBalances(plan, today);
  const openings = new Map<string, MinorUnits>();
  for (const name of plan.newAccounts) {
    const history = imported.get(name) ?? 0;
    const opening = (current.get(name) ?? history) - history;
    if (!Number.isSafeInteger(opening)) return null;
    openings.set(name, opening);
  }
  return openings;
}
```

`LocalDate` and `MinorUnits` are already imported at the top of the file (lines 1 and 4).

- [x] **Step 4: Run the tests to make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/io/importPlan.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(core): one rule for the opening balances of an import" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/io/importPlan.ts packages/core/src/io/importPlan.test.ts
```

### Task 5 (core, 3.6 leftover): `storedFingerprints`

Today `knownFingerprints` (`apps/web/src/server/write/import.ts:134-158`) copies the phone's `existingFingerprints`
(`apps/mobile/src/io/importService.ts:21-43`). This task writes the one rule. Tasks 9 and 16 call it.

**Files:**
- Modify: `packages/core/src/io/fingerprint.ts`
- Test: `packages/core/src/io/fingerprint.test.ts`

- [x] **Step 1: Write the failing tests**

In `packages/core/src/io/fingerprint.test.ts`, replace line 3 with:

```ts
import { storedFingerprints, transactionFingerprint } from './fingerprint';
```

Add this block at the end of the file:

```ts
describe('storedFingerprints', () => {
  const accounts = [
    { id: 'a1', name: 'Banca' },
    { id: 'a2', name: 'Contanti' },
  ];
  const tx = (
    patch: Partial<Parameters<typeof storedFingerprints>[1][number]>,
  ): Parameters<typeof storedFingerprints>[1][number] => ({
    kind: 'expense',
    date: '2026-08-12',
    amount: 500,
    description: 'Aperitivo',
    accountId: 'a1',
    ...patch,
  });

  it('fingerprints each expense and income by the name of its account', () => {
    expect(storedFingerprints(accounts, [tx({}), tx({ kind: 'income', accountId: 'a2' })])).toEqual(
      new Set([
        transactionFingerprint({
          date: '2026-08-12',
          amount: 500,
          kind: 'expense',
          description: 'Aperitivo',
          accountName: 'Banca',
        }),
        transactionFingerprint({
          date: '2026-08-12',
          amount: 500,
          kind: 'income',
          description: 'Aperitivo',
          accountName: 'Contanti',
        }),
      ]),
    );
  });

  it('leaves out transfers: the importer never makes one', () => {
    expect(storedFingerprints(accounts, [tx({ kind: 'transfer' })]).size).toBe(0);
  });

  it('uses an empty name for an account it does not know', () => {
    expect(storedFingerprints([], [tx({})])).toEqual(
      new Set([
        transactionFingerprint({
          date: '2026-08-12',
          amount: 500,
          kind: 'expense',
          description: 'Aperitivo',
          accountName: '',
        }),
      ]),
    );
  });
});
```

- [x] **Step 2: Run the tests to make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/io/fingerprint.test.ts`
Expected: FAIL, `storedFingerprints is not a function`.

- [x] **Step 3: Write the rule**

In `packages/core/src/io/fingerprint.ts`, replace line 2:

```ts
import type { TransactionKind } from '../entities';
```

with:

```ts
import type { Account, Transaction, TransactionKind } from '../entities';
```

Add at the end of the file:

```ts

/**
 * §11.3: the fingerprint of each stored transaction, so that an import plan knows what a second run of the same file
 * skips. The fingerprint uses the account's name, because the file has no ids of ours. A transfer has no importable
 * equivalent: the importer makes only expenses and income. Pass live rows only. The web and the phone use it.
 */
export function storedFingerprints(
  accounts: readonly Pick<Account, 'id' | 'name'>[],
  transactions: readonly Pick<
    Transaction,
    'kind' | 'date' | 'amount' | 'description' | 'accountId'
  >[],
): Set<string> {
  const accountName = new Map(accounts.map((account) => [account.id, account.name]));
  const fingerprints = new Set<string>();
  for (const row of transactions) {
    if (row.kind === 'transfer') continue;
    fingerprints.add(
      transactionFingerprint({
        date: row.date,
        amount: row.amount,
        kind: row.kind,
        description: row.description,
        accountName: accountName.get(row.accountId) ?? '',
      }),
    );
  }
  return fingerprints;
}
```

- [x] **Step 4: Run the tests to make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core exec vitest run src/io/fingerprint.test.ts`
Expected: PASS.

- [x] **Step 5: Core gates**

Run: `rtk proxy pnpm --filter @saldo/core test` and `rtk proxy pnpm --filter @saldo/core typecheck`
Expected: every core test passes; no `error TS`.

Run: `rtk proxy pnpm exec biome check packages/core`
Expected: no `lint/…` line and no `Found … error`. If Biome reports only a format or import-order error in a file of
this phase, run `rtk proxy pnpm exec biome check --write <that file>` and check again.

- [x] **Step 6: Commit**

```bash
git commit -m "feat(core): the fingerprints of the stored transactions" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/core/src/io/fingerprint.ts packages/core/src/io/fingerprint.test.ts
```

Tick Tasks 1–5 in this plan and commit it:

```bash
git commit -m "docs(plans): tick redesign 3.7e phase A" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-7e-access-cleanup.md
```

---

## Phase B — web track

The phone track runs at the same time. Change only the web paths of «Rules for this plan». During this phase, run
package gates (`--filter web`), not the full-repo gates: the phone agent can have work in progress.

### Task 6 (web, R1): the first run keeps only the decimals of the new currency

The core test of Task 2 is the regression test. The web already had the behaviour (`db2c9160`): this task moves it
to the core rule, with no visible change.

**Files:**
- Modify: `apps/web/app/onboarding/FirstRunFlow.tsx:3-25` (the `@saldo/core` import) and `:196-206`
  (`changeCurrency`)

- [x] **Step 1: Call the core rule**

In the `@saldo/core` import (lines 3–25), add `balanceBufferForCurrency,` after `amountBufferToMinor,`, and delete
the line `sanitizeAmountInput,` (line 24). Keep `getCurrency`: line 124 reads it.

Replace these lines of `changeCurrency`:

```ts
    // The figure keeps only the decimals the new currency has: the server refuses a buffer its field could not type.
    const { minorDigits: digits } = getCurrency(next);
    setBalanceBuffer((buffer) => sanitizeAmountInput(buffer, digits, { allowNegative: true }));
```

with:

```ts
    // The figure keeps only the decimals the new currency has (core, review 3.7 finding 1): the server refuses a
    // buffer its field could not type.
    setBalanceBuffer((buffer) => balanceBufferForCurrency(buffer, next));
```

- [x] **Step 2: Typecheck**

Run: `git grep -n "sanitizeAmountInput" -- apps/web/app/onboarding/FirstRunFlow.tsx`
Expected: no output.

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

- [x] **Step 3: Commit**

```bash
git commit -m "refactor(web): the first-run currency change uses the core rule" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/app/onboarding/FirstRunFlow.tsx
```

### Task 7 (web, R6): the opening balances of the import path come from core

The core test of Task 4 is the regression test. `write/onboarding.test.ts` and `routers/onboarding.test.ts` cover
the import path of the first run.

**Files:**
- Modify: `apps/web/src/server/write/onboarding.ts:1-22` (import) and `:283-290`

- [x] **Step 1: Call the core rule**

In the `@saldo/core` import, add `importOpeningBalances,` after `importedBalances,`. Keep `importedBalances`:
line 216 (`previewFirstRunImport`) reads it.

Replace these lines (283–290):

```ts
    const imported = importedBalances(plan, today);
    const openingBalances = new Map<string, MinorUnits>();
    for (const name of plan.newAccounts) {
      const history = imported.get(name) ?? 0;
      const opening = (entered.get(name) ?? history) - history;
      if (!Number.isSafeInteger(opening)) return { error: 'invalid' };
      openingBalances.set(name, opening);
    }
```

with:

```ts
    const openingBalances = importOpeningBalances(plan, today, entered);
    if (openingBalances === null) return { error: 'invalid' };
```

- [x] **Step 2: Run the tests**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/write/onboarding.test.ts src/server/trpc/routers/onboarding.test.ts`
Expected: PASS.

- [x] **Step 3: Commit**

```bash
git commit -m "refactor(web): the import opening balances use the core rule" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/onboarding.ts
```

### Task 8 (web, R7): the preferences write reads `CYCLE_START_DAY_MAX`

**Files:**
- Modify: `apps/web/src/server/write/settings.ts:1,20-22`
- Modify: `apps/web/src/server/write/settings.test.ts:44,71`, `apps/web/src/server/trpc/routers/profile/preferences.test.ts:38-45`

- [x] **Step 1: Make the tests follow the constant (H14)**

In `apps/web/src/server/write/settings.test.ts`, add `import { CYCLE_START_DAY_MAX } from '@saldo/core';` as the
first import line. Replace line 44:

```ts
    [{ key: 'cycleStartDay', value: 28 }, { cycleStartDay: 28 }],
```

with:

```ts
    [{ key: 'cycleStartDay', value: CYCLE_START_DAY_MAX }, { cycleStartDay: CYCLE_START_DAY_MAX }],
```

Replace line 71:

```ts
    ['day 29', { key: 'cycleStartDay', value: 29 }],
```

with:

```ts
    ['the day after CYCLE_START_DAY_MAX', { key: 'cycleStartDay', value: CYCLE_START_DAY_MAX + 1 }],
```

In `apps/web/src/server/trpc/routers/profile/preferences.test.ts`, add `CYCLE_START_DAY_MAX` to the `@saldo/core`
import (or add `import { CYCLE_START_DAY_MAX } from '@saldo/core';` if the file has none). Replace:

```ts
  it('refuses a day above 28 and an unknown zone', async () => {
```

with:

```ts
  it('refuses a day above CYCLE_START_DAY_MAX and an unknown zone', async () => {
```

and replace `{ key: 'cycleStartDay', value: 31 }` in that test with
`{ key: 'cycleStartDay', value: CYCLE_START_DAY_MAX + 1 }`.

- [x] **Step 2: Use the constant**

In `apps/web/src/server/write/settings.ts`, replace line 1:

```ts
import { type Settings, settingsSchema } from '@saldo/core';
```

with:

```ts
import { CYCLE_START_DAY_MAX, type Settings, settingsSchema } from '@saldo/core';
```

Replace lines 20–22:

```ts
  // §5.2: the grid stops at 28, a day every month has. The entity's own schema allows up to 31
  // (a row an older build wrote), so the range is stated here.
  z.object({ key: z.literal('cycleStartDay'), value: z.number().int().min(1).max(28) }),
```

with:

```ts
  // §5.2: the grid stops at CYCLE_START_DAY_MAX, a day every month has (E9, review 3.7 finding 7). The entity's own
  // schema allows up to 31 (a row an older build wrote), so the range is stated here.
  z.object({
    key: z.literal('cycleStartDay'),
    value: z.number().int().min(1).max(CYCLE_START_DAY_MAX),
  }),
```

- [x] **Step 3: Run the tests**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/write/settings.test.ts src/server/trpc/routers/profile/preferences.test.ts`
Expected: PASS.

Run: `git grep -nE "max\(28\)|\b28\b.*cycle" -- apps/web/src apps/web/app`
Expected: no line that bounds a cycle day with a literal. The two hits in `write/accounts.ts`
(`creditCloseDay`, `creditChargeDay`) are the days of a credit card, not a cycle day: they stay.

- [x] **Step 4: Commit**

```bash
git commit -m "fix(web): the preferences write reads CYCLE_START_DAY_MAX" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/settings.ts apps/web/src/server/write/settings.test.ts apps/web/src/server/trpc/routers/profile/preferences.test.ts
```

### Task 9 (web, 3.6 leftover): the import duplicate check uses core

The core tests of Task 5 cover the rule. `routers/profile/import.test.ts:133` («… finds only duplicates the second
time») covers the web wiring.

**Files:**
- Modify: `apps/web/src/server/write/import.ts:1-27` (import), `:134-158` (`knownFingerprints`), `:186`

- [x] **Step 1: Call the core rule**

In the `@saldo/core` import, delete the line `transactionFingerprint,` (line 25) and add `storedFingerprints,` after
`planImport,`. `normalizeText` and `type UserData` stay: other lines read them.

Delete lines 134–158: the comment «The fingerprints of the rows that exist (§11.3)…» and the function
`knownFingerprints`, with the blank line after it.

In `contextOf`, replace:

```ts
    existingFingerprints: knownFingerprints(data),
```

with:

```ts
    existingFingerprints: storedFingerprints(data.accounts, data.transactions),
```

- [x] **Step 2: Run the tests**

Run: `git grep -n "knownFingerprints" -- apps packages`
Expected: no output.

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/profile/import.test.ts src/server/write/onboarding.test.ts`
Expected: PASS.

- [x] **Step 3: Commit**

```bash
git commit -m "refactor(web): the import duplicate check uses the core rule" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/import.ts
```

### Task 10 (web, R3): a first account that loses the race keeps its invite

**Files:**
- Modify: `apps/web/src/server/auth/policy.ts:36-46`
- Modify: `apps/web/src/server/auth/registration.ts:8,102-125`
- Test: `apps/web/src/server/auth/registration.test.ts`

- [x] **Step 1: Write the failing test**

In `apps/web/src/server/auth/registration.test.ts`:

1. Replace line 2 with:

   ```ts
   import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
   ```

2. Replace line 8 with:

   ```ts
   import { createInvite, inviteIsUsable } from './invites';
   ```

3. After line 10 (`import { readRegistrationContext } from './registrationContext';`), add:

   ```ts

   /**
    * Review 3.7, finding 3: a hook that runs once, right after the next `userCount` of `registration.ts`. A test puts
    * the other racer's row there, between the count and the rest of the registration.
    */
   const countHook = vi.hoisted(() => ({ next: null as null | (() => Promise<void>) }));

   vi.mock('./policy', async (importOriginal) => {
     const real = await importOriginal<typeof import('./policy')>();
     return {
       ...real,
       userCount: async (db: ServerDatabase) => {
         const count = await real.userCount(db);
         const hook = countHook.next;
         countHook.next = null;
         if (hook !== null) await hook();
         return count;
       },
     };
   });
   ```

4. Replace the `afterEach` block (lines 18–20) with:

   ```ts
   afterEach(async () => {
     countHook.next = null;
     await harness.reset();
   });
   ```

5. Inside `describe('two first accounts at once', …)`, after the test «under open, both accounts stay and one of
   them is the admin», add:

   ```ts

    it('keeps the invite of a first account that loses the race (review 3.7, finding 3)', async () => {
      // A friend holds a CLI invite. The owner's account lands after the friend's count and before the rest.
      const { code, invite } = await createInvite(harness.db, {
        label: null,
        ttlDays: 7,
        createdBy: null,
        now: new Date(),
      });
      countHook.next = async () => {
        await harness.db.insert(user).values({
          id: 'owner',
          name: 'Owner',
          email: 'owner@example.com',
          emailVerified: false,
          role: ADMIN_ROLE,
        });
      };
      await expect(
        completeRegistration(harness.db, {
          mode: 'invite',
          context: context({ name: 'Friend', email: 'friend@example.com', invite: code }),
          resolved: { id: '44444444-4444-4444-8444-444444444444', name: 'Friend' },
          store: storeFor(harness.db),
          now: new Date(),
        }),
      ).rejects.toMatchObject({ body: { code: 'registration_closed' } });
      // The code still works: the friend can register again with it.
      expect(await inviteIsUsable(harness.db, code, new Date())).toBe(true);
      const [row] = await harness.db.select().from(invites).where(eq(invites.id, invite.id));
      expect(row?.usedAt).toBeNull();
      const ids = (await harness.db.select({ id: user.id }).from(user)).map((found) => found.id);
      expect(ids).toEqual(['owner']);
    });
   ```

- [x] **Step 2: Run the test to make sure that it fails**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/auth/registration.test.ts`
Expected: the new test FAILS at `inviteIsUsable(…)` with `expected false to be true` (the second count burned the
code). The other tests pass. (The planner ran this test against today's code: it fails there.)

- [x] **Step 3: One rule for «invite required»**

In `apps/web/src/server/auth/policy.ts`, replace lines 36–46 (the comment and `registrationRequiresInvite`) with:

```ts
/**
 * Under `invite` every account needs a code **except the first** (0.3h): the first account is the
 * one the wizard creates, and it becomes the admin who mints every later code. Once it exists the
 * door is the code, with no window during which it stands open.
 */
export function inviteRequired(mode: RegistrationMode, accounts: number): boolean {
  return mode === 'invite' && accounts > 0;
}

/** `inviteRequired` with a count of its own. A caller that already counted passes its number to `inviteRequired`. */
export async function registrationRequiresInvite(
  db: ServerDatabase,
  mode: RegistrationMode,
): Promise<boolean> {
  return inviteRequired(mode, await userCount(db));
}
```

- [x] **Step 4: Count once**

In `apps/web/src/server/auth/registration.ts`, replace line 8:

```ts
import { registrationAllowed, registrationRequiresInvite, userCount } from './policy';
```

with:

```ts
import {
  inviteRequired,
  registrationAllowed,
  registrationRequiresInvite,
  userCount,
} from './policy';
```

(`resolveRegistration`, line 54, still calls `registrationRequiresInvite`.)

Replace lines 102–108:

```ts
  /**
   * Redesign 3.7c (E14, C14): an account let in only because the instance is empty — `/setup`'s first account under
   * `invite`, `closed` or `first-user`. Two such registrations can both pass this count before either row exists.
   * The one that does not become the admin is removed below, so exactly one person sets the instance up. `open`
   * lets everybody in, so its second account stays, as a member.
   */
  const admittedAsFirst = mode !== 'open' && (await userCount(db)) === 0;
```

with:

```ts
  /**
   * Redesign 3.7c (E14, C14): an account let in only because the instance is empty — `/setup`'s first account under
   * `invite`, `closed` or `first-user`. Two such registrations can both pass this count before either row exists.
   * The one that does not become the admin is removed below, so exactly one person sets the instance up. `open`
   * lets everybody in, so its second account stays, as a member.
   *
   * One count for both decisions (review 3.7, finding 3). A second count could see the other racer's row, burn this
   * person's invite, and then remove the account: the code would be lost. With one count, a first account spends no
   * code, so a refused first account keeps its code for the next try.
   */
  const accounts = await userCount(db);
  const admittedAsFirst = mode !== 'open' && accounts === 0;
```

Replace line 120:

```ts
  if (await registrationRequiresInvite(db, mode)) {
```

with:

```ts
  if (inviteRequired(mode, accounts)) {
```

- [x] **Step 5: Run the tests to make sure that they pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/auth/registration.test.ts`
Expected: PASS, every test, the lockstep race tests included.

- [x] **Step 6: Commit**

```bash
git commit -m "fix(web): a first account that loses the race keeps its invite" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/auth/policy.ts apps/web/src/server/auth/registration.ts apps/web/src/server/auth/registration.test.ts
```

### Task 11 (web, R4 and R5): only the admin saves the server step of `/setup`

**Files:**
- Modify: `apps/web/src/server/setup/write.ts`, `apps/web/src/server/setup/write.test.ts`
- Modify: `apps/web/src/server/trpc/routers/setup.ts`, `apps/web/src/server/trpc/routers/setup.test.ts`
- Modify: `apps/web/src/server/trpc/init.ts:25-29`
- Modify: `apps/web/app/setup/SetupFlow.tsx`, `apps/web/e2e/01-setup.spec.ts:20`
- Delete: `apps/web/src/server/setup/rateLimit.ts`

- [x] **Step 1: Write the failing tests**

Replace the whole of `apps/web/src/server/trpc/routers/setup.test.ts` with:

```ts
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { serverSettings } from '../../db/schema';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const NOW = new Date('2026-12-06T09:00:00.000Z');

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: NOW }));
}

async function stored(key: string) {
  const [row] = await harness.db
    .select({ value: serverSettings.value, updatedBy: serverSettings.updatedBy })
    .from(serverSettings)
    .where(eq(serverSettings.key, key));
  return row;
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

describe('setup.saveServer (redesign 3.7c E14, review 3.7 finding 4)', () => {
  it('refuses a caller without a session, even while the instance has no account', async () => {
    const anonymous = await callerFor(null);
    await expect(
      anonymous.setup.saveServer({ name: 'Casa Rossi', mode: 'invite' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(await stored('instanceName')).toBeUndefined();
  });

  it('refuses a member: a racer who did not become the admin cannot write the server step', async () => {
    await createTestSession(harness.db, 'Ada', 'admin');
    const grace = await createTestSession(harness.db, 'Grace', 'user');
    const asGrace = await callerFor(grace.bearer);
    await expect(
      asGrace.setup.saveServer({ name: 'Casa Bianchi', mode: 'open' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await stored('instanceName')).toBeUndefined();
  });

  it('saves the server step for the admin, as that admin', async () => {
    const ada = await createTestSession(harness.db, 'Ada', 'admin');
    const asAda = await callerFor(ada.bearer);
    await expect(asAda.setup.saveServer({ name: 'Casa Rossi', mode: 'invite' })).resolves.toEqual({
      ok: true,
    });
    expect(await stored('instanceName')).toEqual({ value: 'Casa Rossi', updatedBy: ada.userId });
    // The test environment sets REGISTRATION, so the mode is locked and skipped, not refused.
    expect(await stored('registration')).toBeUndefined();
  });
});
```

- [x] **Step 2: Run the tests to make sure that they fail**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/setup.test.ts`
Expected: all three tests FAIL. The first resolves `{ ok: true }` (the procedure saves without a session). The
second and the third reject with `BAD_REQUEST` `alreadySetUp`, because an account exists.

- [x] **Step 3: The write takes the admin**

Replace the whole of `apps/web/src/server/setup/write.ts` with:

```ts
import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { env } from '../env';
import { log, shortId } from '../log';
import { resolveSettings } from '../settings/resolve';
import type { SettingsSource } from '../settings/serverSettings';
import { saveInstanceName, saveRegistration } from '../settings/write';

/** The modes step 2 offers. `first-user` is what the wizard supersedes, so it is not one of them (decision 4). */
export const SETUP_MODES = ['invite', 'open', 'closed'] as const;
export type SetupMode = (typeof SETUP_MODES)[number];

const setupInputSchema = z.object({
  /** Trimmed by `saveInstanceName`; empty deletes the row. The 60 is `instanceNameRowSchema`'s. */
  name: z.string().max(60),
  mode: z.enum(SETUP_MODES),
});

export type SetupWriteResult = { ok: true } | { ok: false; error: 'invalid' };

/**
 * Step 2 of `/setup` (0.3h, decision 3), saved by the admin right after the passkey ceremony of step 3 (review 3.7,
 * finding 4). Only the account that became the admin can call it, so a person who lost the race for the instance
 * cannot leave their choices behind. A value the environment sets is **skipped, not refused** — the step showed it
 * locked, and the person is saving the rest. The rows name the admin as their author.
 */
export async function saveSetupServer(
  db: ServerDatabase,
  adminId: string,
  raw: unknown,
  now: Date,
  source: SettingsSource = env(),
): Promise<SetupWriteResult> {
  const parsed = setupInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const resolved = resolveSettings(source, []);
  if (resolved.instanceName.source !== 'env') {
    const named = await saveInstanceName(db, adminId, parsed.data.name, now, source);
    if (!named.ok) return { ok: false, error: 'invalid' };
  }
  if (resolved.registration.source !== 'env') {
    const moded = await saveRegistration(db, adminId, parsed.data.mode, now, source);
    if (!moded.ok) return { ok: false, error: 'invalid' };
  }
  log('setup', 'the server step of the first-run wizard was saved', {
    by: shortId(adminId),
    nameLocked: resolved.instanceName.source === 'env',
    modeLocked: resolved.registration.source === 'env',
  });
  return { ok: true };
}
```

Replace the whole of `apps/web/src/server/setup/write.test.ts` with (the old test checked the guard that H11
removes):

```ts
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { serverSettings } from '../db/schema';
import type { SettingsSource } from '../settings/serverSettings';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { saveSetupServer } from './write';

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

const now = new Date('2026-10-03T09:00:00Z');
const key = Buffer.alloc(32, 'A');

const noEnv: SettingsSource = {
  registration: null,
  instanceName: null,
  mcpEnabled: null,
  rpName: 'Saldo test',
  smtp: null,
  settingsKey: key,
};

async function row(key: string): Promise<unknown> {
  const [found] = await harness.db
    .select({ value: serverSettings.value })
    .from(serverSettings)
    .where(eq(serverSettings.key, key));
  return found?.value;
}

describe('saveSetupServer', () => {
  it('skips a value the environment locks and saves the rest', async () => {
    const ada = await createTestSession(harness.db, 'Ada', 'admin');
    const result = await saveSetupServer(
      harness.db,
      ada.userId,
      { name: 'Casa Rossi', mode: 'open' },
      now,
      { ...noEnv, registration: 'invite' },
    );
    expect(result).toEqual({ ok: true });
    await expect(row('instanceName')).resolves.toBe('Casa Rossi');
    await expect(row('registration')).resolves.toBeUndefined();
  });
});
```

- [x] **Step 4: The procedure is for the admin only**

Replace the whole of `apps/web/src/server/trpc/routers/setup.ts` with:

```ts
import { z } from 'zod';
import { SETUP_MODES, saveSetupServer } from '../../setup/write';
import { adminProcedure, router } from '../init';
import { unwrapWrite } from '../writeFailed';

/**
 * `/setup` (0.3h, redesign 3.7c E14). The wizard calls `saveServer` after the passkey ceremony of step 3, which signs
 * the browser in as the admin. Only that admin can save the step (review 3.7, finding 4): a racer who lost the
 * instance has no session. The admin can change the same two settings in `/admin/settings`, so no count guard.
 */
export const setupRouter = router({
  saveServer: adminProcedure
    .input(z.object({ name: z.string().max(60), mode: z.enum(SETUP_MODES) }))
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await saveSetupServer(ctx.db, ctx.user.id, input, ctx.now)),
    ),
});
```

- [x] **Step 5: Run the tests to make sure that they pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/setup.test.ts src/server/setup/write.test.ts`
Expected: PASS.

- [x] **Step 6: Delete the limiter and `publicProcedure` (R5, H12)**

Run: `git grep -n "allowSetupRequest\|resetSetupLimiterForTests\|SETUP_REQUESTS_PER_MINUTE\|setup/rateLimit\|publicProcedure" -- apps packages`
Expected: only `apps/web/src/server/setup/rateLimit.ts` itself and the definition in
`apps/web/src/server/trpc/init.ts`. If another file reads one of them, stop and report.

Run: `git rm -- apps/web/src/server/setup/rateLimit.ts`

In `apps/web/src/server/trpc/init.ts`, delete lines 25–29 (the comment «A procedure with no session…» and
`export const publicProcedure = t.procedure;`) and the blank line after them. Change the comment of
`adminProcedure` (lines 37–40):

```ts
/**
 * The role read with the session is good for a render only (`session.ts`), so this asks the
 * database again on every call, as the admin Server Actions do.
 */
```

to:

```ts
/**
 * The role read with the session is good for a render only (`session.ts`), so this asks the
 * database again on every call.
 */
```

- [x] **Step 7: The wizard saves the step after the ceremony**

In `apps/web/app/setup/SetupFlow.tsx`:

1. Replace the comment above `export function SetupFlow` (lines 73–77) with:

   ```ts
   /**
    * 0.3h, redesign 3.7c (E14): the first-run wizard in the split frame, with the art column. Its four steps and its
    * strings stay. Step 2 only checks the name. The passkey ceremony of step 3 signs this browser in as the admin;
    * then the wizard saves the server step through `setup.saveServer` (admin only, review 3.7 finding 4), and step 4
    * mints the first invite through `admin.invites.mint`.
    */
   ```

2. After `const [busy, setBusy] = useState(false);`, add:

   ```ts
     /** The ceremony worked: a second press of «Crea account» only saves the server step again. */
     const [accountMade, setAccountMade] = useState(false);
   ```

3. Replace the whole `submitServer` function (from `/** Step 2 → 3: save the server step, then move on.` to its
   closing `};`, lines 141–171) with:

   ```ts
     /** Step 2 → 3: a check only. The admin saves the step after the ceremony (review 3.7, finding 4). */
     const submitServer = () => {
       if (!nameLocked && name.trim().length > MAX_NAME_LENGTH) {
         setRefusal({
           step: 1,
           field: 'name',
           title: t('setup.errors.invalid'),
           body: t('setup.nameTooLong'),
         });
         return;
       }
       go(2);
     };

     /** After the ceremony: save the server step as the admin, then show «Pronto». A locked value is skipped. */
     const saveServerStep = () => {
       // C12: the server skips a mode that the environment locks; `invite` only passes its input check.
       const sent: SetupMode = modeLocked || mode === 'first-user' ? 'invite' : mode;
       saveServer.mutate(
         { name: name.trim(), mode: sent },
         {
           onSuccess: () => go(3),
           onError: (caught) =>
             setRefusal({
               step: 2,
               field: null,
               body: t(
                 reasonOf(caught) === 'invalid' ? 'setup.errors.invalid' : 'setup.errors.unexpected',
               ),
             }),
         },
       );
     };
   ```

4. In `createAccount`, replace:

   ```ts
     const createAccount = async () => {
       setRefusal(null);
   ```

   with:

   ```ts
     const createAccount = async () => {
       setRefusal(null);
       if (accountMade) {
         // The account exists and this browser is its admin: only the save of the server step failed.
         saveServerStep();
         return;
       }
   ```

   and replace its last lines:

   ```ts
       if (credentialId !== undefined) rememberPasskey(credentialId);
       go(3);
     };
   ```

   with:

   ```ts
       if (credentialId !== undefined) rememberPasskey(credentialId);
       setAccountMade(true);
       saveServerStep();
     };
   ```

5. Replace the button of step 2:

   ```tsx
               <Button type="submit" busy={saveServer.isPending} busyLabel={t('common.loading')}>
   ```

   with:

   ```tsx
               <Button type="submit">
   ```

6. Replace the button of step 3:

   ```tsx
               <Button type="submit" icon="key" busy={busy} busyLabel={t('setup.waiting')}>
   ```

   with:

   ```tsx
               <Button
                 type="submit"
                 icon="key"
                 busy={busy || saveServer.isPending}
                 busyLabel={t('setup.waiting')}
               >
   ```

Run: `git grep -n "alreadySetUp" -- apps/web/app apps/web/src`
Expected: no output. (The write and the wizard no longer know the reason.)

- [x] **Step 8: Fix the e2e comment**

In `apps/web/e2e/01-setup.spec.ts`, replace line 20:

```ts
  // The server step saves before the next one shows: wait for it, or the fills below land on step 1.
```

with:

```ts
  // Step 2 only checks the name; the admin saves it after the passkey. Wait for step 3, or the fills land on step 2.
```

- [x] **Step 9: Typecheck, test, run the setup specs**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc src/server/setup src/server/auth`
Expected: PASS.

Run: `pgrep -fl "playwright test"`, then `rtk proxy pnpm --filter web e2e 02-first-invite.spec.ts`
Expected: the setup project (`01-setup.spec.ts`) and `02-first-invite.spec.ts` pass. The instance name of the bar
in later specs comes from this save, so the full suite of Task 23 checks it again.

- [x] **Step 10: Commit**

```bash
git commit -m "fix(web): only the admin saves the server step of setup" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/setup/write.ts apps/web/src/server/setup/write.test.ts apps/web/src/server/setup/rateLimit.ts apps/web/src/server/trpc/routers/setup.ts apps/web/src/server/trpc/routers/setup.test.ts apps/web/src/server/trpc/init.ts apps/web/app/setup/SetupFlow.tsx apps/web/e2e/01-setup.spec.ts
```

### Task 12 (web, item 1): the consent answer goes through tRPC

How consent works today: the oauth-provider plugin (`src/server/mcp/oauthProvider.ts`, `consentPage:
'/oauth/consent'`) sends a signed-in browser to `/oauth/consent?<signed query>`. The page reads it with
`readConsentRequest`. «Autorizza» / «Nega» call `submitConsentAction` (`app/(auth)/oauth/consent/actions.ts`), which
calls `submitConsent` (`src/server/mcp/consent.ts:154-200`). `submitConsent` verifies the signature and the expiry
again, and answers with the only three places the browser may go: the authorize endpoint (which issues the code), the
client's own `redirect_uri` with `access_denied` (from the signed query), or the consent page again. The browser
goes there with `window.location.assign`. This task keeps all of that. Only the transport changes.

**Files:**
- Create: `apps/web/src/server/trpc/routers/consent.ts`, `apps/web/src/server/trpc/routers/consent.test.ts`,
  `apps/web/app/(auth)/oauth/consent/layout.tsx`
- Modify: `apps/web/src/server/trpc/router.ts`, `apps/web/app/(auth)/oauth/consent/ConsentForm.tsx`,
  `apps/web/src/features/consent/consentView.ts:53-56`

- [x] **Step 1: Write the failing guard tests**

Create `apps/web/src/server/trpc/routers/consent.test.ts`:

```ts
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { GET as authGet } from '../../../../app/api/auth/[...all]/route';
import { oauthConsent } from '../../db/schema';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestClient, TEST_REDIRECT } from '../../test/oauth';
import { createTestSession, sessionCookie } from '../../test/session';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const ORIGIN = 'http://localhost:3000';
const VERIFIER = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  vi.useRealTimers();
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

async function member(name: string) {
  const session = await createTestSession(harness.db, name);
  return { ...session, cookie: await sessionCookie(session.token) };
}

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db }));
}

/** The browser of `cookie` opens a client's authorize link; the plugin sends it to the consent page. */
async function consentQuery(cookie: string, clientId: string): Promise<URLSearchParams> {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: TEST_REDIRECT,
    scope: 'read write offline_access',
    state: 'st-1',
    code_challenge: CHALLENGE,
    code_challenge_method: 'S256',
    resource: `${ORIGIN}/mcp`,
  });
  const response = await authGet(
    new Request(`${ORIGIN}/api/auth/oauth2/authorize?${params.toString()}`, {
      headers: { cookie },
    }),
  );
  expect(response.status).toBe(302);
  const location = new URL(response.headers.get('location') ?? '', ORIGIN);
  expect(location.pathname).toBe('/oauth/consent');
  return location.searchParams;
}

const consents = () => harness.db.select().from(oauthConsent);

describe('consent.answer (redesign 3.7e, E15)', () => {
  it('refuses a caller without a session and writes nothing', async () => {
    const ada = await member('Ada');
    const { clientId } = await createTestClient(harness.db);
    const query = (await consentQuery(ada.cookie, clientId)).toString();
    const anonymous = await callerFor(null);
    await expect(
      anonymous.consent.answer({ query, accept: true, scopes: ['read'] }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(await consents()).toEqual([]);
  });

  it('writes the consent of the session user, never of the person who opened the request', async () => {
    const ada = await member('Ada');
    const bob = await member('Bob');
    const { clientId } = await createTestClient(harness.db);
    const query = (await consentQuery(ada.cookie, clientId)).toString();
    const asBob = await callerFor(bob.bearer);
    const { redirectTo } = await asBob.consent.answer({ query, accept: true, scopes: ['read'] });
    expect(redirectTo.startsWith('/api/auth/oauth2/authorize?')).toBe(true);
    const adas = await harness.db
      .select()
      .from(oauthConsent)
      .where(eq(oauthConsent.userId, ada.userId));
    const bobs = await harness.db
      .select()
      .from(oauthConsent)
      .where(eq(oauthConsent.userId, bob.userId));
    expect(adas).toEqual([]);
    expect(bobs).toHaveLength(1);
  });

  it('sends a tampered, unsigned, meaningless or expired request back to the consent page', async () => {
    const ada = await member('Ada');
    const { clientId } = await createTestClient(harness.db);
    const params = await consentQuery(ada.cookie, clientId);
    const caller = await callerFor(ada.bearer);
    const tampered = new URLSearchParams(params);
    tampered.set('client_id', 'someone-else');
    const unsigned = new URLSearchParams(params);
    unsigned.delete('sig');
    for (const bad of [tampered, unsigned, new URLSearchParams('nothing')]) {
      await expect(
        caller.consent.answer({ query: bad.toString(), accept: true, scopes: ['read'] }),
      ).resolves.toEqual({ redirectTo: `/oauth/consent?${bad.toString()}` });
    }
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 11 * 60_000);
    await expect(
      caller.consent.answer({ query: params.toString(), accept: true, scopes: ['read'] }),
    ).resolves.toEqual({ redirectTo: `/oauth/consent?${params.toString()}` });
    expect(await consents()).toEqual([]);
  });

  it('sends the browser only to the redirect that the server signed', async () => {
    const ada = await member('Ada');
    const { clientId } = await createTestClient(harness.db);
    const params = await consentQuery(ada.cookie, clientId);
    const caller = await callerFor(ada.bearer);
    const denied = await caller.consent.answer({
      query: params.toString(),
      accept: false,
      scopes: [],
    });
    const back = new URL(denied.redirectTo);
    expect(`${back.origin}${back.pathname}`).toBe(TEST_REDIRECT);
    expect(back.searchParams.get('error')).toBe('access_denied');
    const elsewhere = new URLSearchParams(params);
    elsewhere.set('redirect_uri', 'https://evil.example/cb');
    const refused = await caller.consent.answer({
      query: elsewhere.toString(),
      accept: false,
      scopes: [],
    });
    expect(refused.redirectTo.startsWith('/oauth/consent?')).toBe(true);
  });

  it('refuses chosen scopes without read, and writes nothing', async () => {
    const ada = await member('Ada');
    const { clientId } = await createTestClient(harness.db);
    const query = (await consentQuery(ada.cookie, clientId)).toString();
    const caller = await callerFor(ada.bearer);
    await expect(
      caller.consent.answer({ query, accept: true, scopes: ['write'] }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(await consents()).toEqual([]);
  });
});
```

- [x] **Step 2: Run the tests to make sure that they fail**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/consent.test.ts`
Expected: all five tests FAIL with `TRPCError: No procedure found on path "consent,answer"` (`NOT_FOUND`: the
router has no `consent` yet).

- [x] **Step 3: Write the procedure**

Create `apps/web/src/server/trpc/routers/consent.ts`:

```ts
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { parseChosenScopes } from '../../../features/consent/consentView';
import { log, shortId } from '../../log';
import { submitConsent } from '../../mcp/consent';
import { router, userProcedure } from '../init';

/** Node refuses a request line above 16 KB, so the signed query of a real consent page is never longer (H3). */
export const CONSENT_QUERY_MAX = 16_384;

/**
 * «Autorizza» / «Nega» on `/oauth/consent` (§17.4.1, redesign 3.7e E15). The user is the session's: the input has
 * no user id, and the plugin's signature does not name a user (H4). `submitConsent` verifies the signed query again
 * and chooses where the browser goes — the authorize endpoint, the client's own `redirect_uri` with
 * `access_denied`, or this page again. The client never picks that URL.
 */
export const consentRouter = router({
  answer: userProcedure
    .input(
      z.object({
        query: z.string().max(CONSENT_QUERY_MAX),
        accept: z.boolean(),
        scopes: z.array(z.string()).max(2),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const chosen = input.accept ? parseChosenScopes(input.scopes) : [];
      if (chosen === null) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalidScopes' });
      try {
        return await submitConsent({
          searchParams: new URLSearchParams(input.query),
          userId: ctx.user.id,
          accept: input.accept,
          scopes: chosen,
        });
      } catch (error) {
        log('mcp', 'a consent answer failed', {
          user: shortId(ctx.user.id),
          error: error instanceof Error ? error.name : 'unknown',
        });
        // No cause: the route logs a crash, and the error text could name the database.
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'consentFailed' });
      }
    }),
});
```

In `apps/web/src/server/trpc/router.ts`, add after line 4 (`import { budgetsRouter } from './routers/budgets';`):

```ts
import { consentRouter } from './routers/consent';
```

and add after `budgets: budgetsRouter,`:

```ts
  consent: consentRouter,
```

In `apps/web/src/features/consent/consentView.ts`, replace lines 53–56:

```ts
/**
 * What the browser sent as the chosen scopes, checked: each a known scope, once, `read` among
 * them, returned read-first. Anything else is `null` and the action answers no.
 */
```

with:

```ts
/**
 * What the browser sent as the chosen scopes, checked: each a known scope, once, `read` among
 * them, returned read-first. Anything else is `null`, and `consent.answer` refuses it.
 */
```

- [x] **Step 4: Run the tests to make sure that they pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/consent.test.ts src/server/mcp/consent.test.ts`
Expected: PASS (5 new tests; the `submitConsent` tests do not change). The planner ran the five tests against a
copy of this procedure: they pass.

- [x] **Step 5: Give the page the tRPC client (H2)**

Create `apps/web/app/(auth)/oauth/consent/layout.tsx`:

```tsx
import type { ReactNode } from 'react';
import { TRPCReactProvider } from '../../../../src/client/trpc';

/**
 * Redesign 3.7e (E15): the consent answer goes through tRPC, so the page gets the client. The `(auth)` layout still
 * draws the frame: this layout adds no element.
 */
export default function ConsentLayout({ children }: { children: ReactNode }) {
  return <TRPCReactProvider>{children}</TRPCReactProvider>;
}
```

- [x] **Step 6: The form calls the procedure (H1)**

In `apps/web/app/(auth)/oauth/consent/ConsentForm.tsx`:

1. After line 4 (`import { useState, useTransition } from 'react';`), add:

   ```ts
   import { useTRPCClient } from '../../../../src/client/trpc';
   ```

2. Delete line 16:

   ```ts
   import { type ConsentActionResult, submitConsentAction } from './actions';
   ```

3. After `const [pending, startTransition] = useTransition();`, add:

   ```ts
     const trpcClient = useTRPCClient();
   ```

4. Replace the whole `answer` function (from `const answer = (accept: boolean) => {` to its closing `};`) with:

   ```ts
     const answer = (accept: boolean) => {
       if (busy) return;
       setFailed(false);
       setChoice(accept ? 'accept' : 'deny');
       startTransition(async () => {
         let redirectTo: string;
         try {
           // The plain client, not a mutation hook (H1): every refusal, a lapsed session too, shows «failed» here.
           // A mutation hook hands UNAUTHORIZED to the global handler, which opens `/login` without the signed query.
           ({ redirectTo } = await trpcClient.consent.answer.mutate({
             query,
             accept,
             scopes: accept ? chosenScopes(requestedScopes, writeOn) : [],
           }));
         } catch {
           setFailed(true);
           return;
         }
         setLeaving(true);
         if (!accept) setDenied(true);
         // The server chose it from the signed query: the authorize endpoint, the client's redirect, or this page.
         window.location.assign(redirectTo);
       });
     };
   ```

`actions.ts` stays until Task 17: after this step nothing imports it.

- [x] **Step 7: Typecheck and lint the web app**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm exec biome check apps/web`
Expected: no `lint/…` line and no `Found … error`. If Biome reports only a format or import-order error in a file of
this task, run `rtk proxy pnpm exec biome check --write <that file>` and check again.

- [x] **Step 8: Run the consent specs**

Run: `pgrep -fl "playwright test"`, then `rtk proxy pnpm --filter web e2e admin.spec.ts`
Expected: the consent cases pass: «… authorized on the consent page, listed in Profile, and revoked there»,
«refusing on the consent page sends the client the error and says so», «… signs in first and is then taken back to
the consent page», «a consent link that was not signed …», «with MCP off …». A skipped `test.fixme` (the locked
setting) was skipped before this plan.

- [x] **Step 9: Commit**

```bash
git add -- apps/web/src/server/trpc/routers/consent.ts apps/web/src/server/trpc/routers/consent.test.ts "apps/web/app/(auth)/oauth/consent/layout.tsx"
git commit -m "feat(web): the MCP consent answer goes through tRPC" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/trpc/routers/consent.ts apps/web/src/server/trpc/routers/consent.test.ts apps/web/src/server/trpc/router.ts apps/web/src/features/consent/consentView.ts "apps/web/app/(auth)/oauth/consent/layout.tsx" "apps/web/app/(auth)/oauth/consent/ConsentForm.tsx"
```

### Task 13 (web): web track gates

- [x] **Step 1: Web gates**

Run: `rtk proxy pnpm --filter web typecheck` and `rtk proxy pnpm --filter web test`
Expected: no `error TS`; every web test passes. Write the counts in «Report».

Run: `rtk proxy pnpm exec biome check apps/web packages/core`
Expected: no `lint/…` line.

- [x] **Step 2: Tick and commit**

Tick Tasks 6–13 in this plan. Write the web results in «Report». Commit:

```bash
git commit -m "docs(plans): tick redesign 3.7e web track" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-7e-access-cleanup.md
```

---

## Phase B — phone track

The web track runs at the same time. Change only the phone paths of «Rules for this plan». Do not edit this plan
file. Do not run Playwright. Report each commit hash and each gate result in your last reply.

### Task 14 (phone, R1): the balance step keeps only the decimals of the new currency

The core test of Task 2 is the regression test («drops the decimals that the new currency does not have»).
AGENTS.md asks for no screen test with mocked data.

**Files:**
- Modify: `apps/mobile/app/(onboarding)/balance.tsx:1,90-95`

- [x] **Step 1: Call the core rule on a currency change**

Replace line 1:

```ts
import type { CurrencyCode } from '@saldo/core';
```

with:

```ts
import { balanceBufferForCurrency, type CurrencyCode } from '@saldo/core';
```

After the line `const name = currencyName(currency, locale);`, add:

```ts

  // Review 3.7, finding 1: «12.50» in EUR, then JPY, must not store ¥12 while the field shows «12,50». The buffer
  // keeps only the decimals of the new currency, as the web does.
  const changeCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    setBuffer((current) => balanceBufferForCurrency(current, next));
  };
```

Replace `onSelect={setCurrency}` (line 94) with `onSelect={changeCurrency}`.

- [x] **Step 2: Typecheck**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no `error TS`.

- [x] **Step 3: Commit**

```bash
git commit -m "fix(mobile): a new currency drops the decimals of the typed balance" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/mobile/app/(onboarding)/balance.tsx"
```

### Task 15 (phone, R6): the import opening balances come from core

**Files:**
- Modify: `apps/mobile/src/features/onboarding/importOnboarding.ts`

- [x] **Step 1: Call the core rule**

Replace line 1:

```ts
import { type ImportPlan, importedBalances, type LocalDate, type MinorUnits } from '@saldo/core';
```

with (the one-line form is longer than Biome's line limit):

```ts
import {
  type ImportPlan,
  importOpeningBalances,
  type LocalDate,
  type MinorUnits,
} from '@saldo/core';
```

Replace lines 14–43 (the comment of `seedFromImport` and the function) with:

```ts
/**
 * "Inizia" on the import path of onboarding (§6.29): settings, the hidden seed categories and the
 * import, in one transaction — an onboarding that stopped halfway would leave an account with
 * settings and half a history.
 *
 * Each account's opening balance comes from `importOpeningBalances` (core, review 3.7 finding 6): the entered
 * balance minus what its imported history adds up to, as the web computes it.
 *
 * Returns false and writes nothing when a sync already delivered the account's settings, as
 * `seedFromOnboarding` does.
 */
export function seedFromImport(
  db: RepositoryDatabase,
  repos: Repositories,
  input: ImportSeedInput,
): boolean {
  const { plan, currentBalances, today, ...seed } = input;
  const openingBalances = importOpeningBalances(plan, today, currentBalances);
  // The keypad caps the digits and the import caps the rows, so this cannot happen; refuse before any write.
  if (openingBalances === null) throw new RangeError('an opening balance is out of range');
  return db.transaction(() => {
    if (!seedFromOnboarding(repos, { ...seed, account: null, selectedCategoryKeys: [] })) {
      return false;
    }
    writeImport(repos, plan, { openingBalances });
    return true;
  });
}
```

- [x] **Step 2: Run the tests**

Run: `rtk proxy pnpm --filter mobile test -- src/features/onboarding`
Expected: PASS (`importOnboarding.test.ts`, `finish.test.ts`).

- [x] **Step 3: Commit**

```bash
git commit -m "refactor(mobile): the import opening balances use the core rule" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/features/onboarding/importOnboarding.ts
```

### Task 16 (phone, 3.6 leftover): the import duplicate check uses core

**Files:**
- Modify: `apps/mobile/src/io/importService.ts:1-11,21-43`

- [x] **Step 1: Call the core rule**

In the `@saldo/core` import (lines 1–11), replace `transactionFingerprint,` with `storedFingerprints,` and move it
so the names stay in alphabetical order (after `normalizeText,`). `normalizeText` stays: lines 87–176 read it.

Replace lines 21–43 (the comment of `existingFingerprints` and the function) with:

```ts
/**
 * Every live transaction's fingerprint, so the preview knows what a second run of the same file
 * would skip (§11.3). The rule is core's (`storedFingerprints`); the repositories return live rows only.
 */
export function existingFingerprints(repos: Repositories): Set<string> {
  return storedFingerprints(repos.accounts.list(), repos.transactions.list());
}
```

- [x] **Step 2: Run the tests**

Run: `rtk proxy pnpm --filter mobile test -- src/io/importService.test.ts`
Expected: PASS, the two `existingFingerprints` tests included.

- [x] **Step 3: Phone gates**

Run: `rtk proxy pnpm --filter mobile typecheck` and `rtk proxy pnpm --filter mobile test`
Expected: no `error TS`; `Test Suites: … passed`, no failed suite.

Run: `rtk proxy pnpm exec biome check apps/mobile`
Expected: no `lint/…` line and no `Found … error`.

- [x] **Step 4: Commit and report**

```bash
git commit -m "refactor(mobile): the import duplicate check uses the core rule" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/io/importService.ts
```

Reply with: the three commit hashes and subjects, the test counts, and any step that differed from this plan.

---

## Phase C — cleanup

Start only when the web track (Task 13) and the phone track (Task 16) are committed.

### Task 17: The last Server Action and the `serverActions` config

- [x] **Step 1: Copy the phone results**

Tick Tasks 14–16 in this plan if the phone agent's reply says that they are done. Copy its commits, counts and
differences to «Report».

- [x] **Step 2: Search for readers**

Run: `git grep -n "submitConsentAction\|ConsentActionResult\|consent/actions" -- apps packages`
Expected: only `apps/web/app/(auth)/oauth/consent/actions.ts` itself. If another file reads it, stop and report.

- [x] **Step 3: Delete the action**

Run: `git rm -- "apps/web/app/(auth)/oauth/consent/actions.ts"`

Run: `git grep -n "'use server'\|\"use server\"" -- apps packages`
Expected: no output. If a file shows, stop and report: a Server Action must stay, and §1.6 stays open. Write why in
«Report».

- [x] **Step 4: Delete the config**

In `apps/web/next.config.ts`, delete lines 17–29: the comment that starts with «§17.1.4: a Server Action is refused
when its `Origin` is not this deployment» and the whole `experimental: { serverActions: … },` entry.

In the same file, replace the comment of the app pages' CSP:

```ts
        /**
         * §18: the app's own pages. Same shape as the `/auth` policy below, plus `form-action
         * 'self'`, which a Server Action's POST needs, and the fonts and images the pages load from
         * this origin. `/auth/**` keeps its stricter entry: both apply there, and the effective
         * policy is the intersection.
         */
```

with:

```ts
        /**
         * §18: the app's own pages. Same shape as the `/auth` policy below, plus `form-action 'self'`
         * (a form posts only to this origin) and the fonts and images the pages load from this origin.
         * `/auth/**` keeps its stricter entry: both apply there, and the effective policy is the
         * intersection. The writes go through `/api/trpc`, with its own origin check (`sameOrigin.ts`).
         */
```

Run: `git grep -n "serverActions" -- apps packages`
Expected: no output.

- [x] **Step 5: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

```bash
git commit -m "refactor(web): remove the last Server Action and its config" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(auth)/oauth/consent/actions.ts" apps/web/next.config.ts
```

### Task 18: Comments that name a Server Action (H7)

**Files:** the comment lines below. Change comments only.

- [x] **Step 1: Find them**

Run: `git grep -n -i "server action" -- apps packages`
Expected: the lines of Step 2, and no other. If another line shows (a review fix), change it in the same way.

- [x] **Step 2: Change each comment**

Replace each «old» text with its «new» text. Keep the comment markers and the indentation of the file.

| File | Old | New |
| --- | --- | --- |
| `apps/web/app/(app)/admin/layout.tsx:13-14` | `The guard is here, before anything streams, and in every` / `admin page, Server Action and procedure: a layout does not run for an action or for a request to \`/api/trpc\`.` | `The guard is here, before anything streams, and in every` / `admin page and procedure: a layout does not run for a request to \`/api/trpc\`.` |
| `apps/web/src/features/admin/accountsView.ts:161` | `The dialog enables its button with this, and the Server Action checks again with the same one.` | `The dialog enables its button with this, and the procedure checks again with the same one.` |
| `apps/web/src/features/passkeys/list.ts:38` | `The button says why; the Server Action refuses too.` | `The button says why; the procedure refuses too.` |
| `apps/web/src/server/admin/accounts.ts:10` | `What the admin panel's Server Actions call:` | `What the admin panel's procedures call:` |
| `apps/web/src/server/admin/accounts.ts:77` | `because a Server Action is a public endpoint whatever the page shows.` | `because a procedure is a public endpoint whatever the page shows.` |
| `apps/web/src/server/admin/invites.ts:32-33` | `` `raw` is whatever the Server Action was posted, so it is validated here. `` … `so the link is testable and the action decides.` | `` `raw` is whatever the procedure was sent, so it is validated here. `` … `so the link is testable and the caller decides.` |
| `apps/web/src/server/auth/currentUser.ts:30-32` | `What every admin page and every admin Server Action starts with.` … `A layout does not run for a Server Action, so the guard` / `belongs in each page **and** each action, never only in \`app/(app)/admin/layout.tsx\`.` | `What every admin page starts with; every admin procedure is an \`adminProcedure\`.` … `A layout does not run for a tRPC call, so the guard` / `belongs in each page **and** each procedure, never only in \`app/(app)/admin/layout.tsx\`.` |
| `apps/web/src/server/auth/session.ts:11` | `it is good for a page render only: a Server Action and an admin route call \`isAdmin\` again.` | `it is good for a page render only: \`adminProcedure\` and an admin route call \`isAdmin\` again.` |
| `apps/web/src/server/db/schema.ts:132` | `under a row lock so two Server Actions never mint the same stamp.` | `under a row lock so two writes never mint the same stamp.` |
| `apps/web/src/server/http/sameOrigin.ts:2` | `Spec §06: the cross-site guard the Server Actions had (\`allowedOrigins\` from \`PUBLIC_URL\`), for` | `Spec §06: the cross-site guard of the web app (the origin of \`PUBLIC_URL\`), for` |
| `apps/web/src/server/write/transactions.ts:36` | `Parsed here, because a Server Action's argument is whatever a client posts.` | `Parsed here, because a procedure's input is whatever a client posts.` |
| `apps/web/src/server/write/writeChanges.ts:171` | `The version a Server Action received (§17.4.2). Its arguments are untrusted:` | `The version a write received (§17.4.2). Its input is untrusted:` |
| `packages/i18n/src/translate.ts:15` | `the web's server components and Server Actions (§17.1.7).` | `the web's server components and server code (§17.1.7).` |

Run: `git grep -n -i "server action" -- apps packages`
Expected: no output.

- [x] **Step 3: Lint and commit**

Run: `rtk proxy pnpm exec biome check apps/web packages/i18n`
Expected: no `lint/…` line. If a comment line is now too long for the formatter, run
`rtk proxy pnpm exec biome check --write <that file>`.

```bash
git commit -m "docs(web): comments name procedures, not Server Actions" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/admin/layout.tsx" apps/web/src/features/admin/accountsView.ts apps/web/src/features/passkeys/list.ts apps/web/src/server/admin/accounts.ts apps/web/src/server/admin/invites.ts apps/web/src/server/auth/currentUser.ts apps/web/src/server/auth/session.ts apps/web/src/server/db/schema.ts apps/web/src/server/http/sameOrigin.ts apps/web/src/server/write/transactions.ts apps/web/src/server/write/writeChanges.ts packages/i18n/src/translate.ts
```

### Task 19: Unread i18n keys

The 3.7 reports name five keys. Keep `common.stepOf`: `apps/mobile/src/components/Stepper.tsx:33` reads it.

**Files:**
- Modify: `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts`

- [x] **Step 1: Search for readers, the site included**

Run each search. Read each hit.

```bash
for key in seed.firstAccount firstAccount onboarding.accountNamePlaceholder accountNamePlaceholder \
  setup.cancelledTitle cancelledTitle setup.errors.alreadySetUp web.auth.recoverSent; do
  echo "== $key"
  git grep -n "$key" -- apps packages ':!packages/i18n/src/locales/**' ':!apps/mobile/.expo/**'
done
git grep -n 'appText' -- apps/site | grep -E "seed|onboarding|setup|recoverSent"
git grep -nE "seed\.\\\$\{|setup\.errors\.\\\$\{|setup\.\\\$\{|onboarding\.\\\$\{|web\.auth\.\\\$\{" -- apps packages ':!apps/mobile/.expo/**'
```

Expected:
- `firstAccount`: only names that are not the key (`FirstAccount.tsx`, `StartCard.tsx`'s `start.firstAccount`, the
  mockup id `firstAccount` in comments, `measure-performance.ts`) and the comment in `write/onboarding.test.ts:104`.
- `accountNamePlaceholder`, `cancelledTitle`: no hit.
- `setup.errors.alreadySetUp`: no hit. (After Task 11, `alreadySetUp` itself has no hit in `apps/web/app` or
  `apps/web/src`.)
- `web.auth.recoverSent`: only `recoverSentTitle` and `recoverSentBody`, which stay.
- `appText` in `apps/site`: no line with these keys.
- The templates: only `` t(`seed.${category.nameKey}`) `` and `` t(`seed.${key}`) ``. Their keys are the seed
  category `nameKey`s of `@saldo/core` (`SEED_CATEGORIES`), and `firstAccount` is not one of them. Check with
  `git grep -n "nameKey: 'firstAccount'" -- packages/core`: no output.

If a search shows a real reader, keep that key and write it in «Report».

- [x] **Step 2: Delete the keys in the seven catalogs**

Delete these properties from `it.ts`, `en.ts`, `fr.ts`, `de.ts`, `es.ts`, `pt.ts`, `sv.ts`. The line numbers are
those of 2026-12-06: find each one by its key.

| Key | it | en | fr | de | es | pt | sv |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `seed.firstAccount` | 302 | 302 | 304 | 305 | 302 | 301 | 300 |
| `onboarding.accountNamePlaceholder` | 323 | 323 | 327 | 327 | 324 | 324 | 321 |
| `setup.cancelledTitle` | 397 | 398 | 402 | 403 | 398 | 397 | 395 |
| `setup.errors.alreadySetUp` | 420 | 421 | 426 | 427 | 421 | 420 | 418 |
| `web.auth.recoverSent` (two lines: the key and its value) | 1822 | 1814 | 1837 | 1836 | 1822 | 1818 | 1817 |

Delete an object that becomes empty. A comment line that belongs only to a deleted key goes with it.

- [x] **Step 3: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test` and `rtk proxy pnpm typecheck --force`
Expected: PASS (the parity test); no `error TS`. A typecheck error means a key is still read: put it back in the
seven catalogs and write it in «Report».

```bash
git commit -m "chore(i18n): remove the keys that redesign 3.7 left unread" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- packages/i18n/src/locales
```

### Task 20: Unread CSS classes, files and the old Rocky image

**Files:**
- Modify: `apps/web/app/(auth)/auth.module.css`
- Delete: `apps/web/src/ui/Steps.tsx`, `apps/web/src/ui/Steps.module.css`, `apps/web/public/rocky/idle.png`
- Delete, only if found: leftovers of `AccountTypeGrid` under `apps/mobile/src/**`

- [x] **Step 1: The classes of `auth.module.css`**

List the files that import the module, then search each class in them:

```bash
git grep -l "auth.module.css" -- apps | grep -v '\.css$' > "$TMPDIR/auth-readers.txt"
cat "$TMPDIR/auth-readers.txt"
for class in page column title lede form fields hint centred or switchLine secondaryLink rocky passkeyArt done check textLink; do
  printf '%s: ' "$class"
  tr '\n' '\0' < "$TMPDIR/auth-readers.txt" \
    | xargs -0 grep -lE "(styles|authStyles)\.${class}([^A-Za-z0-9_]|\$)" | tr '\n' ' '
  echo
done
git grep -n "composes:.*auth.module" -- apps
```

Expected (2026-12-06): `form`, `fields`, `or`, `switchLine`, `rocky`, `textLink` have no reader. `page`, `column`,
`title`, `lede`, `hint`, `centred`, `secondaryLink`, `passkeyArt`, `done`, `check` have readers (the consent page
still reads `title`, `hint`, `centred`, `secondaryLink` and `passkeyArt`: Task 12 changed no markup). No
`composes`. A class with no reader in your run goes; a class with a reader stays.

Delete these rules from `apps/web/app/(auth)/auth.module.css`, each with its blank line:

- `.form { … }` (lines 39–43);
- `.fields { … }` (lines 45–49);
- `.or { … }` and `.or::before, .or::after { … }` (lines 62–76);
- `.switchLine { … }` (lines 78–82);
- `.rocky { … }` (lines 97–102);
- `.textLink { … }` (lines 133–140).

- [x] **Step 2: `Steps.tsx`**

Run: `git grep -n "ui/Steps'\|ui/Steps\"\|/Steps'\|Steps.module" -- apps`
Expected: only `apps/web/src/ui/Steps.tsx:1` (its own CSS import). `FirstRunSteps`, `firstRunSteps`,
`registerSteps` and `periodSteps` are other names.

Run: `git rm -- apps/web/src/ui/Steps.tsx apps/web/src/ui/Steps.module.css`

- [x] **Step 3: `public/rocky/idle.png`**

Run: `git grep -n "rocky/idle\|idle.png" -- . ':!docs/superpowers/plans/**' ':!apps/mobile/.expo/**'`
Expected: only `docs/superpowers/mockups/2026-09-27-web-auth-variants.html`, which reads its own
`assets/rocky/idle.png` beside the mockup, not `apps/web/public`. The site reads `/brand/rocky.png` and
`/brand/rocky-mark.png` (`apps/site/public/brand/`), and the web app reads `/brand/rocky-mark.png`. Neither reads
`/rocky/idle.png`. Also check the service worker: `git grep -n "rocky" -- apps/web/app/sw.js apps/web/src/sw* 2>/dev/null`
gives no output.

Run: `git rm -- apps/web/public/rocky/idle.png`

- [x] **Step 4: `AccountTypeGrid` leftovers**

Run: `git grep -n "AccountTypeGrid" -- apps packages docs ':!docs/superpowers/plans/**'`
Expected: no output (3.7d deleted the file). If a hit shows in `apps/mobile/src/**`, delete that leftover only when
it has no other reader, and write it in «Report».

- [x] **Step 5: Typecheck, lint, commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm exec biome check apps/web`
Expected: no `lint/…` line.

```bash
git commit -m "chore(web): remove the classes, the step bar and the image that 3.7 left unread" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(auth)/auth.module.css" apps/web/src/ui/Steps.tsx apps/web/src/ui/Steps.module.css apps/web/public/rocky/idle.png
```

### Task 21: The spec leftovers

**Files:**
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`
- Modify: `docs/superpowers/specs/2026-11-19-web-client-trpc.html`

- [x] **Step 1: POC spec, §17.1.4 CSRF (A13)**

Replace lines 1880–1883:

```markdown
- CSRF: Server Actions check the origin; Better Auth checks its own endpoints' origin against `PUBLIC_URL`. Next
  compares `Origin` with `Host`, which is wrong behind a proxy that rewrites `Host`, so the origin is also named
  outright: `experimental.serverActions.allowedOrigins` from `PUBLIC_URL` (it is still an experimental key in Next 16).
  The app's pages carry the same CSP as `/auth/**`, plus `form-action 'self'`, which a Server Action's POST needs.
```

with:

```markdown
- CSRF: `/api/trpc` refuses a `POST` whose `Origin` is not the origin of `PUBLIC_URL` (`isSameOriginWrite`,
  redesign phase 1). Better Auth checks the origin of its own endpoints against `PUBLIC_URL`. The web app has no
  Server Action since redesign 3.7e, so the `serverActions` config is gone. The app's pages carry the same CSP as
  `/auth/**`, plus `form-action 'self'`.
```

- [x] **Step 2: POC spec, §17.1.4 redesign 3.7 bullets**

Replace (lines 1981–1982):

```markdown
  accepts it. Otherwise they go to `/home`. The check accepts only a path under an app page
  (`RETURN_PATH_PREFIXES`). It refuses a scheme, `//`, a backslash, a control character and a `.` or `..` segment.
```

with:

```markdown
  accepts it. Otherwise they go to `/home`. The check accepts only a path under an app page
  (`RETURN_PATH_PREFIXES`). It refuses a scheme, `//`, a backslash, a control character and a `.` or `..` segment.
  It also refuses `%2e`, `%2f` and `%5c` in the path, because a browser reads `%2e` as a dot (review 3.7).
```

Replace (lines 1983–1987):

```markdown
- **Setup.** `/setup` keeps its four steps and its strings, in the new frame. The server step is a tRPC procedure
  without a session. The procedure checks «no account exists» itself and has a rate limit. When two people finish
  setup at the same time, exactly one account becomes the admin, and the other person gets a refusal.
- **Server Actions.** The auth pages, setup and the first run use no Server Action. The MCP consent page moves to
  tRPC too, with no visual change. The auth routes that set a cookie stay route handlers.
```

with:

```markdown
- **Setup.** `/setup` keeps its four steps and its strings, in the new frame. When two people finish setup at the
  same time, exactly one account becomes the admin, and the other person gets a refusal. A first account that loses
  keeps its invite code. The server step is a tRPC procedure for the admin only: the wizard saves it right after
  the passkey ceremony, so the person who lost cannot leave their choices (review 3.7).
- **Server Actions.** The web app has no Server Action. The auth pages, setup, the first run and the MCP consent
  page write through tRPC, with no visual change. The auth routes that set a cookie stay route handlers.
```

- [x] **Step 3: POC spec, the lines that name a deleted function (H16)**

Make each change. Find each line by its text.

1. §17.1.2 (line 1726). Replace `Profilo each reach it through \`readPage\`, which resolves the session, loads the
   data and derives «today» once; the` with `Profilo each reach it through \`readPage\` (redesign 3.6 removed it:
   the tRPC context does this now), which resolves the session, loads the data and derives «today» once; the`.
2. §17.1.3 (line 1743). Replace `- A write is a Server Action that builds the entity` with `- A write is a tRPC
   mutation (a Server Action until redesign v2) that builds the entity`.
3. §17.1.3 (line 1775). Replace `the Server Actions answer \`invalid\` when a row failed its schema and \`conflict\``
   with `the mutations answer \`invalid\` when a row failed its schema and \`conflict\``.
4. §17.1.3 (line 1829). Replace `` (`CategoryFormValues`, `categoryFormFrom`, `categoryMissingForSave`) `` with
   `` (`CategoryFormValues`, `categoryFormFrom`; `categoryMissingForSave` until redesign 3.6) ``.
5. §17.1.7 (line 2148). After `The 2026-10-11 spec replaces this portal design for the pages that use
   \`PanelSwitch\`.` add ` Redesign 3.6 removed \`ProfilePanel\` and \`PanelSwitch\`.`
6. §17.1.7 (line 2230). Replace `for the pages that use \`PanelSwitch\`. Every page and every Server Action starts
   with` with `for the pages that use \`PanelSwitch\` (redesign 3.6 removed \`SubnavLayout\`, \`SlotPanel\` and
   \`PanelSwitch\`). Every page starts with`, and replace the next words `` `requireWebAdmin()`: `` with
   `` `requireWebAdmin()`, and every admin procedure is an `adminProcedure`: ``.
7. §17.1.7 (line 2282). Replace `API calls, Server Actions, assets and signed-in pages are never cached.` with
   `API calls, assets and signed-in pages are never cached.`
8. §17.1.8 (line 2321). Replace `Every Server Action in \`/admin/settings\` starts with \`requireWebAdmin()\`.`
   with `Every write of \`/admin/settings\` is an \`adminProcedure\`.`
9. §17.4 (line 2486). After `` `submitConsent` verifies the signed query, `` keep the text, and after the sentence
   that ends `because the consent now covers the request.` add ` The page calls it through the tRPC mutation
   \`consent.answer\` (redesign 3.7e).`
10. §18 (lines 2660–2661). Replace `A server-side-rendered Server Action's arguments are logged by` /
    `` `next dev` (development only); production builds do not. `` with `The web app has no Server Action, so
    \`next dev\` logs no action arguments.`

Keep the line breaks near 120 characters, as the file does.

Run: `grep -n "Server Action" docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`
Expected: only the history sentences that say «until redesign v2» or «no Server Action».

- [x] **Step 4: tRPC spec, §06 and §07 (A13)**

In `docs/superpowers/specs/2026-11-19-web-client-trpc.html`, replace the paragraph of §06:

```html
      <p>Today the Server Actions check the origin (<code>allowedOrigins</code> from <code>PUBLIC_URL</code>). <code>/api/trpc</code> must keep this guard. The route handler refuses a <code>POST</code> when <code>Origin</code> is not the origin of <code>PUBLIC_URL</code>. It answers <code>403</code> before tRPC runs. A query is a <code>GET</code> and changes nothing. The response has no CORS headers, so another site cannot read it.</p>
```

with:

```html
      <p>The route handler of <code>/api/trpc</code> refuses a <code>POST</code> when <code>Origin</code> is not the origin of <code>PUBLIC_URL</code>. It answers <code>403</code> before tRPC runs. The Server Actions had the same guard (<code>allowedOrigins</code> from <code>PUBLIC_URL</code>). Redesign 3.7e removed the last one, and the <code>serverActions</code> config with it. A query is a <code>GET</code> and changes nothing. The response has no CORS headers, so another site cannot read it.</p>
```

Replace the first item of «What stays» in §07:

```html
        <li>The Server Actions of <code>/setup</code>, <code>/onboarding</code> and <code>/oauth/consent</code>. These flows are outside the app pages. Phase 3.7 makes the new sign-in and first run, and decides then.</li>
```

with:

```html
        <li>No Server Action stays. Phase 3.7 moved <code>/onboarding</code> (<code>onboarding.finish</code>), <code>/setup</code> (<code>setup.saveServer</code>, for the admin only) and <code>/oauth/consent</code> (<code>consent.answer</code>) to tRPC. The consent page calls <code>consent.answer</code> through the plain client, not a mutation hook: a lapsed session then shows the page's own error, and the browser keeps the signed query.</li>
```

Open the file in a browser at 1440 px and 500 px, in the light and the dark theme. Make sure that the two changed
paragraphs do not clip and that the console shows no errors (AGENTS.md «Writing docs», step 7).

- [x] **Step 5: Commit**

```bash
git commit -m "docs(spec): the Server Action leftovers and the 3.7 review fixes" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/specs/2026-09-10-saldo-poc-spec.md docs/superpowers/specs/2026-11-19-web-client-trpc.html
```

### Task 22: `docs/redesign.md`

**Files:**
- Modify: `docs/redesign.md:76-81` (§1.6) and `:254-265` (§3.7)

- [x] **Step 1: Check §1.6**

§1.6 asks: `readPage`, `PanelSwitch`, `refreshAfterWrite` and the unused Server Actions are gone; `NavPending` stays
(3.6h, D21). Check:

Run: `git grep -n "readPage\|PanelSwitch\|refreshAfterWrite\|'use server'\|serverActions" -- apps packages`
Expected: no output. If a line shows, leave §1.6 open and write why in «Report».

- [x] **Step 2: Rewrite and tick §1.6**

Replace lines 76–81 with:

```markdown
- [x] **1.6 Remove the server-rendered pieces** after each page moves (spec §07): `readPage`, `PanelSwitch`,
      `NavPending`, `refreshAfterWrite` and the Server Actions that nothing uses. The page of each feature moves
      in its phase 3 pull request. Moved: Home (3.1), Transactions (3.2), Statistics (3.3), Accounts (3.4),
      Budgets (3.5), Profile and Admin (3.6), Sign in and First run (3.7). `readPage`, `PanelSwitch`,
      `sharedProps`, `actionApplied`, `refreshAfterWrite` and every Server Action are gone, and so is the
      `serverActions` config (3.7e). `NavPending` stays: the shell uses it as its pending state while a page loads.
```

- [x] **Step 3: Tick §3.7 and write «Places»**

Read Task 9 and «Report» of the 3.7d plan. If they leave a code step open (not a device step), leave «Expo» open and
write why in «Report». Then replace lines 256–265 with:

```markdown
- [x] **Web.** «Modulo e anteprima»: questions on the left, one at a time, with steps and «Indietro»; on the
      right, during the first run, a preview of the Home that fills as the user answers; during sign in and
      register, what Saldo offers. Sign in with passkey, «Ho perso la passkey»; register: invite code → name and
      email → passkey.
- [x] **Expo** (`app/(onboarding)/`). One question per screen, steps on top, big button at the bottom. Keep the
      app-only steps (welcome, server, permissions).
- [x] **Both.** First run: how to start (fresh / import / restore) → period → cycle day → first account →
      balance → categories → done → Home with «Per iniziare». Error states: wrong invite code, email already
      used, passkey window closed.
- [ ] **Tests.** Playwright: register and first run. Maestro: `onboarding-and-first-expense.yaml`, `guide.yaml`.
      (Playwright passes. The Maestro flows and `budget.yaml` are updated; run them on a device, then tick this
      line.)

Places. Core: `packages/core/src/firstRun.ts`, `firstRunDraft.ts`, `views/firstRunSummary.ts`, `registerSteps.ts`,
`returnPath.ts`, `CYCLE_START_DAY_CHOICES` in `cycle.ts`, `importOpeningBalances` in `io/importPlan.ts`,
`storedFingerprints` in `io/fingerprint.ts`, `balanceBufferForCurrency` in `money.ts`. Web: `apps/web/app/(auth)/`,
`app/auth/mobile/`, `app/onboarding/`, `app/setup/`, `src/ui/auth/`, `src/features/auth/`,
`src/server/trpc/routers/onboarding.ts`, `setup.ts` and `consent.ts`, `src/server/write/onboarding.ts`,
`src/server/http/sessionGate.ts`. Expo: `apps/mobile/app/(onboarding)/`, `src/features/onboarding/`. Plans:
`docs/superpowers/plans/2026-12-06-redesign-3-7{a,b,c,d,e}-*.md`.
```

- [x] **Step 4: Commit**

```bash
git commit -m "docs: redesign 3.7 done, and §1.6 closes" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/redesign.md
```

### Task 23: Final gates

Run each gate unfiltered. Read the output.

- [x] **Step 1: Lint**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.`

- [x] **Step 2: Typecheck**

Run: `rtk proxy pnpm typecheck --force`
Expected: every task runs (0 cached); no `error TS`.

- [x] **Step 3: Unit and integration tests**

Run: `rtk proxy pnpm test --force`
Expected: every package passes. Write the counts in «Report».

- [x] **Step 4: The full Playwright suite**

Run: `pgrep -fl "playwright test"`. When no run is active, run: `rtk proxy pnpm --filter web e2e`
(no `--`, no spec name).
Expected: every spec passes. Read the list: a skipped or flaky test is not a pass, except the `test.fixme` of
`admin.spec.ts` (the setting that the environment locks), which was skipped before this plan. If a test fails, run
its file alone (`rtk proxy pnpm --filter web e2e <file>`). If it fails again, stop and report the spec and the
error.

- [x] **Step 5: The site build**

Run: `fnm exec --using=22.23.3 rtk proxy pnpm --filter site build`
Expected: the build ends with «Complete!» and no error. The build fails when a catalog lacks a key that the site
reads. If it fails on a key of Task 19, put the key back in the seven catalogs.

- [x] **Step 6: Tick, fill «Report», commit**

```bash
git commit -m "docs(plans): tick redesign 3.7e" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-7e-access-cleanup.md
```

## Self-review

- Item 1 (consent to tRPC, guard tests: no session, another user, bad or expired request): Task 12.
- Item 2 (no Server Action, no `serverActions`, §1.6): Tasks 1 (check), 17, 18, 22.
- Item 3 (dead keys, classes, `Steps`, `idle.png`, `AccountTypeGrid`; keep `common.stepOf`; site search): Tasks 19, 20.
- Item 4 (duplicate check in core, both apps): Tasks 5, 9, 16.
- Item 5 (tRPC spec §07, CSRF bullet, deleted names in the spec): Task 21.
- Item 6 (§3.7 ticks and «Places», Tests note, §1.6 «Moved»): Task 22.
- Item 7 (gates, full Playwright, site build): Task 23.
- Review R1: Tasks 2, 6, 14. R2: Task 3. R3: Task 10. R4: Task 11. R5: Task 11 Step 6 and H12. R6: Tasks 4, 7, 15.
  R7: Task 8.

## Report

Fill this in at the end:

- Commits (hash and subject), for each phase:
  - Phase B web: `03cc70bb` refactor(web): the first-run currency change uses the core rule; `08ef5820`
    refactor(web): the import opening balances use the core rule; `45c516cd` fix(web): the preferences write reads
    CYCLE_START_DAY_MAX; `f79dfc80` refactor(web): the import duplicate check uses the core rule; `7dd0211b`
    fix(web): a first account that loses the race keeps its invite; `f122f94d` fix(web): only the admin saves the
    server step of setup; `97ec13f8` feat(web): the MCP consent answer goes through tRPC. Each commit ticks its own
    task.
  - Phase A: `b18779f4`, `26081890`, `c55776d7`, `caba7560`.
  - Phase C: `5d235ac8` refactor(web): remove the last Server Action and its config; `59090f0d` docs(web): comments
    name procedures, not Server Actions; `270d939e` chore(i18n): remove the keys that redesign 3.7 left unread;
    `06bba2ac` chore(web): remove the classes, the step bar and the image that 3.7 left unread; `55d8d47f`
    docs(spec): the Server Action leftovers and the 3.7 review fixes; `bb32d9bf` docs: redesign 3.7 done, and §1.6
    closes; the commit of this report: «docs(plans): tick redesign 3.7e».
- Phase A: core test counts: at the final gates, `@saldo/core` has 69 files and 653 tests, all passed.
- Phase B web: web test counts, Playwright results of Tasks 11 and 12:
  - `pnpm --filter web test`: 139 files passed, 1 skipped; 764 tests passed, 3 skipped. `pnpm --filter web
    typecheck`: no `error TS`. `biome check apps/web packages/core` and `pnpm lint`: no `lint/…` line.
  - Task 11: `01-setup.spec.ts` and `02-first-invite.spec.ts` pass (2 of 2). Task 12: `admin.spec.ts` 21 passed,
    1 skipped (the old `test.fixme`); the five consent cases pass. Task 13: `first-run.spec.ts` and `auth.spec.ts`
    21 passed. The full suite: 122 passed, 1 skipped (the same `test.fixme`), no flaky test.
- Phase B phone: commits, test counts (copied from the phone agent's reply):
  - `95b57271` fix(mobile): a new currency drops the decimals of the typed balance; `39acffe6` refactor(mobile):
    the import opening balances use the core rule; `50b67c55` refactor(mobile): the import duplicate check uses
    the core rule; `9af5d4c1` style(mobile): format the core import of the onboarding import (extra: it fixes the
    import of Task 15 Step 1, which was longer than Biome's line limit; the step now shows the multi-line form).
  - `pnpm --filter mobile test`: 39 suites, 264 of 264 tests passed. `pnpm --filter mobile typecheck`: no
    `error TS`. `biome check apps/mobile`: no `lint/…` line.
  - Tasks 14–16 add no test: the Phase A core tests cover the three rules.
- Searches that cleared each deletion (Tasks 17–20), and anything kept:
  - Task 17: `submitConsentAction|ConsentActionResult|consent/actions` found only `actions.ts` itself. After its
    deletion, `'use server'` and `serverActions` have no hit in `apps` or `packages`.
  - Task 18: the `server action` search found the 13 files of the table and no other line. After the change: no hit.
  - Task 20: of `auth.module.css`, `form`, `fields`, `or`, `switchLine`, `rocky` and `textLink` had no reader (no
    `styles.`/`authStyles.` access, no bracket access, no `composes`, no rule in the file that names them). They are
    deleted. `page`, `column`, `title`, `lede`, `hint`, `centred`, `secondaryLink`, `passkeyArt`, `done` and
    `check` have readers and stay. `Steps.tsx` had only its own CSS import as a hit. `idle.png` had only the mockup
    hit (`docs/superpowers/mockups/2026-09-27-web-auth-variants.html`, which reads its own `assets/`). The service
    worker names no `rocky` file. `AccountTypeGrid`: no hit, so no phone file is deleted.
- Keys deleted, and the template cases:
  - Deleted in the seven catalogs: `seed.firstAccount`, `onboarding.accountNamePlaceholder`,
    `setup.cancelledTitle`, `setup.errors.alreadySetUp`, `web.auth.recoverSent`. The line numbers were the ones of
    the table. No object became empty, and no comment belonged only to a deleted key. `common.stepOf`,
    `setup.cancelledBody`, `web.auth.recoverSentTitle` and `web.auth.recoverSentBody` stay (they have readers).
  - `firstAccount`: only other names (variables, `start.firstAccount`, the mockup id) and the comment in
    `write/onboarding.test.ts:104`. The site's `appText` reads none of the five keys.
  - Templates: six hits, not two. `` t(`seed.${category.nameKey}`) `` in `apps/mobile/app/(onboarding)/categories.tsx`
    and `apps/web/app/onboarding/FirstRunSteps.tsx`, and `` translate: (key) => t(`seed.${key}`) `` in
    `apps/mobile/app/(onboarding)/permissions.tsx`, `apps/mobile/app/profile.tsx`,
    `apps/mobile/src/features/home/DevTools.tsx` and `apps/web/src/server/write/onboarding.ts`. Each `translate`
    gets a seed category `nameKey` (`packages/core/src/seed.ts`, `apps/mobile/src/db/demo.ts`, whose budget
    `categoryKey` is a seed `nameKey`). `nameKey: 'firstAccount'` and the literal `'firstAccount'` have no hit.
  - `pnpm --filter @saldo/i18n test`: 43 passed. `pnpm typecheck --force`: 6 tasks, 0 cached, no `error TS`.
- §3.7 and §1.6 boxes, and any box left open with the reason:
  - §1.6: ticked. `readPage`, `PanelSwitch`, `refreshAfterWrite`, `'use server'` and `serverActions` have no hit
    in `apps` or `packages`.
  - §3.7: Web, Expo and Both ticked. The open steps of plan 3.7d (Task 8 Step 7, Task 9 Step 5) are device steps,
    not code steps, so «Expo» is ticked. Tests stays open with its note: the Maestro flows are written, not run.
  - Every path that the «Places» paragraph names exists.
- Final gates (Task 23): lint, typecheck, test counts, Playwright, site build:
  - `pnpm lint`: `Checked 1524 files … No fixes applied.`, no `lint/…` line, no «Some errors were emitted».
  - `pnpm typecheck --force`: 6 successful, 0 cached, no `error TS`.
  - `pnpm test --force`: 8 tasks successful, 0 cached. `@saldo/core` 69 files, 653 tests; `@saldo/ui` 8 files,
    34 tests; `@saldo/i18n` 5 files, 43 tests; `mobile` 39 suites, 264 tests; `web` 139 files passed and 1
    skipped, 764 tests passed and 3 skipped. No failure.
  - `pnpm --filter web e2e` (full suite): 122 passed, 1 skipped (`admin.spec.ts:615`, the old `test.fixme`), no
    flaky test, 10.3 min. The web server logged one `Connection terminated unexpectedly` for
    `admin.accounts.list` during the `admin.spec.ts` accounts tests; every test passed.
  - `fnm exec --using=22.23.3 pnpm --filter site build`: 10 pages built, `Complete!`, no error. One warning that
    the content collection `i18n` is empty.
- Anything that differs from this plan, and why:
  - Phase C: Task 19 Step 1 finds six template hits, not two (see «Keys deleted»). None reads a deleted key.
    Task 21 Step 3: two more «Server Action» lines stay in the POC spec, because they are history: «the Server
    Action is gone» (§17.1.3, onboarding) and «two route handlers, not Server Actions» (§17.1.3, export). Task 20
    Step 1: the reader list went to the scratchpad, not `$TMPDIR`. Task 21 Step 3: some rewrapped lines are shorter
    than 120 characters, so that no line is longer.
  - Phase B web: each task commit ticks its own boxes, not Task 13 (the orchestrator's rule). Task 11 Step 2: all
    three tests fail, not two (the member test gets `alreadySetUp`); the step now says so. Task 12 Step 2: the
    failure is `No procedure found on path "consent,answer"`; the step now says so. Task 8 Step 3: the search also
    finds the credit-card days of `write/accounts.ts`; they stay, and the step now says so. Task 11 Step 7: Biome
    puts the step-2 `<Button type="submit">` on one line.
