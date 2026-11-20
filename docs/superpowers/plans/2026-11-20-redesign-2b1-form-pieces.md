# Redesign v2 — 2B-1 form pieces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the form pieces of redesign v2 (docs/redesign.md 2.6) on the web and on the phone: the form frame
(in place of the detail on the web, a sheet with «Annulla / Crea» on top on the phone), and the pieces inside it.

**Architecture:** The new pieces live in `apps/web/src/ui/form/` and `apps/mobile/src/components/form/`. The
current pages keep the old components until they move in phase 3, so nothing here changes a page that exists.
Each piece is controlled: its value comes in a prop and changes go out through a callback. No piece reads data or
writes it. New sizes go into `@saldo/ui` tokens first.

**Tech Stack:** Next 16 + CSS modules, React Native, `@saldo/ui` tokens.

**Branch:** `redesign/2-components`.

**Source of the values:** the `Confirmed` variant of `docs/design/redesign-v2/nuovo.html` (new account, new goal,
edit forms) and the period kind tiles of `profilo.html`, measured on 2026-11-20. The values are in the code below.

**Decisions made while writing this plan:**

- The amount field reuses what exists: `AmountField` (`size="hero"`) on the web and `AmountInput` on the phone.
  Their look already matches the mockup closely, and they hold the amount buffer rules (`sanitizeAmountInput`).
- The web form is a `<form>`: «Invio» in a text field submits, as the mockup's «Crea ↵» says. «Esc» cancels.
- Choices that pick one value (account, period kind, account type) are `role="radio"` buttons in a
  `role="radiogroup"`. Chips that toggle are buttons with `aria-pressed`, as in the mockup.
- No unit tests: these are components (AGENTS.md «Tests»). Task 12 checks them on the preview page.

---

## File structure

| Path | Responsibility |
| --- | --- |
| `packages/ui/src/tokens.ts` | Font and layout sizes of the form pieces. |
| `apps/web/src/ui/form/FormFrame.tsx` | Title, back, close, body, footer with hint, danger slot, «Annulla», submit. |
| `apps/web/src/ui/form/Field.tsx` | Label + control, and `TextInput`. |
| `apps/web/src/ui/form/ChipGroup.tsx` | Chips, one or many; colour chips with a dot. |
| `apps/web/src/ui/form/TypeChip.tsx` | The chosen type with «Cambia». |
| `apps/web/src/ui/form/DayStepper.tsx` | ‹ 30 ›. |
| `apps/web/src/ui/form/SwitchRow.tsx` | Title, hint and a switch, in a bordered row. |
| `apps/web/src/ui/form/AppearancePicker.tsx` | Colour dots, a separator, icon tiles. |
| `apps/web/src/ui/form/CategoryGrid.tsx` | Four columns of categories. |
| `apps/web/src/ui/form/ChoiceTiles.tsx` | Tiles with a radio dot or an icon: period kind, account type. |
| `apps/web/src/ui/form/AccountRadioList.tsx` | Accounts with a sub line and a radio. |
| `apps/web/src/ui/form/LiveSummary.tsx` | «Totale spendibile: … → …». |
| `apps/web/src/ui/form/form.module.css` | The styles of all of the above. |
| `apps/mobile/src/components/form/*.tsx` | The same pieces in React Native, plus `FormSheet`. |

---

### Task 1: Tokens

**Files:**
- Modify: `packages/ui/src/tokens.ts`

- [x] **Step 1: Add the font sizes**

In `fontSize`, after the keys that 2A added (`pageMeta: 14,`), add:

```ts
  /** Redesign v2 forms: the form title, a text control, a choice title and its note. */
  formTitle: 18,
  control: 14,
  choice: 13.5,
  choiceNote: 12,
```

- [x] **Step 2: Add the layout sizes**

In `layout`, at the end, add:

```ts
  /** Redesign v2 forms (docs/redesign.md 2.6). */
  controlHeight: 40,
  chipHeight: 32,
  typeChipHeight: 36,
  swatch: 26,
  iconPick: 32,
  categoryCell: 42,
  categoryIcon: 28,
  radioDot: 16,
  choiceDot: 14,
  formGap: 18,
  formSheetTop: 44,
  formSheetHeader: 52,
```

- [x] **Step 3: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/ui test && rtk proxy pnpm --filter @saldo/ui typecheck`
Expected: PASS, no errors.

```bash
git add packages/ui/src/tokens.ts
git commit -m "feat(ui): tokens for the redesign v2 form pieces"
```

---

### Task 2: Web — the styles of every form piece

One CSS module holds every piece: they share sizes and states, and a page imports them together.

**Files:**
- Create: `apps/web/src/ui/form/form.module.css`

- [x] **Step 1: Write the styles**

```css
/* apps/web/src/ui/form/form.module.css — redesign v2 form pieces (docs/redesign.md 2.6), `nuovo.html`. */

/* ── Frame ─────────────────────────────────────────────────────────────── */
.frame {
  display: flex;
  flex-direction: column;
  animation: frameIn 200ms var(--motion-easing);
}

@keyframes frameIn {
  from {
    opacity: 0;
    translate: 0 6px;
  }
}

.frameHead {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 4px;
}

.frameTitle {
  flex: 1;
  margin: 0;
  font-size: var(--font-size-form-title);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-tight);
}

.iconButton {
  display: grid;
  place-items: center;
  width: var(--layout-period-pill-button);
  height: var(--layout-period-pill-button);
  border-radius: var(--radius-icon-box);
  color: var(--color-text-muted);
  transition-property: background-color, color, scale;
  transition-duration: 150ms;
  transition-timing-function: var(--motion-easing);
}

.iconButton:active {
  scale: 0.96;
}

@media (hover: hover) and (pointer: fine) {
  .iconButton:hover {
    background: var(--color-raised);
    color: var(--color-text);
  }
}

.frameBody {
  display: flex;
  flex-direction: column;
  gap: var(--layout-form-gap);
  padding: 14px 0 6px;
}

.frameFoot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}

.hint {
  flex: 1;
  font-size: var(--font-size-figure-note);
  color: var(--color-text-muted);
}

.kbd {
  font-size: var(--font-size-caption);
  opacity: 0.55;
}

/* ── Field ─────────────────────────────────────────────────────────────── */
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.label {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: var(--font-size-figure-note);
  color: var(--color-text-muted);
}

.input {
  width: 100%;
  height: var(--layout-control-height);
  padding: 0 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-input);
  background: var(--color-canvas);
  font: inherit;
  font-size: var(--font-size-control);
  color: var(--color-text);
  outline: none;
  transition: border-color 150ms var(--motion-easing);
}

.input:focus {
  border-color: var(--color-border-strong);
  background: var(--color-card);
}

/* ── Chips ─────────────────────────────────────────────────────────────── */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: var(--layout-chip-height);
  padding: 0 11px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-footnote);
  white-space: nowrap;
  transition-property: border-color, background-color, scale;
  transition-duration: 150ms;
  transition-timing-function: var(--motion-easing);
}

.chip:active {
  scale: 0.96;
}

@media (hover: hover) and (pointer: fine) {
  .chip:hover {
    border-color: var(--color-border-strong);
  }
}

.chip[aria-pressed='true'] {
  background: var(--color-text);
  border-color: var(--color-text);
  color: var(--color-bg);
}

