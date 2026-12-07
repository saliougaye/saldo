# The page frame in the browser — plan

Spec: `docs/superpowers/specs/2026-12-07-web-client-frame.html`. Mockup: `docs/design/redesign-v2/navigazione.html`,
variant «Cornice nel client».

**Goal.** A click on a tab or on ‹ › changes the screen without a server round trip. Home, Transactions,
Statistics and Accounts draw their frame in the browser. Their sections read data in the browser only.

**Branch.** `web/client-frame`.

## Measures

Run `pnpm --filter web measure:nav http://localhost:3100` against `next build && next start` (local Postgres, one
user, 126 transactions, CPU ×4). `LATENCY_MS=150` adds 150 ms to each round trip, as a server on the internet
has. «Before» is `main` at `51e21002`. The numbers are medians of 5 runs, until the screen settles:

| Input | Before | After | Before, 150 ms | After, 150 ms |
| --- | --- | --- | --- | --- |
| tab Conti → Stats | 188 ms | 156 ms | 394 ms | 159 ms |
| tab Home → Transazioni | 203 ms | 146 ms | 400 ms | 144 ms |
| tab Transazioni → Home | 204 ms | 170 ms | 425 ms | 186 ms |
| period ‹ on Transazioni | 152 ms | 14 ms | 231 ms | 17 ms |

After the change, the latency does not change the numbers: a click waits for no request. The time that is left
is the render of the new page (about 55 ms with CPU ×4) and the read of its sections.

## Tasks

- [x] **1. Settings only.** Add `readUserSettings` (`src/server/userData/read.ts`) and `loadSettings`
      (`load.ts`, `cache()`). `userI18n`, `readFrame` and `adminContext` use it in place of `loadUserData`.
      `pageState` takes `{ settings }`. Test `loadSettings` against PGlite.
- [x] **2. Today in shared code.** Move `todayFor` and `resolveTimeZone` to `src/features/period/today.ts`.
      `src/server/userData/today.ts` re-exports them.
- [x] **3. Frame seed.** `src/features/period/frame.ts`: `FrameSeed` and `frameSeedOf(settings, fallback,
      locale)`. `src/client/frame.tsx`: `FrameProvider`, `useFrame()`. The app layout reads the seed and wraps
      the shell in `FrameProvider`.
- [x] **4. `readPageLocale`.** In `src/server/page/frame.ts`: the user, the redirect to `/onboarding`, the
      language. Test the redirect.
- [x] **5. Sections in the browser.** `BrowserSections` context in `src/ui/AsyncSection.tsx`. Inside it,
      `AsyncSection` renders the skeleton on the server and during hydration.
- [x] **6. `pushUrl`.** `src/client/pushUrl.ts`. `PeriodPill` steps, `PeriodKeys` and the periods chart of
      Statistics use it.
- [x] **7. Pages.** Home, Transactions, Statistics, Accounts: `page.tsx` calls `readPageLocale` and renders a
      client `…Route` that reads `useFrame()` and `useSearchParams()`. Add `stats.reach`.
- [x] **8. Links.** `NavLink` uses `prefetch={true}`. A save of `currency`, `periodKind`, `cycleStartDay` or
      `timeZone` calls `router.refresh()`.
- [x] **9. Tests and measures.** `e2e/navigation.spec.ts`. Fix the inputs of `scripts/measure-nav.ts`. Record
      the numbers above. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm --filter web e2e`.
