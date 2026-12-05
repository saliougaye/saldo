# Redesign v2 — 3.6e Profile: the web CSV import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the web its own CSV import at `/profile/import` (D1, A15). The steps are File → Colonne →
Anteprima → Importa, then a result. The user can map each account and category of the file to an existing row or
to «Crea nuovo» (D15). The server reads the file again and plans the import again on each call (D19). Point the
empty states of Transazioni and Statistiche at the new page.

**Architecture:** The client reads the file only to show the columns and their samples. Two tRPC mutations,
`profile.import.preview` and `profile.import.confirm`, take the file text, the mapping and the choices of «Valori nel
file». The server checks the byte size before it parses, runs `checkImportLimits`, and plans with the session
user's own rows (A8). `confirm` plans again inside one `writeInTransaction` and writes exactly what that plan says.
One query, `profile.import.start`, gives the accounts for the default-account chips. The page is a tRPC island in
the Profile frame of 3.6b, with the crumb «‹ Dati».

**Tech Stack:** Next 16 App Router, tRPC 11 (`@trpc/tanstack-react-query`), TanStack Query 5, React 19, zod 4,
`@saldo/core` io (`parseCsv`, `planImport`, `importFileValues`, `importMatchCandidates`, `checkImportLimits`), CSS
modules with `@saldo/ui` tokens, Vitest with PGlite, Playwright.

**Branch:** `redesign/3-6-profile` (already checked out). Do not push.

**Order:** Plans 3.6a and 3.6b are done before this plan. 3.6a gives the core import rules (Task 7) and every
string. 3.6b gives the stub `profileImportRouter`, the Profile frame, `Crumb`, `useProfileInvalidation()` and the
Dati card that links to `/profile/import`. Plans 3.6c and 3.6d run at the same time as this plan, in the same
checkout. Plan 3.6h is last.

**Source of the screens:** the mockup `docs/design/redesign-v2/profilo.html`, sources in
`docs/design/redesign-v2/.src-profilo/imp.js` and `css.css` (gitignored: the folder can be missing on your machine).
This plan carries every value that the code needs.

## Rules for this plan

- **Allowed paths.** Change only these paths. If a step needs another path, stop and report.
  - `apps/web/app/(app)/profile/import/**`
  - `apps/web/src/server/trpc/routers/profile/import.ts` (fill the 3.6b stub; keep the export name
    `profileImportRouter`) and `apps/web/src/server/trpc/routers/profile/import.test.ts`
  - `apps/web/src/server/write/import.ts` and `apps/web/src/server/write/import.test.ts` (E11: this plan does not
    create the test file)
  - `apps/web/src/features/import/**`
  - `apps/web/src/i18n/importMessages.ts`
  - `apps/web/app/(app)/transactions/EmptyList.tsx`
  - `apps/web/app/(app)/stats/EmptyStats.tsx`
  - `apps/web/e2e/import.spec.ts` and its fixture `apps/web/e2e/import-spendee.csv` (E9: this plan does not create
    the fixture)
  - `apps/web/e2e/empty-states.spec.ts`: only the two assertions of the `/profile/data` href. The file ownership
    table of 3.6b gives this file to no plan. The link change of this plan breaks these two assertions, so this plan
    is the only editor of them.
  - this plan file (tick the boxes, fill «Report»)
- **Never change these paths.** Other plans own them:
  - `apps/web/src/server/trpc/routers/profile/index.ts`, `apps/web/src/server/trpc/router.ts`,
    `apps/web/src/client/invalidate.ts`, `apps/web/src/ui/**` (3.6b)
  - `apps/web/app/(app)/profile/data/**` (3.6b)
  - `apps/web/src/server/write/{categories,tags,recurrences}.ts` (3.6c)
  - the shared e2e files `apps/web/e2e/support/**`, `apps/web/e2e/fixtures.ts`, `apps/web/e2e/env.ts`. Put a helper
    that the spec needs inside `import.spec.ts`.
- **Parallel run.** Plans 3.6c, 3.6d and 3.6e run at the same time in one checkout.
  - Commit with exact file paths only:
    `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- <files>`.
  - For a new file, run `git add <path>` first.
  - Never commit a directory that another plan writes in.
  - Never use `git add -A`, `git commit -a`, `git stash`, `git reset`, `git checkout` or `git restore`.
  - An error in a file outside the allowlist is not ours. Write it in «Report» and continue.
  - Before a Playwright run, run `pgrep -f "playwright test"`. If it prints a process id, another run is active:
    wait until it stops. Playwright uses one fixed port and one `.next` build.
- **Strings.**
  - Never edit a locale file.
  - Check each key that this plan uses with `rg` against `packages/i18n/src/locales/en.ts` (Task 1 Step 1). A
    missing key means: stop and report.
  - `common.changesSaved` and `common.change` do not exist. This plan does not use them.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run the gates unfiltered:
  - `rtk proxy pnpm lint`. Expected: no `lint/…` lines and no `× Some errors were emitted while running checks.`
  - `rtk proxy pnpm --filter web typecheck`
  - `rtk proxy pnpm --filter web test`
  - `rtk proxy pnpm --filter web e2e import.spec.ts empty-states.spec.ts`
  - Then `rtk proxy pnpm typecheck --force` and `rtk proxy pnpm test --force`.
  - If you do not have `rtk`, drop the `rtk proxy` prefix.
  - If Biome reports only the format of our own files, run `rtk proxy pnpm exec biome check --write <our files>`.
    Never run it on a file outside the allowlist.

## Decisions

The planner took these decisions on 2026-12-05, in plan 3.6a. **The user has not confirmed them.** If the user
changes one, the plans change with it.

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

The decisions of 3.6a and 3.6b that this plan applies. **The user has not confirmed them.**

- **A8 Import matching.** A value of the file with a choice `existing` resolves to that row, only when the row is a
  live, non-pocket account or a live category of the same direction. Otherwise the choice is ignored and the value
  keeps its automatic match. `new` makes a new row with the name of the file, even when an existing row has that
  name. The fingerprint uses the resolved account name, so a value pointed at an existing account finds the rows
  that are already in it.
- **A9 Import limits:** 2 000 000 bytes, 20 000 data rows, 40 columns, 1 000 characters in a cell. The web server
  refuses a bigger upload before it parses it.
- **A11 Strings:** 96 new keys and 7 changed values. Later plans never edit the locale files. If a later plan needs a
  key that is missing, it stops and reports.
- **A15 Web import** lives at `/profile/import`. Its crumb is «‹ Dati». The menu shows Dati as current.
- **B12** Dati stays a server component on `readFrame`, with no query. It gains the card «Importa da CSV» that links
  to `/profile/import` (3.6e makes the page).
- **D15** and **D19**: above.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **E1 Preview is a mutation, not a query.** A tRPC query sends its input in the GET URL and keeps it in the query
  key. A file of 2 MB fits in neither. A mutation goes as a POST body, and TanStack Query keeps no cached copy of the
  file. The preview writes nothing.
- **E2 The server reads the file again on every call.** The client parses the file only to show the columns and
  their samples. Preview and apply send `{ text, mapping, matches }`. The server checks the UTF-8 byte size with
  `Buffer.byteLength` before `parseCsv`, then runs `checkImportLimits`. It refuses a mapping without a date column
  or an amount column with `invalid`. The zod limit `text.max(IMPORT_LIMITS.bytes)` is a first check: a string
  never has more UTF-16 units than UTF-8 bytes, so it never refuses a good file.
- **E3 Apply writes exactly what its own plan says.** The plan is made inside `writeInTransaction`, from the rows
  that the write sees. The server creates every name in `newAccounts`, `newCategories` and `newTags`. It does not
  match by name again: that would undo a «Crea nuovo» of A8. A row uses `accountId`, or else the account that the
  import created. New accounts are `checking`, with an opening balance of 0, as the Profile import of the phone.
- **E4 Fingerprints of the existing rows.** `knownFingerprints(data)` in `write/import.ts` is a private stand-in for
  the function of the phone (`apps/mobile/src/io/importService.ts`). The rule is pure: core must own it. Swap the
  stand-in for the core function when core exports it. Two copies of one rule break «No rule in two apps». «Report»
  names it as a candidate to move into core (3.6h or later).
- **E5 The choices travel as arrays.** The client sends only the choices that the user changed, as
  `{ key, target }[]` for the accounts and for each direction of the categories. The server turns them into the
  `ReadonlyMap`s of `ImportValueMatches`.
- **E6 No URL state.** The file lives in the page memory. A reload goes back to File.
- **E7 A good file skips ahead.** A file that passes the limits opens Colonne at once, as the mockup does. Colonne
  shows the file row with «Cambia file». «Continua» on File works when a file is loaded.
- **E8 The same options as the phone and the mockup.** Colonne has one column picker for each field and the chips
  of the default account. It has no default category, no date format and no decimal separator control. The presets
  set the last two. «Report» names the gap.
- **E9 The Playwright file is made in memory.** The spec builds the CSV with `localToday()` dates, so the rows land
  in the current period, and passes a buffer to `setInputFiles`. A fixed file would hold fixed dates. This plan does
  not create `apps/web/e2e/import-spendee.csv`.
- **E10 Names and texts above the schema limits refuse the whole import.** An account name above 60 characters, a
  category or tag name above 40, a description above 120 or a note above 1 000 fails the entity schema. The batch
  then fails with `invalid`, and the page shows «Importazione non riuscita». `planImport` does not check these
  limits: «Report» names the core gap.
- **E11 One test file.** The integration tests live in `routers/profile/import.test.ts` only. They call the real
  router, the real write module and PGlite. A separate `write/import.test.ts` would test the same rules again.
- **E12 One query for the frame.** `profile.import.start` gives the live non-pocket accounts (the candidates of
  core) for the default-account chips. It has no input, so the prefetch input is the island input.
- **E13 Errors.** The server answers a refused call through `unwrapWrite`, so `data.reason` holds `limit_bytes`,
  `limit_rows`, `limit_columns`, `limit_cell`, `empty`, `invalid`, `conflict` or `notFound`. The page shows
  `csvImport.limit_*` and `csvImport.empty` for those reasons, and `csvImport.failed` for the others.
- **E14 No race between two previews.** A change of a value choice runs the preview again. The value pickers are
  disabled while a preview runs, so the last answer is always the answer for the current choices.
- **E15 One frame for the steps.** Steps File, Colonne and Anteprima use `FormFrame` (title «Importa CSV», the step
  list in the body). The submit labels are «Continua», «Vedi l'anteprima» and «Importa {n} transazioni». Colonne and
  Anteprima have the back arrow. «Annulla» goes to `/profile/data`. The result is a plain section with its own
  heading.
