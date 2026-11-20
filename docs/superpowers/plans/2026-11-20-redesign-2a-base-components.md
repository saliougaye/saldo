# Redesign v2 — 2A base components Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the base pieces of the redesign on the web and on the phone: the page layouts (2.1), the figure
card (2.2), the confirm window and sheet (2.4) and the toast with «Annulla» (2.5).

**Architecture:** Each piece is a component in `apps/web/src/ui/` (CSS modules) and in
`apps/mobile/src/components/` (React Native). New sizes go into `@saldo/ui` tokens first, so both platforms read the
same numbers. No page uses the new pieces yet: the pages adopt them in phase 3. The existing confirm dialogs and
toasts keep their props, so their current callers get the new look with no change.

**Tech Stack:** Next 16 + CSS modules, React Native + Reanimated, `@saldo/ui` tokens, `@saldo/i18n/format`.

**Branch:** `redesign/2-components` (exists, created from `redesign/1-web-trpc`).

**Source of the values:** the `Confirmed` variants in `docs/design/redesign-v2/` (gitignored), measured with the
browser on 2026-11-20. The values are in the code below, so the implementer does not need the mockups.

**Decisions made while writing this plan:**

- The mockup draws the confirm button of the phone sheet in red. `docs/redesign.md` §0.2 says the confirm button
  is the primary button (`--ink`), never red. §0.2 wins.
- The page head shows the save status of phase 1 (`SaveStatus`) on its right, where the mockup shows
  «Sincronizzato». The web app is online-only, so it has no sync state.
- Breakpoints for the three desktop widths: `max-width: 1199px` is the 1024 layout, `max-width: 959px` is the 834
  layout. A media query cannot read a custom property, so the numbers are literal, with a comment.
- No unit tests: these are components (AGENTS.md «Tests»). Task 11 checks them on a development-only preview page,
  with screenshots at 1280, 1024, 834 and 390 px, light and dark.

---

## File structure

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/tokens.ts` | New font sizes and layout sizes. |
| `apps/web/src/ui/SplitLayout.tsx` + `.module.css` | Two columns, one sticky: `agenda`, `figures`, `menu`, `listDetail`. |
| `apps/web/src/ui/PageTitleBar.tsx` + `.module.css` | Title, period pill, meta, right slot. |
| `apps/web/src/ui/PeriodPill.tsx` + `.module.css` | ‹ label › with links. |
| `apps/web/src/ui/FigureCard.tsx` + `.module.css` | Figure card, normal and compact. `FigureAmount`. |
| `apps/web/src/ui/ConfirmDialog.tsx` + `.module.css` | Restyled; a bottom sheet below 760 px. |
| `apps/web/src/ui/Toast.tsx` + `.module.css` | Restyled, with a check icon. |
| `apps/web/src/ui/ToastProvider.tsx` | `useToast().show(…)` for client islands. |
| `apps/web/app/dev/components/page.tsx` | Development-only preview of all of the above. |
| `apps/mobile/src/components/TabHeader.tsx` | Tab title + trailing slot. |
| `apps/mobile/src/components/PeriodPill.tsx` | ‹ label › with presses. |
| `apps/mobile/src/components/FigureCard.tsx` | Figure card, normal and compact. |
| `apps/mobile/src/components/ConfirmDialog.tsx` | Becomes a bottom sheet. |
| `apps/mobile/src/components/Toast.tsx` | Ink bar with a check icon. |

---

### Task 1: Tokens

**Files:**
- Modify: `packages/ui/src/tokens.ts`

- [x] **Step 1: Add the font sizes**

In `export const fontSize = { … }`, add these keys after `periodTitle: 20,`:

```ts
  /** Redesign v2 figure card: the amount, its cents, and the compact card's value. */
  figure: 30,
  figureCents: 15,
  figureCompact: 18,
  /** The lines under a figure, and the label of the period pill. */
  figureNote: 12.5,
  periodPill: 13.5,
  /** «giorno 24 di 31» beside the period pill. */
  pageMeta: 14,
```

Each value divided by 16 is an exact binary fraction (12.5/16 = 0.78125, 13.5/16 = 0.84375), as the comment in
`css.ts` requires.

- [x] **Step 2: Add the layout sizes**

In `export const layout = { … }`, add these keys at the end:

```ts
  /** Redesign v2 (docs/redesign.md 2.1). Column widths at 1280 / 1024 / 834 px. */
  splitGap: 16,
  stickyTop: 12,
  agendaAside: 360,
  agendaAsideMd: 320,
  agendaAsideSm: 288,
  agendaGap: 32,
  agendaGapMd: 24,
  agendaGapSm: 20,
  figuresAside: 284,
  figuresAsideMd: 260,
  menuAside: 300,
  menuAsideMd: 260,
  listAside: 400,
  listAsideMd: 340,
  /** Redesign v2 figure card: the icon circle on the desktop and on the phone. */
  figureIcon: 26,
  figureIconSmall: 22,
  periodPillHeight: 34,
  periodPillButton: 28,
  confirmWidth: 420,
  toastHeight: 44,
  toastBottomWeb: 24,
```

- [x] **Step 3: Run the token tests and the typecheck**

Run: `rtk proxy pnpm --filter @saldo/ui test && rtk proxy pnpm --filter @saldo/ui typecheck`
Expected: PASS and no errors. If a test lists every token (a snapshot), update it to include the new keys.

- [x] **Step 4: Commit**

```bash
git add packages/ui/src/tokens.ts
git commit -m "feat(ui): tokens for the redesign v2 base components"
```

---

### Task 2: Web — `SplitLayout`

**Files:**
- Create: `apps/web/src/ui/SplitLayout.tsx`
- Create: `apps/web/src/ui/SplitLayout.module.css`

- [x] **Step 1: Write the component**

```tsx
// apps/web/src/ui/SplitLayout.tsx
import type { ReactNode } from 'react';
import styles from './SplitLayout.module.css';

