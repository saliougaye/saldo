# Web on tRPC — phase 1 foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the web app the tRPC layer, the session proxy, the save status and the section pattern, so that
each phase 3 feature can move its page to server components plus client islands.

**Architecture:** The spec is `docs/superpowers/specs/2026-11-19-web-client-trpc.html`. A tRPC router under
`apps/web/src/server/trpc/` runs behind `/api/trpc`. Its context holds the cookie user and a lazy, memoised
`userData()`, so one batch request reads `sync_rows` one time. Server components prefetch procedures and hydrate
TanStack Query. Client islands read with `useSuspenseQuery`. This phase moves only the command palette search.
The pages move in phase 3.

**Tech Stack:** Next 16.4 (App Router, `proxy.ts`), tRPC 11.29.5 (`@trpc/server`, `@trpc/client`,
`@trpc/tanstack-react-query`), `@tanstack/react-query` ^5.108.1, Zod 4, Vitest with the PGlite harness.

**Branch:** `redesign/1-web-trpc` (already exists; the spec commit is on it).

**Decisions made while writing this plan (not in the spec):**

- The proxy redirects to `/login` without `?next=`. Today `/login` honours `next` only for an MCP authorization
  in progress (`resume`). A generic return path is a phase 3.7 topic. Task 10 fixes the spec text.
- The save status is a component that each page mounts in its head when it moves (phase 3). This phase builds
  it and does not mount it, because no page writes through tRPC yet.
- Errors of a write keep the `{ ok: false, error }` results of `src/server/write/*`. A mutation turns such a
  result into a `TRPCError` whose cause is a `WriteFailed`. The error formatter puts its reason in
  `data.reason`.

---

## File structure

| Path | Responsibility |
| --- | --- |
| `apps/web/src/server/trpc/context.ts` | `createContext`: user, `now`, lazy `userData()`, `today()`. |
| `apps/web/src/server/trpc/init.ts` | `initTRPC`, `router`, `userProcedure`, `adminProcedure`, error formatter. |
| `apps/web/src/server/trpc/writeFailed.ts` | `WriteFailed` and `unwrapWrite` for mutations. |
| `apps/web/src/server/trpc/routers/search.ts` | `search.query`. |
| `apps/web/src/server/trpc/router.ts` | `appRouter`, `AppRouter`. |
| `apps/web/src/server/trpc/server.tsx` | Server-only: options proxy, `prefetch`, `HydrateClient`. |
| `apps/web/src/server/http/sameOrigin.ts` | The origin guard of `/api/trpc`. |
| `apps/web/app/api/trpc/[trpc]/route.ts` | The fetch handler. |
| `apps/web/src/client/queryClient.ts` | `makeQueryClient` shared by the server and the browser. |
| `apps/web/src/client/trpc.tsx` | `TRPCReactProvider`, `useTRPC`. |
| `apps/web/src/server/http/sessionGate.ts` | Pure cookie check used by `proxy.ts`. |
| `apps/web/proxy.ts` | Next 16 proxy: redirect without a session cookie. |
| `apps/web/src/ui/SaveStatus.tsx` | «Saving…» / «Saved.» / «Not saved · Try again». |
| `apps/web/src/ui/AsyncSection.tsx` | Suspense + error boundary + «Try again» for one section. |
| `apps/web/src/ui/useIntentPrefetch.ts` | Prefetch query options on hover and focus. |

---

### Task 1: Install the packages

**Files:**
- Modify: `apps/web/package.json`
- Modify: `apps/mobile/package.json`
- Modify: `pnpm-lock.yaml`

- [x] **Step 1: Install the tRPC packages with exact versions and TanStack Query**

Run from the repository root:

```bash
pnpm --filter web add @trpc/server@11.29.5 @trpc/client@11.29.5 @trpc/tanstack-react-query@11.29.5 @tanstack/react-query@^5.108.1 server-only@^0.0.1
pnpm --filter mobile add @tanstack/react-query@^5.108.1
```

Expected: both commands end without errors. `apps/web/package.json` lists the three `@trpc/*` packages as
`"11.29.5"` (no caret). If pnpm wrote `^11.29.5`, edit the three lines to `"11.29.5"` and run `pnpm install`.

- [x] **Step 2: Make sure the phone still builds and its tests pass**

Run: `rtk proxy pnpm --filter mobile typecheck && rtk proxy pnpm --filter mobile test`
Expected: no TypeScript errors; the Jest summary shows no failed tests.

> Note: `pnpm --filter mobile typecheck` reports one error, `app/profile.tsx(84,40)`: `'/profile/period'` is not in the typed routes. It is the same on a clean checkout without this task's changes (verified with `git stash`), so it is not caused by the install. Jest: 37 suites, 208 tests passed.

- [x] **Step 3: Commit**

```bash
git add apps/web/package.json apps/mobile/package.json pnpm-lock.yaml
git commit -m "chore(web): add tRPC 11.29.5 and TanStack Query 5.108"
```

---

### Task 2: The tRPC context

**Files:**
- Create: `apps/web/src/server/trpc/context.ts`
- Test: `apps/web/src/server/trpc/context.test.ts`

- [x] **Step 1: Write the failing test**

```ts
// apps/web/src/server/trpc/context.test.ts
import type { UserData } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { FIXTURE_NOW, seedOnboarded } from '../write/fixtures';
import { createContext } from './context';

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

describe('createContext', () => {
  it('has no user without a session', async () => {
    const ctx = await createContext({ headers: new Headers(), db: harness.db, now: FIXTURE_NOW });
    expect(ctx.user).toBeNull();
    await expect(ctx.userData()).rejects.toThrow('no user');
  });

  it('reads the projection one time, however many procedures ask', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    let reads = 0;
    const ctx = await createContext({
      headers: new Headers({ authorization: session.bearer }),
      db: harness.db,
      now: FIXTURE_NOW,
      load: (db, userId): Promise<UserData> => {
        reads += 1;
        return readUserData(db, userId);
      },
    });
    const [a, b, c] = await Promise.all([ctx.userData(), ctx.userData(), ctx.userData()]);
    expect(reads).toBe(1);
    expect(a).toBe(b);
    expect(b).toBe(c);
    expect(a.accounts.map((account) => account.id).sort()).toEqual(['acc-main', 'acc-savings']);
  });

  it('gives today in the user time zone', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    // 23:30 UTC on 2026-09-29 is already 2026-09-30 in Europe/Rome.
    const ctx = await createContext({
      headers: new Headers({ authorization: session.bearer }),
      db: harness.db,
      now: new Date('2026-09-29T23:30:00.000Z'),
    });
    expect(await ctx.today()).toEqual({ today: '2026-09-30', timeZone: 'Europe/Rome' });
  });
});
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/context.test.ts`
Expected: FAIL — `Cannot find module './context'`.

