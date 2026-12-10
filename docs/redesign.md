# Redesign v2 — implementation tasks

This file lists every task that turns the confirmed redesign mockups into the real web app and the real
phone app (Expo). Tick a box when its task is merged.

## 0. Sources, rules and order

### 0.1 The mockups

The mockups are in `docs/design/redesign-v2/`. That folder is gitignored, so only the maintainer's machine has
it. Each file opens from disk and shows the desktop window and the phone side by side. The phone frame is the
layout of the Expo app and of the mobile browser. Each file has only the `Confirmed` variant left, and its info
panel (the `i` button) lists the decisions.

| Feature | File | Sources |
| --- | --- | --- |
| Home | `home-registro.html` | edited in place |
| Transactions | `transazioni.html` | `.src-transazioni/` |
| Statistics | `statistiche.html` | `.src-statistiche/` |
| Accounts, archive | `conti.html` | `.src-conti/` |
| Profile, settings, categories, tags, recurrences, CSV import, admin | `profilo.html` | `.src-profilo/` |
| Create, edit, archive, close, delete | `nuovo.html` | `.src-nuovo/` |
| Sign in, register, first run | `accesso.html` | `.src-accesso/` |

To rebuild a mockup, run `python3 build.py ../.base/home-registro.base.html ../<file>.html` in its sources
folder. Do not pass `home-registro.html` itself: the build reads line ranges from the frozen copy in `.base/`.

### 0.2 Rules for every task

- Follow `AGENTS.md`: TypeScript strict, money in minor units, `LocalDate`, business rules in `@saldo/core`,
  every string in `packages/i18n/src/locales/it.ts` and `en.ts`, tokens from `@saldo/ui`.
- Keep the colours and the icons. The redesign changes the layout and the behaviour, not the palette.
- Every web page works at 1280, 1024 and 834 px wide and at 390 px. The mockups have a width switch.
- On the phone there are no tooltips. A tap opens what a tooltip shows on the desktop.
- Confirm a removing action with a small window on the desktop and a bottom sheet on the phone. Put a dimmed
  overlay under both. The confirm button is the primary button (`--ink`), never red. After the action, the toast
  has «Annulla».
- On the desktop a form opens in place of the detail or of the page. The only exception is a new transaction in
  Home and Transactions: it uses the inline composer. On the phone a form is a bottom sheet.

### 0.3 Order and parallel work

One feature is one branch and one pull request, with the web and the Expo app together. They share the core
rules, the strings and the design decisions, so a reviewer sees the whole feature at once.

```
Track A (web)    1. web on tRPC ──────┐
                                      ├──► 3. features: each one = core + strings + web + Expo + tests
Track B (shared) 2. components, both ─┘
```

- Phase 1 is for the web only. It does not block the Expo half of a feature.
- Phase 2 builds the shared pieces on both platforms. Start it at the same time as phase 1.
- In phase 3, the Expo half of a feature can merge before phase 1 is done. The web half of a feature needs
  phase 1 (1.2 to 1.5) and its pieces from phase 2.
- Two agents can work on one feature at the same time: one on `apps/web`, one on `apps/mobile`. Merge the
  `@saldo/core` rules and the strings of the feature first, in their own commit, so both halves build on them.

## 1. Foundation: the web app on tRPC (web only)

The current web app loads each page on the server (`readPage`) and writes with Server Actions. The web app stays
online-only: only the phone works offline. Server components draw the frame. Client islands get the data through
tRPC, one procedure for each section, so each section loads on its own. The spec is
`docs/superpowers/specs/2026-11-19-web-client-trpc.html`.

- [x] **1.1 Write the spec.** `docs/superpowers/specs/2026-11-19-web-client-trpc.html`.
- [x] **1.2 tRPC layer.** Install the packages of spec §03. Add the router, the context with the lazy
      `userData()` and `today()`, `userProcedure`, `adminProcedure`, the route handler `/api/trpc` with the origin
      guard, the client provider and the server prefetch helper. Write the guard tests of spec §08.