/* A chip with a colour (a category, an account): tinted, not inverted, when chosen. */
.chipColour[aria-pressed='true'] {
  background: color-mix(in srgb, var(--chip-colour) 12%, transparent);
  border-color: var(--chip-colour);
  color: var(--color-text);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-pill);
  background: var(--chip-colour);
}

/* ── Type chip ─────────────────────────────────────────────────────────── */
.typeChip {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: var(--layout-type-chip-height);
  padding: 0 10px 0 4px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  font-size: var(--font-size-choice);
  font-weight: var(--font-weight-medium);
}

.typeChip:disabled {
  cursor: default;
}

.typeChange {
  margin-left: 4px;
  font-size: var(--font-size-figure-note);
  font-weight: var(--font-weight-regular);
  color: var(--color-text-muted);
}

.tint {
  display: grid;
  place-items: center;
  width: var(--layout-figure-icon);
  height: var(--layout-figure-icon);
  border-radius: var(--radius-pill);
  color: var(--chip-colour);
  background: color-mix(in srgb, var(--chip-colour) 13%, transparent);
}

/* ── Day stepper ───────────────────────────────────────────────────────── */
.stepper {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: var(--layout-control-height);
  padding: 0 4px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-input);
}

.stepperValue {
  min-width: 28px;
  text-align: center;
  font-size: var(--font-size-control);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
}

/* ── Switch row ────────────────────────────────────────────────────────── */
.switchRow {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  text-align: left;
}

.switchText {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.switchTitle {
  font-size: var(--font-size-control);
  font-weight: var(--font-weight-medium);
}

.switchHint {
  font-size: var(--font-size-figure-note);
  color: var(--color-text-muted);
}

.toggle {
  position: relative;
  flex: none;
  width: var(--layout-toggle-width);
  height: var(--layout-toggle-height);
  border-radius: var(--radius-toggle);
  background: var(--color-bar-grey);
  transition: background-color 150ms var(--motion-easing);
}

.toggle::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: calc(var(--layout-toggle-height) - 4px);
  height: calc(var(--layout-toggle-height) - 4px);
  border-radius: var(--radius-pill);
  background: var(--color-card);
  box-shadow: 0 1px 2px var(--color-shadow);
  transition: translate 200ms var(--motion-easing);
}

.switchRow[aria-checked='true'] .toggle {
  background: var(--color-positive);
}

.switchRow[aria-checked='true'] .toggle::after {
  translate: calc(var(--layout-toggle-width) - var(--layout-toggle-height)) 0;
}