/**
 * The two-column pages of redesign v2 (docs/redesign.md 2.1), as the `Confirmed` mockups measure them:
 *
 * - `agenda` (Home): a sticky card on the left, the list on the right. Two columns down to 834 px.
 * - `figures` (Statistiche): sticky figure cards on the left. At 834 px one column; the page lays the
 *   cards in a 2 × 2 grid on top.
 * - `menu` (Profilo): the sticky menu on the left, the page on the right. One column at 834 px.
 * - `listDetail` (Conti): the list on the left, the sticky detail on the right. One column at 834 px; the
 *   page then opens the detail as its own page.
 *
 * `first` is always the left column and `second` the right one. Which one is sticky depends on the kind.
 */
export function SplitLayout({
  kind,
  first,
  second,
}: {
  kind: 'agenda' | 'figures' | 'menu' | 'listDetail';
  first: ReactNode;
  second: ReactNode;
}) {
  return (
    <div className={`${styles.split} ${styles[kind]}`}>
      <div className={styles.first}>{first}</div>
      <div className={styles.second}>{second}</div>
    </div>
  );
}
```

- [x] **Step 2: Write the styles**

```css
/* apps/web/src/ui/SplitLayout.module.css */
.split {
  display: grid;
  align-items: start;
  gap: var(--layout-split-gap);
}

.first,
.second {
  min-width: 0;
}

/* The sticky column stays under the top bar while the other one scrolls. */
.agenda .first,
.figures .first,
.menu .first,
.listDetail .second {
  position: sticky;
  top: calc(var(--layout-topbar-height) + var(--layout-sticky-top));
}

.agenda {
  grid-template-columns: var(--layout-agenda-aside) minmax(0, 1fr);
  gap: var(--layout-agenda-gap);
}

.figures {
  grid-template-columns: var(--layout-figures-aside) minmax(0, 1fr);
}

.menu {
  grid-template-columns: var(--layout-menu-aside) minmax(0, 1fr);
}

.listDetail {
  grid-template-columns: var(--layout-list-aside) minmax(0, 1fr);
}

/* The 1024 px layout. A media query cannot read a custom property, so the width is literal. */
@media (max-width: 1199px) {
  .agenda {
    grid-template-columns: var(--layout-agenda-aside-md) minmax(0, 1fr);
    gap: var(--layout-agenda-gap-md);
  }

  .figures {
    grid-template-columns: var(--layout-figures-aside-md) minmax(0, 1fr);
  }

  .menu {
    grid-template-columns: var(--layout-menu-aside-md) minmax(0, 1fr);
  }

  .listDetail {
    grid-template-columns: var(--layout-list-aside-md) minmax(0, 1fr);
  }
}

/* The 834 px layout: only the agenda keeps two columns. */
@media (max-width: 959px) {
  .agenda {
    grid-template-columns: var(--layout-agenda-aside-sm) minmax(0, 1fr);
    gap: var(--layout-agenda-gap-sm);
  }

  .figures,
  .menu,
  .listDetail {
    grid-template-columns: minmax(0, 1fr);
  }

  .figures .first,
  .menu .first,
  .listDetail .second {
    position: static;
  }
}

/* `--layout-shell-breakpoint` (760): the phone layout is one column for every kind. */
@media (max-width: 759px) {
  .agenda {
    grid-template-columns: minmax(0, 1fr);
  }

  .agenda .first {
    position: static;
  }
}
```

- [x] **Step 3: Typecheck and lint**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Expected: no errors and no `lint/…` lines.

- [x] **Step 4: Commit**

```bash
git add apps/web/src/ui/SplitLayout.tsx apps/web/src/ui/SplitLayout.module.css
git commit -m "feat(web): SplitLayout for the two-column pages of redesign v2"
```

---

### Task 3: Web — `PageTitleBar` and `PeriodPill`

**Files:**
- Create: `apps/web/src/ui/PeriodPill.tsx`
- Create: `apps/web/src/ui/PeriodPill.module.css`
- Create: `apps/web/src/ui/PageTitleBar.tsx`
- Create: `apps/web/src/ui/PageTitleBar.module.css`

- [x] **Step 1: Write `PeriodPill`**

```tsx
// apps/web/src/ui/PeriodPill.tsx
import Link from 'next/link';
import { Icon } from './Icon';
import styles from './PeriodPill.module.css';

export interface PeriodPillProps {
  /** «27 ott – 26 nov». */
  label: string;
  /** Null where there is no period to go to (the first one with data, or the current one). */
  previousHref: string | null;
  nextHref: string | null;
  previousLabel: string;
  nextLabel: string;
}

/** The ‹ period › control of the page head (mockup `.pnav`). The period lives in the URL. */
export function PeriodPill({
  label,
  previousHref,
  nextHref,
  previousLabel,
  nextLabel,
}: PeriodPillProps) {
  return (
    <div className={styles.pill}>
      <Step href={previousHref} label={previousLabel} icon="chevL" />
      <span className={styles.label}>{label}</span>
      <Step href={nextHref} label={nextLabel} icon="chevR" />
    </div>
  );
}

function Step({ href, label, icon }: { href: string | null; label: string; icon: 'chevL' | 'chevR' }) {
  if (href === null) {
    return (
      <span className={`${styles.step} ${styles.off}`} aria-hidden="true">
        <Icon name={icon} size={16} />
      </span>
    );
  }
  return (
    <Link className={styles.step} href={href} aria-label={label} scroll={false}>
      <Icon name={icon} size={16} />
    </Link>
  );
}
```

Before you save, open `packages/ui/src/icons.ts`. Make sure the chevron icons are named `chevL` and `chevR`. If
they have other names, use those names.

```css
/* apps/web/src/ui/PeriodPill.module.css */
.pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: var(--layout-period-pill-height);
  padding: 0 2px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-input);
}

