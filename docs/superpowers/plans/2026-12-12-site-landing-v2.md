# Site: the second layout of the landing page (0.8c)

Spec: `docs/superpowers/specs/2026-12-12-site-landing-v2.html`. It changes spec 0.8a §02, §05, §06, §07, D46 and D52.

**Goal.** Give the landing page of `apps/site` the layout that the user picked. Keep the copy of the first screen, the
tokens, the theme, the metadata and the two calls to action.

**Decisions.** The user picked on 2026-12-12, after three rounds of variants (not in the repository):

- the page that shows one thing at a time, with the features in a column and one fragment in view;
- the list of screens that plays, 2.5 seconds for each screen, with no «previous», «pause» and «next» buttons;
- one phone under the hero, with four notes, a line and a dot that follow the scroll, and a ring on the dot;
- the questions with each answer on the page.

**Tests.** No new test: the site has none (spec 0.8a D52). The gates are `pnpm lint`, `pnpm typecheck`, `pnpm test`
and `pnpm --filter site build`, then a look at the page.

## Task 1: content

- [x] `apps/site/src/content/en.ts`: add `hero.notes`, `features.paceHint`, `features.customPeriod`,
  `screens.webEyebrow`, `ui.screensList` and `ui.paceSlider`.
- [x] Give an `icon` to each screen, each self-hosting step, each server check and each question.
- [x] Remove `ui.previous`, `ui.next`, `ui.carousel`, `ui.slide` and `screens.lede`.

## Task 2: the parts

- [x] `Hero.astro`: the stage with the Home phone and the four notes (`NOTE_AT`).
- [x] `WhatItIs.astro`: the eyebrow icon and the room.
- [x] `Features.astro`: one column of features, and one `ft-pin` for each fragment.
- [x] `features/Budgets.astro`: the pace demo. `features/Periods.astro` and `features/Recurring.astro`: buttons.
- [x] `Screens.astro`: one phone and the list of ten screens.
- [x] `SelfHost.astro`: three steps with an icon and a number. The checks move out.
- [x] `Server.astro`, new: the part «Web and MCP», with the anchor `#web`.
- [x] `Faq.astro`: a `<dl>` in two columns.
- [x] Delete `WebHome.astro` and `WebSide.astro`.

## Task 3: the script

- [x] Add `src/scripts/landing.ts`. It imports `reveal`, `tabs`, `features`, `notes` and `pace`, then adds `js` to
  `<html>`.
- [x] `tabs.ts`: the end of the `tab-time` animation shows the next tab. The script has no timer.
- [x] Delete `src/scripts/carousel.ts`.
- [x] Import `landing.ts` in `pages/index.astro` only.

## Task 4: the stylesheet

- [x] `src/styles/global.css`: replace the bento, the carousel, the web row, the hero window and the `<details>`
  rules with the rules of the new parts.
- [x] Start each rule that hides content with `.js` (spec §08).
- [x] Give each pause of the list a selector that names `.tab.on`, so it wins over the rule that starts the bar.
- [x] Use the `--motion-*`, `--font-size-*`, `--radius-*` and `--color-*` tokens.

## Task 5: docs and gates

- [x] Write the spec. Add the pointers in spec 0.8a and the roadmap entry 0.8c.
- [x] `pnpm lint`: no `lint/…` lines.
- [x] `pnpm typecheck`: all tasks pass.
- [x] `pnpm test`: all suites pass.
- [x] `pnpm --filter site build`: HTML 25.9 KB gzip, CSS 10.6 KB, scripts 2.7 KB.
- [x] Look at the page at 320, 390, 768, 1024 and 1440, in both themes, with no JavaScript and with reduced motion.
- [ ] Look at the page in Safari, in Firefox and on a real phone.

## Task 6: the screens follow the apps again (second pull request)

- [x] `NewTransaction.astro`: the add sheet with the keypad (`apps/mobile/app/transaction/add.tsx`).
- [x] `Budgets.astro` and `Goals.astro`: one list card each (`BudgetRow`, `GoalRow` with the ring). New `Ring.astro`.
- [x] `PeriodHead.astro`: the eye button and the joined arrows. `Home.astro`, `Transactions.astro` and `Stats.astro`
  follow the app. New `AddBar.astro`.
- [x] `Accounts.astro`, `Card.astro`, `Recurring.astro` and `Recap.astro` follow the app.
- [x] `Stats.astro`: the three cards under «Periods» («Day by day», «Where the money goes», «Where it went»). The
  content goes up while the screen is on (`data-long`, `.scv`, `.sc`, 12 seconds). The user asked for the charts on
  2026-12-12.
- [x] `WebTransactions.astro`: the top bar, the page head, the composer and the account in each subtitle.
- [x] New captions in `content/en.ts` and in the table of spec 0.8a §04. Row 3 points at `transaction/add.tsx`.
- [x] `NOTE_AT` in `Hero.astro`: 162, 286, 394 and 516.
- [x] `pnpm lint`, `pnpm typecheck` and `pnpm --filter site build`: HTML 29.5 KB gzip, CSS 13.8 KB.

## Not in this plan

- The docs pages.