- [x] **Step 3: Write the context**

```ts
// apps/web/src/server/trpc/context.ts
import type { LocalDate, UserData } from '@saldo/core';
import { type AuthenticatedUser, authenticate } from '../auth/session';
import { getDb } from '../db/client';
import type { ServerDatabase } from '../db/types';
import { env } from '../env';
import { readUserData } from '../userData/read';
import { todayFor } from '../userData/today';

export interface TrpcContext {
  /** Null without a session. `userProcedure` narrows it. */
  user: AuthenticatedUser | null;
  db: ServerDatabase;
  /** One instant for the whole request: every procedure of a batch sees the same «now». */
  now: Date;
  acceptLanguage: string | null;
  /**
   * The user's `UserData`, loaded on the first call and shared by every later call (spec §03). A
   * batch request has one context, so a page with five sections reads `sync_rows` one time.
   */
  userData: () => Promise<UserData>;
  /** «Today» in the user's time zone (§17.1.5). A procedure never reads the server clock itself. */
  today: () => Promise<{ today: LocalDate; timeZone: string }>;
}

export interface CreateContextInput {
  headers: Headers;
  db?: ServerDatabase;
  now?: Date;
  /** The projection. Injectable so a test can count the reads. */
  load?: (db: ServerDatabase, userId: string) => Promise<UserData>;
}

export async function createContext(input: CreateContextInput): Promise<TrpcContext> {
  const db = input.db ?? getDb();
  const now = input.now ?? new Date();
  const load = input.load ?? readUserData;
  const user = await authenticate(input.headers);
  let pending: Promise<UserData> | null = null;
  const userData = (): Promise<UserData> => {
    if (user === null) return Promise.reject(new Error('no user in this context'));
    pending ??= load(db, user.id);
    return pending;
  };
  return {
    user,
    db,
    now,
    acceptLanguage: input.headers.get('accept-language'),
    userData,
    today: async () => todayFor((await userData()).settings, env().defaultTimeZone, now),
  };
}
```

- [x] **Step 4: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/context.test.ts`
Expected: PASS, 3 tests.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/server/trpc/context.ts apps/web/src/server/trpc/context.test.ts
git commit -m "feat(web): the tRPC context with one projection read per request"
```

---

### Task 3: Base procedures and the error formatter

**Files:**
- Create: `apps/web/src/server/trpc/writeFailed.ts`
- Create: `apps/web/src/server/trpc/init.ts`
- Test: `apps/web/src/server/trpc/init.test.ts`

- [x] **Step 1: Write the failing test**

The test builds a small router with the real base procedures. It proves the guards, not a feature.

```ts
// apps/web/src/server/trpc/init.test.ts
import { TRPCError } from '@trpc/server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { FIXTURE_NOW } from '../write/fixtures';
import { createContext } from './context';
import { adminProcedure, createCallerFactory, router, userProcedure } from './init';
import { unwrapWrite } from './writeFailed';

let harness: TestDatabase;

const testRouter = router({
  whoAmI: userProcedure.query(({ ctx }) => ctx.user.id),
  adminOnly: adminProcedure.query(() => 'secret'),
  refused: userProcedure.mutation(() => unwrapWrite({ ok: false, error: 'conflict' } as const)),
  accepted: userProcedure.mutation(() => unwrapWrite({ ok: true, id: 'tx-1' } as const)),
});
const createCaller = createCallerFactory(testRouter);

async function callerFor(authorization: string | null) {
  const headers = new Headers();
  if (authorization !== null) headers.set('authorization', authorization);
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

describe('base procedures', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.whoAmI()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('refuses a revoked account, as authenticate does everywhere else', async () => {
    const session = await createTestSession(harness.db);
    const { user } = await import('../db/schema');
    const { eq } = await import('drizzle-orm');
    await harness.db.update(user).set({ banned: true }).where(eq(user.id, session.userId));
    const caller = await callerFor(session.bearer);
    await expect(caller.whoAmI()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('gives the signed-in user', async () => {
    const session = await createTestSession(harness.db);
    const caller = await callerFor(session.bearer);
    expect(await caller.whoAmI()).toBe(session.userId);
  });

  it('refuses a member on an admin procedure', async () => {
    const session = await createTestSession(harness.db, 'Ada', 'user');
    const caller = await callerFor(session.bearer);
    await expect(caller.adminOnly()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('lets an admin through', async () => {
    const session = await createTestSession(harness.db, 'Ada', 'admin');
    const caller = await callerFor(session.bearer);
    expect(await caller.adminOnly()).toBe('secret');
  });

  it('turns a refused write into an error that carries its reason', async () => {
    const session = await createTestSession(harness.db);
    const caller = await callerFor(session.bearer);
    const error = await caller.refused().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(TRPCError);
    expect(error).toMatchObject({ code: 'CONFLICT', message: 'conflict' });
    expect(await caller.accepted()).toEqual({ ok: true, id: 'tx-1' });
  });
});
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/init.test.ts`
Expected: FAIL — `Cannot find module './init'`.

- [x] **Step 3: Write `writeFailed.ts`**

```ts
// apps/web/src/server/trpc/writeFailed.ts
import { TRPCError, type TRPC_ERROR_CODE_KEY } from '@trpc/server';

/**
 * The reason a write function refused a write (`src/server/write/*`: `invalid`, `conflict`,
 * `notFound`, or a reason of the feature such as `closedGoal`). It travels as the `cause` of the
 * `TRPCError`, and the error formatter copies it to `data.reason` for the client's `writeErrors.ts`.
 */
export class WriteFailed extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = 'WriteFailed';
  }
}

const CODES: Record<string, TRPC_ERROR_CODE_KEY> = {
  invalid: 'BAD_REQUEST',
  conflict: 'CONFLICT',
  notFound: 'NOT_FOUND',
};