.label {
  padding: 0 4px;
  font-size: var(--font-size-period-pill);
  font-weight: var(--font-weight-medium);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.step {
  display: grid;
  place-items: center;
  width: var(--layout-period-pill-button);
  height: var(--layout-period-pill-button);
  border-radius: var(--radius-icon-box);
  color: var(--color-text-muted);
}

@media (hover: hover) and (pointer: fine) {
  a.step:hover {
    background: var(--color-raised);
    color: var(--color-text);
  }
}

.off {
  opacity: 0.35;
}
```

- [x] **Step 2: Write `PageTitleBar`**

```tsx
// apps/web/src/ui/PageTitleBar.tsx
import type { ReactNode } from 'react';
import styles from './PageTitleBar.module.css';

/**
 * The page head of redesign v2 (mockup `.phead`): the title, the period pill, a short meta
 * («giorno 24 di 31»), and on the right the save status or the page's main button («Nuovo conto»).
 */
export function PageTitleBar({
  title,
  period,
  meta,
  trailing,
}: {
  title: string;
  period?: ReactNode;
  meta?: string;
  trailing?: ReactNode;
}) {
  return (
    <header className={styles.head}>
      <h1 className={styles.title}>{title}</h1>
      {period === undefined ? null : <div className={styles.period}>{period}</div>}
      {meta === undefined ? null : <span className={styles.meta}>{meta}</span>}
      {trailing === undefined ? null : <div className={styles.trailing}>{trailing}</div>}
    </header>
  );
}
```

```css
/* apps/web/src/ui/PageTitleBar.module.css */
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: var(--layout-period-head-height);
}

.title {
  margin: 0 4px 0 0;
  font-size: var(--font-size-period-title);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tighter);
}

.period {
  margin-left: 8px;
}

.meta {
  margin-left: 8px;
  font-size: var(--font-size-page-meta);
  color: var(--color-text-muted);
}

.trailing {
  margin-left: auto;
}

/* The phone: the meta is the first thing to go; the title and the pill share the row. */
@media (max-width: 759px) {
  .meta {
    display: none;
  }

  .period {
    margin-left: auto;
  }
}
```

- [x] **Step 3: Typecheck and lint**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Expected: no errors and no `lint/…` lines.

- [x] **Step 4: Commit**

```bash
git add apps/web/src/ui/PeriodPill.tsx apps/web/src/ui/PeriodPill.module.css apps/web/src/ui/PageTitleBar.tsx apps/web/src/ui/PageTitleBar.module.css
git commit -m "feat(web): PageTitleBar and PeriodPill for the page head of redesign v2"
```

---

### Task 4: Web — `FigureCard`

**Files:**
- Create: `apps/web/src/ui/FigureCard.tsx`
- Create: `apps/web/src/ui/FigureCard.module.css`

- [x] **Step 1: Write the component**

```tsx
// apps/web/src/ui/FigureCard.tsx
import type { CurrencyCode } from '@saldo/core';
import { type AppLocale, formatMoneyParts, type SignDisplay } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import type { ReactNode } from 'react';
import styles from './FigureCard.module.css';
import { Icon } from './Icon';

export type FigureTone = 'ink' | 'positive' | 'muted';

/**
 * The figure card of redesign v2 (docs/redesign.md 2.2): an icon in a circle, a label, a hero amount
 * with small cents, and one or two lines under it. `compact` is the one-row card of «Spese fisse» on
 * the phone: the label on the left, a short value on the right, and its `children` (a bar) under both.
 */
export function FigureCard({
  icon,
  tone = 'ink',
  label,
  value,
  lines = [],
  compact = false,
  children,
}: {
  icon: IconName;
  tone?: FigureTone;
  label: string;
  value: ReactNode;
  lines?: readonly ReactNode[];
  compact?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className={`${styles.card} ${compact ? styles.compact : ''}`}>
      <div className={styles.head}>
        <span className={`${styles.icon} ${styles[tone]}`} aria-hidden="true">
          <Icon name={icon} size={15} />
        </span>
        <span className={styles.label}>{label}</span>
      </div>
      <div className={styles.value}>{value}</div>
      {lines.length === 0 ? null : (
        <div className={styles.lines}>
          {lines.map((line, index) => (
            // The lines never change order: the index is the identity.
            // biome-ignore lint/suspicious/noArrayIndexKey: static lines of one card
            <p key={index} className={styles.line}>
              {line}
            </p>
          ))}
        </div>
      )}
      {children === undefined ? null : <div className={styles.extra}>{children}</div>}
    </section>
  );
}

/**
 * The hero amount of a figure card: the whole part big, the cents and the symbol small and muted.
 * `prefix` is a sign the design puts before a figure that is an estimate (`≈`).
 */
export function FigureAmount({
  minor,
  currency,
  locale,
  sign = 'negative',
  prefix,
}: {
  minor: number;
  currency: CurrencyCode;
  locale: AppLocale;
  sign?: SignDisplay;
  prefix?: string;
}) {
  const parts = formatMoneyParts(minor, currency, locale, sign);
  const small = (text: string) => <span className={styles.cents}>{text}</span>;
  return (
    <>
      {prefix === undefined ? null : `${prefix} `}
      {parts.sign}
      {parts.symbolPosition === 'prefix' ? small(parts.symbol) : null}
      {parts.integer}
      {parts.fraction === '' ? null : small(`${parts.decimalSeparator}${parts.fraction}`)}
      {parts.symbolPosition === 'suffix' ? small(` ${parts.symbol}`) : null}
    </>
  );
}
```

Before you save, check two names against the code:
- `formatMoneyParts`, `AppLocale` and `SignDisplay` must be exported by `@saldo/i18n/format`. If one is not,
  import it from the subpath that exports it. Never import the root `@saldo/i18n` here
  (`clientImports.test.ts` forbids it in client code).
- `IconName` must be exported by `@saldo/ui`. If not, use the type that `apps/web/src/ui/Icon.tsx` uses.

```css
/* apps/web/src/ui/FigureCard.module.css */
.card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-card);
}