- [x] **1.3 Proxy.** Add `apps/web/proxy.ts`: no session cookie on an app path redirects to `/login`.
- [x] **1.4 Shell.** The command palette uses `search.query`. `SaveStatus` is ready for the page heads («Saving…»,
      «Saved.», «Not saved» with «Try again»). A global handler sends `UNAUTHORIZED` to `/login`.
- [x] **1.5 Section pattern.** Make the shared pieces for a section: `<Suspense>` with a skeleton of the real
      shape, an error boundary with «Try again», the hover prefetch on the top bar links and on ‹ ›. The skeleton
      shows only when the cache has no data.
- [x] **1.6 Remove the server-rendered pieces** after each page moves (spec §07): `readPage`, `PanelSwitch`,
      `NavPending`, `refreshAfterWrite` and the Server Actions that nothing uses. The page of each feature moves
      in its phase 3 pull request. Moved: Home (3.1), Transactions (3.2), Statistics (3.3), Accounts (3.4),
      Budgets (3.5), Profile and Admin (3.6), Sign in and First run (3.7). `readPage`, `PanelSwitch`,
      `sharedProps`, `actionApplied`, `refreshAfterWrite` and every Server Action are gone, and so is the
      `serverActions` config (3.7e). `NavPending` stays: the shell uses it as its pending state while a page loads.

## 2. Shared components (web and Expo, in parallel)

Build each piece on the web (`apps/web/src/ui/`) and on the phone (`apps/mobile/src/components/`), with the
tokens from `@saldo/ui`. Each line below can be two parallel tasks. Use the `animate-expo` skill for sheets,
gestures and press feedback on the phone.

- [x] **2.1 Layouts.** Web: top bar, «list + detail», sticky left column with a scrolling right column, Profile
      menu layout, narrow rules for 1024 and 834 px. Expo: the screen frame with the period head.
      (Web: `SplitLayout`, `PageTitleBar`, `PeriodPill`. Expo: `TabHeader`, `PeriodPill`. The existing top bar already
      matches the mockup.)
- [x] **2.2 Figure card.** Icon in a circle, label, hero amount with small decimals, one or two lines under it.
- [x] **2.3 Add a transaction.** Web: inline composer with one-click popovers — Categoria, Conto (with balance),
      Data (Oggi, Ieri, month calendar up to 6 months back), Tag (multi-select with «Nuovo tag»), Nota. A date in
      an earlier period saves into that period and the toast names it. Expo and mobile web: the add bar that
      turns into a floating button on scroll, and the sheet where the Conto and Data chips open a picker. On the
      web, ⌘↵ (Ctrl+↵) adds the row from any field of the composer or the sheet, as «Aggiungi» does. (Web:
      `apps/web/src/ui/composer/`. Expo: `AddBar` + `useAddBarScroll`, the `transaction/add` sheet. Core:
      `payeeSuggestions`, `recentPayees`, `composerDateRange`.)
- [x] **2.4 Confirm window (web) and confirm sheet (Expo).** Overlay, title, body, optional choices or a typed
      confirmation, primary button.
- [x] **2.5 Toast with «Annulla».** 5 seconds. Used after save, archive, close, delete, restore, import.
- [x] **2.6 Form pieces.** Amount field, chips, category grid, colour and icon pickers, day stepper, period kind
      tiles, account radio list, switch row, live summary box («Totale spendibile: … → …»). Web: the form in place
      of the detail. Expo: the form sheet with Annulla / Crea on top. (Web: `apps/web/src/ui/form/`. Expo:
      `apps/mobile/src/components/form/`. The amount field reuses `AmountField` and `AmountInput`.)