/**
 * A mutation's last line: a write function's result, returned as it is when it worked, thrown as a
 * `TRPCError` when it did not. A reason without its own HTTP code is a `BAD_REQUEST`: the user can
 * fix it, the server is fine.
 */
export function unwrapWrite<R extends { ok: boolean }>(
  result: R,
): Extract<R, { ok: true }> {
  if (result.ok) return result as Extract<R, { ok: true }>;
  const reason = 'error' in result && typeof result.error === 'string' ? result.error : 'invalid';
  throw new TRPCError({
    code: CODES[reason] ?? 'BAD_REQUEST',
    message: reason,
    cause: new WriteFailed(reason),
  });
}
```

- [x] **Step 4: Write `init.ts`**

```ts
// apps/web/src/server/trpc/init.ts
import { initTRPC, TRPCError } from '@trpc/server';
import { isAdmin } from '../auth/admin';
import type { TrpcContext } from './context';
import { WriteFailed } from './writeFailed';

const t = initTRPC.context<TrpcContext>().create({
  /**
   * `data.reason` is the one thing a client needs to explain a refused write (spec §05). Nothing
   * else is added: the stack stays out of production responses, as tRPC does by default.
   */
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        reason: error.cause instanceof WriteFailed ? error.cause.reason : null,
      },
    };
  },
});

export const router = t.router;
export const createCallerFactory = t.createCallerFactory;