/* ── Appearance ────────────────────────────────────────────────────────── */
.swatches {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.swatch {
  width: var(--layout-swatch);
  height: var(--layout-swatch);
  border-radius: var(--radius-pill);
  background: var(--chip-colour);
  transition-property: box-shadow, scale;
  transition-duration: 150ms;
  transition-timing-function: var(--motion-easing);
}

.swatch:active {
  scale: 0.96;
}

.swatch[aria-checked='true'] {
  box-shadow:
    0 0 0 2px var(--color-card),
    0 0 0 4px var(--chip-colour);
}

.separator {
  width: 1px;
  height: 20px;
  margin: 0 6px;
  background: var(--color-border);
}

.iconPick {
  display: grid;
  place-items: center;
  width: var(--layout-icon-pick);
  height: var(--layout-icon-pick);
  border: 1px solid transparent;
  border-radius: var(--radius-chip-small);
  color: var(--color-text-muted);
}

.iconPick[aria-checked='true'] {
  border-color: var(--color-text);
  color: var(--color-text);
}

/* ── Category grid ─────────────────────────────────────────────────────── */
.categories {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.category {
  display: flex;
  align-items: center;
  gap: 8px;
  height: var(--layout-category-cell);
  padding: 0 10px 0 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-input);
  font-size: var(--font-size-footnote);
  white-space: nowrap;
  overflow: hidden;
  transition-property: border-color, background-color, scale;
  transition-duration: 150ms;
  transition-timing-function: var(--motion-easing);
}

.category:active {
  scale: 0.96;
}

.category[aria-checked='true'] {
  border-color: var(--chip-colour);
  background: color-mix(in srgb, var(--chip-colour) 9%, transparent);
  box-shadow: inset 0 0 0 1px var(--chip-colour);
}

.category:disabled {
  opacity: 0.4;
  cursor: default;
}

.categoryIcon {
  width: var(--layout-category-icon);
  height: var(--layout-category-icon);
}

.categoryName {
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ── Choice tiles ──────────────────────────────────────────────────────── */
.tiles {
  display: grid;
  grid-template-columns: repeat(var(--tile-columns), minmax(0, 1fr));
  gap: 10px;
}

.tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  text-align: left;
  transition-property: border-color, box-shadow, scale;
  transition-duration: 150ms;
  transition-timing-function: var(--motion-easing);
}

.tile:active {
  scale: 0.96;
}

.tile[aria-checked='true'] {
  border-color: var(--color-text);
  box-shadow: inset 0 0 0 1px var(--color-text);
}

.tileDot {
  width: var(--layout-choice-dot);
  height: var(--layout-choice-dot);
  margin-bottom: 4px;
  border: 1.5px solid var(--color-border-strong);
  border-radius: var(--radius-pill);
}

.tile[aria-checked='true'] .tileDot {
  border: 4px solid var(--color-text);
}

.tileIcon {
  margin-bottom: 6px;
}

.tileTitle {
  font-size: var(--font-size-choice);
  font-weight: var(--font-weight-semibold);
}

.tileNote {
  font-size: var(--font-size-choice-note);
  line-height: 1.35;
  color: var(--color-text-muted);
}

/* ── Account radio list ────────────────────────────────────────────────── */
.accounts {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.account {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px 8px 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  text-align: left;
  transition: border-color 150ms var(--motion-easing);
}

.account[aria-checked='true'] {
  border-color: var(--color-text);
  box-shadow: inset 0 0 0 1px var(--color-text);
}

.accountText {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.accountName {
  font-size: var(--font-size-choice);
  font-weight: var(--font-weight-medium);
}

.accountNote {
  font-size: var(--font-size-choice-note);
  color: var(--color-text-muted);
}

.radio {
  flex: none;
  width: var(--layout-radio-dot);
  height: var(--layout-radio-dot);
  border: 1.5px solid var(--color-border-strong);
  border-radius: var(--radius-pill);
}

.account[aria-checked='true'] .radio {
  border: 5px solid var(--color-text);
}

/* ── Live summary ──────────────────────────────────────────────────────── */
.live {
  padding: 12px 14px;
  border-radius: var(--radius-input);
  background: var(--color-raised);
  font-size: var(--font-size-choice);
  line-height: 1.5;
  color: var(--color-text-muted);
}

.live b {
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
}

/* The phone: categories in three columns, the tiles in one or two. */
@media (max-width: 759px) {
  .categories {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .tiles {
    grid-template-columns: repeat(min(var(--tile-columns), 2), minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .frame {
    animation: none;
  }
}
```

Before you save, open `apps/web/src/ui/cssTokens.test.ts` (or the test with that role) and make sure the file
follows its rules (no raw `px` font sizes, no raw colours, no `50%` radius). Also check that these custom
properties exist in `tokensCss()`: `--color-canvas`, `--color-bar-grey`, `--radius-toggle`,
`--layout-toggle-width`, `--layout-toggle-height`, `--radius-chip-small`. Use the real names if they differ.
Raw `px` sizes for padding and gaps are allowed in this codebase (the existing CSS modules use them).

- [x] **Step 2: Lint and commit**

Run: `rtk proxy pnpm lint && rtk proxy pnpm --filter web exec vitest run src/ui`
Expected: no `lint/…` lines; the `src/ui` tests pass.

```bash
git add apps/web/src/ui/form/form.module.css
git commit -m "feat(web): styles of the redesign v2 form pieces"
```

---

### Task 3: Web — `FormFrame`, `Field`, `TextInput`

**Files:**
- Create: `apps/web/src/ui/form/FormFrame.tsx`
- Create: `apps/web/src/ui/form/Field.tsx`

- [x] **Step 1: Write `FormFrame`**

```tsx
// apps/web/src/ui/form/FormFrame.tsx
'use client';

import { type FormEvent, type ReactNode, useEffect } from 'react';
import { Button } from '../Button';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface FormFrameStrings {
  close: string;
  back: string;
  cancel: string;
  /** «Esc per chiudere». */
  escHint: string;
}

/**
 * A redesign v2 form on the desktop: it opens in place of the detail or of the page (docs/redesign.md §0.2).
 * The title row has an optional back arrow (from the second step of a form, as «Nuovo conto» after the type)
 * and a close button. The foot has the Esc hint, an optional danger action on the left («Archivia conto»),
 * «Annulla» and the submit button. It is a `<form>`: Enter in a field submits, Esc cancels.
 */
export function FormFrame({
  title,
  submitLabel,
  onSubmit,
  onCancel,
  onBack,
  submitDisabled = false,
  busy = false,
  danger,
  strings,
  children,
}: {
  title: string;
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  onBack?: () => void;
  submitDisabled?: boolean;
  busy?: boolean;
  danger?: ReactNode;
  strings: FormFrameStrings;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A popup inside the form (a select, a dialog) handles its own Escape first.
      if (event.key === 'Escape' && !event.defaultPrevented) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!submitDisabled && !busy) onSubmit();
  };

  return (
    <form className={styles.frame} onSubmit={submit} noValidate>
      <div className={styles.frameHead}>
        {onBack === undefined ? null : (
          <button type="button" className={styles.iconButton} onClick={onBack} aria-label={strings.back}>
            <Icon name="chevL" size={16} />
          </button>
        )}
        <h2 className={styles.frameTitle}>{title}</h2>
        <button type="button" className={styles.iconButton} onClick={onCancel} aria-label={strings.close}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className={styles.frameBody}>{children}</div>
      <div className={styles.frameFoot}>
        {danger ?? <span className={styles.hint}>{strings.escHint}</span>}
        {danger === undefined ? null : <span className={styles.hint} />}
        <Button type="button" variant="secondary" onClick={onCancel}>
          {strings.cancel}
        </Button>
        <Button type="submit" busy={busy} disabled={submitDisabled}>
          {submitLabel} <span className={styles.kbd}>↵</span>
        </Button>
      </div>
    </form>
  );
}
```

Before you save, open `apps/web/src/ui/Button.tsx`. Make sure `Button` accepts `type`, `variant="secondary"`,
`busy` and `disabled`, and that its children can be a node. Make sure the icon `x` exists in
`packages/ui/src/icons.ts`. Adjust to the real API and names.

- [x] **Step 2: Write `Field` and `TextInput`**

```tsx
// apps/web/src/ui/form/Field.tsx
import { type InputHTMLAttributes, type ReactNode, useId } from 'react';
import styles from './form.module.css';

/**
 * A label over a control (mockup `.field`). `children` receives the id to put on the control, so the label
 * names it. `aside` sits after the label, muted («facoltativo, dai soldi liberi del conto»).
 */
export function Field({
  label,
  aside,
  children,
}: {
  label: string;
  aside?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {aside === undefined ? null : <span>{aside}</span>}
      </label>
      {children(id)}
    </div>
  );
}

/** The text control of the forms (mockup `.tin`). */
export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={styles.input} />;
}
```

- [x] **Step 3: Typecheck, lint, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Expected: no errors, no `lint/…` lines.

```bash
git add apps/web/src/ui/form/FormFrame.tsx apps/web/src/ui/form/Field.tsx
git commit -m "feat(web): FormFrame and Field for redesign v2 forms"
```

---

### Task 4: Web — chips, type chip, day stepper, switch row

**Files:**
- Create: `apps/web/src/ui/form/ChipGroup.tsx`
- Create: `apps/web/src/ui/form/TypeChip.tsx`
- Create: `apps/web/src/ui/form/DayStepper.tsx`
- Create: `apps/web/src/ui/form/SwitchRow.tsx`

- [x] **Step 1: Write the four components**

```tsx
// apps/web/src/ui/form/ChipGroup.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface ChipOption<V extends string> {
  value: V;
  label: string;
  icon?: IconName;
  /** A colour token value (`var(--color-segments-0)`) or a hex from the user's data: tinted when chosen. */
  colour?: string;
}

/**
 * Chips (mockup `.chip`): «Addebitata su», «Entro», the goal presets. `selected` holds the chosen values;
 * `multiple` lets more than one be chosen. A chosen chip is inverted ink, or tinted when it has a colour.
 */
export function ChipGroup<V extends string>({
  label,
  options,
  selected,
  onToggle,
}: {
  /** The group's accessible name: the text of the field label above it. */
  label: string;
  options: readonly ChipOption<V>[];
  selected: readonly V[];
  onToggle: (value: V) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of toggle buttons, not a fieldset of inputs.
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`${styles.chip} ${option.colour === undefined ? '' : styles.chipColour}`}
          style={
            option.colour === undefined
              ? undefined
              : ({ '--chip-colour': option.colour } as CSSProperties)
          }
          aria-pressed={selected.includes(option.value)}
          onClick={() => onToggle(option.value)}
        >
          {option.colour === undefined ? null : <span className={styles.dot} />}
          {option.icon === undefined ? null : <Icon name={option.icon} size={14} />}
          {option.label}
        </button>
      ))}
    </div>
  );
}
```

```tsx
// apps/web/src/ui/form/TypeChip.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

/**
 * The chosen account type at the top of the form (mockup `.tychip`). With `changeLabel` it is a button that
 * goes back to the type step («Cambia»). Without it (an edit form: the type cannot change) it only shows it.
 */
export function TypeChip({
  icon,
  colour,
  label,
  changeLabel,
  onChange,
}: {
  icon: IconName;
  colour: string;
  label: string;
  changeLabel?: string;
  onChange?: () => void;
}) {
  const editable = changeLabel !== undefined && onChange !== undefined;
  return (
    <button
      type="button"
      className={styles.typeChip}
      style={{ '--chip-colour': colour } as CSSProperties}
      onClick={onChange}
      disabled={!editable}
    >
      <span className={styles.tint} aria-hidden="true">
        <Icon name={icon} size={14} />
      </span>
      {label}
      {editable ? <span className={styles.typeChange}>{changeLabel}</span> : null}
    </button>
  );
}
```

```tsx
// apps/web/src/ui/form/DayStepper.tsx
import { Icon } from '../Icon';
import styles from './form.module.css';