.head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon {
  display: grid;
  place-items: center;
  width: var(--layout-figure-icon);
  height: var(--layout-figure-icon);
  border-radius: 50%;
}

.ink {
  color: var(--color-text);
  background: color-mix(in srgb, var(--color-text) 12%, transparent);
}

.positive {
  color: var(--color-positive);
  background: color-mix(in srgb, var(--color-positive) 12%, transparent);
}

.muted {
  color: var(--color-text-muted);
  background: color-mix(in srgb, var(--color-text-muted) 12%, transparent);
}

.label {
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
}

.value {
  font-size: var(--font-size-figure);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tightest);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.cents {
  font-size: var(--font-size-figure-cents);
  font-weight: var(--font-weight-medium);
  letter-spacing: var(--tracking-tight);
  color: var(--color-text-muted);
}

.lines {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 2px;
}

.line {
  margin: 0;
  font-size: var(--font-size-figure-note);
  line-height: 1.4;
  color: var(--color-text-muted);
}

.line b {
  color: var(--color-text);
  font-weight: var(--font-weight-medium);
}

/* «Spese fisse» on the phone: label left, value right, the bar under both. */
.compact {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 10px;
  padding: 11px 14px;
}

.compact .value {
  font-size: var(--font-size-figure-compact);
}

.compact .extra,
.compact .lines {
  grid-column: 1 / -1;
}

@media (max-width: 759px) {
  .card {
    padding: 14px 14px 12px;
  }

  .compact {
    padding: 11px 14px;
  }

  .icon {
    width: var(--layout-figure-icon-small);
    height: var(--layout-figure-icon-small);
  }
}
```

Before you save, open `packages/ui/src/tokens.ts`. Make sure the palette has `card` and `positive` (it does on
2026-11-20). `--color-card` and `--color-positive` come from those keys.

- [x] **Step 2: Typecheck and lint**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui/clientImports.test.ts`
Expected: no errors, no `lint/…` lines, the client-imports test passes.

- [x] **Step 3: Commit**

```bash
git add apps/web/src/ui/FigureCard.tsx apps/web/src/ui/FigureCard.module.css
git commit -m "feat(web): FigureCard and FigureAmount for redesign v2"
```

---

### Task 5: Web — confirm window, and a bottom sheet on the phone

The props of `ConfirmDialog` do not change: 14 callers use it today. Only the look changes.

**Files:**
- Modify: `apps/web/src/ui/ConfirmDialog.tsx`
- Modify: `apps/web/src/ui/ConfirmDialog.module.css`

- [x] **Step 1: Reorder the buttons for the sheet and add the handle**

In `apps/web/src/ui/ConfirmDialog.tsx`, inside `<AlertDialog.Popup className={styles.dialog}>`, add this line
first, before `<AlertDialog.Title …>`:

```tsx
          <span className={styles.handle} aria-hidden="true" />
```

Leave the order of the buttons in the JSX as it is (cancel, secondary, confirm). The CSS below puts the confirm
button on top on the phone. Update the doc comment of the component to:

```tsx
/**
 * Redesign v2 confirm (docs/redesign.md 2.4): a small window in the middle on the desktop, a bottom sheet on
 * the phone, both over a dimmed overlay. The confirm button is the primary button, never red (§0.2).
 */
```

- [x] **Step 2: Replace the styles**

Replace the whole content of `apps/web/src/ui/ConfirmDialog.module.css` with:

```css
/* Above the panel (20, 21: a full-screen layer below 1024px) and the toast (30). */
.dialog {
  position: fixed;
  z-index: 41;
  top: 50%;
  left: 50%;
  translate: -50% -50%;
  width: min(var(--layout-confirm-width), calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 22px 18px;
  border-radius: var(--radius-dialog);
  background: var(--color-surface);
  box-shadow:
    0 1px 2px var(--color-shadow),
    0 12px 32px var(--color-shadow);
  transition-property: opacity, scale, translate;
  transition-duration: 160ms;
  transition-timing-function: var(--motion-easing);
}

.dialog[data-starting-style],
.dialog[data-ending-style] {
  opacity: 0;
  scale: 0.97;
}

.handle {
  display: none;
}

.backdrop {
  position: fixed;
  z-index: 40;
  inset: 0;
  background: var(--color-dialog-scrim);
  transition: opacity 160ms var(--motion-easing);
}

.backdrop[data-starting-style],
.backdrop[data-ending-style] {
  opacity: 0;
}

.title {
  font-size: var(--font-size-headline);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tight);
}

.body {
  font-size: var(--font-size-footnote);
  color: var(--color-text-muted);
  line-height: 1.45;
  text-wrap: pretty;
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
}

.buttons > button {
  width: auto;
}

/* Three answers do not fit in a row: the main one on top, «cancel» last, each the dialog's width. */
.buttons.stacked {
  flex-direction: column-reverse;
  align-items: stretch;
}

.buttons.stacked > button {
  width: 100%;
}

/* `--layout-shell-breakpoint` (760): on the phone the question is a sheet at the bottom, in thumb reach. */
@media (max-width: 759px) {
  .dialog {
    top: auto;
    bottom: 0;
    left: 0;
    translate: none;
    width: 100%;
    padding: 8px var(--layout-screen-padding-x) calc(28px + env(safe-area-inset-bottom));
    border-radius: var(--radius-dialog) var(--radius-dialog) 0 0;
  }

  .dialog[data-starting-style],
  .dialog[data-ending-style] {
    opacity: 1;
    scale: 1;
    translate: 0 100%;
  }

  .handle {
    display: block;
    align-self: center;
    width: var(--layout-sheet-handle-width);
    height: var(--layout-sheet-handle-height);
    margin-bottom: 8px;
    border-radius: var(--radius-pill);
    background: var(--color-border-strong);
  }

  .buttons,
  .buttons.stacked {
    flex-direction: column-reverse;
    align-items: stretch;
    margin-top: 10px;
  }

  .buttons > button,
  .buttons.stacked > button {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dialog {
    transition-property: opacity;
  }

  .dialog[data-starting-style],
  .dialog[data-ending-style] {
    scale: 1;
    translate: -50% -50%;
  }
}
```