- **E16 Large files.** `writeInTransaction` locks each row that it writes. A file of 20 000 rows makes 20 000 lookups
  in one transaction. Task 11 measures a file of 20 000 rows once. «Report» gives the time.

## File structure

| Path | Change |
| --- | --- |
| `apps/web/src/i18n/importMessages.ts` | Create: the namespaces that the page reads. |
| `apps/web/src/server/trpc/routers/profile/import.test.ts` | Create: PGlite integration tests (7). |
| `apps/web/src/server/write/import.ts` | Create: input schemas, file check, preview, apply, writes. |
| `apps/web/src/server/trpc/routers/profile/import.ts` | Modify (stub of 3.6b): `start`, `preview`, `apply`. |
| `apps/web/src/features/import/importFile.ts` | Create: client load of the file, samples, choices. |
| `apps/web/app/(app)/profile/import/page.tsx` | Create: `readFrame`, prefetch, the island. |
| `apps/web/app/(app)/profile/import/ImportView.tsx` | Create: the island, its steps and its mutations. |
| `apps/web/app/(app)/profile/import/{FileStep,ColumnsStep,PreviewStep,ResultStep,StepList}.tsx` | Create: the steps. |
| `apps/web/app/(app)/profile/import/import.module.css` | Create: the styles of the page. |
| `apps/web/app/(app)/transactions/EmptyList.tsx` | Modify: the link goes to `/profile/import`. |
| `apps/web/app/(app)/stats/EmptyStats.tsx` | Modify: the link goes to `/profile/import`. |
| `apps/web/e2e/empty-states.spec.ts` | Modify: two href assertions. |
| `apps/web/e2e/import.spec.ts` | Create: «import a CSV». |

---

### Task 1: Messages

**Files:**
- Create: `apps/web/src/i18n/importMessages.ts`

No unit test: a pick of namespaces (AGENTS.md «Tests»). The test `keysResolve.test.ts` checks every literal key
that the page asks for.

- [x] **Step 1: Check the keys**

Run:

```bash
rtk proxy rg -n "stepFile|dropHere|orPick|changeFile|fileMeta_one|recognised_spendee|fileValues|fileCategories|fileAccounts|createNewCategory|createNewAccount|nothingSaved|seePreview|resultTitle|resultBody_one|limit_bytes|limit_cell|importSection|escHint|sectionError" packages/i18n/src/locales/en.ts
```

Expected: one line for each of the 20 names. Then run:

```bash
rtk proxy rg -n "^    data: \{" -A3 packages/i18n/src/locales/en.ts
```

Expected: a `data` block with `title: 'Data'` (the crumb «‹ Dati»). If a name is missing, stop and report.

- [x] **Step 2: Write the module**

```ts
// apps/web/src/i18n/importMessages.ts
import type { Messages } from '@saldo/i18n';

/** What the CSV import page reads (redesign 3.6e): namespaces, not the catalog. */
export type ImportMessages = Pick<Messages, 'csvImport' | 'common'> & {
  /** «Importa», the last step of the list. */
  io: Pick<Messages['io'], 'importSection'>;
  /** «Dati» of the crumb, the frame of a form, the error of a section. */
  web: Pick<Messages['web'], 'data' | 'form' | 'status'>;
};

export function importMessages(catalog: Messages): ImportMessages {
  return {
    csvImport: catalog.csvImport,
    common: catalog.common,
    io: { importSection: catalog.io.importSection },
    web: { data: catalog.web.data, form: catalog.web.form, status: catalog.web.status },
  };
}
```

- [x] **Step 3: Typecheck**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no error in `importMessages.ts`. An error in a file of another plan is not ours: write it in «Report».

- [x] **Step 4: Commit**

```bash
git add apps/web/src/i18n/importMessages.ts
git commit -m "feat(web): import page messages" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/i18n/importMessages.ts
```

---

### Task 2: The failing integration tests

**Files:**
- Create: `apps/web/src/server/trpc/routers/profile/import.test.ts`

- [x] **Step 1: Write the tests**

```ts
// apps/web/src/server/trpc/routers/profile/import.test.ts
import { IMPORT_LIMITS, type ImportMapping, mappingFor, parseCsv } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { readUserData } from '../../../userData/read';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
import { writeChanges } from '../../../write/writeChanges';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
}

/**
 * A Spendee export: three good rows and one in another currency. «Conto BPM», «Spesa», «Bar», «Stipendio» and the
 * tag «casa» do not exist after `seedOnboarded` (its categories are the `groceries` seed, with keys as names).
 */
const CSV = [
  'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
  '2026-09-20T12:00:00+02:00,Conto BPM,Expense,Spesa,-42.50,EUR,Esselunga,casa,Ada',
  '2026-09-21T08:30:00+02:00,Conto BPM,Expense,Bar,-1.20,EUR,Caffè,,Ada',
  '2026-09-25T09:00:00+02:00,Conto BPM,Income,Stipendio,1500,EUR,Settembre,,Ada',
  '2026-09-26T10:00:00+02:00,Conto BPM,Expense,Spesa,-10,USD,Amazon,,Ada',
].join('\n');

function spendeeMapping(text: string): ImportMapping {
  const [headers = []] = parseCsv(text).rows;
  return mappingFor(headers, 'spendee');
}

/** The generic preset with the date in column 0 and the amount in column 1. */
function genericMapping(): ImportMapping {
  const mapping = mappingFor([], 'generic');
  return { ...mapping, columns: { ...mapping.columns, date: 0, amount: 1 } };
}

const NO_MATCHES = { accounts: [], categories: { expense: [], income: [] } };

/** «Conto BPM» → the seed account «Conto»; «Bar» → the seed category `groceries`. */
const ADA_MATCHES = {
  accounts: [{ key: 'conto bpm', target: { kind: 'existing' as const, id: 'acc-main' } }],
  categories: {
    expense: [
      { key: 'bar', target: { kind: 'existing' as const, id: 'seed-category-groceries' } },
    ],
    income: [],
  },
};

async function onboarded(name: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  return session;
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

describe('profile.import (redesign 3.6e, D15, D19)', () => {
  it('refuses a caller without a session', async () => {
    const anonymous = await callerFor(null);
    await expect(anonymous.profile.import.start()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(
      anonymous.profile.import.preview({ text: CSV, mapping: spendeeMapping(CSV), matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(
      anonymous.profile.import.confirm({ text: CSV, mapping: spendeeMapping(CSV), matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('previews the plan, the values of the file and the candidates, and writes nothing', async () => {
    const ada = await onboarded('Ada');
    const caller = await callerFor(ada.bearer);
    expect((await caller.profile.import.start()).accounts.map((row) => row.id).sort()).toEqual([
      'acc-main',
      'acc-savings',
    ]);

    const { preview } = await caller.profile.import.preview({
      text: CSV,
      mapping: spendeeMapping(CSV),
      matches: NO_MATCHES,
    });

    expect(preview.summary).toEqual({ imported: 3, duplicates: 0, errors: 1 });
    expect(preview.errors).toEqual([{ rowNumber: 4, reason: 'currency', value: 'USD' }]);
    expect(preview.newAccounts).toEqual(['Conto BPM']);
    expect(preview.newCategories).toEqual([
      { name: 'Spesa', direction: 'expense' },
      { name: 'Bar', direction: 'expense' },
      { name: 'Stipendio', direction: 'income' },
    ]);
    expect(preview.newTags).toEqual(['casa']);
    expect(preview.rows.map((row) => row.description)).toEqual(['Esselunga', 'Caffè', 'Settembre']);
    expect(preview.values.accounts).toEqual([
      { key: 'conto bpm', name: 'Conto BPM', rows: 3, match: null },
    ]);
    expect(preview.values.categories.expense.map((value) => value.name)).toEqual(['Bar', 'Spesa']);
    expect(preview.values.categories.income.map((value) => value.name)).toEqual(['Stipendio']);
    expect(preview.candidates.accounts.map((row) => row.id).sort()).toEqual([
      'acc-main',
      'acc-savings',
    ]);
    expect(preview.candidates.categories.expense.map((row) => row.id)).toContain(
      'seed-category-groceries',
    );

    const data = await readUserData(harness.db, ada.userId);
    expect(data.transactions).toHaveLength(0);
    expect(data.accounts).toHaveLength(2);
  });

  it('applies the choices of «Valori nel file», creates the rest, and finds only duplicates the second time', async () => {
    const ada = await onboarded('Ada');
    const input = { text: CSV, mapping: spendeeMapping(CSV), matches: ADA_MATCHES };

    const first = await (await callerFor(ada.bearer)).profile.import.confirm(input);
    expect(first).toEqual({ ok: true, imported: 3, duplicates: 0, errors: 1 });

    const data = await readUserData(harness.db, ada.userId);
    expect(data.accounts.map((row) => row.name).sort()).toEqual(['Conto', 'Risparmi']);
    expect(data.transactions).toHaveLength(3);
    expect(new Set(data.transactions.map((row) => row.accountId))).toEqual(new Set(['acc-main']));
    const created = data.categories.filter((row) => !row.id.startsWith('seed-'));
    expect(created.map((row) => `${row.direction}:${row.name}`).sort()).toEqual([
      'expense:Spesa',
      'income:Stipendio',
    ]);
    const coffee = data.transactions.find((row) => row.description === 'Caffè');
    expect(coffee?.categoryId).toBe('seed-category-groceries');
    const tag = data.tags.find((row) => row.name === 'casa');
    const groceries = data.transactions.find((row) => row.description === 'Esselunga');
    expect(tag).toBeDefined();
    expect(groceries?.tagIds).toEqual([tag?.id]);

    // A new caller: the context of the first one holds the rows it read.
    const second = await (await callerFor(ada.bearer)).profile.import.confirm(input);
    expect(second).toEqual({ ok: true, imported: 0, duplicates: 3, errors: 1 });
    expect((await readUserData(harness.db, ada.userId)).transactions).toHaveLength(3);
  });

  it('ignores a choice that points at the account of another user (A8)', async () => {
    const ada = await onboarded('Ada');
    const bob = await onboarded('Bob');
    await writeChanges(
      harness.db,
      bob.userId,
      [
        {
          entity: 'account',
          id: 'acc-bob',
          data: {
            id: 'acc-bob',
            name: 'Conto di Bob',
            type: 'checking',
            institution: null,
            openingBalance: 0,
            includeInSpendable: true,
            colorIndex: 2,
            icon: 'landmark',
            creditCloseDay: null,
            creditChargeDay: null,
            creditPaymentAccountId: null,
            archivedAt: null,
            sortOrder: 5,
            createdAt: FIXTURE_NOW.toISOString(),
            deletedAt: null,
          },
        },
      ],
      FIXTURE_NOW,
    );
    const matches = {
      accounts: [{ key: 'conto bpm', target: { kind: 'existing' as const, id: 'acc-bob' } }],
      categories: { expense: [], income: [] },
    };
    const input = { text: CSV, mapping: spendeeMapping(CSV), matches };

    // The same choice works for its owner.
    await (await callerFor(bob.bearer)).profile.import.confirm(input);
    const bobData = await readUserData(harness.db, bob.userId);
    expect(new Set(bobData.transactions.map((row) => row.accountId))).toEqual(new Set(['acc-bob']));

    // For Ada the choice is ignored: «Conto BPM» is a new account of hers.
    await (await callerFor(ada.bearer)).profile.import.confirm(input);
    const adaData = await readUserData(harness.db, ada.userId);
    const bpm = adaData.accounts.find((row) => row.name === 'Conto BPM');
    expect(bpm).toBeDefined();
    expect(new Set(adaData.transactions.map((row) => row.accountId))).toEqual(new Set([bpm?.id]));
    expect((await readUserData(harness.db, bob.userId)).transactions).toHaveLength(3);
  });

  it('refuses a file above the limits before it plans (A9)', async () => {
    const ada = await onboarded('Ada');
    const caller = await callerFor(ada.bearer);
    const mapping = genericMapping();

    // More UTF-16 units than the limit: zod refuses the input.
    await expect(
      caller.profile.import.preview({
        text: 'a'.repeat(IMPORT_LIMITS.bytes + 1),
        mapping,
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });

    // Under the limit in UTF-16 units, above it in UTF-8 bytes: the byte check refuses it.
    await expect(
      caller.profile.import.preview({
        text: 'é'.repeat(IMPORT_LIMITS.bytes / 2 + 1),
        mapping,
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'limit_bytes' });

    const wide = [
      Array.from({ length: IMPORT_LIMITS.columns + 1 }, (_, index) => `c${index}`).join(','),
      Array.from({ length: IMPORT_LIMITS.columns + 1 }, () => '1').join(','),
    ].join('\n');
    await expect(
      caller.profile.import.confirm({ text: wide, mapping, matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'limit_columns' });
  });

  it('refuses a mapping without an amount column, and a file without data rows', async () => {
    const ada = await onboarded('Ada');
    const caller = await callerFor(ada.bearer);
    const mapping = spendeeMapping(CSV);

    await expect(
      caller.profile.import.confirm({
        text: CSV,
        mapping: { ...mapping, columns: { ...mapping.columns, amount: null } },
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'invalid' });

    const [header = ''] = CSV.split('\n');
    await expect(
      caller.profile.import.preview({ text: header, mapping, matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'empty' });
    expect((await readUserData(harness.db, ada.userId)).transactions).toHaveLength(0);
  });

  it('answers NOT_FOUND to an account that never onboarded', async () => {
    const newcomer = await createTestSession(harness.db, 'Nuovo');
    const caller = await callerFor(newcomer.bearer);
    await expect(
      caller.profile.import.preview({ text: CSV, mapping: spendeeMapping(CSV), matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      caller.profile.import.confirm({ text: CSV, mapping: spendeeMapping(CSV), matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
```