- [x] **2.7 Charts.** Follow the `dataviz` rules (legend, hover tooltip on the desktop, tap on the phone, 2 px
      gaps, ≤ 6 colours plus «Altre»). Web in SVG, Expo with `react-native-svg`:
  - periods bars with the green income tick, the forecast and its range; horizontal scroll with ‹ › on the phone;
  - daily bars stacked by category with the outlier cut (desktop), daily calendar heat grid (phone);
  - Sankey with three columns (Entrate → Fisse / Variabili / Restano → categories), filled ribbons;
  - donut with list, diverging bars («Rispetto al solito»), tag bars;
  - sparkline and 8-month line.

  (Geometry done: `packages/ui/src/charts/` — `periodBars`, `dailyStack`, `heatGrid`, `sankey`, `donut`, `fold`;
  sparkline and line exist.) Web renderers done: `apps/web/src/ui/charts/` (`PeriodsChart`, `DailyBarsChart`,
  `HeatCalendar`, `SankeyChart`, `DonutChart`, `DeltaBars`, `TagBars`). Expo: `apps/mobile/src/components/charts/` (`PeriodsChart`,
  `HeatCalendar`, `SankeyChart`, `DonutChart`). The phone shows no «Rispetto al solito» or «Per tag» chart (3.3).

## 3. Features

Each feature is one block. Do its tasks in this order inside the block: **core** (unit tests first), **strings**
(`it.ts` and `en.ts`, then the parity test), then **web** and **Expo** in parallel, then **tests**. When a
feature changes a screen that the marketing site shows (spec 0.8a §04), update
`apps/site/src/components/phone/screens/` in the same pull request.

### 3.1 Home — `home-registro.html`

- [x] **Core.** Pace of «Rimasto»; budgets at risk (reuse what exists).
- [x] **Web.** «Agenda v2»: left sticky card (Rimasto with pace, month calendar with whole euros, up to two budgets
      at risk, «Tutti i budget»); right list box with the composer bar on top. The chosen day filters the list and
      presets the date. «In arrivo» collapsed at the bottom. Left card 320 px at 1024, 288 px at 834.
- [x] **Expo** (`app/(tabs)/index.tsx`). Summary, budget chips, week calendar that opens to the month, list by
      day, add bar / floating button and the add sheet of 2.3.
- [x] **Both.** Empty states: first run («Per iniziare», four steps), new period, no budget, empty day, future
      day.
- [x] **Tests.** Playwright: add a transaction with the popovers. Maestro: `onboarding-and-first-expense.yaml`,
      `period-navigation.yaml`. (Playwright passes. The Maestro flows pass on an iOS 26.5 simulator, 2026-12-06.)

Places. Core: `packages/core/src/home.ts`, `gettingStarted` in `firstSteps.ts`. Web: `apps/web/app/(app)/home/`,
`src/server/trpc/routers/home.ts` and `transactions.ts`, `src/features/home/homeSections.ts`. Expo:
`apps/mobile/src/features/home/`. Plans: `docs/superpowers/plans/2026-12-04-redesign-3-1{a,b,c}-*.md`.

### 3.2 Transactions — `transazioni.html`

- [x] **Web.** Facet column (search, type, top 5 categories with «Mostra tutte», accounts, tags as checkboxes);
      list by day with the summary line and filter tokens; edit inline in the row; composer with popovers.
      Keyboard: ↑ ↓ / J K, ↵, N, /, ⌘↵, Esc. Facets 220 px at 1024; at 834 they fold into a «Filtri» popover.
- [x] **Expo** (`app/(tabs)/transactions.tsx`, `app/transaction/`). Search, «Filtri» sheet with the same facets,
      list by day, edit sheet.
- [x] **Both.** States: full, loading, no results (shows the periods where the search matches), empty. Delete
      with «Annulla».
- [x] **Tests.** Playwright: filter, edit, delete and undo. Maestro: `transfer-and-settlement.yaml`,
      `edit-recurring-following.yaml`. (Playwright passes. The Maestro flows pass on an iOS 26.5 simulator,
      2026-12-06.)

Places: `apps/web/app/(app)/transactions/`, `apps/mobile/app/(tabs)/transactions.tsx`,
`apps/mobile/src/features/transactions/`, `packages/core/src/facets.ts`. Plans:
`docs/superpowers/plans/2026-12-04-redesign-3-2{a,b,c}-*.md`.

### 3.3 Statistics — `statistiche.html`

- [x] **Core.** The usual at the same day: for each category, the median of the last 6 closed periods summed up
      to the same day index; the per-category gaps add up to the total gap. A closed period compares whole
      periods. End-of-period estimate with a min–max range, and the daily amount that keeps the balance above zero
      or within the usual.
