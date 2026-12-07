# Brand: the «S pari» mark, no mascot

Spec: `docs/superpowers/specs/2026-12-07-brand-s-pari.html`. It replaces POC spec D26 and §13 *Mascot*.

**Goal.** Replace Rocky with the «S pari» mark in the app icons, the web app and the site. Remove the mascot from the
app.

**Decisions.** The user picked «Uguale mono» (regular cut) and «Aperta» in one tone (small cut) on 2026-12-07, from
the mockups in `.variants/logo/` (not in the repository).

**Tests.** No new unit test: the mark is constants and the removal deletes code (AGENTS.md «Tests»). The gates are
`pnpm lint`, `pnpm typecheck` and `pnpm test`.

## Task 1: the source of the mark

- [x] Add `packages/ui/src/brand.ts`: `brandMark.viewBox`, `brandMark.paths.regular`, `brandMark.paths.small`,
  `brandMark.cutFor(size)` (small below 32) and `brandMark.icon` (light and dark colours).
- [x] Export it from `packages/ui/src/index.ts`.
- [x] Keep the file free of imports and TypeScript-only syntax, so Node can import it with type stripping.

## Task 2: the PNG assets

- [x] Add `apps/site/scripts/brand-assets.mjs` and the `brand:assets` script in `apps/site/package.json`.
- [x] Write a PNG with a background as RGB, because iOS rejects alpha in the light app icon.
- [x] Give each favicon the small cut, because the browser shrinks it to 16 px.
- [x] Add `apps/mobile/assets/splash-icon-dark.png` and point `expo-splash-screen` `dark.image` at it.
- [x] Run `pnpm --filter site brand:assets` and commit the PNGs.

## Task 3: the phone

- [x] Add `apps/mobile/src/components/BrandMark.tsx` (`react-native-svg`, `palette.text`).
- [x] Welcome: `BrandMark` at 48 pt in place of Rocky waving.
- [x] Lock screen: `BrandMark` at 72 pt in place of Rocky asleep.
- [x] `EmptyState`: the ghost stack only.
- [x] Goal detail: a plain `Card`; delete `GoalCard.tsx`.
- [x] `CloseGoalConfirm`: no celebration.
- [x] `LoadingScreen`: the spinner always, with the label under it when there is one.
- [x] `ErrorNote`: the message only.
- [x] Delete `Mascot.tsx`, `mascotPlayback.ts`, `assets/mascot/`, the `mascot` token and the Lottie mock.
- [x] Remove `lottie-react-native`, its Dependabot rule and the Biome ignore.

## Task 4: the web app

- [x] Add `apps/web/src/ui/BrandMark.tsx` (inline SVG, `currentColor`).
- [x] `Brand` and `AuthArt` draw `BrandMark` on their tile in place of `rocky-mark.png`.
- [x] Delete `apps/web/public/brand/rocky-mark.png`.

## Task 5: the site

- [x] Add `apps/site/src/components/Mark.astro`.
- [x] Nav, footer, web sidebar, docs title and OG page use `Mark`.
- [x] The Goals phone screen loses the cheering Rocky, as the app does.
- [x] Delete `apps/site/public/brand/`. Rebuild and run `pnpm --filter site og`.

## Task 6: docs and gates

- [x] Update the POC spec: D26, §6.29, §6.32, §6.35, §6.36, §6.38, §6.39, §6.40, §13, the auth pages and the PWA.
- [x] `pnpm lint`: no `lint/…` lines.
- [x] `pnpm typecheck`: all tasks pass.
- [x] `pnpm test`: all suites pass. Two mobile sheet tests timed out once under load and passed on a second run.
- [ ] Check the phone on a simulator: icon, splash in both themes, welcome, lock screen.
- [ ] Check the web app: the bar and the sign-in page.