- [x] **Step 2: Run the tests and see them fail**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/profile/import.test.ts`
Expected: FAIL. The stub router has no `start`, `preview` or `confirm`, so each test fails with a TypeError
(`… is not a function`). Do not commit yet.

---

### Task 3: The write module

**Files:**
- Create: `apps/web/src/server/write/import.ts`

- [x] **Step 1: Write the module**

```ts
// apps/web/src/server/write/import.ts
import {
  ACCOUNT_NAME_MAX,
  type CurrencyCode,
  checkImportLimits,
  IMPORT_LIMITS,
  IMPORTED_CATEGORY_COLOR,
  IMPORTED_CATEGORY_ICON,
  type ImportContext,
  type ImportedKind,
  type ImportFileValues,
  type ImportMapping,
  type ImportMatchCandidates,
  type ImportMatchTarget,
  type ImportPlan,
  type ImportRowError,
  type ImportValueMatches,
  importFileValues,
  importMatchCandidates,
  type LocalDate,
  type MinorUnits,
  newId,
  normalizeText,
  parseCsv,
  planImport,
  transactionFingerprint,
  type UserData,
} from '@saldo/core';
import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { readUserData } from '../userData/read';
import { type EntityWrite, WriteRefused, writeInTransaction } from './writeChanges';

/** How many planned rows and errors the preview gives (§11.3 step 4, as the phone). */
export const PREVIEW_ROWS = 20;

/** `categorySchema` and `tagSchema`: a name has 40 characters at most. */
const CATEGORY_NAME_MAX = 40;

const column = z
  .number()
  .int()
  .min(0)
  .max(IMPORT_LIMITS.columns - 1)
  .nullable();

/** The mapping of «Colonne» (§11.3). The client sends it; every value is checked here. */
export const importMappingSchema = z.object({
  columns: z.object({
    date: column,
    amount: column,
    type: column,
    account: column,
    category: column,
    description: column,
    note: column,
    tags: column,
    currency: column,
    excluded: column,
  }),
  dateFormat: z.enum(['iso', 'dmy', 'mdy', 'dmy-dots']),
  decimalSeparator: z.enum(['.', ',']),
  signConvention: z.enum(['negative-is-expense', 'type-column']),
  typeValues: z.object({
    expense: z.array(z.string().max(CATEGORY_NAME_MAX)).max(20),
    income: z.array(z.string().max(CATEGORY_NAME_MAX)).max(20),
  }),
  tagSeparator: z.string().min(1).max(3),
  defaultAccountName: z.string().trim().min(1).max(ACCOUNT_NAME_MAX).nullable(),
  defaultCategoryName: z.string().trim().min(1).max(CATEGORY_NAME_MAX).nullable(),
}) satisfies z.ZodType<ImportMapping>;

const matchTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('existing'), id: z.string().min(1).max(100) }),
  z.object({ kind: z.literal('new') }),
]) satisfies z.ZodType<ImportMatchTarget>;

const choicesSchema = z
  .array(
    z.object({ key: z.string().max(IMPORT_LIMITS.cellLength), target: matchTargetSchema }),
  )
  .max(IMPORT_LIMITS.rows);

/** The choices of «Valori nel file» (D15, E5): only the values the user changed. */
export const importMatchesSchema = z.object({
  accounts: choicesSchema,
  categories: z.object({ expense: choicesSchema, income: choicesSchema }),
});

/**
 * One call of the preview or of the apply (D19, E2): the file as text, the mapping, the choices. `max` counts
 * UTF-16 units, which are never more than the UTF-8 bytes: the exact byte check is `readImportFile`'s.
 */
export const importInputSchema = z.object({
  text: z.string().max(IMPORT_LIMITS.bytes),
  mapping: importMappingSchema,
  matches: importMatchesSchema,
});

export type ImportInput = z.infer<typeof importInputSchema>;
export type ImportMatchesInput = z.infer<typeof importMatchesSchema>;

/** Why the server refused a file (E13). `unwrapWrite` gives the reason to the client as `data.reason`. */
export type ImportError =
  | 'invalid'
  | 'conflict'
  | 'notFound'
  | 'empty'
  | 'limit_bytes'
  | 'limit_rows'
  | 'limit_columns'
  | 'limit_cell';

type FileRead = { ok: true; rows: string[][] } | { ok: false; error: ImportError };

/**
 * The file as the server reads it (A9, E2): the byte size before the parse, then the limits of the parsed file,
 * then a header with at least one data row, then a mapping with its two required columns.
 */
export function readImportFile(text: string, mapping: ImportMapping): FileRead {
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > IMPORT_LIMITS.bytes) return { ok: false, error: 'limit_bytes' };
  const parsed = parseCsv(text);
  const limit = checkImportLimits(parsed, bytes);
  if (limit !== null) return { ok: false, error: `limit_${limit}` };
  const [header, ...rows] = parsed.rows;
  if (header === undefined || rows.length === 0) return { ok: false, error: 'empty' };
  if (mapping.columns.date === null || mapping.columns.amount === null) {
    return { ok: false, error: 'invalid' };
  }
  return { ok: true, rows };
}

/**
 * The fingerprints of the rows that exist (§11.3). A transfer has no importable equivalent: the importer makes only
 * expenses and income.
 *
 * A STAND-IN, not the rule's home: the phone has the same rule (`existingFingerprints` in
 * `apps/mobile/src/io/importService.ts`), and «no rule in two apps» puts it in `@saldo/core` io. When core exports
 * it, delete this function and call core's in `contextOf`, the one caller.
 */
function knownFingerprints(data: UserData): Set<string> {
  const accountName = new Map(data.accounts.map((account) => [account.id, account.name]));
  const fingerprints = new Set<string>();
  for (const row of data.transactions) {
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

function matchesOf(input: ImportMatchesInput): ImportValueMatches {
  const map = (choices: ImportMatchesInput['accounts']) =>
    new Map(choices.map((choice) => [choice.key, choice.target]));
  return {
    accounts: map(input.accounts),
    categories: {
      expense: map(input.categories.expense),
      income: map(input.categories.income),
    },
  };
}

/** The context of the plan: the session user's own rows only (A8). A choice outside them is ignored by core. */
function contextOf(
  data: UserData,
  currency: CurrencyCode,
  matches: ImportMatchesInput | undefined,
): ImportContext {
  return {
    currency,
    accounts: data.accounts,
    categories: data.categories,
    tags: data.tags,
    existingFingerprints: knownFingerprints(data),
    matches: matches === undefined ? undefined : matchesOf(matches),
  };
}

export interface ImportPreviewRow {
  rowNumber: number;
  date: LocalDate;
  kind: ImportedKind;
  amount: MinorUnits;
  accountName: string;
  categoryName: string;
  description: string;
}

export interface ImportPreview {
  summary: { imported: number; duplicates: number; errors: number };
  newAccounts: string[];
  newCategories: ImportPlan['newCategories'];
  newTags: string[];
  /** The first `PREVIEW_ROWS` errors. */
  errors: ImportRowError[];
  /** The first `PREVIEW_ROWS` planned rows. */
  rows: ImportPreviewRow[];
  /** «Valori nel file», with the automatic match of each value. */
  values: ImportFileValues;
  /** What a value of the file can point at. */
  candidates: ImportMatchCandidates;
}

export type PreviewResult = { ok: true; preview: ImportPreview } | { ok: false; error: ImportError };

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
  const context = contextOf(data, data.settings.currency, input.matches);
  const plan = planImport(file.rows, input.mapping, context);
  return {
    ok: true,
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
      values: importFileValues(file.rows, input.mapping, context),
      candidates: importMatchCandidates(data),
    },
  };
}