- [x] **Web.** Left sticky column with four figure cards (Uscite finora with the gap and the category that
      explains it, Entrate, A fine periodo, Spese fisse); right column with Periodi (Uscite / Restano), Giorno per
      giorno (bars), Sankey, donut and «Rispetto al solito» side by side, «Per tag». Sticky category filter bar.
      Left column 260 px at 1024; at 834 the cards go in a 2 × 2 grid on top.
- [x] **Expo** (`app/(tabs)/stats.tsx`). Figure cards in a column (Spese fisse compact), Periodi with scroll and
      ‹ ›, calendar heat grid, Sankey, donut with list.
- [x] **Both.** A tap or click on a day, or «Vedi le spese» with a category, opens the expenses under the chart.
- [x] **Tests.** Playwright: filter by category, open a day. Maestro: a new stats flow. (Playwright passes. The
      Maestro flows pass on an iOS 26.5 simulator, 2026-12-06.)

Places. Core: `packages/core/src/statsFigures.ts`, `forecastOccurrences` in `forecast.ts`. Web:
`apps/web/app/(app)/stats/`, `src/server/trpc/routers/stats.ts`, `src/features/stats/statsSections.ts`. Expo:
`apps/mobile/src/features/stats/`. Plans: `docs/superpowers/plans/2026-12-05-redesign-3-3{a,b,c}-*.md`.

### 3.4 Accounts and archive — `conti.html`

- [x] **Core.** Archived accounts count in the net worth (reverted by 3.6i on 2026-12-06: they do not count); restore; an account with open goals cannot be archived.
- [x] **Web.** «Dettaglio accanto»: left card with net worth in short, spendable total, groups, goals; right card
      with the chosen account's detail (balance, goals split, Entrate / Uscite figure cards, credit card cycle and
      «Salda carta», 8-month line, last transactions). «Archivio» at the bottom of the list opens in place.
      List 340 px without sparklines at 1024; at 834 one column, and the detail opens as a page with «‹ Conti».
- [x] **Expo** (`app/(tabs)/accounts.tsx`, `app/account/`, `app/settings/archived-accounts.tsx`). Worth card
      without the group bar, groups, goals; full-screen detail; «Archivio» page with closed goals.
- [x] **Both.** Archive detail is read-only, with «Ripristina» and «Annulla».
- [x] **Tests.** Playwright: open an account, archive and restore. Maestro: `amount-keypad-and-credit-card.yaml`.
      (Playwright passes. The Maestro flows pass on an iOS 26.5 simulator, 2026-12-06.)

Places. Core: `packages/core/src/views/accountViews.ts`, `accountSeries.ts`, `goalPlans.ts`, `views/goalPresets.ts`.
UI: `packages/ui/src/charts/balanceLine.ts`. Web: `apps/web/app/(app)/accounts/`, `src/server/trpc/routers/accounts.ts`.
Expo: `apps/mobile/src/features/accounts/`. Plans: `docs/superpowers/plans/2026-12-05-redesign-3-4{a,b,c}-*.md`.

### 3.5 Create, edit, archive, close, delete — `nuovo.html`

- [x] **Core.** Goal pace: the monthly amount needed to reach the target by the deadline; behind / ahead.
- [x] **Both.** New account: type first, then name, balance, «Includi nel totale spendibile», colour and icon,
      bank; credit card close and charge days and the paying account; the live box shows the new spendable total.
- [x] **Both.** New goal: presets, name, target, deadline, account, amount already saved; the live box shows the
      monthly amount. New budget: category (disabled when it has a budget), limit with «Il solito» suggestions,
      pace bar.
- [x] **Both.** Edit forms: the same forms filled in; the account type cannot change. Archive account, close goal
      (money goes back free, or record an expense), delete budget — with the confirm window / sheet and
      «Annulla».
- [x] **Web.** Forms in place of the detail. «Nuova transazione» from an account's detail opens the full form in
      place, with that account chosen.