/** Every procedure that reads or writes a user's data. No procedure takes a user id as input. */
export const userProcedure = t.procedure.use(({ ctx, next }) => {
  if (ctx.user === null) throw new TRPCError({ code: 'UNAUTHORIZED' });
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/**
 * The role read with the session is good for a render only (`session.ts`), so this asks the
 * database again on every call, as the admin Server Actions do.
 */
export const adminProcedure = userProcedure.use(async ({ ctx, next }) => {
  if (!(await isAdmin(ctx.db, ctx.user.id))) throw new TRPCError({ code: 'FORBIDDEN' });
  return next();
});
```

- [x] **Step 5: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/init.test.ts`
Expected: PASS, 6 tests.

- [x] **Step 6: Commit**

```bash
git add apps/web/src/server/trpc/init.ts apps/web/src/server/trpc/writeFailed.ts apps/web/src/server/trpc/init.test.ts
git commit -m "feat(web): tRPC base procedures, admin guard and write errors"
```

---

### Task 4: `search.query` and the app router

**Files:**
- Modify: `apps/web/src/server/search/search.ts`
- Create: `apps/web/src/server/trpc/routers/search.ts`
- Create: `apps/web/src/server/trpc/router.ts`
- Test: `apps/web/src/server/trpc/routers/search.test.ts`

- [x] **Step 1: Split `searchFor` so the router can pass the data it already loaded**

Replace the body of `apps/web/src/server/search/search.ts` with:

```ts
import { MAX_SEARCH_QUERY, readSettings, type UserData } from '@saldo/core';
import { catalogs, makeTranslator } from '@saldo/i18n';
import { type SearchResult, searchView } from '../../features/search/searchView';
import { webLocale } from '../../i18n/locale';
import { pageState } from '../page/context';
import { loadUserData } from '../userData/load';

export interface SearchRequest {
  now: Date;
  fallbackTimeZone: string;
  acceptLanguage: string | null;
}

/**
 * Palette spec §05: the data search over one user's `UserData`. The caller loaded that data for the
 * user of the session, so this never sees another user's rows.
 */
export function searchIn(data: UserData, query: string, request: SearchRequest): SearchResult {
  const locale = webLocale(readSettings(data.settings).language, request.acceptLanguage);
  const state = pageState({
    data,
    now: request.now,
    fallbackTimeZone: request.fallbackTimeZone,
    params: {},
  });
  return searchView({
    data,
    query: query.slice(0, MAX_SEARCH_QUERY),
    today: state.today,
    def: state.def,
    currency: state.currency,
    locale,
    t: makeTranslator(catalogs[locale]),
  });
}

/** `searchIn` for a user id. `userId` comes from the session, never from the request. */
export async function searchFor(
  userId: string,
  query: string,
  request: SearchRequest,
): Promise<SearchResult> {
  return searchIn(await loadUserData(userId), query, request);
}
```

Run: `rtk proxy pnpm --filter web exec vitest run src/server/search/search.test.ts`
Expected: PASS (the existing tests still call `searchFor`).

- [x] **Step 2: Write the failing router test**

```ts
// apps/web/src/server/trpc/routers/search.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { FIXTURE_NOW, seedOnboarded } from '../../write/fixtures';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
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

describe('search.query', () => {
  it('refuses a request without a session', async () => {
    const caller = await callerFor(null);
    await expect(caller.search.query({ query: 'conto' })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('finds the rows of the session user only', async () => {
    const a = await createTestSession(harness.db, 'Ada');
    const b = await createTestSession(harness.db, 'Bea');
    await seedOnboarded(harness.db, a.userId);
    const asA = await callerFor(a.bearer);
    const asB = await callerFor(b.bearer);
    const hitsOf = (result: Awaited<ReturnType<typeof asA.search.query>>) =>
      result.groups.flatMap((group) => group.hits.map((hit) => hit.id));
    expect(hitsOf(await asA.search.query({ query: 'Risparmi' }))).toContain('acc-savings');
    expect(hitsOf(await asB.search.query({ query: 'Risparmi' }))).toEqual([]);
  });

  it('refuses a query longer than the palette allows', async () => {
    const a = await createTestSession(harness.db);
    const caller = await callerFor(a.bearer);
    await expect(caller.search.query({ query: 'x'.repeat(10_000) })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });
});
```

Before you run it, open `apps/web/src/features/search/searchView.ts`. Make sure `SearchResult` has `groups`,
each group has `hits`, and each hit has `id`. If a name differs, use the real name in `hitsOf`.

- [x] **Step 3: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc/routers/search.test.ts`
Expected: FAIL — `Cannot find module '../router'`.

- [x] **Step 4: Write the router and the app router**

```ts
// apps/web/src/server/trpc/routers/search.ts
import { MAX_SEARCH_QUERY } from '@saldo/core';
import { z } from 'zod';
import { env } from '../../env';
import { searchIn } from '../../search/search';
import { router, userProcedure } from '../init';

export const searchRouter = router({
  /** The command palette's data search (palette spec §05), in place of `searchAction`. */
  query: userProcedure
    // The palette cuts a query at `MAX_SEARCH_QUERY`; anything far longer is not from the palette.
    .input(z.object({ query: z.string().max(MAX_SEARCH_QUERY * 4) }))
    .query(async ({ ctx, input }) =>
      searchIn(await ctx.userData(), input.query, {
        now: ctx.now,
        fallbackTimeZone: env().defaultTimeZone,
        acceptLanguage: ctx.acceptLanguage,
      }),
    ),
});
```

```ts
// apps/web/src/server/trpc/router.ts
import { router } from './init';
import { searchRouter } from './routers/search';

/** One router for each feature (spec §03). Phase 3 adds home, transactions, stats, accounts, profile, admin. */
export const appRouter = router({
  search: searchRouter,
});

export type AppRouter = typeof appRouter;
```

- [x] **Step 5: Run the tests to make sure they pass**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/trpc src/server/search`
Expected: PASS for all files.

- [x] **Step 6: Commit**

```bash
git add apps/web/src/server/search/search.ts apps/web/src/server/trpc/router.ts apps/web/src/server/trpc/routers
git commit -m "feat(web): search.query, the first tRPC procedure"
```

---

### Task 5: The route handler and its origin guard

**Files:**
- Create: `apps/web/src/server/http/sameOrigin.ts`
- Create: `apps/web/app/api/trpc/[trpc]/route.ts`
- Test: `apps/web/app/api/trpc/[trpc]/route.test.ts`

- [x] **Step 1: Write the failing test**

```ts
// apps/web/app/api/trpc/[trpc]/route.test.ts
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../../src/server/test/harness';
import { createTestSession, sessionCookie } from '../../../../src/server/test/session';
import { seedOnboarded } from '../../../../src/server/write/fixtures';
import { GET, POST } from './route';

let harness: TestDatabase;
const ORIGIN = 'http://localhost:3000';

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

function searchUrl(query: string): string {
  const input = encodeURIComponent(JSON.stringify({ query }));
  return `${ORIGIN}/api/trpc/search.query?input=${input}`;
}

describe('/api/trpc', () => {
  it('answers a query for the cookie session', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    const response = await GET(
      new Request(searchUrl('Risparmi'), {
        headers: { cookie: await sessionCookie(session.token) },
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { result: { data: unknown } };
    expect(JSON.stringify(body.result.data)).toContain('acc-savings');
  });

  it('answers 401 without a session', async () => {
    const response = await GET(new Request(searchUrl('x')));
    expect(response.status).toBe(401);
  });

  it('refuses a POST from another origin before tRPC runs', async () => {
    const session = await createTestSession(harness.db);
    const response = await POST(
      new Request(`${ORIGIN}/api/trpc/search.query`, {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          cookie: await sessionCookie(session.token),
          'content-type': 'application/json',
        },
        body: '{}',
      }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: { code: 'forbidden_origin', message: 'This request comes from another site' },
    });
  });

  it('refuses a POST without an Origin header', async () => {
    const response = await POST(
      new Request(`${ORIGIN}/api/trpc/search.query`, { method: 'POST', body: '{}' }),
    );
    expect(response.status).toBe(403);
  });
});
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter web exec vitest run "app/api/trpc"`
Expected: FAIL — `Cannot find module './route'`.

- [x] **Step 3: Write the guard**

```ts
// apps/web/src/server/http/sameOrigin.ts
/**
 * Spec §06: the cross-site guard the Server Actions had (`allowedOrigins` from `PUBLIC_URL`), for
 * `/api/trpc`. Only a `POST` can change data, and a browser always sends `Origin` on a `POST` from
 * `fetch`, so a missing header is refused too. A `GET` passes: it changes nothing, and with no CORS
 * header another site cannot read the answer.
 */
export function isSameOriginWrite(request: Request, publicUrl: string): boolean {
  if (request.method !== 'POST') return true;
  const origin = request.headers.get('origin');
  return origin !== null && origin === new URL(publicUrl).origin;
}
```

- [x] **Step 4: Write the route handler**

```ts
// apps/web/app/api/trpc/[trpc]/route.ts
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { env } from '../../../../src/server/env';
import { ApiError } from '../../../../src/server/http/errors';
import { isSameOriginWrite } from '../../../../src/server/http/sameOrigin';
import { log } from '../../../../src/server/log';
import { createContext } from '../../../../src/server/trpc/context';
import { appRouter } from '../../../../src/server/trpc/router';

export const runtime = 'nodejs';

function handler(request: Request): Promise<Response> {
  if (!isSameOriginWrite(request, env().publicUrl)) {
    log('http', 'refused a tRPC write from another origin', {
      origin: request.headers.get('origin'),
    });
    return Promise.resolve(
      new ApiError(403, 'forbidden_origin', 'This request comes from another site').toResponse(),
    );
  }
  return fetchRequestHandler({
    endpoint: '/api/trpc',
    req: request,
    router: appRouter,
    createContext: () => createContext({ headers: request.headers }),
    onError({ error, path }) {
      // A refusal (401, 403, a refused write) is an answer, not a fault. Only a crash is logged.
      if (error.code === 'INTERNAL_SERVER_ERROR') {
        console.error(`[saldo] tRPC ${path ?? '?'} failed`, error);
      }
    },
  });
}

export { handler as GET, handler as POST };
```

- [x] **Step 5: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter web exec vitest run "app/api/trpc"`
Expected: PASS, 4 tests.

- [x] **Step 6: Commit**

```bash
git add apps/web/src/server/http/sameOrigin.ts "apps/web/app/api/trpc"
git commit -m "feat(web): /api/trpc with the same-origin guard for writes"
```

---

### Task 6: The query client, the provider and the server helpers

No unit tests here: these files only wire libraries together (AGENTS.md «Tests»). `pnpm typecheck` and the
Playwright test of Task 7 cover them.

**Files:**
- Create: `apps/web/src/client/queryClient.ts`
- Create: `apps/web/src/client/trpc.tsx`
- Create: `apps/web/src/server/trpc/server.tsx`

- [x] **Step 1: Write the shared query client factory**

```ts
// apps/web/src/client/queryClient.ts
import {
  defaultShouldDehydrateQuery,
  MutationCache,
  QueryCache,
  QueryClient,
} from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';

/** Spec §04: data the user saw shows at once, and refreshes behind it after this long. */
export const STALE_TIME_MS = 30_000;

function isUnauthorized(error: unknown): boolean {
  return error instanceof TRPCClientError && error.data?.code === 'UNAUTHORIZED';
}

/**
 * One factory for the server render and the browser. `onUnauthorized` is the browser's: the
 * session ended, so the user signs in again (spec §06). The server passes nothing.
 */
export function makeQueryClient(options: { onUnauthorized?: () => void } = {}): QueryClient {
  const onError = (error: unknown) => {
    if (isUnauthorized(error)) options.onUnauthorized?.();
  };
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        refetchOnWindowFocus: true,
        // A refusal will not change on a retry; a network error may (spec §06: two retries).
        retry: (count, error) =>
          count < 2 &&
          !(error instanceof TRPCClientError && (error.data?.httpStatus ?? 500) < 500),
      },
      mutations: { retry: false },
      dehydrate: {
        // Spec §04: the server does not wait for its prefetches. A query still pending goes to the
        // client with the HTML and resolves there when its result streams in.
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) || query.state.status === 'pending',
      },
    },
  });
}
```

- [x] **Step 2: Write the client provider**

```tsx
// apps/web/src/client/trpc.tsx
'use client';