/**
 * The rows of one plan (E3): every name that the plan creates, then every transaction. A planned row points at its
 * existing account and category by id, or at the row that this batch creates for its name. The batch never
 * matches by name again: that would undo a «Crea nuovo» (A8).
 */
export function importWrites(data: UserData, plan: ImportPlan, now: Date): EntityWrite[] {
  const meta = { createdAt: now.toISOString(), deletedAt: null };
  const writes: EntityWrite[] = [];

  const accounts = new Map<string, string>();
  plan.newAccounts.forEach((name, index) => {
    const id = newId();
    accounts.set(normalizeText(name), id);
    writes.push({
      entity: 'account',
      id,
      basis: null,
      data: {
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
        sortOrder: data.accounts.length + index,
        ...meta,
      },
    });
  });

  const categories = new Map<string, string>();
  plan.newCategories.forEach(({ name, direction }, index) => {
    const id = newId();
    categories.set(`${direction}:${normalizeText(name)}`, id);
    writes.push({
      entity: 'category',
      id,
      basis: null,
      data: {
        id,
        name,
        direction,
        parentId: null,
        icon: IMPORTED_CATEGORY_ICON,
        colorIndex: IMPORTED_CATEGORY_COLOR,
        archivedAt: null,
        sortOrder: data.categories.length + index,
        ...meta,
      },
    });
  });

  // Tags stay automatic (D15): a planned tag name is an existing tag's name or one of `newTags`.
  const tags = new Map(data.tags.map((tag) => [normalizeText(tag.name), tag.id]));
  for (const name of plan.newTags) {
    const id = newId();
    tags.set(normalizeText(name), id);
    writes.push({ entity: 'tag', id, basis: null, data: { id, name, ...meta } });
  }

  for (const row of plan.transactions) {
    const accountId = row.accountId ?? accounts.get(normalizeText(row.accountName));
    const categoryId =
      row.categoryId ?? categories.get(`${row.kind}:${normalizeText(row.categoryName)}`);
    // Unreachable: the plan lists every name that it did not resolve to a row.
    if (accountId === undefined || categoryId === undefined) {
      throw new Error(`import row ${row.rowNumber} has no account or category`);
    }
    const tagIds = [
      ...new Set(
        row.tagNames
          .map((name) => tags.get(normalizeText(name)))
          .filter((id): id is string => id !== undefined),
      ),
    ];
    const id = newId();
    writes.push({
      entity: 'transaction',
      id,
      basis: null,
      data: {
        id,
        kind: row.kind,
        amount: row.amount,
        date: row.date,
        accountId,
        toAccountId: null,
        categoryId,
        description: row.description,
        note: row.note,
        tagIds,
        excludeFromTotals: row.excluded,
        recurrenceId: null,
        ...meta,
      },
    });
  }
  return writes;
}

export type ApplyResult =
  | { ok: true; imported: number; duplicates: number; errors: number }
  | { ok: false; error: ImportError };

/**
 * «Importa» (§11.3 step 5, D19): the server plans again from the file, the mapping and the choices, inside the
 * transaction that writes, so the plan and the write see the same rows. One batch: half an import is worse than
 * none.
 */
export async function applyImport(
  db: ServerDatabase,
  userId: string,
  input: ImportInput,
  now: Date,
): Promise<ApplyResult> {
  const file = readImportFile(input.text, input.mapping);
  if (!file.ok) return file;
  try {
    return await writeInTransaction<ApplyResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      if (data.settings === null) return { writes: [], result: { ok: false, error: 'notFound' } };
      const plan = planImport(
        file.rows,
        input.mapping,
        contextOf(data, data.settings.currency, input.matches),
      );
      return {
        writes: importWrites(data, plan, now),
        result: {
          ok: true,
          imported: plan.transactions.length,
          duplicates: plan.duplicates,
          errors: plan.errors.length,
        },
      };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}
```

If TypeScript refuses `satisfies z.ZodType<ImportMapping>` or `satisfies z.ZodType<ImportMatchTarget>`, read the
error. A difference in a field means the schema is wrong: fix the schema, not the core type. If a name of the core
import list does not exist (`ImportFileValues`, `ImportMatchCandidates`, `UserData`), run
`rtk proxy rg -n "export (type|interface) <Name>" packages/core/src` and use the real name.

- [x] **Step 2: Typecheck**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no error in `write/import.ts`. The test file of Task 2 still fails: the router is the stub.

---

### Task 4: The router

**Files:**
- Modify: `apps/web/src/server/trpc/routers/profile/import.ts`

- [x] **Step 1: Read the stub**

Run: `rtk proxy cat apps/web/src/server/trpc/routers/profile/import.ts`
Expected: `export const profileImportRouter = router({});`. If the file is missing, plan 3.6b is not done: stop and
report.

- [x] **Step 2: Replace the body of the stub**

```ts
// apps/web/src/server/trpc/routers/profile/import.ts
import { importMatchCandidates } from '@saldo/core';
import { readUserData } from '../../../userData/read';
import { applyImport, importInputSchema, previewImport } from '../../../write/import';
import { router, userProcedure } from '../../init';
import { unwrapWrite } from '../../writeFailed';

/**
 * Profilo → Dati → Importa (redesign 3.6e, A15). The server never takes a plan from the client (D19): `preview` and
 * `confirm` read the file again and plan with the session user's own rows (A8).
 *
 * `preview` is a mutation (E1): a query would put the file (up to 2 MB) in the URL and in the query key.
 */
export const profileImportRouter = router({
  /** The accounts of the default-account chips: live, not pockets. No input (E12). */
  start: userProcedure.query(async ({ ctx }) => {
    const data = await readUserData(ctx.db, ctx.user.id);
    return { accounts: importMatchCandidates(data).accounts };
  }),
  preview: userProcedure
    .input(importInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await previewImport(ctx.db, ctx.user.id, input)),
    ),
  /** «Importa». `apply` is a reserved word of a tRPC router. */
  confirm: userProcedure
    .input(importInputSchema)
    .mutation(async ({ ctx, input }) =>
      unwrapWrite(await applyImport(ctx.db, ctx.user.id, input, ctx.now)),
    ),
});
```

- [x] **Step 3: Run the tests and see them pass**

Run: `rtk proxy pnpm --filter web test src/server/trpc/routers/profile/import.test.ts`
Expected: PASS, 7 tests. If the test of the limits fails on `limit_bytes` with a zod error, check that
`'é'.repeat(IMPORT_LIMITS.bytes / 2 + 1)` has 1 000 001 UTF-16 units (under the zod limit) and 2 000 002 bytes.

- [x] **Step 4: Commit**

```bash
git add apps/web/src/server/write/import.ts apps/web/src/server/trpc/routers/profile/import.test.ts
git commit -m "feat(web): CSV import preview and apply on the server" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/server/write/import.ts apps/web/src/server/trpc/routers/profile/import.ts apps/web/src/server/trpc/routers/profile/import.test.ts
```

---

### Task 5: The client file helper

**Files:**
- Create: `apps/web/src/features/import/importFile.ts`

No unit test: it calls the core parser and copies cells. The Playwright spec of Task 9 loads a real file.

- [x] **Step 1: Write the module**

```ts
// apps/web/src/features/import/importFile.ts
import {
  checkImportLimits,
  detectPreset,
  type ImportedKind,
  type ImportLimit,
  type ImportMapping,
  type ImportMatchTarget,
  mappingFor,
  parseCsv,
  type PresetName,
} from '@saldo/core';

/** The value of a column picker with no column, and of a value picker on «Crea nuovo». */
export const NO_COLUMN = 'none';
export const NEW_VALUE = 'new';

/** How many data rows «Colonne» keeps for its samples. */
const SAMPLE_ROWS = 20;

export interface LoadedImportFile {
  name: string;
  /** The file as text: preview and apply send it, and the server reads it again (D19). */
  text: string;
  headers: string[];
  samples: string[][];
  rowCount: number;
  preset: PresetName;
}

export type LoadResult =
  | { ok: true; file: LoadedImportFile; mapping: ImportMapping }
  | { ok: false; error: ImportLimit | 'empty' };

/**
 * Reads a picked file for «Colonne» only (E2): its headers, a few rows, its preset and the mapping of that preset.
 * The limits are those of the server (A9), so a file the server would refuse never leaves the page.
 */
export function loadImportFile(name: string, text: string): LoadResult {
  const parsed = parseCsv(text);
  const limit = checkImportLimits(parsed, new TextEncoder().encode(text).length);
  if (limit !== null) return { ok: false, error: limit };
  const [headers, ...rows] = parsed.rows;
  if (headers === undefined || rows.length === 0) return { ok: false, error: 'empty' };
  const preset = detectPreset(headers);
  return {
    ok: true,
    file: { name, text, headers, samples: rows.slice(0, SAMPLE_ROWS), rowCount: rows.length, preset },
    mapping: mappingFor(headers, preset),
  };
}

/** The first two non-empty cells of a column: the samples of «Colonne». */
export function sampleValues(file: LoadedImportFile, column: number): string[] {
  const values: string[] = [];
  for (const row of file.samples) {
    const cell = row[column]?.trim() ?? '';
    if (cell !== '') values.push(cell);
    if (values.length === 2) break;
  }
  return values;
}

export type ImportChoiceGroup = 'accounts' | ImportedKind;

/** The choices of «Valori nel file», by group, then by the `key` of the value. */
export type ImportChoices = Record<ImportChoiceGroup, Record<string, ImportMatchTarget>>;

export const NO_CHOICES: ImportChoices = { accounts: {}, expense: {}, income: {} };

/** The choices as the server takes them (E5): only the values that the user changed. */
export function matchesOf(choices: ImportChoices) {
  const list = (group: ImportChoiceGroup) =>
    Object.entries(choices[group]).map(([key, target]) => ({ key, target }));
  return {
    accounts: list('accounts'),
    categories: { expense: list('expense'), income: list('income') },
  };
}

/** The value of a value picker: the user's choice, else the automatic match, else «Crea nuovo». */
export function pickerValue(choice: ImportMatchTarget | undefined, match: string | null): string {
  if (choice === undefined) return match ?? NEW_VALUE;
  return choice.kind === 'new' ? NEW_VALUE : choice.id;
}