- [x] **Expo** (`app/account/`, `app/goal/`, `app/budget/`). Forms as sheets.
- [x] **Tests.** Playwright: create, edit, archive with undo. Maestro: `goal.yaml`, `budget.yaml`. (Playwright passes.
      The Maestro flows pass on an iOS 26.5 simulator, 2026-12-06.)

Places. Core: `packages/core/src/views/goalDraft.ts`, `views/budgetDraft.ts`, `views/goalPresets.ts`, `goalPlans.ts`;
`@saldo/i18n/formText`. Web: `apps/web/app/(app)/accounts/`, `apps/web/app/(app)/profile/budgets/`,
`src/server/trpc/routers/accounts.ts` and `budgets.ts`. Expo: `apps/mobile/app/account/`, `app/goal/`, `app/budget/`.
Plans: `docs/superpowers/plans/2026-12-05-redesign-3-5{a,b,c}-*.md`.

### 3.6 Profile and settings — `profilo.html`

- [x] **Core.** Recurrence monthly average (monthly equivalent of each cadence, fixed share of fixed income, next
      dates). CSV import value matching (the file's categories and accounts to existing ones, or create new):
      extend the existing CSV parser tests.
- [x] **Web.** Menu left in groups (Account, Organizza, Connessioni e dati, Admin for admins), page right, opens on
      Preferenze. Categories, tags, recurrences, import and admin details open in place of the page.
- [x] **Expo** (`apps/mobile/app/profile.tsx`, `app/settings/`, `app/profile/`, `apps/mobile/app/recurrences.tsx`). Grouped
      list with a hint under each item; pages and form sheets.
- [x] **Both.** Preferenze: theme (applies at once), language, period kind and cycle start day with «Il periodo in
      corso», currency, time zone.
- [x] **Both.** Categories and tags: sub-categories under the parent, reorder with up / down, archive with
      «Sposta e archivia» when transactions use the category; tag rename, merge, delete.
- [x] **Both.** Ricorrenti (new on the web): monthly average, groups by cadence, «Finite»; edit (amount, name,
      cadence with the next dates, end, scope) and «Interrompi».
- [x] **Both.** CSV import in steps: File → Colonne → Anteprima (summary, error rows, match the file's categories
      and accounts) → Importa → result.
- [x] **Web.** Admin: accounts (detail, promote, revoke / restore, delete with the typed email), invites (the code
      once, with copy and QR; revoke), instance, server settings (name, registration mode, SMTP with a test
      email), MCP switch with usage numbers. Passkey, Connettori, Dati pages with the content of today.
- [x] **Tests.** Playwright: change the period, archive a category with move, import a CSV, admin delete. Maestro:
      `settings.yaml`, `categories.yaml`, `tags.yaml`. (Playwright passes. The Maestro flows pass on an iOS 26.5
      simulator, 2026-12-06.)

Places. Core: `packages/core/src/recurrencePlans.ts`, `views/recurrenceList.ts`, `categoryPlans.ts`, `tagPlans.ts`,
`io/importValues.ts`, `CYCLE_START_DAY_MAX` in `cycle.ts`. Web: `apps/web/app/(app)/profile/`, `app/(app)/admin/`,
`src/ui/profile/`, `src/server/trpc/routers/profile/` and `routers/admin/`, `src/server/trpc/undoToken.ts`. Expo:
`apps/mobile/app/profile.tsx`, `app/profile/`, `app/settings/`, `app/recurrences.tsx`, `app/recurrence/`,
`app/category/`, `app/tag/`, `src/features/profile/`, `src/features/recurrences/`, `src/features/import/`. Plans:
`docs/superpowers/plans/2026-12-05-redesign-3-6{a,b,c,d,e,f,g,h}-*.md` and
`docs/superpowers/plans/2026-12-06-redesign-3-6i-decision-fixes.md`.

### 3.7 Sign in, register, first run — `accesso.html`

- [x] **Web.** «Modulo e anteprima»: questions on the left, one at a time, with steps and «Indietro»; on the
      right, during the first run, a preview of the Home that fills as the user answers; during sign in and
      register, what Saldo offers. Sign in with passkey, «Ho perso la passkey»; register: invite code → name and
      email → passkey.
- [x] **Expo** (`app/(onboarding)/`). One question per screen, steps on top, big button at the bottom. Keep the
      app-only steps (welcome, server, permissions).
- [x] **Both.** First run: how to start (fresh / import / restore) → period → cycle day → first account →
      balance → categories → done → Home with «Per iniziare». Error states: wrong invite code, email already
      used, passkey window closed.
- [x] **Tests.** Playwright: register and first run. Maestro: `onboarding-and-first-expense.yaml`, `guide.yaml`.
      (Playwright passes. The Maestro flows pass on an iOS 26.5 simulator, 2026-12-06.)

Places. Core: `packages/core/src/firstRun.ts`, `firstRunDraft.ts`, `views/firstRunSummary.ts`, `registerSteps.ts`,
`returnPath.ts`, `CYCLE_START_DAY_CHOICES` in `cycle.ts`, `importOpeningBalances` in `io/importPlan.ts`,
`storedFingerprints` in `io/fingerprint.ts`, `balanceBufferForCurrency` in `money.ts`. Web: `apps/web/app/(auth)/`,
`app/auth/mobile/`, `app/onboarding/`, `app/setup/`, `src/ui/auth/`, `src/features/auth/`,
`src/server/trpc/routers/onboarding.ts`, `setup.ts` and `consent.ts`, `src/server/write/onboarding.ts`,
`src/server/http/sessionGate.ts`. Expo: `apps/mobile/app/(onboarding)/`, `src/features/onboarding/`. Plans:
`docs/superpowers/plans/2026-12-06-redesign-3-7{a,b,c,d,e}-*.md`.

## 4. Docs

- [x] **4.1** Update `docs/self-hosting.md` if the tRPC web app changes what the server must serve.
      Done: `PUBLIC_URL` must be the exact origin (the `/api/trpc` write guard), the proxy body size (10 MB),
      `/api/trpc` for the consent page, the `/setup` save order and race, the test email limit, the
      «Ho perso la passkey» label. `SECURITY.md` names the tRPC guards in scope. No change: the environment
      variables, `TRUSTED_PROXIES` and the auth rate limits, the recovery link, the diagrams.

## 5. Done when

- [x] Every web page matches its `Confirmed` mockup at 1280, 1024, 834 px and at 390 px, in the light and the dark
      theme. Navigation does not reload, and each section loads on its own. (Checked on 2026-12-07: two rounds of
      screenshots against the mockups. Every major difference is closed. §5.1 lists what is left.)
- [x] Every Expo screen matches the phone frame of its mockup, and its Maestro flow passes. (Checked on
      2026-12-07 with the same method. All 13 Maestro flows pass on an iOS 26.5 simulator.)
- [x] `pnpm lint`, `pnpm typecheck` and `pnpm test` pass (read the output, see «Reading the results» in
      `AGENTS.md`), and the Playwright suite passes with the `e2e` label. (Local run on 2026-12-07: 122 passed,
      1 skipped. Add the `e2e` label to the pull request to run it in CI.)

### 5.1 Left after the visual check

These small differences stay. None of them breaks a width or a theme.

- Statistiche: the «Periodi» legend and the ‹ › buttons stay in the chart, not in the card head. The charts own
  their scroll state.
- Web Transazioni: the row editor keeps 4 category columns and «Tutte le categorie». The mockup shows 5 columns.
- Web forms below 960 px open in place of the page, not as a bottom sheet (plan 3.5b Task 13).
- The app has no orange. A danger action or an «over» state uses the accent, a bold text or a stronger border
  (§0.2: keep the palette).
- Admin: the new invite code card has no orange warning callout.
- Phone: the «Archivio» page of Conti is a pushed screen, so it has no tab bar.
- Conti: the net worth change says «in 7 mesi» under «Ultimi 8 mesi». The chart has 8 month-end points, so the
  change covers 7 months. The user decided on 2026-12-07 to keep it.

The plans and the fix commits of 2026-12-06 and 2026-12-07 list the decisions that the user has not confirmed yet.