Before you save, check two things:
- Base UI's `AlertDialog.Popup` and `AlertDialog.Backdrop` set `data-starting-style` and `data-ending-style`
  while they open and close. Look in `node_modules/@base-ui/react/esm/alert-dialog/` (or the Base UI docs). If the
  attribute names differ, use the real names.
- `--layout-sheet-handle-width`, `--layout-sheet-handle-height`, `--color-border-strong`, `--radius-pill`,
  `--layout-screen-padding-x` exist in `tokensCss()` (they come from `layout.sheetHandleWidth`, …).

- [x] **Step 3: Run the tests that open a confirm dialog**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Then: `rtk proxy pnpm --filter web e2e -- e2e/accounts-goals.spec.ts e2e/budgets-categories-tags.spec.ts`
Expected: no errors; the Playwright tests pass. (Run on 2026-11-20 with the whole suite, `pnpm --filter web e2e`, on a production build: `accounts-goals` and `budgets-categories-tags` pass. `E2E_DEV=1` fails in `01-setup`, a timeout of the first-run wizard in dev mode.) They archive, close and delete through `ConfirmDialog`. If
Playwright cannot run here (no database), record the error in this plan and go on.

- [x] **Step 4: Commit**

```bash
git add apps/web/src/ui/ConfirmDialog.tsx apps/web/src/ui/ConfirmDialog.module.css
git commit -m "feat(web): redesign v2 confirm window, a bottom sheet on the phone"
```

---

### Task 6: Web — toast with a check icon, and `useToast`

**Files:**
- Modify: `apps/web/src/ui/Toast.tsx`
- Modify: `apps/web/src/ui/Toast.module.css`
- Create: `apps/web/src/ui/ToastProvider.tsx`

- [x] **Step 1: Add the check icon to `Toast`**

In `apps/web/src/ui/Toast.tsx`, add `import { Icon } from './Icon';` and, inside the root `<div>`, before the
message `<span>`, add:

```tsx
      <Icon name="check" size={16} className={styles.check} />
```

Add `UNDO_TOAST_MS` at the top of the file, after the imports:

```tsx
import { motion } from '@saldo/ui';

/** docs/redesign.md 2.5: a toast with «Annulla» stays 5 seconds. */
export const UNDO_TOAST_MS = motion.undoToastMs;
```

Before you save, open `packages/ui/src/tokens.ts` and find the object that holds `undoToastMs: 5000`. Import that
object by its real exported name (it may not be `motion`).

- [x] **Step 2: Restyle the toast**

In `apps/web/src/ui/Toast.module.css`, change only these declarations of `.toast`:

```css
  bottom: var(--layout-toast-bottom-web);
  gap: 14px;
  height: var(--layout-toast-height);
  padding: 0 8px 0 16px;
  border-radius: var(--radius-button);
  box-shadow:
    0 1px 2px var(--color-shadow),
    0 12px 32px var(--color-shadow);
```

and add, after the `.toast` block:

```css
.check {
  flex: none;
  margin-right: -4px;
}
```

In `.action`, change `padding: 4px 8px;` to:

```css
  padding: 6px 10px;
  background: color-mix(in srgb, var(--color-bg) 14%, transparent);
  border-radius: var(--radius-icon-box);
```

- [x] **Step 3: Write `ToastProvider` and `useToast`**

```tsx
// apps/web/src/ui/ToastProvider.tsx
'use client';

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { Toast, UNDO_TOAST_MS } from './Toast';

export interface ToastRequest {
  message: string;
  /** «Annulla»: shown for 5 seconds (docs/redesign.md 2.5). */
  undo?: { label: string; onUndo: () => void };
}

interface ToastValue {
  show: (request: ToastRequest) => void;
}

const ToastContext = createContext<ToastValue | null>(null);

/** Plain confirmations («Modifiche salvate») stay as long as an undo: one rule, easy to read. */
const TOAST_MS = UNDO_TOAST_MS;

/**
 * One toast at a time for the client islands: a new one replaces the one on screen, as on the phone.
 * After save, archive, close, delete, restore and import (docs/redesign.md 2.5).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<(ToastRequest & { key: number }) | null>(null);
  const show = useCallback((request: ToastRequest) => {
    setCurrent({ ...request, key: Date.now() });
  }, []);
  const dismiss = useCallback(() => setCurrent(null), []);
  const value = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {current === null ? null : (
        <Toast
          key={current.key}
          message={current.message}
          durationMs={current.undo === undefined ? TOAST_MS : UNDO_TOAST_MS}
          onDismiss={dismiss}
          action={
            current.undo === undefined
              ? undefined
              : {
                  label: current.undo.label,
                  onClick: () => {
                    current.undo?.onUndo();
                    dismiss();
                  },
                }
          }
        />
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const value = useContext(ToastContext);
  if (value === null) throw new Error('useToast needs a ToastProvider above it');
  return value;
}
```

- [x] **Step 4: Mount the provider in the `(app)` layout**

In `apps/web/app/(app)/layout.tsx`, import `ToastProvider` from `'../../src/ui/ToastProvider'` and put it right
inside `<TRPCReactProvider>`, around `<NavPendingProvider …>`.

- [x] **Step 5: Typecheck, lint and the undo test**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Then: `rtk proxy pnpm --filter web e2e -- e2e/transactions.spec.ts` (the file that deletes a transaction and
presses «Annulla»; if its name differs, find it with `rtk grep -ln "Annulla" apps/web/e2e`).
Expected: no errors; the test passes, or the plan records why Playwright could not run.