export function targetOf(value: string): ImportMatchTarget {
  return value === NEW_VALUE ? { kind: 'new' } : { kind: 'existing', id: value };
}
```

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no error in `features/import/`.

```bash
git add apps/web/src/features/import/importFile.ts
git commit -m "feat(web): read a CSV file for the import columns" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/src/features/import/importFile.ts
```

---

### Task 6: The page and the island

**Files:**
- Create: `apps/web/app/(app)/profile/import/page.tsx`
- Create: `apps/web/app/(app)/profile/import/ImportView.tsx`

The step components of Task 7 do not exist yet. Write this task and Task 7, then typecheck once.

- [x] **Step 1: The page**

```tsx
// apps/web/app/(app)/profile/import/page.tsx
import { catalogs } from '@saldo/i18n';
import { importMessages } from '../../../../src/i18n/importMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { ImportView } from './ImportView';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Dati → Importa (redesign 3.6e, A15): a tRPC island in the Profile frame. The file lives in the page
 * memory (E6): no URL state, so the prefetch is the island's one query, with no input.
 */
export default async function ImportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, currency } = await readFrame(searchParams);
  prefetch(trpc.profile.import.start.queryOptions());
  return (
    <HydrateClient>
      <ImportView
        locale={locale}
        currency={currency}
        messages={importMessages(catalogs[locale])}
      />
    </HydrateClient>
  );
}
```

- [x] **Step 2: The island**

```tsx
// apps/web/app/(app)/profile/import/ImportView.tsx
'use client';

import type { CurrencyCode, ImportMapping, ImportMatchTarget } from '@saldo/core';
import type { AppLocale } from '@saldo/i18n/format';
import { makeTranslator, plural, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import {
  type ImportChoiceGroup,
  type ImportChoices,
  type LoadedImportFile,
  loadImportFile,
  matchesOf,
  NO_CHOICES,
} from '../../../../src/features/import/importFile';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { ImportMessages } from '../../../../src/i18n/importMessages';
import type { ImportPreview } from '../../../../src/server/write/import';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import { Crumb } from '../../../../src/ui/profile/Crumb';
import { ColumnsStep } from './ColumnsStep';
import { FileStep } from './FileStep';
import styles from './import.module.css';
import { PreviewStep } from './PreviewStep';
import { type ImportOutcome, ResultStep } from './ResultStep';
import { type ImportStep, StepList } from './StepList';

const DATA_HREF = '/profile/data';

export interface ImportEnv {
  t: Translate;
  /** `plural` of `@saldo/i18n/translate`, bound to the locale. */
  count: (key: string, count: number, vars?: Record<string, string | number>) => string;
  locale: AppLocale;
  currency: CurrencyCode;
}

/** E13: a reason of the server as a sentence. */
function errorText(t: Translate, reason: string | null): string {
  if (reason !== null && (reason.startsWith('limit_') || reason === 'empty')) {
    return t(`csvImport.${reason}`);
  }
  return t('csvImport.failed');
}

/**
 * Profilo → Dati → Importa (redesign 3.6e). One island with four states (E6): File, Colonne, Anteprima, then the
 * result. The server plans the preview and the import (D19); this file holds only what the user picked.
 */
export function ImportView({
  locale,
  currency,
  messages,
}: {
  locale: AppLocale;
  currency: CurrencyCode;
  messages: ImportMessages;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const env = useMemo(
    (): ImportEnv => ({
      t,
      count: (key, value, vars) => plural(t, locale, key, value, vars),
      locale,
      currency,
    }),
    [t, locale, currency],
  );
  return (
    <div className={styles.page}>
      <Crumb href={DATA_HREF} label={t('web.data.title')} />
      <AsyncSection
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
      >
        <ImportFlow env={env} />
      </AsyncSection>
    </div>
  );
}

function ImportFlow({ env }: { env: ImportEnv }) {
  const { t } = env;
  const trpc = useTRPC();
  const router = useRouter();
  const finance = useFinanceInvalidation();
  const { profile } = useProfileInvalidation();
  const { data: start } = useSuspenseQuery(trpc.profile.import.start.queryOptions());
  const preview = useMutation(trpc.profile.import.preview.mutationOptions());
  const apply = useMutation(trpc.profile.import.confirm.mutationOptions());

  const [step, setStep] = useState<ImportStep>('file');
  const [file, setFile] = useState<LoadedImportFile | null>(null);
  const [mapping, setMapping] = useState<ImportMapping | null>(null);
  const [choices, setChoices] = useState<ImportChoices>(NO_CHOICES);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  // The answer of the last preview that succeeded. Not `preview.data`: a new `mutate` empties it while it runs.
  const [shown, setShown] = useState<ImportPreview | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The heading of each step takes the focus when the step opens (Lessons: focus on open).
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect runs on each change of step.
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const strings = {
    close: t('common.close'),
    back: t('common.back'),
    cancel: t('common.cancel'),
    escHint: t('web.form.escHint'),
  };
  const cancel = () => router.push(DATA_HREF);

  const load = (name: string, text: string) => {
    const loaded = loadImportFile(name, text);
    if (!loaded.ok) {
      setError(errorText(t, loaded.error === 'empty' ? 'empty' : `limit_${loaded.error}`));
      return;
    }
    setError(null);
    setFile(loaded.file);
    setMapping(loaded.mapping);
    setChoices(NO_CHOICES);
    setShown(null);
    setStep('columns'); // E7
  };

  const runPreview = (nextChoices: ImportChoices, onFailed?: () => void) => {
    if (file === null || mapping === null) return;
    setError(null);
    preview.mutate(
      { text: file.text, mapping, matches: matchesOf(nextChoices) },
      {
        onSuccess: (result) => {
          setShown(result.preview);
          setStep('preview');
        },
        onError: (caught) => {
          onFailed?.();
          setError(errorText(t, reasonOf(caught)));
        },
      },
    );
  };

  /** A choice of «Valori nel file»: the preview plans again with it. A failed preview keeps the last choices. */
  const choose = (group: ImportChoiceGroup, key: string, target: ImportMatchTarget) => {
    const previous = choices;
    const next = { ...choices, [group]: { ...choices[group], [key]: target } };
    setChoices(next);
    runPreview(next, () => setChoices(previous));
  };

  const confirm = () => {
    if (file === null || mapping === null) return;
    setError(null);
    apply.mutate(
      { text: file.text, mapping, matches: matchesOf(choices) },
      {
        onSuccess: (result) => {
          setOutcome({
            imported: result.imported,
            duplicates: result.duplicates,
            errors: result.errors,
          });
          setStep('done');
          void Promise.all([finance(), profile()]);
        },
        onError: (caught) => setError(errorText(t, reasonOf(caught))),
      },
    );
  };

  if (step === 'done' && outcome !== null) {
    return <ResultStep env={env} outcome={outcome} headingRef={headingRef} />;
  }

  const errorLine =
    error === null ? null : (
      <p className={styles.error} role="alert">
        {error}
      </p>
    );

  if (step === 'preview' && shown !== null) {
    return (
      <FormFrame
        title={t('csvImport.title')}
        submitLabel={t('csvImport.confirm', { count: shown.summary.imported })}
        onSubmit={confirm}
        onCancel={cancel}
        onBack={() => setStep('columns')}
        submitDisabled={shown.summary.imported === 0 || preview.isPending}
        busy={apply.isPending}
        strings={strings}
        headingRef={headingRef}
      >
        <StepList env={env} current="preview" />
        <PreviewStep
          env={env}
          preview={shown}
          choices={choices}
          busy={preview.isPending || apply.isPending}
          onChoose={choose}
        />
        {errorLine}
      </FormFrame>
    );
  }

  if (step === 'columns' && file !== null && mapping !== null) {
    return (
      <FormFrame
        title={t('csvImport.title')}
        submitLabel={t('csvImport.seePreview')}
        onSubmit={() => {
          setChoices(NO_CHOICES);
          runPreview(NO_CHOICES);
        }}
        onCancel={cancel}
        onBack={() => setStep('file')}
        submitDisabled={mapping.columns.date === null || mapping.columns.amount === null}
        busy={preview.isPending}
        strings={strings}
        headingRef={headingRef}
      >
        <StepList env={env} current="columns" />
        <ColumnsStep
          env={env}
          file={file}
          mapping={mapping}
          accounts={start.accounts}
          onMapping={setMapping}
          onChangeFile={() => setStep('file')}
        />
        {errorLine}
      </FormFrame>
    );
  }

  return (
    <FormFrame
      title={t('csvImport.title')}
      submitLabel={t('common.continue')}
      onSubmit={() => setStep('columns')}
      onCancel={cancel}
      submitDisabled={file === null}
      strings={strings}
      headingRef={headingRef}
    >
      <StepList env={env} current="file" />
      <FileStep env={env} file={file} onLoad={load} onError={(reason) => setError(errorText(t, reason))} />
      {errorLine}
    </FormFrame>
  );
}
```

Notes for the implementer:

- `shown` holds the answer of the last preview that succeeded. `preview.data` cannot: TanStack Query empties it when a
  new `mutate` starts, and the page fell back to File during each re-preview. A failed preview keeps the step, keeps
  the last choices and shows the error under the form.
- If Biome reports the `biome-ignore` comment as unused, remove the comment.
- If `useFinanceInvalidation` or `useProfileInvalidation` has another name in `src/client/invalidate.ts`, read that
  file and use the real names. Do not change it (3.6b owns it).

---

### Task 7: The steps and the styles

**Files:**
- Create: `apps/web/app/(app)/profile/import/StepList.tsx`
- Create: `apps/web/app/(app)/profile/import/FileStep.tsx`
- Create: `apps/web/app/(app)/profile/import/ColumnsStep.tsx`
- Create: `apps/web/app/(app)/profile/import/PreviewStep.tsx`
- Create: `apps/web/app/(app)/profile/import/ResultStep.tsx`
- Create: `apps/web/app/(app)/profile/import/import.module.css`

No component test (AGENTS.md «Tests»): the Playwright spec of Task 9 covers the steps.

- [x] **Step 1: The step list**

```tsx
// apps/web/app/(app)/profile/import/StepList.tsx
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

export type ImportStep = 'file' | 'columns' | 'preview' | 'done';

const ORDER: readonly Exclude<ImportStep, 'done'>[] = ['file', 'columns', 'preview'];

/** File → Colonne → Anteprima → Importa (mockup `.isteps`). The current step has `aria-current="step"`. */
export function StepList({ env, current }: { env: ImportEnv; current: Exclude<ImportStep, 'done'> }) {
  const { t } = env;
  const labels = {
    file: t('csvImport.stepFile'),
    columns: t('csvImport.columns'),
    preview: t('csvImport.preview'),
  };
  const at = ORDER.indexOf(current);
  return (
    <ol className={styles.steps}>
      {ORDER.map((step, index) => (
        <li
          key={step}
          className={styles.step}
          data-state={index < at ? 'done' : index === at ? 'current' : 'next'}
          aria-current={index === at ? 'step' : undefined}
        >
          <span className={styles.stepNumber} aria-hidden="true">
            {index + 1}
          </span>
          {labels[step]}
        </li>
      ))}
      <li className={styles.step} data-state="next">
        <span className={styles.stepNumber} aria-hidden="true">
          {ORDER.length + 1}
        </span>
        {t('io.importSection')}
      </li>
    </ol>
  );
}
```

- [x] **Step 2: File**

```tsx
// apps/web/app/(app)/profile/import/FileStep.tsx
'use client';

import { IMPORT_LIMITS } from '@saldo/core';
import { type DragEvent, useState } from 'react';
import type { LoadedImportFile } from '../../../../src/features/import/importFile';
import { Icon } from '../../../../src/ui/Icon';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

/**
 * File (mockup `.idrop`): a drop zone that is also the label of the file input. A file above the byte limit is
 * refused before the page reads it (A9).
 */
export function FileStep({
  env,
  file,
  onLoad,
  onError,
}: {
  env: ImportEnv;
  file: LoadedImportFile | null;
  onLoad: (name: string, text: string) => void;
  onError: (reason: string) => void;
}) {
  const { t, count } = env;
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);

  const read = async (picked: File | undefined) => {
    if (picked === undefined) return;
    if (picked.size > IMPORT_LIMITS.bytes) {
      onError('limit_bytes');
      return;
    }
    setReading(true);
    try {
      onLoad(picked.name, await picked.text());
    } catch {
      onError('failed');
    } finally {
      setReading(false);
    }
  };

  const drop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    void read(event.dataTransfer.files[0]);
  };

  return (
    <>
      <label
        className={styles.drop}
        data-dragging={dragging ? '' : undefined}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        <Icon name="inbox" size={24} />
        <span className={styles.dropTitle}>
          {reading ? t('csvImport.reading') : t('csvImport.dropHere')}
        </span>
        <span className={styles.dropHint}>{t('csvImport.orPick')}</span>
        <input
          className={styles.fileInput}
          type="file"
          accept=".csv,text/csv"
          aria-label={t('csvImport.pick')}
          onChange={(event) => {
            const picked = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            void read(picked);
          }}
        />
      </label>
      <p className={styles.note}>{t('csvImport.pickBody')}</p>
      {file === null ? null : (
        <p className={styles.fileRow}>
          {count('csvImport.fileMeta', file.rowCount, { name: file.name })}
        </p>
      )}
    </>
  );
}
```

If Biome reports a `lint/a11y/…` rule on the drag handlers of the `<label>`, read the rule. Keep the handlers on the
label and add one `biome-ignore` line above it, with the reason «the drop zone is the label of the file input;
the input is the keyboard path». Write the deviation in «Report».

- [x] **Step 3: Colonne**

```tsx
// apps/web/app/(app)/profile/import/ColumnsStep.tsx
'use client';