/**
 * ‹ 30 › (mockup `.step2`): a day of the month for the card's close and charge days. It wraps from `max` to
 * `min` and back, as a day of the month does.
 */
export function DayStepper({
  value,
  onChange,
  min = 1,
  max = 31,
  decreaseLabel,
  increaseLabel,
  labelledBy,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  decreaseLabel: string;
  increaseLabel: string;
  /** The id of the field label, so the value is announced with it. */
  labelledBy?: string;
}) {
  const step = (by: number) => {
    const next = value + by;
    onChange(next < min ? max : next > max ? min : next);
  };
  return (
    <div className={styles.stepper} role="group" aria-labelledby={labelledBy}>
      <button type="button" className={styles.iconButton} onClick={() => step(-1)} aria-label={decreaseLabel}>
        <Icon name="chevL" size={14} />
      </button>
      <output className={styles.stepperValue} aria-live="polite">
        {value}
      </output>
      <button type="button" className={styles.iconButton} onClick={() => step(1)} aria-label={increaseLabel}>
        <Icon name="chevR" size={14} />
      </button>
    </div>
  );
}
```

```tsx
// apps/web/src/ui/form/SwitchRow.tsx
import styles from './form.module.css';

/** A bordered row with a title, a hint and a switch (mockup `.tglrow`): «Includi nel totale spendibile». */
export function SwitchRow({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={styles.switchRow}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.switchText}>
        <span className={styles.switchTitle}>{title}</span>
        {hint === undefined ? null : <span className={styles.switchHint}>{hint}</span>}
      </span>
      <span className={styles.toggle} aria-hidden="true" />
    </button>
  );
}
```

- [x] **Step 2: Typecheck, lint, commit**

> Note: Biome flagged `role="group"` on the `DayStepper` wrapper (`useSemanticElements`). Added a `biome-ignore` with a
> reason, as for `ChipGroup`.

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Expected: no errors. If Biome flags a rule the code above breaks, fix the code (not the rule) unless the rule
does not apply, as the `biome-ignore` with its reason above.

```bash
git add apps/web/src/ui/form/ChipGroup.tsx apps/web/src/ui/form/TypeChip.tsx apps/web/src/ui/form/DayStepper.tsx apps/web/src/ui/form/SwitchRow.tsx
git commit -m "feat(web): chips, type chip, day stepper and switch row for redesign v2 forms"
```

---

### Task 5: Web — appearance picker, category grid, choice tiles, account list, live summary

**Files:**
- Create: `apps/web/src/ui/form/AppearancePicker.tsx`
- Create: `apps/web/src/ui/form/CategoryGrid.tsx`
- Create: `apps/web/src/ui/form/ChoiceTiles.tsx`
- Create: `apps/web/src/ui/form/AccountRadioList.tsx`
- Create: `apps/web/src/ui/form/LiveSummary.tsx`

- [x] **Step 1: Write the five components**

```tsx
// apps/web/src/ui/form/AppearancePicker.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

/**
 * «Colore e icona» (mockup `.swrow`): the colour dots, a thin separator, then the icon tiles. Two radio
 * groups on one line. `colours` are CSS colour values (the palette segments).
 */
export function AppearancePicker<C extends string, I extends IconName>({
  colours,
  colour,
  onColour,
  icons,
  icon,
  onIcon,
  colourLabel,
  iconLabel,
  nameOf,
}: {
  colours: readonly { value: C; css: string }[];
  colour: C;
  onColour: (value: C) => void;
  icons: readonly I[];
  icon: I;
  onIcon: (value: I) => void;
  colourLabel: string;
  iconLabel: string;
  /** The accessible name of a colour or an icon. */
  nameOf: (value: C | I) => string;
}) {
  return (
    <div className={styles.swatches}>
      <div className={styles.swatches} role="radiogroup" aria-label={colourLabel}>
        {colours.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === colour}
            aria-label={nameOf(option.value)}
            className={styles.swatch}
            style={{ '--chip-colour': option.css } as CSSProperties}
            onClick={() => onColour(option.value)}
          />
        ))}
      </div>
      <span className={styles.separator} aria-hidden="true" />
      <div className={styles.swatches} role="radiogroup" aria-label={iconLabel}>
        {icons.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={name === icon}
            aria-label={nameOf(name)}
            className={styles.iconPick}
            onClick={() => onIcon(name)}
          >
            <Icon name={name} size={16} />
          </button>
        ))}
      </div>
    </div>
  );
}
```

```tsx
// apps/web/src/ui/form/CategoryGrid.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface CategoryOption {
  id: string;
  name: string;
  icon: IconName;
  colour: string;
  /** «disabled when it has a budget» (docs/redesign.md 3.5): shown, not offered. */
  disabled?: boolean;
}

/** Categories in four columns, three on the phone (mockup `.cats`). One is chosen. */
export function CategoryGrid({
  label,
  categories,
  selected,
  onSelect,
}: {
  label: string;
  categories: readonly CategoryOption[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className={styles.categories} role="radiogroup" aria-label={label}>
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          role="radio"
          aria-checked={category.id === selected}
          disabled={category.disabled === true}
          className={styles.category}
          style={{ '--chip-colour': category.colour } as CSSProperties}
          onClick={() => onSelect(category.id)}
        >
          <span className={`${styles.tint} ${styles.categoryIcon}`} aria-hidden="true">
            <Icon name={category.icon} size={14} />
          </span>
          <span className={styles.categoryName}>{category.name}</span>
        </button>
      ))}
    </div>
  );
}
```

```tsx
// apps/web/src/ui/form/ChoiceTiles.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface ChoiceTile<V extends string> {
  value: V;
  title: string;
  note: string;
  /** With an icon (the account types), the tile shows it instead of the radio dot. */
  icon?: IconName;
  colour?: string;
}

/**
 * Tiles that pick one value (mockup `.kind` and `.ptile`): the period kind in Preferenze, the account type
 * as the first step of «Nuovo conto». `columns` is 3 or 4 on the desktop; the phone uses at most 2.
 */
export function ChoiceTiles<V extends string>({
  label,
  tiles,
  selected,
  onSelect,
  columns = 3,
}: {
  label: string;
  tiles: readonly ChoiceTile<V>[];
  selected: V | null;
  onSelect: (value: V) => void;
  columns?: 3 | 4;
}) {
  return (
    <div
      className={styles.tiles}
      role="radiogroup"
      aria-label={label}
      style={{ '--tile-columns': columns } as CSSProperties}
    >
      {tiles.map((tile) => (
        <button
          key={tile.value}
          type="button"
          role="radio"
          aria-checked={tile.value === selected}
          className={styles.tile}
          onClick={() => onSelect(tile.value)}
        >
          {tile.icon === undefined ? (
            <span className={styles.tileDot} aria-hidden="true" />
          ) : (
            <span
              className={`${styles.tint} ${styles.tileIcon}`}
              style={{ '--chip-colour': tile.colour ?? 'var(--color-text)' } as CSSProperties}
              aria-hidden="true"
            >
              <Icon name={tile.icon} size={14} />
            </span>
          )}
          <span className={styles.tileTitle}>{tile.title}</span>
          <span className={styles.tileNote}>{tile.note}</span>
        </button>
      ))}
    </div>
  );
}
```

```tsx
// apps/web/src/ui/form/AccountRadioList.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface AccountChoice {
  id: string;
  name: string;
  /** «2570 € liberi», the balance: the caller formats it. */
  note: string;
  icon: IconName;
  colour: string;
}