> Result 2026-11-20: `pnpm --filter web exec playwright test transactions.spec.ts` on a fresh production build: 11 passed, including «Annulla» brings a deleted transaction back.

- [x] **Step 6: Commit**

```bash
git add apps/web/src/ui/Toast.tsx apps/web/src/ui/Toast.module.css apps/web/src/ui/ToastProvider.tsx "apps/web/app/(app)/layout.tsx"
git commit -m "feat(web): toast with a check icon and useToast for client islands"
```

---

### Task 7: Expo — `TabHeader` and `PeriodPill`

**Files:**
- Create: `apps/mobile/src/components/PeriodPill.tsx`
- Create: `apps/mobile/src/components/TabHeader.tsx`
- Modify: `apps/mobile/src/components/index.ts`

- [x] **Step 1: Write `PeriodPill`**

```tsx
// apps/mobile/src/components/PeriodPill.tsx
import { Pressable, View } from 'react-native';
import { Icon } from '../theme/Icon';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

export interface PeriodPillProps {
  label: string;
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  previousLabel: string;
  nextLabel: string;
}

/** The ‹ period › control of the tab head (redesign v2, docs/redesign.md 2.1). */
export function PeriodPill({ label, onPrevious, onNext, previousLabel, nextLabel }: PeriodPillProps) {
  const theme = useTheme();
  const step = (onPress: (() => void) | null, icon: 'chevL' | 'chevR', a11y: string) => (
    <Pressable
      onPress={onPress ?? undefined}
      disabled={onPress === null}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={8}
      style={({ pressed }) => ({
        width: theme.layout.periodPillButton,
        height: theme.layout.periodPillButton,
        borderRadius: theme.radii.iconBox,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: onPress === null ? 0.35 : pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={16} color={theme.palette.textMuted} />
    </Pressable>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        height: theme.layout.periodPillHeight,
        paddingHorizontal: 2,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.input,
      }}
    >
      {step(onPrevious, 'chevL', previousLabel)}
      <Text size="periodPill" weight="medium" tabular style={{ paddingHorizontal: 4 }}>
        {label}
      </Text>
      {step(onNext, 'chevR', nextLabel)}
    </View>
  );
}
```

Before you save, check against the code: the `Icon` props (`name`, `size`, `color`), the `Text` props (`size`,
`weight`, `tabular`, `style`, `color`), and the chevron icon names. Use the real names if they differ.

- [x] **Step 2: Write `TabHeader`**

```tsx
// apps/mobile/src/components/TabHeader.tsx
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

/**
 * The head of a tab in redesign v2: the big title on the left, and on the right the period pill
 * (Statistiche, Transazioni) or a button («+» on Conti).
 */
export function TabHeader({ title, trailing }: { title: string; trailing?: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: theme.layout.screenPaddingX,
        paddingVertical: 10,
      }}
    >
      <Text size="periodTitle" weight="semibold" tracking="tighter" accessibilityRole="header">
        {title}
      </Text>
      {trailing}
    </View>
  );
}
```

- [x] **Step 3: Export both from the index**

In `apps/mobile/src/components/index.ts`, add the two exports in the same style as the lines already there.

- [x] **Step 4: Typecheck**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: the only error is the known one in `app/profile.tsx` (`'/profile/period'`). No error in the new files.

- [x] **Step 5: Commit**

```bash
git add apps/mobile/src/components/PeriodPill.tsx apps/mobile/src/components/TabHeader.tsx apps/mobile/src/components/index.ts
git commit -m "feat(mobile): TabHeader and PeriodPill for redesign v2"
```

---

### Task 8: Expo — `FigureCard`

**Files:**
- Create: `apps/mobile/src/components/FigureCard.tsx`
- Modify: `apps/mobile/src/components/index.ts`

- [x] **Step 1: Write the component**

```tsx
// apps/mobile/src/components/FigureCard.tsx
import type { IconName } from '@saldo/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Icon } from '../theme/Icon';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

export type FigureTone = 'ink' | 'positive' | 'muted';

/**
 * The figure card of redesign v2 (docs/redesign.md 2.2). `value` is the hero: pass an `AmountText` with
 * `size="figure"` so hidden mode keeps working. `compact` is the one-row «Spese fisse» card.
 */
export function FigureCard({
  icon,
  tone = 'ink',
  label,
  value,
  lines = [],
  compact = false,
  children,
}: {
  icon: IconName;
  tone?: FigureTone;
  label: string;
  value: ReactNode;
  lines?: readonly ReactNode[];
  compact?: boolean;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const color =
    tone === 'positive'
      ? theme.palette.positive
      : tone === 'muted'
        ? theme.palette.textMuted
        : theme.palette.text;
  const size = theme.layout.figureIconSmall;
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          // 12% of the tone, as on the web (`color-mix(… 12%, transparent)`): `1F` is 0x1F / 0xFF ≈ 12%.
          backgroundColor: `${color}1F`,
        }}
      >
        <Icon name={icon} size={15} color={color} />
      </View>
      <Text size="footnote" color="textMuted">
        {label}
      </Text>
    </View>
  );
  return (
    <View
      style={{
        gap: compact ? 4 : 6,
        paddingHorizontal: 14,
        paddingTop: compact ? 11 : 14,
        paddingBottom: compact ? 11 : 12,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.card,
        backgroundColor: theme.palette.card,
      }}
    >
      {compact ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>{head}</View>
          {value}
        </View>
      ) : (
        <>
          {head}
          {value}
        </>
      )}
      {lines.length === 0 ? null : (
        <View style={{ gap: 4, paddingTop: 2 }}>
          {lines.map((line, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static lines of one card
            <Text key={index} size="figureNote" color="textMuted">
              {line}
            </Text>
          ))}
        </View>
      )}
      {children}
    </View>
  );
}
```