import { IMPORT_FIELDS, type ImportField, type ImportMapping } from '@saldo/core';
import {
  type LoadedImportFile,
  NO_COLUMN,
  sampleValues,
} from '../../../../src/features/import/importFile';
import { Button } from '../../../../src/ui/Button';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Select, type SelectOption } from '../../../../src/ui/Select';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

const REQUIRED: ReadonlySet<ImportField> = new Set(['date', 'amount']);

/**
 * Colonne (mockup `.imr`): the file row with «Cambia file», one column picker for each field with two samples,
 * then the default account (E8).
 */
export function ColumnsStep({
  env,
  file,
  mapping,
  accounts,
  onMapping,
  onChangeFile,
}: {
  env: ImportEnv;
  file: LoadedImportFile;
  mapping: ImportMapping;
  accounts: readonly { id: string; name: string }[];
  onMapping: (mapping: ImportMapping) => void;
  onChangeFile: () => void;
}) {
  const { t, count } = env;
  const options: SelectOption[] = [
    { value: NO_COLUMN, label: t('csvImport.noColumn') },
    ...file.headers.map((header, index) => ({
      value: String(index),
      label: header === '' ? t('csvImport.unnamedColumn', { index: index + 1 }) : header,
    })),
  ];
  const setColumn = (field: ImportField, value: string) =>
    onMapping({
      ...mapping,
      columns: { ...mapping.columns, [field]: value === NO_COLUMN ? null : Number(value) },
    });
  const toggleAccount = (name: string) =>
    onMapping({
      ...mapping,
      defaultAccountName: mapping.defaultAccountName === name ? null : name,
    });

  return (
    <>
      <div className={styles.fileRow}>
        <span className={styles.fileName}>
          {count('csvImport.fileMeta', file.rowCount, { name: file.name })}
        </span>
        <span className={styles.recognised}>{t(`csvImport.recognised_${file.preset}`)}</span>
        <Button variant="link" onClick={onChangeFile}>
          {t('csvImport.changeFile')}
        </Button>
      </div>

      <h3 className={styles.sectionTitle}>{t('csvImport.columns')}</h3>
      <div className={styles.mapping}>
        {IMPORT_FIELDS.map((field) => {
          const column = mapping.columns[field];
          const required = REQUIRED.has(field);
          return (
            <div key={field} className={styles.mapRow}>
              <Select
                label={t(`csvImport.field_${field}`)}
                value={column === null ? NO_COLUMN : String(column)}
                options={options}
                placeholder={t('csvImport.noColumn')}
                invalid={required && column === null}
                onChange={(value) => setColumn(field, value)}
              />
              <span className={styles.required}>{required ? t('csvImport.required') : ''}</span>
              <span className={styles.sample}>
                {column === null ? '' : sampleValues(file, column).join(' · ')}
              </span>
            </div>
          );
        })}
      </div>

      <h3 className={styles.sectionTitle}>{t('csvImport.options')}</h3>
      <ChipGroup
        label={t('csvImport.defaultAccount')}
        options={accounts.map((account) => ({ value: account.name, label: account.name }))}
        selected={mapping.defaultAccountName === null ? [] : [mapping.defaultAccountName]}
        onToggle={toggleAccount}
      />
      <p className={styles.note}>{t('csvImport.defaultAccountPlaceholder')}</p>
    </>
  );
}
```

- [x] **Step 4: Anteprima**

```tsx
// apps/web/app/(app)/profile/import/PreviewStep.tsx
'use client';

import type { ImportMatchTarget } from '@saldo/core';
import { formatDayMonth, formatMoney } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import {
  type ImportChoiceGroup,
  type ImportChoices,
  NEW_VALUE,
  pickerValue,
  targetOf,
} from '../../../../src/features/import/importFile';
import type { ImportPreview } from '../../../../src/server/write/import';
import { Select, type SelectOption } from '../../../../src/ui/Select';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

/** «1 conto, 3 categorie e 2 tag»: only what there is (the phone's sentence). */
function willCreate(env: ImportEnv, preview: ImportPreview): string | null {
  const { t, locale } = env;
  const parts = [
    preview.newAccounts.length > 0
      ? plural(t, locale, 'csvImport.willCreateAccounts', preview.newAccounts.length)
      : null,
    preview.newCategories.length > 0
      ? plural(t, locale, 'csvImport.willCreateCategories', preview.newCategories.length)
      : null,
    preview.newTags.length > 0
      ? plural(t, locale, 'csvImport.willCreateTags', preview.newTags.length)
      : null,
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) return null;
  const last = parts.pop() ?? '';
  return parts.length === 0 ? last : `${parts.join(', ')} ${t('common.and')} ${last}`;
}

/**
 * Anteprima (mockup `.isum`, `.itab`, `.ivals`): the summary, what the import creates, the first rows and errors,
 * and «Valori nel file» (D15). A change of a value runs the preview again (E14).
 */