import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createTRPCClient, httpBatchStreamLink } from '@trpc/client';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import { type ReactNode, useState } from 'react';
import type { AppRouter } from '../server/trpc/router';
import { makeQueryClient } from './queryClient';

export const { TRPCProvider, useTRPC, useTRPCClient } = createTRPCContext<AppRouter>();

let browserQueryClient: QueryClient | undefined;

function signInAgain(): void {
  window.location.assign('/login');
}

/**
 * The server render gets a fresh client for each request, so no user's data outlives the request.
 * The browser keeps one client for the whole visit: that is the cache that makes a later
 * navigation instant.
 */
function getQueryClient(): QueryClient {
  if (typeof window === 'undefined') return makeQueryClient();
  browserQueryClient ??= makeQueryClient({ onUnauthorized: signInAgain });
  return browserQueryClient;
}

/**
 * Rule for every island: the page's server component prefetches each query the island reads
 * (`prefetch` in `src/server/trpc/server.tsx`). The server render then never fetches through this
 * link, which has no cookie and a relative URL there.
 */
export function TRPCReactProvider({ children }: { children: ReactNode }) {
  const queryClient = getQueryClient();
  const [trpcClient] = useState(() =>
    createTRPCClient<AppRouter>({ links: [httpBatchStreamLink({ url: '/api/trpc' })] }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  );
}
```

- [x] **Step 3: Write the server helpers**

```tsx
// apps/web/src/server/trpc/server.tsx
import 'server-only';

import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { createTRPCOptionsProxy, type TRPCQueryOptions } from '@trpc/tanstack-react-query';
import { headers } from 'next/headers';
import { cache, type ReactNode } from 'react';
import { makeQueryClient } from '../../client/queryClient';
import { createContext } from './context';
import { appRouter } from './router';

/** One query client and one context for each server render: the prefetches of a page share them. */
export const getQueryClient = cache(() => makeQueryClient());
const getContext = cache(async () => createContext({ headers: await headers() }));

/** The options proxy for server components: `trpc.search.query.queryOptions({ … })`. */
export const trpc = createTRPCOptionsProxy({
  ctx: getContext,
  router: appRouter,
  queryClient: getQueryClient,
});

/**
 * Starts a query and does not wait (spec §04). The page shell streams at once; the result follows
 * into the same response. Call it in the page's server component for every query its islands read.
 */
// biome-ignore lint/suspicious/noExplicitAny: the tRPC docs' own signature; the options stay typed at the call site.
export function prefetch<T extends ReturnType<TRPCQueryOptions<any>>>(queryOptions: T): void {
  void getQueryClient().prefetchQuery(queryOptions);
}

/** Hands the prefetched (and still pending) queries to the islands below it. */
export function HydrateClient({ children }: { children: ReactNode }) {
  return <HydrationBoundary state={dehydrate(getQueryClient())}>{children}</HydrationBoundary>;
}
```

- [x] **Step 4: Typecheck**

Run: `rtk proxy pnpm --filter web typecheck`
Expected: no errors. If `TRPCQueryOptions` or the `ctx`/`queryClient` keys of `createTRPCOptionsProxy`
differ in 11.29.5, follow the tRPC docs page «Server Components» (`trpc.io/docs/client/tanstack-react-query/server-components`),
fix the code, and note the change in this plan in the same commit.

> Note: no change was needed. `createTRPCOptionsProxy` (`ctx`, `router`, `queryClient`) and `TRPCQueryOptions` typecheck as written in 11.29.5. Biome reformatted `queryClient.ts` and `writeFailed.ts` (the latter from Task 3; import order and line wrap only), so that commit touches `writeFailed.ts`.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/client/queryClient.ts apps/web/src/client/trpc.tsx apps/web/src/server/trpc/server.tsx
git commit -m "feat(web): TanStack Query provider and server prefetch helpers for tRPC"
```

---

### Task 7: The shell uses tRPC for the search

**Files:**
- Modify: `apps/web/app/(app)/layout.tsx`
- Create: `apps/web/src/ui/PaletteSearch.tsx`
- Modify: `apps/web/src/ui/CommandPalette.tsx` (only if Step 2 needs it)
- Delete: `apps/web/app/(app)/actions.ts`

- [x] **Step 1: Write the client wrapper that gives the palette its `search` function**

`CommandPalette` takes `search: (query: string) => Promise<SearchResult>`. A server component cannot pass a
function that uses a hook, so a small client component builds it.

```tsx
// apps/web/src/ui/PaletteSearch.tsx
'use client';

import { useQueryClient } from '@tanstack/react-query';
import { type ComponentProps, useCallback } from 'react';
import { useTRPC } from '../client/trpc';
import { CommandPalette } from './CommandPalette';

type Props = Omit<ComponentProps<typeof CommandPalette>, 'search'>;

/**
 * The palette with `search.query` as its data search. `fetchQuery` keeps each answer in the cache
 * for the stale time, so typing a query again answers at once.
 */
export function PaletteSearch(props: Props) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const search = useCallback(
    (query: string) => queryClient.fetchQuery(trpc.search.query.queryOptions({ query })),
    [queryClient, trpc],
  );
  return <CommandPalette {...props} search={search} />;
}
```

- [x] **Step 2: Use it in the `(app)` layout and wrap the shell in the provider**

In `apps/web/app/(app)/layout.tsx`:

1. Remove `import { searchAction } from './actions';` and `import { CommandPalette } from '../../src/ui/CommandPalette';`.
2. Add `import { TRPCReactProvider } from '../../src/client/trpc';` and
   `import { PaletteSearch } from '../../src/ui/PaletteSearch';`.
3. Replace `<CommandPalette` with `<PaletteSearch` and delete the line `search={searchAction}`.
4. Wrap the returned tree in the provider. The result is:

```tsx
  return (
    <TRPCReactProvider>
      <NavPendingProvider label={t('common.loading')}>
        <div className={styles.shell}>
          {/* …unchanged children, with <PaletteSearch …/> where <CommandPalette …/> was… */}
        </div>
      </NavPendingProvider>
    </TRPCReactProvider>
  );
```

- [x] **Step 3: Delete the Server Action**

Run: `git rm "apps/web/app/(app)/actions.ts"`
Then run: `rtk grep -rn "searchAction" apps/web/app apps/web/src`
Expected: no match.

- [x] **Step 4: Typecheck, lint and run the unit tests**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web test`
Expected: no TypeScript errors; no `lint/…` lines and no «Some errors were emitted»; the Vitest summary shows no
failed tests.

> Note: typecheck clean; Vitest 120 files passed, 577 tests passed, 3 skipped. `pnpm lint` still exits with «Some errors were emitted» because of the untracked `docs/server-normalized-schema/index.html` (not part of this work). No `lint/…` line comes from a tracked file. I also changed the stale comment in `CommandPalette.tsx` (it named `searchAction`).

- [x] **Step 5: Run the palette's Playwright test**

Run: `rtk proxy pnpm --filter web e2e -- e2e/command-palette.spec.ts`
Expected: all tests pass. This test types a query and opens a result, so it proves the batch link, the cookie
session and `search.query` end to end.

> Note: ran `rtk proxy pnpm e2e e2e/command-palette.spec.ts` (the script has no `--` need): setup + 2 palette tests, 3 passed.

- [x] **Step 6: Commit**

```bash
git add -A "apps/web/app/(app)" apps/web/src/ui/PaletteSearch.tsx
git commit -m "feat(web): the command palette searches through tRPC"
```

---

### Task 8: The session proxy

**Files:**
- Create: `apps/web/src/server/http/sessionGate.ts`
- Test: `apps/web/src/server/http/sessionGate.test.ts`
- Create: `apps/web/proxy.ts`

- [x] **Step 1: Write the failing test**

```ts
// apps/web/src/server/http/sessionGate.test.ts
import { describe, expect, it } from 'vitest';
import { sessionGate } from './sessionGate';

const PUBLIC_URL = 'http://localhost:3000';

describe('sessionGate', () => {
  it('sends a visitor without a session cookie to /login', () => {
    const response = sessionGate(new Request(`${PUBLIC_URL}/home?p=2026-10-27`), PUBLIC_URL);
    expect(response?.status).toBe(307);
    expect(response?.headers.get('location')).toBe(`${PUBLIC_URL}/login`);
  });

  it('builds the redirect on PUBLIC_URL, not on the host of the request', () => {
    const response = sessionGate(new Request('http://10.0.0.7:3000/stats'), PUBLIC_URL);
    expect(response?.headers.get('location')).toBe(`${PUBLIC_URL}/login`);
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
```

- [x] **Step 2: Run the test to make sure it fails**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/http/sessionGate.test.ts`
Expected: FAIL — `Cannot find module './sessionGate'`.

- [x] **Step 3: Write the gate**

```ts
// apps/web/src/server/http/sessionGate.ts
import { getSessionCookie } from 'better-auth/cookies';

/**
 * Spec §06: a fast first filter for the app pages. It only looks for the session cookie, so a
 * forged, expired or revoked cookie passes. The real check is `authenticate()`, in the tRPC context
 * and in `requireWebUser`. Never use this to decide access to data.
 *
 * The redirect is built on `PUBLIC_URL`: behind a reverse proxy the request's own host is internal.
 */
export function sessionGate(request: Request, publicUrl: string): Response | null {
  if (getSessionCookie(request) !== null) return null;
  return Response.redirect(new URL('/login', publicUrl), 307);
}
```

- [x] **Step 4: Run the test to make sure it passes**

Run: `rtk proxy pnpm --filter web exec vitest run src/server/http/sessionGate.test.ts`
Expected: PASS, 4 tests. If the secure-cookie test fails, read `getSessionCookie` in
`node_modules/better-auth/dist/cookies/index.mjs`: it must look for the `__Secure-` name too. Do not weaken the
test.

- [x] **Step 5: Write the proxy**

```ts
// apps/web/proxy.ts
import type { NextRequest } from 'next/server';
import { env } from './src/server/env';
import { sessionGate } from './src/server/http/sessionGate';

/** Next 16's middleware. Spec §06: the app pages need a session cookie. */
export function proxy(request: NextRequest): Response | undefined {
  return sessionGate(request, env().publicUrl) ?? undefined;
}

export const config = {
  matcher: [
    '/home/:path*',
    '/transactions/:path*',
    '/stats/:path*',
    '/accounts/:path*',
    '/budgets/:path*',
    '/profile/:path*',
    '/admin/:path*',
  ],
};
```

- [x] **Step 6: Check it in the running app**

Run: `rtk proxy pnpm --filter web dev`, then in another shell:
`curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' http://localhost:3000/home`
Expected: `307 http://localhost:3000/login` (with the `PUBLIC_URL` of your `.env`). Stop the dev server.

> Note: ran `pnpm dev` and `curl http://localhost:3000/home`: `307 http://localhost:3000/login`. `/login` itself answered 500 because no Postgres runs on `localhost:5432` on this machine (`.env` `DATABASE_URL`); that is outside the proxy matcher and unrelated. Dev server stopped. The first `pnpm dev` start printed a Next.js security-upgrade notice and exited; a second start ran normally.

- [x] **Step 7: Commit**

```bash
git add apps/web/proxy.ts apps/web/src/server/http/sessionGate.ts apps/web/src/server/http/sessionGate.test.ts
git commit -m "feat(web): proxy.ts sends visitors without a session cookie to /login"
```

---

### Task 9: Save status and the section pattern

No unit tests: these are components (AGENTS.md «Tests»). The phase 3 Playwright tests cover them on real pages.

**Files:**
- Modify: `packages/i18n/src/locales/en.ts`
- Modify: `packages/i18n/src/locales/it.ts`
- Create: `apps/web/src/ui/SaveStatus.tsx`
- Create: `apps/web/src/ui/SaveStatus.module.css`
- Create: `apps/web/src/ui/AsyncSection.tsx`
- Create: `apps/web/src/ui/AsyncSection.module.css`
- Create: `apps/web/src/ui/useIntentPrefetch.ts`

- [x] **Step 1: Add the strings**

In `packages/i18n/src/locales/en.ts`, inside `web: { … }`, after the `search: { … }` block, add:

```ts
    status: {
      saving: 'Saving…',
      saved: 'Saved.',
      notSaved: 'Not saved',
      sectionError: 'This part did not load.',
    },
```

In `packages/i18n/src/locales/it.ts`, at the same place, add:

```ts
    status: {
      saving: 'Salvataggio…',
      saved: 'Salvato.',
      notSaved: 'Non salvato',
      sectionError: 'Questa parte non si è caricata.',
    },
```

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test sees both catalogs with the same keys).

> Note: the parity test covers seven catalogs, not two: `fr`, `de`, `sv`, `es` and `pt` failed with the new keys. I added the `web.status` block to those five files too (fr, de, sv, es, pt). Then 41 tests pass.

- [x] **Step 2: Write `SaveStatus`**

```tsx
// apps/web/src/ui/SaveStatus.tsx
'use client';

import { useIsMutating, useMutationState, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import styles from './SaveStatus.module.css';

export interface SaveStatusStrings {
  saving: string;
  saved: string;
  notSaved: string;
  retry: string;
}

const SAVED_FOR_MS = 3_000;

/**
 * Spec §05: the one status in a page head. «Saving…» while a mutation is in flight, «Saved.» for
 * three seconds after the last one worked, «Not saved» with «Try again» after the last one failed,
 * until the next write. «Try again» runs the failed mutation again with the same variables.
 */
export function SaveStatus({ strings }: { strings: SaveStatusStrings }) {
  const inFlight = useIsMutating();
  const queryClient = useQueryClient();
  const last = useMutationState({
    select: (mutation) => ({ status: mutation.state.status, at: mutation.state.submittedAt }),
  }).at(-1);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    if (last?.status !== 'success') return;
    setShowSaved(true);
    const timer = setTimeout(() => setShowSaved(false), SAVED_FOR_MS);
    return () => clearTimeout(timer);
  }, [last?.status, last?.at]);

  const retry = () => {
    const failed = queryClient
      .getMutationCache()
      .getAll()
      .filter((mutation) => mutation.state.status === 'error')
      .at(-1);
    if (failed === undefined) return;
    void failed.execute(failed.state.variables).catch(() => undefined);
  };

  let content: ReactNode = null;
  if (inFlight > 0) content = strings.saving;
  else if (last?.status === 'error')
    content = (
      <>
        {strings.notSaved}
        {' · '}
        <button type="button" className={styles.retry} onClick={retry}>
          {strings.retry}
        </button>
      </>
    );
  else if (showSaved) content = strings.saved;

  return (
    <output className={styles.status} aria-live="polite">
      {content}
    </output>
  );
}
```

```css
/* apps/web/src/ui/SaveStatus.module.css */
.status {
  font-size: var(--font-size-caption);
  color: var(--text-muted);
  min-height: 1lh;
}

.retry {
  font: inherit;
  color: var(--text);
  background: none;
  border: 0;
  padding: 0;
  text-decoration: underline;
  cursor: pointer;
}
```

Before you save the CSS, open `apps/web/src/ui/PageHead.module.css` and `Toast.module.css`. Use the token names
they use for the caption size and the muted text (AGENTS.md: no hard-coded font sizes or colours). Replace
`--font-size-caption`, `--text-muted` and `--text` above with those names if they differ.

> Note: the real tokens are `--font-size-caption`, `--color-text-muted` and `--color-text` (from `Alert.module.css`, `NavLink.module.css`). The CSS uses them, and `gap: 8px` in `AsyncSection.module.css` (no `--space-*` token exists in `apps/web`).

- [x] **Step 3: Write `AsyncSection`**

```tsx
// apps/web/src/ui/AsyncSection.tsx
'use client';

import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Component, type ReactNode, Suspense } from 'react';
import styles from './AsyncSection.module.css';

interface BoundaryProps {
  onReset: () => void;
  fallback: (retry: () => void) => ReactNode;
  children: ReactNode;
}

class SectionBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  retry = () => {
    this.props.onReset();
    this.setState({ failed: false });
  };

  render() {
    return this.state.failed ? this.props.fallback(this.retry) : this.props.children;
  }
}

export interface AsyncSectionStrings {
  sectionError: string;
  retry: string;
}

/**
 * Spec §04 and §06: one section of a page. Its island reads with `useSuspenseQuery`, so the
 * skeleton shows only while the cache has no data for it: a section the user already saw renders
 * its data at once and refreshes behind it. A failure stays inside the section, with «Try again».
 */
export function AsyncSection({
  skeleton,
  strings,
  children,
}: {
  /** The real shape of the content (spec §04), not a generic block. */
  skeleton: ReactNode;
  strings: AsyncSectionStrings;
  children: ReactNode;
}) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <SectionBoundary
          onReset={reset}
          fallback={(retry) => (
            <div className={styles.error} role="alert">
              <span>{strings.sectionError}</span>
              <button type="button" className={styles.retry} onClick={retry}>
                {strings.retry}
              </button>
            </div>
          )}
        >
          <Suspense fallback={skeleton}>{children}</Suspense>
        </SectionBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
```

```css
/* apps/web/src/ui/AsyncSection.module.css */
.error {
  display: flex;
  gap: var(--space-2);
  align-items: baseline;
  color: var(--text-muted);
}

.retry {
  font: inherit;
  color: var(--text);
  background: none;
  border: 0;
  padding: 0;
  text-decoration: underline;
  cursor: pointer;
}
```

Check the token names against `apps/web/src/ui/Alert.module.css` as in Step 2.

- [x] **Step 4: Write `useIntentPrefetch`**

```ts
// apps/web/src/ui/useIntentPrefetch.ts
'use client';

import { type QueryKey, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { useCallback } from 'react';

/**
 * Spec §04: a link of the top bar or a ‹ › of the period starts the next page's queries when the
 * pointer rests on it or it gets the focus. Spread the result on the link:
 * `<Link {...useIntentPrefetch([trpc.home.remaining.queryOptions({ period })])} …>`.
 */
export function useIntentPrefetch(
  queries: readonly UseQueryOptions<unknown, Error, unknown, QueryKey>[],
): { onPointerEnter: () => void; onFocus: () => void } {
  const queryClient = useQueryClient();
  const start = useCallback(() => {
    for (const query of queries) void queryClient.prefetchQuery(query);
  }, [queryClient, queries]);
  return { onPointerEnter: start, onFocus: start };
}
```

> **Review note (2026-11-19):** the list signature above does not accept tRPC options: TanStack Query's options
> are invariant in their key and data types, so `trpc.x.queryOptions(…)` is not assignable to
> `UseQueryOptions<unknown, …>`. `useIntentPrefetch` now takes a callback `(client: QueryClient) => void`, and
> `prefetch` in `server.tsx` is generic over `FetchQueryOptions` instead of using `any`. A probe file that called
> both with `search.query` options typechecked, then was removed.

- [x] **Step 5: Typecheck and lint**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Expected: no TypeScript errors; no `lint/…` lines. If `Mutation.execute` is not public in the installed
`@tanstack/query-core`, change `retry` in `SaveStatus` to keep the last failed variables and `mutationFn`
through the `MutationCache`'s `onError` and call them again; note the change in this plan.

> Note: `Mutation.execute` is public in the installed version, so `retry` stays as written. Two fixes for strict TypeScript and Biome: `override` on `state` and `render` of `SectionBoundary` (TS4114), and the `SaveStatus` effect reads `lastStatus` and `lastAt` in locals so Biome's `useExhaustiveDependencies` accepts the dependency list.

- [x] **Step 6: Commit**

```bash
git add packages/i18n/src/locales apps/web/src/ui/SaveStatus.tsx apps/web/src/ui/SaveStatus.module.css apps/web/src/ui/AsyncSection.tsx apps/web/src/ui/AsyncSection.module.css apps/web/src/ui/useIntentPrefetch.ts
git commit -m "feat(web): save status, async section and intent prefetch for tRPC pages"
```

---

### Task 10: Docs and the gates

**Files:**
- Modify: `docs/superpowers/specs/2026-11-19-web-client-trpc.html`
- Modify: `docs/redesign.md`

- [x] **Step 1: Fix the spec where this plan decided differently**

In the spec, §06 «The proxy»: replace `it redirects to <code>/login?next=…</code>` with `it redirects to
<code>/login</code>. A return path after sign-in is a topic of phase 3.7.` In the errors table, change
`<code>/login?next=</code> the current path` to `<code>/login</code>`. In §05 «The save status in the page head»,
add after the first sentence: `Each page mounts <code>SaveStatus</code> in its head when it moves in phase 3.`

- [x] **Step 2: Tick the tasks in `docs/redesign.md`**

Tick 1.2, 1.3 and 1.5. In 1.4, replace «The page head shows the save status» with «`SaveStatus` is ready for the
page heads» and tick it. Leave 1.6 open: it closes with phase 3.

- [x] **Step 3: Run every gate and read the output**

Run, from the repository root:

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: `pnpm lint` shows no `lint/…` lines and no «Some errors were emitted while running checks»;
`typecheck` shows no errors; every package's test summary shows no failed tests. Read the output, not the exit
code (AGENTS.md «Reading the results»).

> Note: results at the end of this task. Lint: clean (`Checked 1277 files … No fixes applied`, no `lint/…` line) once the untracked `docs/server-normalized-schema/` folder (not mine; 84 Biome errors in its `index.html` and `content.js`) is moved away for the run; with it in place `pnpm lint` ends with «Some errors were emitted». Typecheck: all pass except `mobile#typecheck`, which fails with the same `app/profile.tsx(84,40)` typed-route error as on a clean checkout (see Task 1). Tests: ui 1, core 391, i18n 41, web 581 (3 skipped), mobile 208; no failures. Playwright `command-palette` and `shell` (with the proxy built in): 11 passed.

- [x] **Step 4: Commit**

```bash
git add docs/superpowers/specs/2026-11-19-web-client-trpc.html docs/redesign.md docs/superpowers/plans/2026-11-19-web-trpc-foundation.md
git commit -m "docs: phase 1 of the web on tRPC is done"
```

---

## Self-review notes

- Spec §03 files: Tasks 2–6. §04 one load per batch: Task 2 test. Prefetch without await and pending
  dehydration: Task 6. Hover prefetch: Task 9. §05 `data.reason`: Task 3. Save status: Task 9. Optimistic
  writes and invalidation: phase 3, with the first mutations. §06 proxy: Task 8. Origin guard: Task 5.
  `UNAUTHORIZED` handler: Task 6. Section errors: Task 9. §07 `searchAction`: Task 7; the rest of §07 moves with
  each page in phase 3. §08 guards: Tasks 3, 4, 5.
- Names used across tasks: `createContext`, `TrpcContext.userData/today/now/acceptLanguage/db/user`,
  `userProcedure`, `adminProcedure`, `createCallerFactory`, `router`, `unwrapWrite`, `WriteFailed`, `appRouter`,
  `AppRouter`, `makeQueryClient`, `TRPCReactProvider`, `useTRPC`, `trpc`, `prefetch`, `HydrateClient`,
  `getQueryClient`, `searchIn`, `searchFor`, `isSameOriginWrite`, `sessionGate`.