Before you save, check that every palette colour is a 6-digit hex string (`#RRGGBB`) in `tokens.ts`. If one is
not (for example `rgba(…)`), the `1F` suffix is wrong: then add a `soft` colour per tone to the palette instead and
note it here.

- [x] **Step 2: Export it and typecheck**

Add the export to `apps/mobile/src/components/index.ts`. Run: `rtk proxy pnpm --filter mobile typecheck`.
Expected: only the known `app/profile.tsx` error.

> Note: the export line of `FigureCard` entered the Task 7 commit by mistake, so that one commit does not typecheck alone. Task 8 adds the file.

- [x] **Step 3: Commit**

```bash
git add apps/mobile/src/components/FigureCard.tsx apps/mobile/src/components/index.ts
git commit -m "feat(mobile): FigureCard for redesign v2"
```

---

### Task 9: Expo — the confirm becomes a bottom sheet

The props of `ConfirmDialog` do not change: the screens that use it get the sheet with no change.

**Files:**
- Modify: `apps/mobile/src/components/ConfirmDialog.tsx`

- [x] **Step 1: Replace the centred modal with the sheet layout**

Replace the body of `ConfirmDialog` (from `const theme = useTheme();` to the end of the function) with:

```tsx
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        {/* The dimmed overlay (docs/redesign.md §0.2). A tap on it is «cancel», as on the web. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
          onPress={busy ? undefined : onCancel}
          style={{ ...StyleSheet.absoluteFillObject, backgroundColor: theme.palette.dialogScrim }}
        />
        <View
          style={{
            gap: 10,
            paddingTop: 8,
            paddingHorizontal: theme.layout.screenPaddingX,
            paddingBottom: 28 + insets.bottom,
            borderTopLeftRadius: theme.radii.dialog,
            borderTopRightRadius: theme.radii.dialog,
            backgroundColor: theme.palette.surface,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: theme.layout.sheetHandleWidth,
              height: theme.layout.sheetHandleHeight,
              borderRadius: theme.radii.pill,
              backgroundColor: theme.palette.borderStrong,
              marginBottom: 8,
            }}
          />
          <Text size="headline" weight="semibold" tracking="tight" accessibilityRole="header">
            {title}
          </Text>
          {body === undefined ? null : (
            <Text size="footnote" color="textMuted">
              {body}
            </Text>
          )}
          {children}
          {/* In thumb reach: the confirm first, «cancel» last. The confirm is the ink button, never red. */}
          <View style={{ gap: 8, marginTop: 10 }}>
            <PrimaryButton
              testID={confirmTestID}
              label={confirmLabel}
              loading={busy}
              onPress={onConfirm}
            />
            {alternativeLabel === undefined ? null : (
              <SecondaryButton label={alternativeLabel} disabled={busy} onPress={onAlternative} />
            )}
            <SecondaryButton
              testID={cancelTestID}
              label={cancelLabel}
              disabled={busy}
              onPress={onCancel}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
```

Update the imports at the top to:

```tsx
import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';
import { PrimaryButton, SecondaryButton } from './Button';
```

Note: the plan's body lacked the closing `}` of the function (added), and `StyleSheet.absoluteFillObject` does not exist in this React Native version (used `StyleSheet.absoluteFill`).

Change the doc comment to: `/** Redesign v2 confirm sheet (docs/redesign.md 2.4): the question at the bottom, over a dimmed overlay. */`

Note: `animationType="slide"` also slides the overlay. This matches the existing `Sheet`. A separate fade for the
overlay with Reanimated is a polish item; use the `animate-expo` skill for it in phase 3 if a reviewer asks.

- [x] **Step 2: Run the mobile tests**

Run: `rtk proxy pnpm --filter mobile test`
Expected: all suites pass. If a test renders `ConfirmDialog` and looks for the old layout, update only the
selector it uses, not what it checks.

- [x] **Step 3: Commit**

```bash
git add apps/mobile/src/components/ConfirmDialog.tsx
git commit -m "feat(mobile): the confirm dialog becomes a bottom sheet"
```

---

### Task 10: Expo — the toast is an ink bar with a check icon

**Files:**
- Modify: `apps/mobile/src/components/Toast.tsx`

- [x] **Step 1: Change the toast's look**

In the `Animated.View` style of the toast, change:
- `backgroundColor: theme.palette.raised` → `backgroundColor: theme.palette.text`
- remove `borderWidth: 1` and `borderColor: theme.palette.border`
- `padding: 14` → `minHeight: theme.layout.toastHeight, paddingLeft: 16, paddingRight: 8`
- `gap: 12` → `gap: 14`

As the first child of that `Animated.View`, add:

```tsx
            <Icon name="check" size={16} color={theme.palette.bg} />
```

and import `Icon` from `'../theme/Icon'`. `Text` has no `bg` colour token (its tokens are `text`, `textMuted`,
`textFaint`, `accent`, `positive`, `onAccent`), so every `Text` inside the toast takes
`style={{ color: theme.palette.bg }}`. The action button gets a background of 14% of `bg`:
`` backgroundColor: `${theme.palette.bg}24` ``, with `borderRadius: theme.radii.iconBox` and
`paddingHorizontal: 10, paddingVertical: 6`.

- [x] **Step 2: Run the mobile tests**

Run: `rtk proxy pnpm --filter mobile test`
Expected: all suites pass.

- [x] **Step 3: Commit**

```bash
git add apps/mobile/src/components/Toast.tsx
git commit -m "feat(mobile): ink toast with a check icon"
```

---

### Task 11: Web preview page and visual check

**Files:**
- Create: `apps/web/app/dev/components/page.tsx`
- Create: `apps/web/app/dev/components/Preview.tsx`

- [x] **Step 1: Write the preview**