export function PreviewStep({
  env,
  preview,
  choices,
  busy,
  onChoose,
}: {
  env: ImportEnv;
  preview: ImportPreview;
  choices: ImportChoices;
  busy: boolean;
  onChoose: (group: ImportChoiceGroup, key: string, target: ImportMatchTarget) => void;
}) {
  const { t, locale, currency } = env;
  const { summary } = preview;
  const what = willCreate(env, preview);
  const parentName = new Map(
    [...preview.candidates.categories.expense, ...preview.candidates.categories.income].map(
      (row) => [row.id, row.name],
    ),
  );
  const categoryOptions = (kind: 'expense' | 'income'): SelectOption[] => [
    { value: NEW_VALUE, label: t('csvImport.createNewCategory') },
    ...preview.candidates.categories[kind].map((row) => ({
      value: row.id,
      label: row.name,
      hint: row.parentId === null ? undefined : parentName.get(row.parentId),
    })),
  ];
  const accountOptions: SelectOption[] = [
    { value: NEW_VALUE, label: t('csvImport.createNewAccount') },
    ...preview.candidates.accounts.map((row) => ({ value: row.id, label: row.name })),
  ];

  const picker = (
    group: ImportChoiceGroup,
    value: { key: string; name: string; match: string | null },
    candidates: SelectOption[],
  ) => {
    // A value can match an archived row by name: it is not a candidate, but the import uses it.
    const options =
      value.match === null || candidates.some((option) => option.value === value.match)
        ? candidates
        : [...candidates, { value: value.match, label: value.name }];
    return (
      <div key={`${group}:${value.key}`} className={styles.valueRow} aria-disabled={busy || undefined}>
        <Select
          label={value.name}
          value={pickerValue(choices[group][value.key], value.match)}
          options={options}
          placeholder={
            group === 'accounts' ? t('csvImport.createNewAccount') : t('csvImport.createNewCategory')
          }
          hintInTrigger={false}
          onChange={(next) => {
            if (!busy) onChoose(group, value.key, targetOf(next));
          }}
        />
      </div>
    );
  };

  return (
    <>
      <p className={styles.summary}>
        {t('csvImport.summary', {
          imported: summary.imported,
          skipped: summary.duplicates,
          errors: summary.errors,
        })}
      </p>
      {/* Two lines: `willCreate` is a sentence without a full stop. */}
      {what === null ? null : <p className={styles.note}>{t('csvImport.willCreate', { what })}</p>}
      <p className={styles.note}>{t('csvImport.nothingSaved')}</p>

      {preview.rows.length === 0 ? null : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className={styles.visuallyHidden}>{t('csvImport.preview')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('csvImport.field_date')}</th>
                <th scope="col">{t('csvImport.field_description')}</th>
                <th scope="col">{t('csvImport.field_category')}</th>
                <th scope="col">{t('csvImport.field_account')}</th>
                <th scope="col" className={styles.amount}>
                  {t('csvImport.field_amount')}
                </th>
              </tr>
            </thead>
            <tbody>
              {preview.rows.map((row) => (
                <tr key={row.rowNumber}>
                  <td>{formatDayMonth(row.date, locale)}</td>
                  <td>{row.description === '' ? row.categoryName : row.description}</td>
                  <td>{row.categoryName}</td>
                  <td>{row.accountName}</td>
                  <td className={styles.amount} data-kind={row.kind}>
                    {formatMoney(row.kind === 'income' ? row.amount : -row.amount, currency, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {preview.errors.length === 0 ? null : (
        <ul className={styles.errors}>
          {preview.errors.map((row) => (
            <li key={`${row.rowNumber}-${row.reason}`}>
              {t('csvImport.errorRow', {
                row: row.rowNumber,
                reason: t(`csvImport.reason_${row.reason}`),
                value: row.value,
              })}
            </li>
          ))}
        </ul>
      )}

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
  );
}
```

`PreviewStep` imports the type `ImportPreview` from `src/server/write/import.ts` with `import type`. A type import
puts no server code in the client bundle. If the build refuses it, make `ImportPreview` the output type of the
router (`inferRouterOutputs<AppRouter>['profile']['import']['preview']['preview']`) and write the deviation in
«Report».

E14 says the pickers are disabled while a preview runs. `Select` has no `disabled` prop, and `src/ui/**` belongs
to 3.6b. So the picker ignores a change while `busy` is true. Write this in «Report» as a request to 3.6h: add
`disabled` to `Select`.

- [x] **Step 5: The result**

```tsx
// apps/web/app/(app)/profile/import/ResultStep.tsx
'use client';

import type { Ref } from 'react';
import { useId } from 'react';
import { AppLink } from '../../../../src/ui/AppLink';
import { Icon } from '../../../../src/ui/Icon';
import type { ImportEnv } from './ImportView';
import styles from './import.module.css';

export interface ImportOutcome {
  imported: number;
  duplicates: number;
  errors: number;
}

/** The result (mockup «Importazione completata»): the count, the line of the phone, and two links. */
export function ResultStep({
  env,
  outcome,
  headingRef,
}: {
  env: ImportEnv;
  outcome: ImportOutcome;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const { t, count } = env;
  const titleId = useId();
  return (
    <section className={styles.result} aria-labelledby={titleId}>
      <span className={styles.resultIcon} aria-hidden="true">
        <Icon name="check" size={24} />
      </span>
      <h2 className={styles.resultTitle} id={titleId} ref={headingRef} tabIndex={-1}>
        {t('csvImport.resultTitle')}
      </h2>
      <p className={styles.resultBody}>{count('csvImport.resultBody', outcome.imported)}</p>
      <p className={styles.note}>
        {t('csvImport.done', {
          imported: outcome.imported,
          skipped: outcome.duplicates,
          errors: outcome.errors,
        })}
      </p>
      <div className={styles.resultActions}>
        <AppLink className={styles.primaryLink} href="/transactions">
          {t('csvImport.seeTransactions')}
        </AppLink>
        <AppLink className={styles.secondaryLink} href="/profile/data">
          {t('common.close')}
        </AppLink>
      </div>
    </section>
  );
}
```

- [x] **Step 6: The styles**

```css
/* apps/web/app/(app)/profile/import/import.module.css */
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.skeleton {
  height: 320px;
  border-radius: var(--radius-card);
  background: var(--color-raised);
}

.steps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin: 0 0 8px;
  padding: 0;
  list-style: none;
}

.step {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-size-footnote);
  color: var(--color-text-faint);
}

.step[data-state='current'] {
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
}

.step[data-state='done'] {
  color: var(--color-text-muted);
}

.stepNumber {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border-strong);
  font-size: var(--font-size-caption);
}

.step[data-state='current'] .stepNumber {
  border-color: var(--color-text);
  background: var(--color-text);
  color: var(--color-card);
}

.drop {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 40px 16px;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-card);
  background: var(--color-raised);
  color: var(--color-text-muted);
  text-align: center;
  cursor: pointer;
}

.drop[data-dragging] {
  border-color: var(--color-accent);
  color: var(--color-text);
}

.drop:focus-within {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}

.dropTitle {
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
}

.dropHint {
  font-size: var(--font-size-footnote);
}

.fileInput {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.note {
  margin: 0;
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
  line-height: 1.4;
}

.fileRow {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  margin: 0;
  font-size: var(--font-size-footnote);
}

.fileName {
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
}

.recognised {
  color: var(--color-text-muted);
}

.sectionTitle {
  margin: 12px 0 0;
  font-size: var(--font-size-footnote);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-muted);
}

.mapping {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mapRow {
  display: grid;
  grid-template-columns: minmax(0, 320px) 90px minmax(0, 1fr);
  align-items: end;
  gap: 12px;
}

.required {
  padding-bottom: 10px;
  font-size: var(--font-size-caption);
  color: var(--color-text-faint);
}

.sample {
  overflow: hidden;
  padding-bottom: 10px;
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.summary {
  margin: 0;
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
}

.tableWrap {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-input);
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-size-footnote);
}

.table th,
.table td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  white-space: nowrap;
}

.table th {
  font-weight: var(--font-weight-medium);
  color: var(--color-text-muted);
}

.table tr:last-child td {
  border-bottom: 0;
}

.amount {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.table td.amount[data-kind='income'] {
  color: var(--color-positive);
}

.errors {
  margin: 0;
  padding-left: 18px;
  font-size: var(--font-size-footnote);
  color: var(--color-accent);
}

.values {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.valueColumn {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.valueTitle {
  margin: 0;
  font-size: var(--font-size-footnote);
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
}

.valueRow[aria-disabled='true'] {
  opacity: 0.6;
}

.error {
  margin: 0;
  font-size: var(--font-size-footnote);
  color: var(--color-accent);
}

.result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
  text-align: center;
}

.resultIcon {
  display: inline-grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: var(--radius-pill);
  background: var(--color-raised);
  color: var(--color-positive);
}

.resultTitle {
  margin: 0;
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text);
}

.resultBody {
  margin: 0;
  color: var(--color-text);
}

.resultActions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
}

.primaryLink,
.secondaryLink {
  padding: 8px 16px;
  border-radius: var(--radius-button);
  font-size: var(--font-size-footnote);
  font-weight: var(--font-weight-medium);
  text-decoration: none;
}

.primaryLink {
  background: var(--color-accent);
  color: var(--color-on-accent);
}

.secondaryLink {
  border: 1px solid var(--color-border-strong);
  color: var(--color-text);
}

.visuallyHidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@media (max-width: 759px) {
  .mapRow {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .sample {
    grid-column: 1 / -1;
    padding-bottom: 0;
  }

  .values {
    grid-template-columns: minmax(0, 1fr);
  }
}
```

Before you commit, check every `var(--…)` name against the variables that exist:

Run: `rtk proxy rg -o "var\(--[a-z0-9-]+" "apps/web/app/(app)/profile/import/import.module.css" | sort -u`

Then, for each name, run `rtk proxy rg -n -- "--<name>:" packages/ui/src/css.ts apps/web/app`. Replace a name that
does not exist with the nearest token that `apps/web/src/ui/form/form.module.css` uses. AGENTS.md: no hard-coded
colours, radii or font sizes.

- [x] **Step 7: Typecheck, lint and test**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no error in `profile/import/` or `features/import/`.

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` line in our files and no `× Some errors were emitted while running checks.`

Run: `rtk proxy pnpm --filter web test src/i18n/keysResolve.test.ts`
Expected: PASS. A missing key is a typo in our code: fix the code, never the catalog.

- [x] **Step 8: Commit**

```bash
git add "apps/web/app/(app)/profile/import"
git commit -m "feat(web): CSV import page at /profile/import" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/profile/import"
```

---

### Task 8: The entry points

**Files:**
- Modify: `apps/web/app/(app)/transactions/EmptyList.tsx`
- Modify: `apps/web/app/(app)/stats/EmptyStats.tsx`
- Modify: `apps/web/e2e/empty-states.spec.ts` (two assertions only)

- [x] **Step 1: EmptyList**

Replace these lines:

```tsx
/** Where the web says where a CSV import lives (Profilo → Dati): the web has no import of its own. */
const IMPORT_HREF = '/profile/data';
```

with:

```tsx
/** The CSV import of the web (Profilo → Dati → Importa, redesign 3.6e). */
const IMPORT_HREF = '/profile/import';
```

- [x] **Step 2: EmptyStats**

Replace these lines:

```tsx
/** Where the web imports a CSV (Profilo → Dati): the web has no import of its own. */
const IMPORT_HREF = '/profile/data';
```

with:

```tsx
/** The CSV import of the web (Profilo → Dati → Importa, redesign 3.6e). */
const IMPORT_HREF = '/profile/import';
```

- [x] **Step 3: The two assertions**

In `apps/web/e2e/empty-states.spec.ts`, find the two assertions on the link `t('transactions.importCsv')`:

Run: `rtk proxy rg -n "'/profile/data'" apps/web/e2e/empty-states.spec.ts`
Expected: two lines (about lines 115 and 224).

In each of the two, replace `'/profile/data',` with `'/profile/import',`. Change nothing else in the file.

- [x] **Step 4: Typecheck and commit**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no new error.

```bash
git commit -m "feat(web): the empty states link to the CSV import" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/web/app/(app)/transactions/EmptyList.tsx" "apps/web/app/(app)/stats/EmptyStats.tsx" apps/web/e2e/empty-states.spec.ts
```

---

### Task 9: Playwright «import a CSV»

**Files:**
- Create: `apps/web/e2e/import.spec.ts`

- [x] **Step 1: Write the spec**

```ts
// apps/web/e2e/import.spec.ts
import { expect, test } from './fixtures';
import { localToday, pickOption } from './support/ledger';
import { createMember } from './support/members';
import { txRow } from './support/txPage';

/**
 * A Spendee export made in memory (E9), with today's date so the rows land in the current period. «Conto
 * principale» exists after the default onboarding; «Carta BPM», «Food & Drink», «Rimborsi vari» and the tag
 * «lavoro» do not.
 */
function spendeeFile(): { name: string; mimeType: string; buffer: Buffer } {
  const day = localToday();
  const lines = [
    'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
    `${day}T12:00:00+01:00,Conto principale,Expense,Food & Drink,-12.50,EUR,Pranzo da Mario,lavoro,Ada`,
    `${day}T09:00:00+01:00,Carta BPM,Expense,Food & Drink,-4.20,EUR,Caffè al bar,,Ada`,
    `${day}T18:00:00+01:00,Conto principale,Income,Rimborsi vari,30,EUR,Rimborso cena,,Ada`,
  ];
  return {
    name: 'spendee.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(lines.join('\n'), 'utf8'),
  };
}

test('import a CSV: columns, values, preview, result, and a second run that finds only duplicates', async ({
  browser,
  t,
}) => {
  const member = await createMember(browser, t, { name: 'Importa', email: 'import-csv@e2e.test' });
  const { page } = member;
  const file = spendeeFile();
  const summary = (imported: number, skipped: number, errors: number) =>
    t('csvImport.summary', { imported, skipped, errors });

  await page.goto('/profile/import');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { name: t('csvImport.title') })).toBeFocused();
  await page.locator('input[type=file]').setInputFiles(file);

  // A good file opens «Colonne» at once (E7), with the Spendee preset.
  await expect(page.getByText(t('csvImport.recognised_spendee'))).toBeVisible();
  await expect(
    page.getByRole('combobox', { name: t('csvImport.field_account'), exact: true }),
  ).toContainText('Wallet');
  await page.getByRole('button', { name: t('csvImport.seePreview') }).click();

  // «Anteprima»: three rows, then «Food & Drink» goes to the seed category «Ristoranti» (D15).
  await expect(page.getByText(summary(3, 0, 0))).toBeVisible();
  await pickOption(page, 'Food & Drink', t('seed.restaurants'));
  await expect(
    page.getByRole('combobox', { name: 'Food & Drink', exact: true }),
  ).toContainText(t('seed.restaurants'));

  await page.getByRole('button', { name: t('csvImport.confirm', { count: 3 }) }).click();
  await expect(page.getByRole('heading', { name: t('csvImport.resultTitle') })).toBeFocused();

  await page.getByRole('link', { name: t('csvImport.seeTransactions') }).click();
  await expect(page).toHaveURL(/\/transactions$/);
  await expect(txRow(page, 'Pranzo da Mario')).toBeVisible();
  await expect(txRow(page, 'Caffè al bar')).toBeVisible();
  await expect(txRow(page, 'Rimborso cena')).toBeVisible();

  // The same file again: every row is already there, so there is nothing to import.
  await page.goto('/profile/import');
  await page.waitForLoadState('networkidle');
  await page.locator('input[type=file]').setInputFiles(file);
  await page.getByRole('button', { name: t('csvImport.seePreview') }).click();
  await expect(page.getByText(summary(0, 3, 0))).toBeVisible();
  await expect(
    page.getByRole('button', { name: t('csvImport.confirm', { count: 0 }) }),
  ).toBeDisabled();

  await member.context.close();
});
```

- [x] **Step 2: Run the two specs**

Run: `pgrep -f "playwright test"`
Expected: no output. If it prints a process id, wait until the other run stops, then run it again.

Run: `rtk proxy pnpm --filter web e2e import.spec.ts empty-states.spec.ts`
Expected: every test passes. If the combobox of «Food & Drink» is not found, the Select label is not the value
name: read `PreviewStep.tsx` and fix the code, not the spec.

- [x] **Step 3: Commit**

```bash
git add apps/web/e2e/import.spec.ts
git commit -m "test(web): e2e import a CSV" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/web/e2e/import.spec.ts
```

---

### Task 10: What stops being read

**Files:**
- Modify: this plan file («Report» only)

This plan deletes no key (Lessons: 3.6h deletes keys).

- [x] **Step 1: The keys of the empty states**

Run: `rtk proxy rg -n "transactions.importCsv(Prompt)?'" apps/web/app`
Expected: `EmptyList.tsx` reads `transactions.importCsvPrompt` and `transactions.importCsv`. `EmptyStats.tsx` reads
`transactions.importCsv`. These keys stay read: only the href changed.

- [x] **Step 2: The `csvImport` keys that the web does not read**

Run:

```bash
for key in pick reading preview detected preset_spendee preset_saldo preset_generic defaultCategory defaultCategoryPlaceholder backToMapping; do printf '%s: ' "$key"; rtk proxy rg -l "csvImport\.$key'" apps/web/app apps/web/src | wc -l; done
```

Expected: `pick`, `reading` and `preview` give 1 or more: the web reads them. `detected`, `preset_*`, `defaultCategory`,
`defaultCategoryPlaceholder` and `backToMapping` give `0`: the web does not read them, and this plan did not read
them before. The phone reads them (`apps/mobile/src/features/import/ImportWizard.tsx`). Plan 3.6g changes that
file, so 3.6h decides after 3.6g.

- [x] **Step 3: Write the result in «Report»**

Expected result: **no key stops being read because of this plan.** Write the keys of Step 2 in «Report» under
«Keys not read by the web», for 3.6h.

---

### Task 11: Gates and screens

- [x] **Step 1: Lint**

Run: `rtk proxy pnpm lint`
Expected: no `lint/…` line and no `× Some errors were emitted while running checks.`

- [x] **Step 2: Typecheck and tests of the web**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no error.

Run: `rtk proxy pnpm --filter web test`
Expected: PASS. The count is the count before this plan plus 7 (write both numbers in «Report»).

- [x] **Step 3: Playwright**

Run: `pgrep -f "playwright test"`
Expected: no output.

Run: `rtk proxy pnpm --filter web e2e import.spec.ts empty-states.spec.ts`
Expected: every test passes.

- [x] **Step 4: The whole repository**

Run: `rtk proxy pnpm typecheck --force`
Expected: no error. An error in a file of another plan is not ours: write it in «Report».

Run: `rtk proxy pnpm test --force`
Expected: PASS.

- [x] **Step 5: A large file (E16)**

Make a file of 20 000 rows in the scratch folder of your session (not in the repository):

```bash
node -e 'const rows=["Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author"];for(let i=0;i<20000;i++){rows.push(`2026-09-01T12:00:00+02:00,Conto,Expense,Spesa,-${1+i/100},EUR,Riga ${i},,Ada`)}process.stdout.write(rows.join("\n"))' > "$TMPDIR/import-20k.csv"
```

Start the web app for a local run, as `docs/self-hosting.md` says. Sign in with an onboarded account, and import
the file at `/profile/import`. Write the time from «Importa» to the result in
«Report». If it is above 30 seconds, write it as a risk for 3.6h. Do not change `writeChanges.ts`.

- [x] **Step 6: Screens**

Open `/profile/import` at 1440 px and at 500 px, in the light and the dark theme. Do each step. Make sure that:

- no text clips and the page has no horizontal scroll at 500 px (the preview table scrolls inside its frame);
- the menu marks Dati as current, and the crumb «‹ Dati» goes to `/profile/data`;
- the console shows no errors.

---

## Report

- **Commits:** `a4dd0871` feat(web): import page messages; `51b01acb` feat(web): CSV import preview and apply on the
  server; `a9ca9b84` feat(web): read a CSV file for the import columns; `f709ddf8` feat(web): CSV import page at
  /profile/import; `23d47c20` feat(web): the empty states link to the CSV import; `d578754d` test(web): e2e import a
  CSV; `b09ca25f` fix(web): the import preview says what it creates on a line of its own; this commit (the plan).
- **Tests:** web 722 passed, 3 skipped with this plan's 7 tests (the other plans add tests at the same time, so a
  clean «before» count does not exist). At the end: web 733 passed, 3 skipped. `pnpm test --force`: core 573, ui 34,
  i18n 43, mobile 260 (39 suites), web 733: all pass. `pnpm typecheck --force`: 6 of 6. `pnpm lint`: clean.
- **Playwright:** `import.spec.ts` and `empty-states.spec.ts`: 9 of 9 passed. Full suite: 113 passed, 1 skipped.
- **Keys that stop being read:** none. Keys not read by the web, for 3.6h: `csvImport.detected` and
  `csvImport.preset_{spendee,saldo,generic}` (read by no app now); `csvImport.defaultCategory`,
  `csvImport.defaultCategoryPlaceholder` and `csvImport.backToMapping` (read by the phone only, `ImportWizard.tsx`).
- **Dead code for 3.6h:**
  - `knownFingerprints` in `apps/web/src/server/write/import.ts` stands in for the phone's `existingFingerprints`
    in `apps/mobile/src/io/importService.ts` (E4). The rule is pure. Move it into `@saldo/core` io; both apps call it.
  - `Select` has no `disabled` prop (Task 7 Step 4). Candidate: add it in `src/ui/Select.tsx`.
  - Dati's «Scegli un file» link keeps `prefetch={false}` (a 3.6b file). 3.6h removes it.
- **Core gaps:**
  - `planImport` does not check the schema limits of names, descriptions and notes (E10). One long value refuses the
    whole import with `invalid`.
  - The web has no control for the date format, the decimal separator or a default category (E8).
- **Large file:** 20 000 rows (1.46 MB) through the e2e stack (Next production build, PGlite over a socket): preview
  0.3 s, «Importa» to the result 18.6 s. Under 30 s, but PGlite is not the production Postgres. Measure again on
  Postgres before a release.
- **Screens:** 1440 px and 500 px, light and dark, each step: no clipped text, no horizontal scroll, no console
  error. The menu marks Dati as current. The crumb goes to `/profile/data`. At 500 px the frame shows «‹ Profilo»
  over «‹ Dati» (3.6b frame).
- **Deviations:**
  - `apply` is a reserved word of a tRPC router (`Reserved words used in router({}) call: apply`). The procedure is
    `profile.import.confirm`. The server function keeps the name `applyImport`.
  - E4: the duplicate check is a private stand-in (`knownFingerprints`), not an exported copy. Core must own it.
  - `ImportView` keeps the last preview in state. `preview.data` is empty while a new `mutate` runs, so the page fell
    back to File during each re-preview. A failed re-preview restores the last choices.
  - `PreviewStep`: a value that matches an archived row by name shows that row as an option (it is not a
    candidate, but the import uses it). The placeholder names an account or a category, by group.
  - «Verranno creati: …» and «Non salviamo niente…» are two lines: `willCreate` has no full stop.
  - The test of A8 also points a value at a category of another user. The test of A9 also checks `limit_cell` and
    `limit_rows`, and that nothing is written.
  - The e2e member is `import-csv@e2e.test`. `pnpm --filter web test` and `e2e` take the path without `--`.
  - Task 11 Step 5 ran through the e2e stack (a temporary test, not committed), not a manual local run.
- **Errors outside the allowlist:** during the run, `src/server/write/categories.ts` (syntax error),
  `profile/categories.test.ts` (TS2339) and `profile/categories/CategoryFormCard.tsx` (TS2741), all plan 3.6c and all
  gone at the end. The full Playwright run logs a failed `admin.accounts.list` query (plan 3.6d); its test passes.