/** «In quale conto» (mockup `.accpick`): one account, with its icon, name, a note and a radio. */
export function AccountRadioList({
  label,
  accounts,
  selected,
  onSelect,
}: {
  label: string;
  accounts: readonly AccountChoice[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className={styles.accounts} role="radiogroup" aria-label={label}>
      {accounts.map((account) => (
        <button
          key={account.id}
          type="button"
          role="radio"
          aria-checked={account.id === selected}
          className={styles.account}
          onClick={() => onSelect(account.id)}
        >
          <span
            className={styles.tint}
            style={{ '--chip-colour': account.colour } as CSSProperties}
            aria-hidden="true"
          >
            <Icon name={account.icon} size={14} />
          </span>
          <span className={styles.accountText}>
            <span className={styles.accountName}>{account.name}</span>
            <span className={styles.accountNote}>{account.note}</span>
          </span>
          <span className={styles.radio} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
```

```tsx
// apps/web/src/ui/form/LiveSummary.tsx
import type { ReactNode } from 'react';
import styles from './form.module.css';

/**
 * The live box at the bottom of a form (mockup `.live`): «Totale spendibile: <b>1863,46 €</b> →
 * <b>2363,46 €</b>», or the monthly amount of a goal. The caller builds the text; `<b>` marks the figures.
 * It is a polite live region: the new figure is read when it changes.
 */
export function LiveSummary({ children }: { children: ReactNode }) {
  return (
    <output className={styles.live} aria-live="polite">
      {children}
    </output>
  );
}
```

- [x] **Step 2: Typecheck, lint, commit**

> Note: Biome flagged `role="radio"` on buttons (`useSemanticElements`). Added a `biome-ignore` with a reason before each
> `<button>`.

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Expected: no errors, no `lint/…` lines.

```bash
git add apps/web/src/ui/form
git commit -m "feat(web): appearance picker, category grid, choice tiles, account list and live summary"
```

---

### Task 6: Expo — `FormSheet`

**Files:**
- Create: `apps/mobile/src/components/form/FormSheet.tsx`

- [x] **Step 1: Load the `animate-expo` skill**

Read the skill before you write the sheet. Keep the motion the codebase already uses for sheets (`Sheet.tsx`
uses `Modal` with `animationType="slide"`); this sheet follows the same pattern.

- [x] **Step 2: Write the sheet**

```tsx
// apps/mobile/src/components/form/FormSheet.tsx
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * A redesign v2 form on the phone (docs/redesign.md §0.2 and 2.6): a sheet almost the screen's height, with
 * «Annulla», the title and the submit («Crea», «Salva») on top, and the fields in a scroll under them.
 */
export function FormSheet({
  visible,
  title,
  cancelLabel,
  submitLabel,
  onCancel,
  onSubmit,
  submitDisabled = false,
  children,
}: {
  visible: boolean;
  title: string;
  cancelLabel: string;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: () => void;
  submitDisabled?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: theme.palette.dialogScrim }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{
            flex: 1,
            marginTop: insets.top + theme.layout.formSheetTop - 44,
            borderTopLeftRadius: theme.radii.dialog,
            borderTopRightRadius: theme.radii.dialog,
            backgroundColor: theme.palette.card,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              height: theme.layout.formSheetHeader,
              paddingHorizontal: 8,
              borderBottomWidth: 1,
              borderBottomColor: theme.palette.border,
            }}
          >
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              hitSlop={8}
              style={{ minWidth: 72, paddingHorizontal: 8, justifyContent: 'center' }}
            >
              <Text color="textMuted">{cancelLabel}</Text>
            </Pressable>
            <Text
              weight="semibold"
              accessibilityRole="header"
              numberOfLines={1}
              style={{ flex: 1, textAlign: 'center' }}
            >
              {title}
            </Text>
            <Pressable
              onPress={onSubmit}
              disabled={submitDisabled}
              accessibilityRole="button"
              accessibilityState={{ disabled: submitDisabled }}
              hitSlop={8}
              style={{ minWidth: 72, paddingHorizontal: 8, alignItems: 'flex-end' }}
            >
              <Text weight="semibold" color={submitDisabled ? 'textFaint' : 'text'}>
                {submitLabel}
              </Text>
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              gap: theme.layout.formGap - 2,
              padding: theme.layout.screenPaddingX,
              paddingBottom: 40 + insets.bottom,
            }}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
```

The `- 44` keeps the mockup's 44 px gap from the top of the phone frame, which already includes a 44 px status
bar: on a device the gap is the safe-area top plus `formSheetTop - 44`. Keep the comment short in the code.

- [x] **Step 3: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: only the known `app/profile.tsx` error.

```bash
git add apps/mobile/src/components/form/FormSheet.tsx
git commit -m "feat(mobile): FormSheet for redesign v2 forms"
```

---

### Task 7: Expo — `FormField`, `ChipGroup`, `TypeChip`, `DayStepper`, `SwitchRow`

**Files:**
- Create: `apps/mobile/src/components/form/FormField.tsx`
- Create: `apps/mobile/src/components/form/ChipGroup.tsx`
- Create: `apps/mobile/src/components/form/TypeChip.tsx`
- Create: `apps/mobile/src/components/form/DayStepper.tsx`
- Create: `apps/mobile/src/components/form/SwitchRow.tsx`

- [x] **Step 1: Write the five components**

```tsx
// apps/mobile/src/components/form/FormField.tsx
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../../theme/Text';

/** A label over a control (mockup `.field`). The control is the existing `TextField` or `AmountInput`. */
export function FormField({ label, aside, children }: { label: string; aside?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text size="figureNote" color="textMuted">
        {label}
        {aside === undefined ? null : `  ${aside}`}
      </Text>
      {children}
    </View>
  );
}
```

```tsx
// apps/mobile/src/components/form/ChipGroup.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface ChipOption<V extends string> {
  value: V;
  label: string;
  icon?: IconName;
  /** A hex colour: tinted when chosen. */
  colour?: string;
}

/** Chips (mockup `.chip`). A chosen chip is inverted ink, or tinted when it has a colour. */
export function ChipGroup<V extends string>({
  options,
  selected,
  onToggle,
}: {
  options: readonly ChipOption<V>[];
  selected: readonly V[];
  onToggle: (value: V) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((option) => {
        const on = selected.includes(option.value);
        const tinted = on && option.colour !== undefined;
        const background = !on ? 'transparent' : tinted ? `${option.colour}1F` : theme.palette.text;
        const border = !on ? theme.palette.border : tinted ? (option.colour ?? theme.palette.text) : theme.palette.text;
        const ink = on && !tinted ? theme.palette.bg : theme.palette.text;
        return (
          <Pressable
            key={option.value}
            onPress={() => onToggle(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              height: theme.layout.chipHeight,
              paddingHorizontal: 11,
              borderRadius: theme.radii.pill,
              borderWidth: 1,
              borderColor: border,
              backgroundColor: background,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            {option.colour === undefined ? null : (
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: option.colour }} />
            )}
            {option.icon === undefined ? null : <Icon name={option.icon} size={14} color={ink} />}
            <Text size="footnote" style={{ color: ink }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
```

```tsx
// apps/mobile/src/components/form/TypeChip.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** The chosen account type with «Cambia» (mockup `.tychip`). Without `onChange` it only shows the type. */
export function TypeChip({
  icon,
  colour,
  label,
  changeLabel,
  onChange,
}: {
  icon: IconName;
  colour: string;
  label: string;
  changeLabel?: string;
  onChange?: () => void;
}) {
  const theme = useTheme();
  const editable = changeLabel !== undefined && onChange !== undefined;
  return (
    <Pressable
      onPress={onChange}
      disabled={!editable}
      accessibilityRole={editable ? 'button' : undefined}
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: theme.layout.typeChipHeight,
        paddingLeft: 4,
        paddingRight: 10,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.pill,
      }}
    >
      <View
        style={{
          width: theme.layout.figureIcon,
          height: theme.layout.figureIcon,
          borderRadius: theme.layout.figureIcon / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: `${colour}21`,
        }}
      >
        <Icon name={icon} size={14} color={colour} />
      </View>
      <Text size="choice" weight="medium">
        {label}
      </Text>
      {editable ? (
        <Text size="figureNote" color="textMuted">
          {changeLabel}
        </Text>
      ) : null}
    </Pressable>
  );
}
```

```tsx
// apps/mobile/src/components/form/DayStepper.tsx
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** ‹ 30 › for a day of the month (mockup `.step2`). It wraps from `max` to `min` and back. */
export function DayStepper({
  value,
  onChange,
  min = 1,
  max = 31,
  decreaseLabel,
  increaseLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const theme = useTheme();
  const step = (by: number) => {
    const next = value + by;
    onChange(next < min ? max : next > max ? min : next);
  };
  const button = (by: number, icon: 'chevL' | 'chevR', label: string) => (
    <Pressable
      onPress={() => step(by)}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={icon} size={14} color={theme.palette.textMuted} />
    </Pressable>
  );
  return (
    <View
      accessibilityRole="adjustable"
      accessibilityValue={{ now: value, min, max }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: theme.layout.controlHeight,
        paddingHorizontal: 4,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.input,
      }}
    >
      {button(-1, 'chevL', decreaseLabel)}
      <Text size="control" weight="semibold" tabular style={{ minWidth: 28, textAlign: 'center' }}>
        {String(value)}
      </Text>
      {button(1, 'chevR', increaseLabel)}
    </View>
  );
}
```

```tsx
// apps/mobile/src/components/form/SwitchRow.tsx
import { View } from 'react-native';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { Toggle } from '../Toggle';

/** A bordered row with a title, a hint and the existing `Toggle` (mockup `.tglrow`). */
export function SwitchRow({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: theme.palette.border,
        borderRadius: theme.radii.button,
      }}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <Text size="control" weight="medium">
          {title}
        </Text>
        {hint === undefined ? null : (
          <Text size="figureNote" color="textMuted">
            {hint}
          </Text>
        )}
      </View>
      <Toggle value={checked} onChange={onChange} accessibilityLabel={title} />
    </View>
  );
}
```

Check `accessibilityRole="adjustable"` with
`accessibilityValue` is accepted by the installed React Native types; if not, drop the role and keep the labels
on the two buttons.

- [x] **Step 2: Typecheck and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: only the known `app/profile.tsx` error.

```bash
git add apps/mobile/src/components/form
git commit -m "feat(mobile): field, chips, type chip, day stepper and switch row for redesign v2 forms"
```

---

### Task 8: Expo — `AppearancePicker`, `CategoryGrid`, `ChoiceTiles`, `AccountRadioList`, `LiveSummary`

**Files:**
- Create: `apps/mobile/src/components/form/AppearancePicker.tsx`
- Create: `apps/mobile/src/components/form/CategoryGrid.tsx`
- Create: `apps/mobile/src/components/form/ChoiceTiles.tsx`
- Create: `apps/mobile/src/components/form/AccountRadioList.tsx`
- Create: `apps/mobile/src/components/form/LiveSummary.tsx`
- Create: `apps/mobile/src/components/form/index.ts`

- [x] **Step 1: Write the five components**

```tsx
// apps/mobile/src/components/form/AppearancePicker.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { useTheme } from '../../theme/ThemeProvider';

/** «Colore e icona» (mockup `.swrow`): colour dots, then the icon tiles. They wrap on a narrow screen. */
export function AppearancePicker<C extends string, I extends IconName>({
  colours,
  colour,
  onColour,
  icons,
  icon,
  onIcon,
  nameOf,
}: {
  colours: readonly { value: C; hex: string }[];
  colour: C;
  onColour: (value: C) => void;
  icons: readonly I[];
  icon: I;
  onIcon: (value: I) => void;
  nameOf: (value: C | I) => string;
}) {
  const theme = useTheme();
  const size = theme.layout.swatch;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      {colours.map((option) => {
        const on = option.value === colour;
        return (
          <Pressable
            key={option.value}
            onPress={() => onColour(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={nameOf(option.value)}
            style={{
              width: size + 8,
              height: size + 8,
              borderRadius: (size + 8) / 2,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 2,
              borderColor: on ? option.hex : 'transparent',
            }}
          >
            <View style={{ width: size - 2, height: size - 2, borderRadius: size / 2, backgroundColor: option.hex }} />
          </Pressable>
        );
      })}
      <View style={{ width: 1, height: 20, marginHorizontal: 6, backgroundColor: theme.palette.border }} />
      {icons.map((name) => {
        const on = name === icon;
        return (
          <Pressable
            key={name}
            onPress={() => onIcon(name)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={nameOf(name)}
            style={{
              width: theme.layout.iconPick,
              height: theme.layout.iconPick,
              borderRadius: theme.radii.chipSmall,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: on ? theme.palette.text : 'transparent',
            }}
          >
            <Icon name={name} size={16} color={on ? theme.palette.text : theme.palette.textMuted} />
          </Pressable>
        );
      })}
    </View>
  );
}
```

```tsx
// apps/mobile/src/components/form/CategoryGrid.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface CategoryOption {
  id: string;
  name: string;
  icon: IconName;
  /** A hex colour. */
  colour: string;
  disabled?: boolean;
}

/** Categories in three columns (mockup `.cats` on the phone). One is chosen. */
export function CategoryGrid({
  categories,
  selected,
  onSelect,
}: {
  categories: readonly CategoryOption[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {categories.map((category) => {
        const on = category.id === selected;
        return (
          <Pressable
            key={category.id}
            onPress={() => onSelect(category.id)}
            disabled={category.disabled === true}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: category.disabled === true }}
            style={({ pressed }) => ({
              // Three columns with two 6 px gaps between them.
              width: '32%',
              flexGrow: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              height: theme.layout.categoryCell,
              paddingLeft: 6,
              paddingRight: 10,
              borderRadius: theme.radii.input,
              borderWidth: on ? 2 : 1,
              borderColor: on ? category.colour : theme.palette.border,
              backgroundColor: on ? `${category.colour}17` : 'transparent',
              opacity: category.disabled === true ? 0.4 : 1,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            <View
              style={{
                width: theme.layout.categoryIcon,
                height: theme.layout.categoryIcon,
                borderRadius: theme.layout.categoryIcon / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: `${category.colour}21`,
              }}
            >
              <Icon name={category.icon} size={14} color={category.colour} />
            </View>
            <Text size="footnote" numberOfLines={1} style={{ flexShrink: 1 }}>
              {category.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
```

```tsx
// apps/mobile/src/components/form/ChoiceTiles.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface ChoiceTile<V extends string> {
  value: V;
  title: string;
  note: string;
  icon?: IconName;
  /** A hex colour for the icon. */
  colour?: string;
}

/** Tiles that pick one value, two in a row (mockup `.kind` and `.ptile` on the phone). */
export function ChoiceTiles<V extends string>({
  tiles,
  selected,
  onSelect,
}: {
  tiles: readonly ChoiceTile<V>[];
  selected: V | null;
  onSelect: (value: V) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {tiles.map((tile) => {
        const on = tile.value === selected;
        const tint = tile.colour ?? theme.palette.text;
        return (
          <Pressable
            key={tile.value}
            onPress={() => onSelect(tile.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={({ pressed }) => ({
              width: '48%',
              flexGrow: 1,
              gap: 4,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: theme.radii.button,
              borderWidth: on ? 2 : 1,
              borderColor: on ? theme.palette.text : theme.palette.border,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            {tile.icon === undefined ? (
              <View
                style={{
                  width: theme.layout.choiceDot,
                  height: theme.layout.choiceDot,
                  marginBottom: 4,
                  borderRadius: theme.layout.choiceDot / 2,
                  borderWidth: on ? 4 : 1.5,
                  borderColor: on ? theme.palette.text : theme.palette.borderStrong,
                }}
              />
            ) : (
              <View
                style={{
                  width: theme.layout.figureIcon,
                  height: theme.layout.figureIcon,
                  marginBottom: 6,
                  borderRadius: theme.layout.figureIcon / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: `${tint}21`,
                }}
              >
                <Icon name={tile.icon} size={14} color={tint} />
              </View>
            )}
            <Text size="choice" weight="semibold">
              {tile.title}
            </Text>
            <Text size="choiceNote" color="textMuted">
              {tile.note}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
```

```tsx
// apps/mobile/src/components/form/AccountRadioList.tsx
import type { IconName } from '@saldo/ui';
import { Pressable, View } from 'react-native';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

export interface AccountChoice {
  id: string;
  name: string;
  note: string;
  icon: IconName;
  /** A hex colour. */
  colour: string;
}

/** «In quale conto» (mockup `.accpick`): one account, with its icon, name, a note and a radio. */
export function AccountRadioList({
  accounts,
  selected,
  onSelect,
}: {
  accounts: readonly AccountChoice[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const theme = useTheme();
  const dot = theme.layout.radioDot;
  return (
    <View style={{ gap: 6 }}>
      {accounts.map((account) => {
        const on = account.id === selected;
        return (
          <Pressable
            key={account.id}
            onPress={() => onSelect(account.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 8,
              paddingLeft: 8,
              paddingRight: 12,
              borderRadius: theme.radii.button,
              borderWidth: on ? 2 : 1,
              borderColor: on ? theme.palette.text : theme.palette.border,
            }}
          >
            <View
              style={{
                width: theme.layout.figureIcon,
                height: theme.layout.figureIcon,
                borderRadius: theme.layout.figureIcon / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: `${account.colour}21`,
              }}
            >
              <Icon name={account.icon} size={14} color={account.colour} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text size="choice" weight="medium" numberOfLines={1}>
                {account.name}
              </Text>
              <Text size="choiceNote" color="textMuted" numberOfLines={1}>
                {account.note}
              </Text>
            </View>
            <View
              style={{
                width: dot,
                height: dot,
                borderRadius: dot / 2,
                borderWidth: on ? 5 : 1.5,
                borderColor: on ? theme.palette.text : theme.palette.borderStrong,
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
```

```tsx
// apps/mobile/src/components/form/LiveSummary.tsx
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * The live box at the bottom of a form (mockup `.live`). The caller passes the text; nested
 * `<Text weight="semibold" color="text">` marks the figures.
 */
export function LiveSummary({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: theme.radii.input,
        backgroundColor: theme.palette.raised,
      }}
    >
      <Text size="choice" color="textMuted">
        {children}
      </Text>
    </View>
  );
}
```

```ts
// apps/mobile/src/components/form/index.ts
export { AccountRadioList, type AccountChoice } from './AccountRadioList';
export { AppearancePicker } from './AppearancePicker';
export { CategoryGrid, type CategoryOption } from './CategoryGrid';
export { ChipGroup, type ChipOption } from './ChipGroup';
export { ChoiceTiles, type ChoiceTile } from './ChoiceTiles';
export { DayStepper } from './DayStepper';
export { FormField } from './FormField';
export { FormSheet } from './FormSheet';
export { LiveSummary } from './LiveSummary';
export { SwitchRow } from './SwitchRow';
export { TypeChip } from './TypeChip';
```

The hex suffixes are alpha: `17` ≈ 9 %, `1F` ≈ 12 %, `21` ≈ 13 %, as the mockup's `color-mix` percentages. They
work because every colour passed in is a 6-digit hex (the category and account colours, and the palette).

- [x] **Step 2: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter mobile typecheck && rtk proxy pnpm --filter mobile test`
Expected: only the known `app/profile.tsx` error; all suites pass.

```bash
git add apps/mobile/src/components/form
git commit -m "feat(mobile): appearance picker, category grid, choice tiles, account list and live summary"
```

---

### Task 9: Web — preview of the form pieces

**Files:**
- Create: `apps/web/app/dev/components/FormPreview.tsx`
- Modify: `apps/web/app/dev/components/Preview.tsx`

- [x] **Step 1: Write the form preview**

```tsx
// apps/web/app/dev/components/FormPreview.tsx
'use client';

import { useState } from 'react';
import { AccountRadioList } from '../../../src/ui/form/AccountRadioList';
import { AppearancePicker } from '../../../src/ui/form/AppearancePicker';
import { CategoryGrid } from '../../../src/ui/form/CategoryGrid';
import { ChipGroup } from '../../../src/ui/form/ChipGroup';
import { ChoiceTiles } from '../../../src/ui/form/ChoiceTiles';
import { DayStepper } from '../../../src/ui/form/DayStepper';
import { Field, TextInput } from '../../../src/ui/form/Field';
import { FormFrame } from '../../../src/ui/form/FormFrame';
import { LiveSummary } from '../../../src/ui/form/LiveSummary';
import { SwitchRow } from '../../../src/ui/form/SwitchRow';
import { TypeChip } from '../../../src/ui/form/TypeChip';

/* Sample text only: a development tool, not a screen, so its strings are not in i18n. */
const SEG = (index: number) => `var(--color-segments-${index})`;

export function FormPreview() {
  const [close, setClose] = useState(30);
  const [charge, setCharge] = useState(15);
  const [paidFrom, setPaidFrom] = useState<'main' | 'cash'>('main');
  const [spendable, setSpendable] = useState(true);
  const [colour, setColour] = useState<'c0' | 'c1' | 'c2' | 'c3'>('c1');
  const [icon, setIcon] = useState<'landmark' | 'card' | 'wallet'>('card');
  const [category, setCategory] = useState<string | null>('spesa');
  const [kind, setKind] = useState<'month' | 'cycle' | 'week'>('cycle');
  const [account, setAccount] = useState<string | null>('deposit');
  return (
    <FormFrame
      title="Nuovo conto"
      submitLabel="Crea"
      onSubmit={() => undefined}
      onCancel={() => undefined}
      onBack={() => undefined}
      strings={{ close: 'Chiudi', back: 'Indietro', cancel: 'Annulla', escHint: 'Esc per chiudere' }}
    >
      <TypeChip icon="card" colour={SEG(1)} label="Carta di credito" changeLabel="Cambia" onChange={() => undefined} />
      <Field label="Nome">{(id) => <TextInput id={id} placeholder="Carta di credito" />}</Field>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Field label="Chiude il">
          {() => <DayStepper value={close} onChange={setClose} decreaseLabel="Giorno prima" increaseLabel="Giorno dopo" />}
        </Field>
        <Field label="Addebito il">
          {() => <DayStepper value={charge} onChange={setCharge} decreaseLabel="Giorno prima" increaseLabel="Giorno dopo" />}
        </Field>
        <Field label="Addebitata su">
          {() => (
            <ChipGroup
              label="Addebitata su"
              options={[
                { value: 'main', label: 'Conto principale' },
                { value: 'cash', label: 'Contanti' },
              ]}
              selected={[paidFrom]}
              onToggle={setPaidFrom}
            />
          )}
        </Field>
      </div>
      <SwitchRow
        title="Includi nel totale spendibile"
        hint="I conti esclusi restano nel patrimonio complessivo."
        checked={spendable}
        onChange={setSpendable}
      />
      <Field label="Colore e icona">
        {() => (
          <AppearancePicker
            colours={[0, 1, 2, 3].map((index) => ({ value: `c${index}` as 'c0' | 'c1' | 'c2' | 'c3', css: SEG(index) }))}
            colour={colour}
            onColour={setColour}
            icons={['landmark', 'card', 'wallet']}
            icon={icon}
            onIcon={setIcon}
            colourLabel="Colore"
            iconLabel="Icona"
            nameOf={(value) => value}
          />
        )}
      </Field>
      <Field label="Categoria">
        {() => (
          <CategoryGrid
            label="Categoria"
            categories={[
              { id: 'spesa', name: 'Spesa', icon: 'cart', colour: SEG(0) },
              { id: 'ristoranti', name: 'Ristoranti', icon: 'utensils', colour: SEG(1) },
              { id: 'trasporti', name: 'Trasporti', icon: 'car', colour: SEG(2), disabled: true },
              { id: 'casa', name: 'Casa', icon: 'house', colour: SEG(3) },
              { id: 'shopping', name: 'Shopping', icon: 'bag', colour: SEG(4) },
            ]}
            selected={category}
            onSelect={setCategory}
          />
        )}
      </Field>
      <ChoiceTiles
        label="Tipo di periodo"
        columns={3}
        tiles={[
          { value: 'month', title: 'Mese solare', note: 'Dal 1° alla fine del mese' },
          { value: 'cycle', title: 'Ciclo di paga', note: 'Dal giorno dello stipendio' },
          { value: 'week', title: 'Settimana', note: 'Da lunedì a domenica' },
        ]}
        selected={kind}
        onSelect={setKind}
      />
      <AccountRadioList
        label="In quale conto"
        accounts={[
          { id: 'main', name: 'Conto principale', note: '2570 € liberi', icon: 'landmark', colour: SEG(0) },
          { id: 'deposit', name: 'Conto deposito', note: '5000 € liberi', icon: 'wallet', colour: SEG(2) },
        ]}
        selected={account}
        onSelect={setAccount}
      />
      <LiveSummary>
        Totale spendibile: <b>1863,46 €</b> → <b>1863,46 €</b>
      </LiveSummary>
    </FormFrame>
  );
}
```

Before you save, make sure these icon names exist in `packages/ui/src/icons.ts`: `card`, `landmark`, `wallet`,
`cart`, `utensils`, `car`, `house`, `bag`. Replace any missing one with an existing icon. Make sure
`--color-segments-0` … `-4` exist in `tokensCss()` (the palette has `segments`).

- [x] **Step 2: Show it on the preview page**

In `apps/web/app/dev/components/Preview.tsx`, import `FormPreview` and render it at the end of the second column
of the `SplitLayout`, after the «Toast» button and before the tall spacer: `<FormPreview />`.

- [x] **Step 3: Typecheck, lint, commit**

Run: `rtk proxy pnpm --filter web typecheck && rtk proxy pnpm lint`
Expected: no errors, no `lint/…` lines.

```bash
git add apps/web/app/dev/components
git commit -m "chore(web): the form pieces on the development preview"
```

---

### Task 10: Visual check

- [x] **Step 1: Take the screenshots**

The preview needs the e2e database (2A noted this): start the PGlite server of `apps/web/e2e/dbServer.ts` and run
`next dev` with the variables of `apps/web/e2e/env.ts`, as in 2A Task 11. Open `/dev/components` at 1280 and 390,
light and dark. Take a full-page screenshot of each. Put the script and the images in
`/private/tmp/claude-501/-Users-saliougaye-sandbox-saldo/713bf29e-ecf4-45a1-9cc2-60fe8f28191c/scratchpad`.

Click: a day stepper arrow, a chip, the switch row, a colour, an icon, a category, a disabled category, a tile, an
account. Take one screenshot after the clicks. Check:

- The chosen chip is inverted ink; the chosen category is tinted with its colour; the disabled one is faint and
  does not change.
- The chosen tile and account have an ink border and a filled radio dot.
- The switch moves to the right and turns green.
- 390: categories in three columns, tiles in two.
- Dark theme: every text is readable, the chosen ink chip is light on dark.
- Esc in the page does not throw an error (the preview's `onCancel` does nothing).

Fix what is wrong. Stop the servers.

> Note: the check found `Button` (width 100%) squeezing the «Esc per chiudere» hint onto two lines in the foot. The foot now
> gives its two buttons their own width (`.frameFoot > button`) and the hint does not wrap. Everything else matched the list above.

- [x] **Step 2: Commit the fixes (if any)**

```bash
git add apps/web/src/ui/form apps/web/app/dev
git commit -m "fix(web): redesign v2 form pieces after the visual check"
```

---

### Task 11: Gates and docs

**Files:**
- Modify: `docs/redesign.md`

- [x] **Step 1: Run every gate and read the output**

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` lines; typecheck clean except the known mobile `app/profile.tsx` error; no failed tests.

- [x] **Step 2: Tick 2.6**

In `docs/redesign.md`, tick 2.6 and add after its text: «(Web: `apps/web/src/ui/form/`. Expo:
`apps/mobile/src/components/form/`. The amount field reuses `AmountField` and `AmountInput`.)»

- [x] **Step 3: Commit**

```bash
git add docs/redesign.md docs/superpowers/plans/2026-11-20-redesign-2b1-form-pieces.md
git commit -m "docs: redesign v2 form pieces are done"
```