```tsx
// apps/web/app/dev/components/page.tsx
import { notFound } from 'next/navigation';
import { Preview } from './Preview';

/** A development-only page that shows the redesign v2 base pieces. It is never served in production. */
export default function ComponentsPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <Preview />;
}
```

```tsx
// apps/web/app/dev/components/Preview.tsx
'use client';

import { useState } from 'react';
import { Button } from '../../../src/ui/Button';
import { ConfirmDialog } from '../../../src/ui/ConfirmDialog';
import { FigureAmount, FigureCard } from '../../../src/ui/FigureCard';
import { PageTitleBar } from '../../../src/ui/PageTitleBar';
import { PeriodPill } from '../../../src/ui/PeriodPill';
import { SplitLayout } from '../../../src/ui/SplitLayout';
import { ToastProvider, useToast } from '../../../src/ui/ToastProvider';

/* Sample text only: this page is a development tool, not a screen, so its strings are not in i18n. */
function Content() {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <main style={{ maxWidth: 1040, margin: '0 auto', padding: '0 16px' }}>
      <PageTitleBar
        title="Statistiche"
        period={
          <PeriodPill
            label="27 ott – 26 nov"
            previousHref="?p=prev"
            nextHref={null}
            previousLabel="Periodo precedente"
            nextLabel="Periodo successivo"
          />
        }
        meta="giorno 24 di 31"
        trailing={<span>Salvato.</span>}
      />
      <SplitLayout
        kind="figures"
        first={
          <div style={{ display: 'grid', gap: 12 }}>
            <FigureCard
              icon="arrowDL"
              label="Uscite finora"
              value={<FigureAmount minor={156699} currency="EUR" locale="it" />}
              lines={['+190 € rispetto al solito a oggi', 'Soprattutto Shopping +149 €']}
            />
            <FigureCard
              icon="arrowUR"
              tone="positive"
              label="Entrate"
              value={<FigureAmount minor={231000} currency="EUR" locale="it" />}
              lines={['1 entrata esclusa dai totali']}
            />
            <FigureCard
              icon="lock"
              tone="muted"
              label="Spese fisse"
              compact
              value={<span>46%</span>}
            />
          </div>
        }
        second={
          <div style={{ display: 'grid', gap: 12 }}>
            <Button onClick={() => setOpen(true)}>Archivia</Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast.show({
                  message: '«Carta di credito» archiviato',
                  undo: { label: 'Annulla', onUndo: () => undefined },
                })
              }
            >
              Toast
            </Button>
            <div style={{ height: 1400 }} />
          </div>
        }
      />
      <ConfirmDialog
        open={open}
        title="Archiviare «Carta di credito»?"
        body="Resta nel patrimonio e nelle transazioni passate; lo ritrovi in «Conti archiviati» e puoi ripristinarlo."
        confirmLabel="Archivia"
        cancelLabel="Annulla"
        busy={false}
        onConfirm={() => setOpen(false)}
        onOpenChange={setOpen}
      />
    </main>
  );
}

export function Preview() {
  return (
    <ToastProvider>
      <Content />
    </ToastProvider>
  );
}
```

The icons are the existing `arrowDL` (out), `arrowUR` (in) and `lock`: the redesign keeps the icons
(`docs/redesign.md` §0.2). `Button` and its `variant` prop must match `apps/web/src/ui/Button.tsx`.

- [x] **Step 2: Take the screenshots**

Start the dev server (`rtk proxy pnpm --filter web dev`). Write a small Playwright script in the scratchpad (not
in the repository) that opens `http://localhost:3000/dev/components` at the widths 1280, 1024, 834 and 390, in
`colorScheme: 'light'` and `'dark'`. For each: take a full-page screenshot; click «Archivia» and take one; press
Escape, click «Toast» and take one. Look at every screenshot. Check:

- 1280 and 1024: two columns, the left one sticks while the right one scrolls; at 834 one column.
- The figure card: the cents and the symbol are small and grey; the compact card has its value on the right.
- The confirm window is in the middle at 1280; at 390 it is a sheet at the bottom with a handle, «Archivia» on top
  in ink, «Annulla» under it.
- The toast has a check icon and «Annulla»; it goes away after 5 seconds.
- Dark theme: nothing is unreadable.

Fix what is wrong. Stop the dev server.

The proxy (`proxy.ts`) does not cover `/dev`, so no session is needed. The root layout reads the session but
works without one.

> Note: the root layout queries the database (`authenticate`), so the page answers 500 with no database. Start the e2e database (`pnpm --filter web exec tsx e2e/dbServer.ts`) and run `next dev` with the variables of `e2e/env.ts` (`serverEnv`). Screenshots (2026-11-20) at 1280, 1024, 834 and 390 px, light and dark: two columns with a sticky left column at 1280 and 1024, one column at 834; the confirm is a centred window at 1280 and a bottom sheet with a handle at 390; the toast has the check icon and «Annulla». No console errors, nothing unreadable in dark.

- [x] **Step 3: Commit**

```bash
git add apps/web/app/dev
git commit -m "chore(web): development preview of the redesign v2 base components"
```

---

### Task 12: Gates and docs

**Files:**
- Modify: `docs/redesign.md`

- [ ] **Step 1: Run every gate and read the output**

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` lines and no «Some errors were emitted»; typecheck clean except the known mobile
`app/profile.tsx` error; no failed tests.

- [ ] **Step 2: Tick the tasks**

In `docs/redesign.md`, tick 2.2, 2.4 and 2.5. Tick 2.1 too, and add after its text: «(Web: `SplitLayout`,
`PageTitleBar`, `PeriodPill`. Expo: `TabHeader`, `PeriodPill`. The existing top bar already matches the mockup.)»

- [ ] **Step 3: Commit**

```bash
git add docs/redesign.md docs/superpowers/plans/2026-11-20-redesign-2a-base-components.md
git commit -m "docs: redesign v2 2A base components are done"
```
