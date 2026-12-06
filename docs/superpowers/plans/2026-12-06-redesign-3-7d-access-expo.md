# Redesign v2 — 3.7d First run on the phone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the phone's first run (`apps/mobile/app/(onboarding)/`) to redesign v2 (`docs/redesign.md` 3.7): one
question for each screen, the dots on top, the big button at the bottom, the step order of core `firstRunSteps`, the
four account tiles, the cycle-day grid of `CYCLE_START_DAY_CHOICES`, the 12 categories as chips, and a new «Tutto
pronto» screen after «Inizia».

**Architecture:** One app file (`src/features/onboarding/steps.ts`) maps each core `FirstRunStep` to its route. Each
screen asks it for its dots, its button label and the next route, so no screen numbers itself. The draft takes its
defaults from core `FIRST_RUN_DEFAULTS`. «Inizia» on the permissions step writes through `finishOnboarding`, which
now names an empty account after its type and gives it the colour of its type. When the write happened, the
onboarding stack is replaced by `/done`. «Vai alla Home» opens the tabs, where the first-run intro (§6.40) opens.

**Tech Stack:** Expo Router (typed routes), React Native, drizzle SQLite, Jest, Maestro, `@saldo/core`,
`@saldo/i18n`, `@saldo/ui`.

**Branch:** `redesign/3-7-access` (already checked out). Do not push.

**Order:** Run this plan after plan 3.7a is committed (it is: `0665e734`). Plans 3.7b (web sign in, recover,
register) and 3.7c (web first run and setup) run at the same time in the same checkout. Plan 3.7e (cleanup and docs)
comes last.

## Read first

- `AGENTS.md`, then this plan.
- Plan 3.7a, sections «Decisions», «Decisions made while writing this plan», «Keys that stop being read after 3.7»
  and «Interfaces for plans 3.7b–3.7e»: `docs/superpowers/plans/2026-12-06-redesign-3-7a-access-core-strings.md`.
  Build only on its «Interfaces» table.
- The POC spec §6.29 (with its «Redesign 3.7» paragraph) and §6.40:
  `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`.
- The mockup, if you have it: `docs/design/redesign-v2/accesso.html` (the phone frame) and
  `docs/design/redesign-v2/.src-accesso/accesso.js` (`oScreen`, lines 33–40; `phonePage`, line 59; `OSTEPS`, line 8).
  Only the `split` variant counts. The folder is gitignored: if it is missing, this plan carries every value.
- The memory notes on the simulator and Maestro (UDID, `--device`, Node 22, Metro) before Task 8.

## Rules for this plan

- **Allowed paths.** Change only these paths. If a step needs another path, stop and report.
  - `apps/mobile/app/(onboarding)/**`
  - `apps/mobile/src/features/onboarding/**`
  - `apps/mobile/src/features/accounts/AccountTypeGrid.tsx` (delete only)
  - `apps/mobile/src/db/seed.ts`
  - `apps/mobile/maestro/onboarding-and-first-expense.yaml`, `apps/mobile/maestro/budget.yaml`,
    `apps/mobile/maestro/guide.yaml`
  - this plan file (tick the boxes, fill «Report»)
- **Never change** `apps/mobile/android/**` or `apps/mobile/ios/**` (generated), `apps/web/**` (plans 3.7b and 3.7c),
  `packages/**` (plan 3.7a; the locale files included), `apps/site/**` (Task 9 says why), or any doc but this plan.
- **Do not edit the locale files.** If a key that this plan names is missing, stop and report.
- **Commits.** Commit with a pathspec only: `git commit -m "…" -m "Co-Authored-By: Claude Opus 5.5
  <noreply@anthropic.com>" -- <paths>`. Before the first commit of a new file, run `git add -- <that exact path>`.
  Remove a file with `git rm -- <that exact path>`. Never use `git add -A`, `git add .`, `git commit -a`,
  `git stash`, `git reset`, `git checkout` or `git restore`. If `index.lock` blocks a commit, wait a few seconds and
  try again. Do not push.
- **Node.** Run `eval "$(fnm env)" && fnm use 22` once in each new shell before a `pnpm` or `npx` command.
- **Gates.** Read the output, not the exit code (AGENTS.md «Reading the results»). Run each gate without the `rtk`
  filter: `rtk proxy pnpm lint`, `rtk proxy pnpm --filter mobile typecheck`, `rtk proxy pnpm --filter mobile test`.
  Run one test file with `rtk proxy pnpm --filter mobile test -- <path>`. If you do not have `rtk`, drop the
  `rtk proxy` prefix.
- **Typed routes.** `typedRoutes` is on (`apps/mobile/app.config.ts:119`). A new route file types only after Expo
  writes `apps/mobile/.expo/types/router.d.ts` again. To do that: from `apps/mobile`, start Metro in the background
  (`npx expo start --port 8090`), wait until `grep -c "/done" .expo/types/router.d.ts` prints a number above 0, then
  stop Metro. Do not set `CI=1`: it stops Metro before it writes the file.
- **No Playwright.** This plan changes no web file. Do not run `pnpm --filter web e2e`.
- **Maestro cannot run on this machine.** Task 8 writes the flows. Leave its «Run the flows» step open and say so in
  «Report».

## Decisions

Decided by the user (do not ask again):

- 2026-12-06: web CSV import and web recurrence editing are in scope; web `/profile` opens on Preferenze.
- 2026-12-06: «Annulla» window is 60 s (`UNDO_WINDOW_MS`); archived accounts are out of net worth; account
  «Entrate»/«Uscite» exclude transfers.

The planner took these decisions on 2026-12-06. **The user has not confirmed them yet.** If the user changes one,
the plans change with it. Plan 3.7a lists all of them (E1–E19). This plan applies these:

- **E7 First-run steps.** How to start (fresh / import / restore) → period → cycle day (only for the pay cycle) →
  first account → balance → categories → done → Home with «Per iniziare». The phone keeps its app-only steps
  (welcome, server, permissions): categories («Continua») → permissions («Inizia», writes) → done («Vai alla Home»)
  (Q7). The phone keeps the §6.40 first-run intro after done (Q8).
- **E8 Default period = `month`.**
- **E9 Cycle days 1–28** (`CYCLE_START_DAY_CHOICES`). No hard-coded 28 in the app.
- **E10 Four account tiles:** checking, debit card, cash, savings. The name follows the type until the user types one.
- **E11 Categories = the spec set of 12, all selected.** The chip layout of the mockup.
- **E13 (phone side) Import in the first run.** The phone keeps its import path: period → currency → file (the 3.6g
  `ImportWizard`) → balances → permissions → done.
- **E16 Phone sign in and register.** They stay on the browser page `/auth/mobile` (POC §9.3). Plan 3.7b owns that
  page. This plan checks only the phone's side of the handoff (Task 7).
- **E17 Marketing site.** It shows no first-run screen. Nothing to change.

The decisions of plan 3.7a that shape this plan (also not confirmed): **A1** the chooser is dot 1, «Tutto pronto»
has no dot, and the import step «file» holds File → Colonne → Anteprima as one dot; **A2** the step before «Tutto
pronto» writes and its button reads «Inizia», and «Tutto pronto» has no «Indietro»; **A3** the name that follows the
type is `accounts.namePlaceholder.<type>`, and an empty name at the write takes it (`seed.firstAccount` stops being
read); **A4** the tile labels are `accountTypes.*`; **A6** the first account takes the colour of its type
(`accountTypeColorIndex`); **A7** «Tutto pronto» of the import path says «{n} transazioni importate, periodo dal … al
…»; **A15** the kinds come in `PERIOD_KINDS` order.

**Lessons from the 3.3–3.6 reviews, as rules of this plan** (the table at the end says where each one is):

- Every write checks what it changes. A second «Inizia» writes nothing.
- A double tap must not write twice.
- Hidden mode covers every money string that the new screens show.
- No rule in the app: step order, dots, name that follows the type, cycle bounds → core.
- Focus and screen-reader order: the step heading is a header; each choice group is a radio group with a label.
- List the i18n keys that stop being read. Do not delete them: plan 3.7e does.

## Decisions made while writing this plan

These are the planner's decisions too. **The user has not confirmed them.**

- **D1 «Indietro» moves to the top.** The mockup's phone frame draws «‹ Indietro» on top (`.xtop`, `accesso.js:17`,
  `:59`). `StepHeader` draws it in a row above the dots, only when there is a screen to go back to. `StepFooter` keeps
  only the big button. The testID `back-button` stays, so no flow changes for it. The way back stays visible while
  the amount keypad is up.
- **D2 «Tutto pronto» is the route `/done`.** After «Inizia» writes, the permissions step clears the onboarding stack
  and replaces it with `/done` (`dismissAll`, then `replace`). No swipe, no «Indietro» and no hardware back reaches a
  step that writes again. `/done` has `gestureEnabled: false`. «Vai alla Home» calls `enterTabs`, and the
  `IntroGate` of the tabs opens the first-run intro (§6.40, Q8). No change to the boot router: it runs only at `/`.
- **D3 «Tutto pronto» only after a real write.** `finishOnboarding` returns `true` when it wrote and `false` when the
  account already had settings. That happens on Profile → «Rivedi la configurazione iniziale» (it pushes `/period`
  on a finished account) and when a first sync delivered the settings during the steps. Then «Inizia» opens the tabs,
  as today: there is nothing to sum up.
- **D4 Hidden mode.** «Tutto pronto» formats its amount with `useHiddenMoney` (`•••• €` in hidden mode). The fields
  the user types in (the balance step, the import balances) stay readable, as every amount field of the phone does
  (plan 3.5c: «The phone keeps the typed balance visible in hidden mode»). Typing blind is not usable. The import
  «Tutto pronto» has no amount.
- **D5 Tiles from the 3.5 primitives.** The period kinds and the account types use `ChoiceTiles`
  (`src/components/form/ChoiceTiles.tsx`, two in a row, mockup `.kind`). The account tiles show the type note of
  «Nuovo conto» (`accounts.typeHint.<type>`), which the mockup's `.xtype` does not draw. The label «Tipo» with its ⓘ
  (`InfoButton concept="accountTypes"`, §6.41) stays above the tiles.
- **D6 Tiles first, then the name** (mockup order, `accesso.js:37`). The name field does not take the focus. It
  starts with the default name of the type. Its placeholder is that default name, so `onboarding.accountNamePlaceholder`
  stops being read on the phone.
- **D7 Categories as chips.** `ChipGroup` (`src/components/form/ChipGroup.tsx`) with the icon and the colour of each
  category, then «N selezionate» under the chips (mockup `.xcats`, `accesso.js:39`). The draft keeps the choice when
  the user goes back and comes again.
- **D8 The period step shows its timeline for every kind,** the pay cycle with the draft's day (27 by default), in a
  raised box under the tiles (mockup `.xtl`, `accesso.js:35`). Today the pay cycle shows none.
- **D9 The chooser answers on a tap,** with no big button (mockup `x-start`). Its rows get the icons of the same rows
  in Profilo: `plus`, `arrowDL`, `inbox` (`app/profile.tsx:198`, `:213`). It is dot 1 (A1).
- **D10 The currency line.** The balance step drops the currency chip beside the amount. Under the field it shows
  «Valuta: Euro · EUR» (`onboarding.currencyLine`) and «Cambia», which opens the `CurrencySheet` as before. «Cambia»
  reads `recurrence.change`: the key `common.change` that plan 3.7a names does not exist, and `AccountSheet` reads
  `recurrence.change` for the same word.
- **D11 The import step shows the inner steps.** `import-file.tsx` passes `steps` to `ImportWizard` («File · Colonne
  · Anteprima», 3.6g G11), as A1 says.
- **D12 The dots stay as they are.** `StepSegments` keeps its 2 px segments filled with `accent`. The mockup's 22×4
  dots with a muted colour for the done steps are not taken.
- **D13 The flat frame.** The period, cycle-day, account, balance and categories steps drop the `Card` around their
  content, as the mockup's phone frame (`.xph`) has none. The chooser keeps its card, as the welcome does.
- **D14 `AccountTypeGrid` goes.** The onboarding was its only reader (`git grep AccountTypeGrid`).
- **D15 The phone's handoff does not change** (E16, Task 7). The phone sends `redirect_uri`, `state` and `mode`
  (`login` | `register`) to `/auth/mobile` and reads `ott` and `state` back. The register order lives inside the page.

## File structure

| Path | Change |
| --- | --- |
| `apps/mobile/src/features/onboarding/StepHeader.tsx` | Modify: «‹ Indietro» row on top (D1); `step` takes core `StepPosition \| null`. |
| `apps/mobile/src/features/onboarding/StepFooter.tsx` | Modify: the big button only (D1). |
| `apps/mobile/src/features/onboarding/finish.ts`, `finish.test.ts` | Modify: name and colour of the type (A3, A6); returns whether it wrote (D3). |
| `apps/mobile/src/db/seed.ts` | Modify: `SeedInput.account.colorIndex`. |
| `apps/mobile/src/features/onboarding/state.tsx` | Modify: defaults from `FIRST_RUN_DEFAULTS`; `FirstRunAccountType`; no `ONBOARDING_STEPS`. |
| `apps/mobile/src/features/onboarding/steps.ts` | Create: route map, `useFirstRunStep`, `useDefaultAccountName`. |
| `apps/mobile/app/(onboarding)/done.tsx` | Create: «Tutto pronto». |
| `apps/mobile/app/(onboarding)/_layout.tsx` | Modify: register `done` (D2). |
| `apps/mobile/app/(onboarding)/{welcome,server}.tsx` | Modify: the new frame. |
| `apps/mobile/app/(onboarding)/{start,period,cycle-day,account-details,balance,categories,permissions,import-currency,import-file,import-balances}.tsx` | Modify: steps from core, the redesign layout. |
| `apps/mobile/src/features/accounts/AccountTypeGrid.tsx` | Delete (D14). |
| `apps/mobile/maestro/onboarding-and-first-expense.yaml`, `budget.yaml`, `guide.yaml` | Modify. |

---

### Task 1: The step frame: «Indietro» on top, the big button at the bottom

**Files:**
- Modify: `apps/mobile/src/features/onboarding/StepHeader.tsx` (whole file, lines 1–86)
- Modify: `apps/mobile/src/features/onboarding/StepFooter.tsx` (whole file, lines 1–51)
- Modify: `apps/mobile/app/(onboarding)/welcome.tsx:30`
- Modify: `apps/mobile/app/(onboarding)/server.tsx:15-46`
- Modify: `apps/mobile/app/(onboarding)/start.tsx:8`, `:24-30`

No test: a layout change. AGENTS.md «Tests» excludes components with no logic.

- [x] **Step 1: Replace `StepHeader.tsx`**

Replace the whole file `apps/mobile/src/features/onboarding/StepHeader.tsx` with:

```tsx
import type { StepPosition } from '@saldo/core';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon } from '../../theme/Icon';
import { stepEntering } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { StepSegments } from './StepSegments';

/** The blocks of a step, in the order they arrive. Content below the header starts at `content`. */
export const CHUNK = { segments: 0, title: 1, body: 2, content: 3 } as const;

export interface StepHeaderProps {
  /**
   * The dots (`firstRunStepPosition` of `@saldo/core`). Null or omitted on the welcome, the server step and
   * «Tutto pronto», which have none (redesign 3.7, A1).
   */
  step?: StepPosition | null;
  title: string;
  body: string;
  /**
   * The «‹ Indietro» row on top (mockup `.xtop`, redesign 3.7 D1). The button shows only when there is a screen to
   * go back to. `false` drops the row: the welcome, «Tutto pronto» (A2) and the chooser after a sign-in have no
   * way back.
   */
  back?: boolean;
}

/**
 * The top of every onboarding screen (§6.29): «‹ Indietro», the 2px segments, then the title one word at a time,
 * then the body, each block arriving after the previous one. The Stack's fade takes the old screen away; the big
 * button is the footer's ({@link StepFooter}). Pair with {@link StepChunk} for the content underneath.
 */
export function StepHeader({ step, title, body, back = true }: StepHeaderProps) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const words = title.split(' ');
  const size = theme.fontSize.display;
  const numbered = step !== undefined && step !== null;
  return (
    <View style={{ paddingBottom: 16 }}>
      {back ? (
        <View
          style={{
            minHeight: theme.layout.minHitTarget,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          {router.canGoBack() ? (
            <Pressable
              testID="back-button"
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              hitSlop={8}
              onPress={() => router.back()}
              style={({ pressed }) => ({
                minHeight: theme.layout.minHitTarget,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 2,
                paddingEnd: 8,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon name="chevL" size={16} color={theme.palette.textMuted} />
              <Text size="footnote" color="textMuted">
                {t('common.back')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {step === undefined || step === null ? null : (
        <Animated.View entering={stepEntering(CHUNK.segments)}>
          <StepSegments
            current={step.current}
            total={step.total}
            label={t('onboarding.step', { current: step.current, total: step.total })}
          />
        </Animated.View>
      )}
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={title}
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          // A word's worth of space at this size: the row lays the words out, not the text.
          columnGap: Math.round(size * 0.24),
          // The title sits low: the eye lands on it, not on the strip above.
          marginTop: numbered ? 44 : 24,
        }}
      >
        {words.map((word, index) => (
          <Animated.View
            // Words repeat ("il", "di") and never reorder: the position is the identity.
            // biome-ignore lint/suspicious/noArrayIndexKey: positional by nature
            key={`${index}-${word}`}
            testID="step-word"
            entering={stepEntering(CHUNK.title, index)}
          >
            <Text size="display" weight="semibold" tracking="tighter">
              {word}
            </Text>
          </Animated.View>
        ))}
      </View>
      <Animated.View entering={stepEntering(CHUNK.body)} style={{ marginTop: 24 }}>
        <Text color="textMuted">{body}</Text>
      </Animated.View>
    </View>
  );
}

export interface StepChunkProps {
  /** Position in the entrance; content starts at `CHUNK.content`. */
  index?: number;
  children: ReactNode;
}

/** A block of step content arriving after the header. */
export function StepChunk({ index = CHUNK.content, children }: StepChunkProps) {
  return <Animated.View entering={stepEntering(index)}>{children}</Animated.View>;
}
```

- [x] **Step 2: Replace `StepFooter.tsx`**

Replace the whole file `apps/mobile/src/features/onboarding/StepFooter.tsx` with:

```tsx
import { type ButtonProps, PrimaryButton } from '../../components/Button';
import { useAmountKeypad } from '../../components/keypad/AmountKeypadProvider';

/**
 * The big button at the bottom of an onboarding step (§6.29, redesign 3.7). «Indietro» is on top now
 * ({@link StepHeader}), where the mockup's phone frame draws it (D1).
 *
 * On the steps that own an amount keypad the pad's tall key *is* the primary action (§5.1), so the button steps
 * aside while the pad is up rather than offering the same thing twice.
 */
export function StepFooter(props: ButtonProps) {
  const { session } = useAmountKeypad();
  if (session !== null) return null;
  return <PrimaryButton {...props} />;
}
```

- [x] **Step 3: The welcome has no way back**

In `apps/mobile/app/(onboarding)/welcome.tsx`, replace line 30:

```tsx
      <StepHeader title={t('onboarding.welcomeTitle')} body={t('onboarding.welcomeBody')} />
```

with:

```tsx
      <StepHeader
        back={false}
        title={t('onboarding.welcomeTitle')}
        body={t('onboarding.welcomeBody')}
      />
```

- [x] **Step 4: The server step**

In `apps/mobile/app/(onboarding)/server.tsx`, replace lines 15–46 (from the comment `/**` above
`export default function ServerStep()` to the closing `>` of `<Screen`) with:

```tsx
/**
 * §6.29 step 0, the server door. The field swaps in place for the server it found, and the
 * passkey appears under it; a failure is the same row with its own words. «Continua» lives in the
 * footer while there is an address to try, and steps aside once there is not (the buttons are in
 * the body then). «Indietro» is on top either way (redesign 3.7, D1).
 */
export default function ServerStep() {
  const router = useRouter();
  const { t } = useTranslation();
  // Where to go next is the boot router's call: an account with settings skips onboarding (§6.29).
  // `startOver`, not `replace`: the welcome must not stay underneath a signed-in app, where a
  // hardware back or an edge swipe would reach its two doors again.
  const s = useServerSignIn({ onConnected: () => startOver(router, '/') });
  const asking =
    s.probe.kind === 'editing' || (s.probe.kind === 'checking' && s.probe.attempts === 0);

  return (
    <Screen
      footer={
        asking ? (
          <StepFooter
            testID="server-continue"
            label={t('common.continue')}
            disabled={!s.canSubmit}
            loading={s.probe.kind === 'checking'}
            onPress={s.submit}
          />
        ) : undefined
      }
    >
```

- [x] **Step 5: The chooser loses its footer**

In `apps/mobile/app/(onboarding)/start.tsx`, delete line 8:

```tsx
import { StepFooter } from '../../src/features/onboarding/StepFooter';
```

Then replace lines 24–30 (after the deletion they start one line higher):

```tsx
    <Screen
      // Reached from the phone door (signed out, nothing saved yet), the way back to the welcome
      // stays open. After a sign-in there is none: going back would mean leaving the account.
      footer={status === 'signed-out' ? <StepFooter /> : undefined}
    >
      <StepHeader title={t('onboarding.startTitle')} body={t('onboarding.startBody')} />
```

with:

```tsx
    <Screen>
      {/* Reached from the phone door (signed out, nothing saved yet), the way back to the welcome
          stays open. After a sign-in there is none: going back would mean leaving the account. */}
      <StepHeader
        back={status === 'signed-out'}
        title={t('onboarding.startTitle')}
        body={t('onboarding.startBody')}
      />
```

Task 4 replaces this file again. This step keeps the commit compiling.

- [x] **Step 6: Typecheck and lint the files**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm exec biome check apps/mobile/src/features/onboarding apps/mobile/app/\(onboarding\)`
Expected: no `lint/…` line and no `× Some errors were emitted while running checks.` If Biome reports only the
order of imports or the format, run the same command with `--write` and run it again.

- [x] **Step 7: Commit**

```bash
git commit -m "feat(mobile): the onboarding frame of redesign v2" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/features/onboarding/StepHeader.tsx apps/mobile/src/features/onboarding/StepFooter.tsx "apps/mobile/app/(onboarding)/welcome.tsx" "apps/mobile/app/(onboarding)/server.tsx" "apps/mobile/app/(onboarding)/start.tsx"
```

---

### Task 2: The write: the name and the colour of the type, and whether it wrote

**Files:**
- Modify: `apps/mobile/src/features/onboarding/finish.test.ts:1-39`, add tests after line 70
- Modify: `apps/mobile/src/features/onboarding/finish.ts` (whole file, lines 1–74)
- Modify: `apps/mobile/src/db/seed.ts:25-30`
- Modify: `apps/mobile/app/(onboarding)/permissions.tsx:92-98`

These tests use the real SQLite of `src/db/testing.ts` (AGENTS.md «Tests», point 2).

- [x] **Step 1: Write the failing tests**

In `apps/mobile/src/features/onboarding/finish.test.ts`, replace lines 1–2:

```ts
import { mappingFor, parseCsv, planImport } from '@saldo/core';
import { createRepositories } from '../../db/repositories';
```

with:

```ts
import { mappingFor, parseCsv, planImport } from '@saldo/core';
import { accountTypeColorIndex, accountTypeIcons } from '@saldo/ui';
import { createRepositories } from '../../db/repositories';
```

Replace lines 32–37 (the `input` object of `setup`):

```ts
  const input = {
    translate: (key: string) => `t:${key}`,
    today: '2026-09-22',
    completedAt: COMPLETED_AT,
    timeZone: 'Europe/Rome',
  } as const;
```

with:

```ts
  const input = {
    translate: (key: string) => `t:${key}`,
    // `accounts.namePlaceholder.<type>` in the app (A3).
    defaultName: (type: string) => `default:${type}`,
    today: '2026-09-22',
    completedAt: COMPLETED_AT,
    timeZone: 'Europe/Rome',
  } as const;
```

After the last test (`it('turns the lock on for this device when step 5 did', …)`, which ends at line 70), before the
closing `});` of `describe`, add:

```ts

  it('names an empty account after its type and gives it the colour of the type (redesign 3.7, A3, A6)', () => {
    const { db, repos, kv, input } = setup();
    finishOnboarding(db, repos, kv, {
      ...input,
      draft: { ...DRAFT, accountName: '  ', accountType: 'cash' },
    });
    const account = repos.accounts.list()[0];
    expect(account?.name).toBe('default:cash');
    expect(account?.icon).toBe(accountTypeIcons.cash);
    expect(account?.colorIndex).toBe(accountTypeColorIndex.cash);
  });

  it('trims a typed name', () => {
    const { db, repos, kv, input } = setup();
    finishOnboarding(db, repos, kv, { ...input, draft: { ...DRAFT, accountName: ' Banca ' } });
    expect(repos.accounts.list()[0]?.name).toBe('Banca');
  });

  it('says whether it wrote, so «Tutto pronto» shows only after a real write (D3)', () => {
    const { db, repos, kv, input } = setup();
    expect(finishOnboarding(db, repos, kv, { ...input, draft: DRAFT })).toBe(true);
    // A second «Inizia»: «Rivedi la configurazione iniziale», or a sync that delivered the settings first.
    expect(
      finishOnboarding(db, repos, kv, { ...input, draft: { ...DRAFT, accountName: 'Altro' } }),
    ).toBe(false);
    expect(repos.accounts.list().map((account) => account.name)).toEqual(['Banca']);
  });
```

- [x] **Step 2: Run the tests to make sure they fail**

Run: `rtk proxy pnpm --filter mobile test -- src/features/onboarding/finish.test.ts`
Expected: FAIL, 3 tests. The first: `Expected: "default:cash"`, `Received: "  "` (today a blank name is not
empty). The second:
`Expected: "Banca"`, `Received: " Banca "`. The third: `Expected: true`, `Received: undefined`.

- [x] **Step 3: Let the seed take a colour**

In `apps/mobile/src/db/seed.ts`, replace lines 25–30:

```ts
  account: {
    name: string;
    type: AccountType;
    openingBalance: number;
    icon: IconName;
  } | null;
```

with:

```ts
  account: {
    name: string;
    type: AccountType;
    openingBalance: number;
    icon: IconName;
    /** The palette index of the type (`accountTypeColorIndex`), as the first-run tile shows it (redesign 3.7, A6). */
    colorIndex?: number;
  } | null;
```

`seedFromOnboarding` passes `input` to core `onboardingSeed`, which reads `account.colorIndex` (plan 3.7a Task 2).

- [x] **Step 4: Replace `finish.ts`**

Replace the whole file `apps/mobile/src/features/onboarding/finish.ts` with:

```ts
import {
  amountBufferToMinor,
  type DefaultAccountName,
  firstRunAccountName,
  getCurrency,
  type LocalDate,
} from '@saldo/core';
import { accountTypeColorIndex, accountTypeIcons } from '@saldo/ui';
import type { KvStore } from '../../db/kv';
import type { Repositories } from '../../db/repositories';
import type { RepositoryDatabase } from '../../db/repositories/support';
import { seedFromOnboarding } from '../../db/seed';
import { seedFromImport } from './importOnboarding';
import type { OnboardingDraft } from './state';

export interface FinishInput {
  draft: OnboardingDraft;
  /** Resolves a `seed.*` key to the user's language. */
  translate: (key: string) => string;
  /** The «Nome» placeholder of a type (`accounts.namePlaceholder.<type>`): the name of an empty field (A3). */
  defaultName: DefaultAccountName;
  today: LocalDate;
  completedAt: string;
  /** The device's zone (D37), from `systemTimeZone()`. */
  timeZone: string;
}

/**
 * «Inizia» on the permissions step (§6.29): everything the steps collected, written in one go. Nothing before
 * this writes a row. The seeders return false when a sync delivered the account's own settings
 * meanwhile, and those rows win (§8.3).
 *
 * Returns whether it wrote (redesign 3.7, D3): «Tutto pronto» sums up a write, so the caller opens it only then.
 *
 * The lock flag is device state, not account data, so it is set whatever the seeders decided.
 */
export function finishOnboarding(
  db: RepositoryDatabase,
  repos: Repositories,
  kv: Pick<KvStore, 'set'>,
  { draft, translate, defaultName, today, completedAt, timeZone }: FinishInput,
): boolean {
  const { minorDigits } = getCurrency(draft.currency);
  const settings = {
    periodKind: draft.periodKind,
    cycleStartDay: draft.cycleStartDay,
    currency: draft.currency,
    language: 'system',
    theme: 'system',
    translate,
    completedAt,
    timeZone,
  } as const;

  let wrote = false;
  if (draft.path === 'import') {
    // The balances step cannot continue without a plan, so this only guards the type.
    if (draft.importPlan !== null) {
      wrote = seedFromImport(db, repos, {
        ...settings,
        plan: draft.importPlan,
        today,
        currentBalances: new Map(
          Object.entries(draft.importBalanceBuffers).map(([name, buffer]) => [
            name,
            amountBufferToMinor(buffer, minorDigits),
          ]),
        ),
      });
    }
  } else {
    wrote = seedFromOnboarding(repos, {
      ...settings,
      account: {
        name: firstRunAccountName(draft.accountName, draft.accountType, defaultName),
        type: draft.accountType,
        openingBalance: amountBufferToMinor(draft.balanceBuffer, minorDigits),
        icon: accountTypeIcons[draft.accountType],
        colorIndex: accountTypeColorIndex[draft.accountType],
      },
      selectedCategoryKeys: draft.selectedCategoryKeys,
    });
  }

  if (draft.appLock) kv.set('appLockEnabled', 'true');
  return wrote;
}
```

- [x] **Step 5: Pass the default name from the permissions step**

In `apps/mobile/app/(onboarding)/permissions.tsx`, replace lines 92–98:

```tsx
    finishOnboarding(db, repos, kv, {
      draft,
      translate: (key) => t(`seed.${key}`),
      today: todayLocal(),
      completedAt: new Date().toISOString(),
      timeZone: systemTimeZone(),
    });
```

with:

```tsx
    finishOnboarding(db, repos, kv, {
      draft,
      translate: (key) => t(`seed.${key}`),
      defaultName: (type) => t(`accounts.namePlaceholder.${type}`),
      today: todayLocal(),
      completedAt: new Date().toISOString(),
      timeZone: systemTimeZone(),
    });
```

Task 3 replaces this file. This step keeps the commit compiling.

- [x] **Step 6: Run the tests to make sure they pass**

Run: `rtk proxy pnpm --filter mobile test -- src/features/onboarding/finish.test.ts`
Expected: PASS, `Tests: 5 passed, 5 total`.

Run: `rtk proxy pnpm --filter mobile test -- src/db/seed.test.ts src/features/onboarding/importOnboarding.test.ts`
Expected: PASS.

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no `error TS`.

- [x] **Step 7: Commit**

```bash
git commit -m "feat(mobile): first account named and coloured after its type" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/features/onboarding/finish.ts apps/mobile/src/features/onboarding/finish.test.ts apps/mobile/src/db/seed.ts "apps/mobile/app/(onboarding)/permissions.tsx"
```

---

### Task 3: The draft, the step map and «Tutto pronto»

**Files:**
- Modify: `apps/mobile/src/features/onboarding/state.tsx` (whole file, lines 1–66)
- Create: `apps/mobile/src/features/onboarding/steps.ts`
- Create: `apps/mobile/app/(onboarding)/done.tsx`
- Modify: `apps/mobile/app/(onboarding)/_layout.tsx` (whole file, lines 1–23)
- Modify: `apps/mobile/app/(onboarding)/permissions.tsx` (whole file, lines 1–141)

No unit test for `steps.ts`: it maps step ids to routes, and the order is core's, tested in
`packages/core/src/firstRun.test.ts` (AGENTS.md «Tests»: no tests for mappings). The write that «Inizia» does is
tested in Task 2. Maestro covers the screens (Task 8).

- [x] **Step 1: Replace `state.tsx`**

Replace the whole file `apps/mobile/src/features/onboarding/state.tsx` with:

```tsx
import {
  type AccountType,
  type CurrencyCode,
  FIRST_RUN_DEFAULTS,
  type FirstRunPath,
  type ImportPlan,
  type PeriodKind,
} from '@saldo/core';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

/** Every numbered step on either path: period, two of the path's own, balance(s), permissions. */
export const ONBOARDING_STEPS = 5;

/** What the onboarding steps collect before anything is written (§6.29). */
export interface OnboardingDraft {
  /** Chosen on the chooser: the fresh steps, or an import in their place (§6.29). */
  path: FirstRunPath;
  /** The accepted import preview, written only by "Inizia". */
  importPlan: ImportPlan | null;
  /** How the user tracks spending (§5.2). */
  periodKind: PeriodKind;
  /** Only meaningful when `periodKind === 'cycle'`, but remembered either way. */
  cycleStartDay: number;
  currency: CurrencyCode;
  /** The name field as typed. Empty means the default name of the type (redesign 3.7, A3). */
  accountName: string;
  accountType: AccountType;
  /** Keypad buffer, converted to minor units on save. */
  balanceBuffer: string;
  selectedCategoryKeys: string[];
  /** Import balances step: what each imported account holds now, as keypad buffers by account name. */
  importBalanceBuffers: Record<string, string>;
  /** Permissions step: the biometric lock, turned on after a successful authentication. Device-only (kv). */
  appLock: boolean;
}

export interface OnboardingValue {
  draft: OnboardingDraft;
  setDraft: (patch: Partial<OnboardingDraft>) => void;
}

/** The defaults of both apps come from core (redesign 3.7, E8, E11): the month, day 27, euro, checking, 12 categories. */
const INITIAL: OnboardingDraft = {
  path: 'fresh',
  importPlan: null,
  periodKind: FIRST_RUN_DEFAULTS.periodKind,
  cycleStartDay: FIRST_RUN_DEFAULTS.cycleStartDay,
  currency: FIRST_RUN_DEFAULTS.currency,
  accountName: '',
  accountType: FIRST_RUN_DEFAULTS.accountType,
  balanceBuffer: '',
  selectedCategoryKeys: [...FIRST_RUN_DEFAULTS.selectedCategoryKeys],
  importBalanceBuffers: {},
  appLock: false,
};

const OnboardingContext = createContext<OnboardingValue | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [draft, setState] = useState<OnboardingDraft>(INITIAL);
  const value = useMemo<OnboardingValue>(
    () => ({
      draft,
      setDraft: (patch) => setState((current) => ({ ...current, ...patch })),
    }),
    [draft],
  );
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingValue {
  const value = useContext(OnboardingContext);
  if (value === null) throw new Error('useOnboarding must be used inside an OnboardingProvider');
  return value;
}
```

`ONBOARDING_STEPS` stays until Task 6: the import screens still read it. Task 5 narrows `accountType`.

- [x] **Step 2: Create `steps.ts`**

Create `apps/mobile/src/features/onboarding/steps.ts`:

```ts
import {
  type DefaultAccountName,
  type FirstRunAction,
  type FirstRunStep,
  firstRunStepAction,
  firstRunStepPosition,
  firstRunSteps,
  nextFirstRunStep,
  type PeriodKind,
  type StepPosition,
} from '@saldo/core';
import { type Href, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useOnboarding } from './state';

/**
 * The phone route of each first-run step (plan 3.7a, «Interfaces»). The order of the steps is core's
 * (`firstRunSteps`); this map only says where each one lives.
 */
export const FIRST_RUN_ROUTES: Record<FirstRunStep, Href> = {
  start: '/start',
  period: '/period',
  cycleDay: '/cycle-day',
  account: '/account-details',
  balance: '/balance',
  categories: '/categories',
  importCurrency: '/import-currency',
  importFile: '/import-file',
  importBalances: '/import-balances',
  permissions: '/permissions',
  done: '/done',
};

export interface FirstRunStepView {
  /** The dots. Null on «Tutto pronto» (A1). */
  position: StepPosition | null;
  action: FirstRunAction;
  /** «Inizia» on the step that writes (A2), «Vai alla Home» on «Tutto pronto», «Continua» elsewhere. */
  actionLabel: string;
  /** Pushes the route of the next step. Does nothing on «Tutto pronto». */
  goNext: () => void;
}

/**
 * What a step needs from the order of the first run (redesign 3.7, E7). `periodKind` is for the period step, whose
 * answer is not in the draft yet: the pay cycle adds the cycle-day step, so the dots and the next step follow the
 * tile the user taps.
 */
export function useFirstRunStep(step: FirstRunStep, periodKind?: PeriodKind): FirstRunStepView {
  const router = useRouter();
  const { t } = useTranslation();
  const { draft } = useOnboarding();
  const steps = firstRunSteps({
    platform: 'phone',
    path: draft.path,
    periodKind: periodKind ?? draft.periodKind,
  });
  const action = firstRunStepAction(steps, step);
  const next = nextFirstRunStep(steps, step);
  return {
    position: firstRunStepPosition(steps, step),
    action,
    actionLabel:
      action === 'finish'
        ? t('common.start')
        : action === 'home'
          ? t('onboarding.goHome')
          : t('common.continue'),
    goNext: () => {
      if (next !== null) router.push(FIRST_RUN_ROUTES[next]);
    },
  };
}

/** The «Nome» placeholder of «Nuovo conto» for a type: the name that follows the type (A3). */
export function useDefaultAccountName(): DefaultAccountName {
  const { t } = useTranslation();
  return useCallback((type) => t(`accounts.namePlaceholder.${type}`), [t]);
}
```

- [x] **Step 3: Create `done.tsx`**

Create `apps/mobile/app/(onboarding)/done.tsx`:

```tsx
import {
  amountBufferToMinor,
  currentPeriod,
  firstRunSummary,
  getCurrency,
  todayLocal,
} from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { useHiddenMoney } from '../../src/features/hidden/hiddenAmounts';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useDefaultAccountName, useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { enterTabs } from '../../src/navigation/history';
import { Icon } from '../../src/theme/Icon';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * «Tutto pronto» (redesign 3.7, E7): what «Inizia» wrote, in one sentence, then «Vai alla Home». It reads the
 * draft, not the database: the write is done, and the draft is what it wrote. No dots and no «Indietro» (A2): the
 * onboarding stack holds only this screen (D2). Home opens with «Per iniziare», and the first-run intro (§6.40)
 * opens over it (Q8).
 */
export default function DoneStep() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft } = useOnboarding();
  // D4: the amount follows hidden mode, as every balance does.
  const { format } = useHiddenMoney();
  const defaultName = useDefaultAccountName();
  const { actionLabel } = useFirstRunStep('done');
  const today = useMemo(() => todayLocal(), []);

  let body: string;
  if (draft.path === 'import') {
    // A7: the import path names the rows it brought in, and the period.
    const { range } = currentPeriod(
      { kind: draft.periodKind, startDay: draft.cycleStartDay },
      today,
    );
    body = t('onboarding.doneImportBody', {
      count: draft.importPlan?.transactions.length ?? 0,
      start: formatDayMonth(range.start, locale),
      end: formatDayMonth(range.end, locale),
    });
  } else {
    const summary = firstRunSummary({
      periodKind: draft.periodKind,
      cycleStartDay: draft.cycleStartDay,
      today,
      accountName: draft.accountName,
      accountType: draft.accountType,
      openingBalance: amountBufferToMinor(
        draft.balanceBuffer,
        getCurrency(draft.currency).minorDigits,
      ),
      selectedCategoryKeys: draft.selectedCategoryKeys,
      defaultName,
    });
    body = t('onboarding.doneBody', {
      count: summary.categoryCount,
      account: summary.account.name,
      amount: format(summary.account.balance, draft.currency, locale),
      start: formatDayMonth(summary.range.start, locale),
      end: formatDayMonth(summary.range.end, locale),
    });
  }

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-go-home"
          label={actionLabel}
          onPress={() => enterTabs(router)}
        />
      }
    >
      <StepChunk index={CHUNK.segments}>
        {/* The mockup's `.xdone`: a check in a circle of the positive colour. */}
        <View
          testID="onboarding-done"
          style={{
            marginTop: 24,
            width: theme.layout.iconBoxLarge,
            height: theme.layout.iconBoxLarge,
            borderRadius: theme.radii.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.tint(theme.palette.positive, 0.14),
          }}
        >
          <Icon name="check" size={22} color={theme.palette.positive} />
        </View>
      </StepChunk>
      <StepHeader back={false} title={t('onboarding.doneTitle')} body={body} />
    </Screen>
  );
}
```

- [x] **Step 4: Register `done` without the swipe back**

Replace the whole file `apps/mobile/app/(onboarding)/_layout.tsx` with:

```tsx
import { motion } from '@saldo/ui';
import { Stack } from 'expo-router';
import { OnboardingProvider } from '../../src/features/onboarding/state';

/**
 * The steps share one draft; nothing is written until "Inizia" (§6.29). They also share one
 * motion: the screen leaving dissolves in place — no push, the steps are not a place the user
 * walks through — and the one arriving builds itself block by block (`StepHeader`).
 */
export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          // iOS only honours this for fade-type transitions, which is the one used here.
          animationDuration: motion.stepExitMs,
        }}
      >
        {/* «Tutto pronto» comes after the write: nothing may go back from it (redesign 3.7, D2). */}
        <Stack.Screen name="done" options={{ gestureEnabled: false }} />
      </Stack>
    </OnboardingProvider>
  );
}
```

- [x] **Step 5: Replace `permissions.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/permissions.tsx` with:

```tsx
import {
  answerFromRequest,
  answerFromUnlock,
  mergeOsState,
  type PermissionAnswer,
  type PermissionKey,
  todayLocal,
} from '@saldo/core';
import { systemTimeZone } from '@saldo/i18n';
import * as LocalAuthentication from 'expo-local-authentication';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Screen } from '../../src/components/Screen';
import { db } from '../../src/db/client';
import { useDatabase } from '../../src/db/DatabaseProvider';
import { finishOnboarding } from '../../src/features/onboarding/finish';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import {
  FIRST_RUN_ROUTES,
  useDefaultAccountName,
  useFirstRunStep,
} from '../../src/features/onboarding/steps';
import { PermissionsList } from '../../src/features/permissions/PermissionsList';
import {
  openSystemSettings,
  requestSystemPermission,
  SYSTEM_PERMISSIONS,
  useSystemPermissions,
} from '../../src/features/permissions/systemPermissions';
import { enterTabs } from '../../src/navigation/history';
import { Text } from '../../src/theme/Text';

/**
 * §6.29, the last step on both paths: notifications, camera and the app lock, one at a time. Our
 * sentence comes first and the system prompt only on «Attiva», because iOS shows it once per install
 * and the in-context requests rely on it for everyone who chose «Più tardi». «Inizia» writes
 * everything the steps collected (redesign 3.7, A2), then «Tutto pronto» sums it up.
 */
export default function PermissionsStep() {
  const router = useRouter();
  const { t } = useTranslation();
  const { repos, kv } = useDatabase();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('permissions');
  const defaultName = useDefaultAccountName();
  const system = useSystemPermissions();
  const [answers, setAnswers] = useState<Record<PermissionKey, PermissionAnswer>>({
    notifications: 'pending',
    camera: 'pending',
    appLock: draft.appLock ? 'granted' : 'pending',
  });
  // A ref, not state: two taps in one frame would both read a stale `false` and prompt twice.
  const asking = useRef(false);
  // The same for «Inizia»: a second tap in the same frame must not write twice.
  const finishing = useRef(false);
  const [saving, setSaving] = useState(false);

  // What the OS already decided fills the rows, and a return from the settings may upgrade them.
  useEffect(() => {
    const states = system.states;
    if (states === null) return;
    setAnswers((current) => {
      let next = current;
      for (const kind of SYSTEM_PERMISSIONS) {
        const merged = mergeOsState(current[kind], states[kind]);
        if (merged !== current[kind]) next = { ...next, [kind]: merged };
      }
      return next;
    });
  }, [system.states]);

  const answer = (kind: PermissionKey, value: PermissionAnswer) =>
    setAnswers((current) => ({ ...current, [kind]: value }));

  const activate = async (kind: PermissionKey) => {
    if (asking.current) return;
    asking.current = true;
    try {
      if (kind === 'appLock') {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: t('permissions.appLockPrompt'),
          // As on the lock screen: the passcode keeps the app reachable without biometrics.
          disableDeviceFallback: false,
        });
        const value = answerFromUnlock(result);
        answer('appLock', value);
        if (value === 'granted') setDraft({ appLock: true });
      } else {
        answer(kind, answerFromRequest(await requestSystemPermission(kind)));
      }
    } finally {
      asking.current = false;
    }
  };

  const finish = () => {
    if (finishing.current) return;
    finishing.current = true;
    setSaving(true);
    const wrote = finishOnboarding(db, repos, kv, {
      draft,
      translate: (key) => t(`seed.${key}`),
      defaultName,
      today: todayLocal(),
      completedAt: new Date().toISOString(),
      timeZone: systemTimeZone(),
    });
    if (!wrote) {
      // D3: nothing was written («Rivedi la configurazione iniziale», or a sync came first), so there is
      // nothing to sum up.
      enterTabs(router);
      return;
    }
    // D2: «Tutto pronto» with nothing under it, so no swipe or back reaches a step that writes again.
    if (router.canDismiss()) router.dismissAll();
    router.replace(FIRST_RUN_ROUTES.done);
  };

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-start"
          label={step.actionLabel}
          loading={saving}
          onPress={finish}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.permissionsTitle')}
        body={t('onboarding.permissionsBody')}
      />
      {/* Nothing until the first OS read: a granted row must not open for a frame first. */}
      {system.states === null ? null : (
        <>
          <StepChunk>
            <PermissionsList
              answers={answers}
              onActivate={(kind) => {
                void activate(kind);
              }}
              onLater={(kind) => answer(kind, 'later')}
              onOpenSettings={openSystemSettings}
            />
          </StepChunk>
          <StepChunk index={CHUNK.content + 1}>
            <Text size="caption" color="textFaint" style={{ marginTop: 12 }}>
              {t('onboarding.permissionsNote')}
            </Text>
          </StepChunk>
        </>
      )}
    </Screen>
  );
}
```

- [x] **Step 6: Type the new route**

From `apps/mobile`, start Metro in the background:

```bash
cd apps/mobile && eval "$(fnm env)" && fnm use 22 && npx expo start --port 8090
```

Wait until this prints a number above 0, then stop Metro:

```bash
grep -c "/done" apps/mobile/.expo/types/router.d.ts
```

- [x] **Step 7: Typecheck, test and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter mobile test -- src/features/onboarding`
Expected: PASS.

```bash
git add -- apps/mobile/src/features/onboarding/steps.ts "apps/mobile/app/(onboarding)/done.tsx"
git commit -m "feat(mobile): first-run steps from core and the «Tutto pronto» screen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/src/features/onboarding/state.tsx apps/mobile/src/features/onboarding/steps.ts "apps/mobile/app/(onboarding)/done.tsx" "apps/mobile/app/(onboarding)/_layout.tsx" "apps/mobile/app/(onboarding)/permissions.tsx"
```

---

### Task 4: The chooser, the period and the cycle day

**Files:**
- Modify: `apps/mobile/app/(onboarding)/start.tsx` (whole file)
- Modify: `apps/mobile/app/(onboarding)/period.tsx` (whole file, lines 1–102)
- Modify: `apps/mobile/app/(onboarding)/cycle-day.tsx` (whole file, lines 1–111)

- [x] **Step 1: Replace `start.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/start.tsx` with:

```tsx
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useServer } from '../../src/auth/ServerProvider';
import { Card } from '../../src/components/Card';
import { IconBox, ListRow } from '../../src/components/ListRow';
import { Screen } from '../../src/components/Screen';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29, the first step (redesign 3.7, E7): where the data comes from. Dot 1 of the first run (A1).
 * Asked first because the answer changes the steps — an import brings its own accounts and
 * categories, and a backup brings everything. A tap answers and goes on: the step has no button (D9).
 */
export default function StartStep() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { setDraft } = useOnboarding();
  const { status } = useServer();
  // Both paths go on to the period step.
  const step = useFirstRunStep('start');
  // The icons of the same rows in Profilo (D9).
  const lead = (name: IconName) => <IconBox name={name} colour={theme.palette.textMuted} />;

  return (
    <Screen>
      {/* Reached from the phone door (signed out, nothing saved yet), the way back to the welcome
          stays open. After a sign-in there is none: going back would mean leaving the account. */}
      <StepHeader
        back={status === 'signed-out'}
        step={step.position}
        title={t('onboarding.startTitle')}
        body={t('onboarding.startBody')}
      />
      <StepChunk>
        <Card padded={false}>
          <View style={{ paddingHorizontal: theme.layout.cardPadding, paddingVertical: 4 }}>
            <View style={{ paddingVertical: 5 }}>
              <ListRow
                testID="onboarding-start-fresh"
                title={t('onboarding.startFresh')}
                subtitle={t('onboarding.startFreshHint')}
                leading={lead('plus')}
                onPress={() => {
                  setDraft({ path: 'fresh', importPlan: null });
                  step.goNext();
                }}
                chevron
              />
            </View>
            <View style={{ height: 1, backgroundColor: theme.palette.border }} />
            <View style={{ paddingVertical: 5 }}>
              <ListRow
                testID="onboarding-start-import"
                title={t('onboarding.startImport')}
                subtitle={t('onboarding.startImportHint')}
                subtitleLines={2}
                leading={lead('arrowDL')}
                onPress={() => {
                  setDraft({ path: 'import' });
                  step.goNext();
                }}
                chevron
              />
            </View>
            <View style={{ height: 1, backgroundColor: theme.palette.border }} />
            <View style={{ paddingVertical: 5 }}>
              <ListRow
                testID="onboarding-start-restore"
                title={t('onboarding.startRestore')}
                subtitle={t('onboarding.startRestoreHint')}
                subtitleLines={2}
                leading={lead('inbox')}
                // The backup carries its own settings, so the boot router takes it to the tabs. As today.
                onPress={() => router.push('/profile/restore')}
                chevron
              />
            </View>
          </View>
        </Card>
      </StepChunk>
    </Screen>
  );
}
```

- [x] **Step 2: Replace `period.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/period.tsx` with:

```tsx
import { PERIOD_KINDS, type PeriodKind, periodContaining, todayLocal } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChoiceTiles } from '../../src/components/form';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29: how the user tracks spending, as the mockup's tiles (redesign 3.7, D5), in `PERIOD_KINDS` order (A15).
 * The month is the default (E8). The pay cycle asks a second question on a screen of its own (`cycle-day`), so the
 * dots and the next step follow the tile.
 */
export default function PeriodStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft, setDraft } = useOnboarding();
  const [kind, setKind] = useState<PeriodKind>(draft.periodKind);
  const step = useFirstRunStep('period', kind);
  const today = useMemo(() => todayLocal(), []);
  // D8: every kind shows what it means today; the pay cycle with the draft's day.
  const range = periodContaining({ kind, startDay: draft.cycleStartDay }, today);

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-period-continue"
          label={step.actionLabel}
          onPress={() => {
            setDraft({ periodKind: kind });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.periodTitle')}
        body={t('onboarding.periodBody')}
      />
      <StepChunk>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('period.kind')}>
          <ChoiceTiles
            tiles={PERIOD_KINDS.map((value) => ({
              value,
              title: t(`period.kind_${value}`),
              note: t(`period.kindBody_${value}`),
              testID: `onboarding-period-${value}`,
            }))}
            selected={kind}
            onSelect={setKind}
          />
        </View>
      </StepChunk>
      <StepChunk index={CHUNK.content + 1}>
        {/* The mockup's `.xtl`: what the choice means today, in a raised box under the tiles. */}
        <View
          style={{
            marginTop: 12,
            paddingHorizontal: theme.layout.cardPadding,
            paddingVertical: 12,
            borderRadius: theme.radii.input,
            backgroundColor: theme.palette.raised,
          }}
        >
          <Text color="textMuted" size="footnote">
            {t('onboarding.periodTimeline', {
              start: formatDayMonth(range.start, locale),
              end: formatDayMonth(range.end, locale),
            })}
          </Text>
        </View>
      </StepChunk>
    </Screen>
  );
}
```

- [x] **Step 3: Replace `cycle-day.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/cycle-day.tsx` with:

```tsx
import { CYCLE_START_DAY_CHOICES, periodContaining, todayLocal } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/** The grid lays the choices out a week to a row, as a calendar does. */
const DAYS_PER_ROW = 7;

/** `CYCLE_START_DAY_CHOICES` (redesign 3.7 E9) in rows: the app never writes the last day itself. */
const ROWS = Array.from(
  { length: Math.ceil(CYCLE_START_DAY_CHOICES.length / DAYS_PER_ROW) },
  (_, row) => CYCLE_START_DAY_CHOICES.slice(row * DAYS_PER_ROW, (row + 1) * DAYS_PER_ROW),
);

/**
 * §6.29, only for the pay cycle: the day it starts. A step and a dot of its own (redesign 3.7, E7).
 */
export default function CycleDayStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('cycleDay');
  const [day, setDay] = useState(draft.cycleStartDay);
  const today = useMemo(() => todayLocal(), []);
  const range = periodContaining({ kind: 'cycle', startDay: day }, today);

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-cycle-day-continue"
          label={step.actionLabel}
          onPress={() => {
            setDraft({ cycleStartDay: day });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.cycleTitle')}
        body={t('onboarding.cycleBody')}
      />
      <StepChunk>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('period.cycleStartDay')}
          style={{ gap: 6 }}
        >
          {ROWS.map((row) => (
            <View key={row[0]} style={{ flexDirection: 'row', gap: 6 }}>
              {row.map((value) => {
                const selected = value === day;
                return (
                  <Pressable
                    key={value}
                    testID={`onboarding-cycle-day-${value}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={String(value)}
                    // Seven equal keys fill the row.
                    hitSlop={3}
                    onPress={() => setDay(value)}
                    style={({ pressed }) => ({
                      flex: 1,
                      height: 40,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: theme.radii.chipSmall,
                      backgroundColor: selected ? theme.palette.accent : theme.palette.raised,
                      transform: [{ scale: pressed ? 0.96 : 1 }],
                    })}
                  >
                    <Text size="footnote" tabular color={selected ? 'onAccent' : 'text'}>
                      {value}
                    </Text>
                  </Pressable>
                );
              })}
              {/* A short last row keeps its keys the width of the keys above. */}
              {Array.from({ length: DAYS_PER_ROW - row.length }, (_, index) => (
                // Empty cells never reorder; the position is the identity.
                // biome-ignore lint/suspicious/noArrayIndexKey: positional by nature
                <View key={`pad-${index}`} style={{ flex: 1 }} />
              ))}
            </View>
          ))}
        </View>
      </StepChunk>
      <StepChunk index={CHUNK.content + 1}>
        <View
          style={{
            marginTop: 12,
            paddingHorizontal: theme.layout.cardPadding,
            paddingVertical: 12,
            borderRadius: theme.radii.input,
            backgroundColor: theme.palette.raised,
          }}
        >
          <Text color="textMuted" size="footnote">
            {t('onboarding.cycleTimeline', {
              start: formatDayMonth(range.start, locale),
              end: formatDayMonth(range.end, locale),
            })}
          </Text>
        </View>
      </StepChunk>
    </Screen>
  );
}
```

- [x] **Step 4: Check that no 28 is left**

Run: `rtk proxy grep -rn "28" "apps/mobile/app/(onboarding)" apps/mobile/src/features/onboarding`
Expected: no match (E9: no hard-coded 28 in the app). A comment counts too: the comment above `ROWS` names the
constant, not its last day.

- [x] **Step 5: Typecheck, lint and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm exec biome check "apps/mobile/app/(onboarding)"`
Expected: no `lint/…` line. If Biome reports only the order of imports or the format, run it with `--write`.

```bash
git commit -m "feat(mobile): chooser, period and cycle day of redesign v2" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/mobile/app/(onboarding)/start.tsx" "apps/mobile/app/(onboarding)/period.tsx" "apps/mobile/app/(onboarding)/cycle-day.tsx"
```

---

### Task 5: The account, the balance and the categories

**Files:**
- Modify: `apps/mobile/app/(onboarding)/account-details.tsx` (whole file, lines 1–70)
- Modify: `apps/mobile/app/(onboarding)/balance.tsx` (whole file, lines 1–118)
- Modify: `apps/mobile/app/(onboarding)/categories.tsx` (whole file, lines 1–91)
- Modify: `apps/mobile/src/features/onboarding/state.tsx` (the import block and the `accountType` field)
- Delete: `apps/mobile/src/features/accounts/AccountTypeGrid.tsx`

- [x] **Step 1: Narrow the draft's account type**

In `apps/mobile/src/features/onboarding/state.tsx`, replace the import block:

```tsx
import {
  type AccountType,
  type CurrencyCode,
  FIRST_RUN_DEFAULTS,
  type FirstRunPath,
  type ImportPlan,
  type PeriodKind,
} from '@saldo/core';
```

with:

```tsx
import {
  type CurrencyCode,
  FIRST_RUN_DEFAULTS,
  type FirstRunAccountType,
  type FirstRunPath,
  type ImportPlan,
  type PeriodKind,
} from '@saldo/core';
```

Replace:

```tsx
  accountType: AccountType;
```

with:

```tsx
  /** One of the four tiles (redesign 3.7, E10). A credit card comes later, from «Nuovo conto». */
  accountType: FirstRunAccountType;
```

- [x] **Step 2: Replace `account-details.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/account-details.tsx` with:

```tsx
import { accountNameForType, FIRST_RUN_ACCOUNT_TYPES, type FirstRunAccountType } from '@saldo/core';
import { accountTypeColorIndex, accountTypeIcons } from '@saldo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChoiceTiles } from '../../src/components/form';
import { Screen } from '../../src/components/Screen';
import { TextField } from '../../src/components/TextField';
import { InfoButton } from '../../src/features/guide/InfoButton';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useDefaultAccountName, useFirstRunStep } from '../../src/features/onboarding/steps';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29: what the first account *is* (redesign 3.7, E10). The four tiles first, then the name, which follows the
 * type until the user types one (`accountNameForType`, D6). Its balance and currency are the next step.
 */
export default function AccountDetailsStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('account');
  const defaultName = useDefaultAccountName();
  const [type, setType] = useState<FirstRunAccountType>(draft.accountType);
  // An empty draft name is the default of the type (A3): show it, so the user sees what will be saved.
  const [name, setName] = useState(
    draft.accountName.length > 0 ? draft.accountName : defaultName(draft.accountType),
  );

  const pick = (next: FirstRunAccountType) => {
    setName(accountNameForType({ name, from: type, to: next, defaultName }));
    setType(next);
  };

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-account-continue"
          label={step.actionLabel}
          onPress={() => {
            // As typed: the write trims it, and an empty name takes the default (A3).
            setDraft({ accountName: name, accountType: type });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.accountTitle')}
        body={t('onboarding.accountBody')}
      />
      <StepChunk>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text size="footnote" color="textMuted">
              {t('onboarding.accountType')}
            </Text>
            <InfoButton concept="accountTypes" />
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('onboarding.accountType')}>
            <ChoiceTiles
              tiles={FIRST_RUN_ACCOUNT_TYPES.map((value) => ({
                value,
                title: t(`accountTypes.${value}`),
                note: t(`accounts.typeHint.${value}`),
                icon: accountTypeIcons[value],
                colour: theme.categoryColor(accountTypeColorIndex[value]),
                testID: `onboarding-account-type-${value}`,
              }))}
              selected={type}
              onSelect={pick}
            />
          </View>
        </View>
      </StepChunk>
      <StepChunk index={CHUNK.content + 1}>
        <View style={{ marginTop: 16 }}>
          <TextField
            testID="onboarding-account-name"
            label={t('onboarding.accountName')}
            placeholder={defaultName(type)}
            value={name}
            onChangeText={setName}
          />
        </View>
      </StepChunk>
    </Screen>
  );
}
```

- [x] **Step 3: Replace `balance.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/balance.tsx` with:

```tsx
import type { CurrencyCode } from '@saldo/core';
import { currencyName } from '@saldo/i18n';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountInput } from '../../src/components/AmountInput';
import { CurrencySheet } from '../../src/components/CurrencySheet';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';

/**
 * §6.29: the current balance, on its own so the amount gets the whole screen. The currency is one line under it,
 * «Valuta: Euro · EUR Cambia», as the mockup draws it (redesign 3.7, D10). The typed amount stays readable in
 * hidden mode, as every amount field does (D4).
 */
export default function BalanceStep() {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('balance');
  const [buffer, setBuffer] = useState(draft.balanceBuffer);
  const [currency, setCurrency] = useState<CurrencyCode>(draft.currency);
  const [pickingCurrency, setPickingCurrency] = useState(false);
  const name = currencyName(currency, locale);

  // The keypad stays up on this step, so its tall key is what continues the flow (§5.1).
  const goOn = () => {
    setDraft({ balanceBuffer: buffer, currency });
    step.goNext();
  };

  return (
    <Screen
      footer={
        <StepFooter testID="onboarding-balance-continue" label={step.actionLabel} onPress={goOn} />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.balanceTitle')}
        body={t('onboarding.balanceBody')}
      />
      <StepChunk>
        <AmountInput
          testID="onboarding-balance-amount"
          buffer={buffer}
          onChange={setBuffer}
          currency={currency}
          locale={locale}
          autoFocus
          label={t('onboarding.accountBalance')}
          doneLabel={t('common.done')}
          allowNegative
          negativeLabel={t('common.negative')}
          keypadPinned
          keypadActionLabel={step.actionLabel}
          onKeypadAction={goOn}
        />
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            marginTop: 10,
          }}
        >
          <Text size="footnote" color="textMuted">
            {t('onboarding.currencyLine', { name, code: currency })}
          </Text>
          <Pressable
            testID="onboarding-balance-currency"
            accessibilityRole="button"
            accessibilityLabel={`${t('onboarding.accountCurrency')}: ${name}`}
            hitSlop={12}
            onPress={() => setPickingCurrency(true)}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Text size="footnote" weight="medium">
              {t('recurrence.change')}
            </Text>
          </Pressable>
        </View>
      </StepChunk>
      <CurrencySheet
        visible={pickingCurrency}
        onClose={() => setPickingCurrency(false)}
        value={currency}
        onSelect={setCurrency}
      />
    </Screen>
  );
}
```

- [x] **Step 4: Replace `categories.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/categories.tsx` with:

```tsx
import { PICKABLE_SEED_CATEGORIES } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChipGroup } from '../../src/components/form';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { CHUNK, StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29: the 12 categories of §4.2 as the mockup's chips, all selected at first (redesign 3.7, E11, D7). The
 * permissions step comes next on the phone, so this button reads «Continua».
 */
export default function CategoriesStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('categories');
  const [selected, setSelected] = useState<string[]>(draft.selectedCategoryKeys);

  const toggle = (key: string) =>
    setSelected((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-categories-continue"
          label={step.actionLabel}
          onPress={() => {
            setDraft({ selectedCategoryKeys: selected });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.categoriesTitle')}
        body={t('onboarding.categoriesBody')}
      />
      <StepChunk>
        <ChipGroup
          options={PICKABLE_SEED_CATEGORIES.map((category) => ({
            value: category.nameKey,
            label: t(`seed.${category.nameKey}`),
            icon: category.icon as IconName,
            colour: theme.categoryColor(category.colorIndex),
          }))}
          selected={selected}
          onToggle={toggle}
        />
      </StepChunk>
      <StepChunk index={CHUNK.content + 1}>
        <Text size="footnote" color="textFaint" style={{ marginTop: 12 }}>
          {t('onboarding.categoriesSelected', { count: selected.length })}
        </Text>
      </StepChunk>
    </Screen>
  );
}
```

- [x] **Step 5: Delete `AccountTypeGrid`**

Run: `git grep -n "AccountTypeGrid" -- apps`
Expected: only `apps/mobile/src/features/accounts/AccountTypeGrid.tsx` itself.

```bash
git rm -- apps/mobile/src/features/accounts/AccountTypeGrid.tsx
```

- [x] **Step 6: Typecheck, test, lint and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter mobile test -- src/features/onboarding`
Expected: PASS.

Run: `rtk proxy pnpm exec biome check "apps/mobile/app/(onboarding)" apps/mobile/src/features/onboarding`
Expected: no `lint/…` line.

```bash
git commit -m "feat(mobile): account tiles, balance and category chips of redesign v2" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/mobile/app/(onboarding)/account-details.tsx" "apps/mobile/app/(onboarding)/balance.tsx" "apps/mobile/app/(onboarding)/categories.tsx" apps/mobile/src/features/onboarding/state.tsx apps/mobile/src/features/accounts/AccountTypeGrid.tsx
```

---

### Task 6: The import path

**Files:**
- Modify: `apps/mobile/app/(onboarding)/import-currency.tsx` (whole file, lines 1–52)
- Modify: `apps/mobile/app/(onboarding)/import-file.tsx` (whole file, lines 1–40)
- Modify: `apps/mobile/app/(onboarding)/import-balances.tsx` (whole file, lines 1–90)
- Modify: `apps/mobile/src/features/onboarding/state.tsx` (remove `ONBOARDING_STEPS`)

The import path keeps the 3.6g `ImportWizard` (E13). Only the dots, the labels and the next route change.

- [x] **Step 1: Replace `import-currency.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/import-currency.tsx` with:

```tsx
import type { CurrencyCode } from '@saldo/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../../src/components/Card';
import { CurrencyChips } from '../../src/components/CurrencyChips';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { Text } from '../../src/theme/Text';

/**
 * §6.29, import path: the currency, before the file. The preview needs it — a row in another
 * currency is an error (§11.3) — and amounts are read at its scale.
 */
export default function ImportCurrencyStep() {
  const { t } = useTranslation();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('importCurrency');
  const [currency, setCurrency] = useState<CurrencyCode>(draft.currency);

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-import-currency-continue"
          label={step.actionLabel}
          onPress={() => {
            // A plan read at another currency's scale no longer holds.
            setDraft(currency === draft.currency ? { currency } : { currency, importPlan: null });
            step.goNext();
          }}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.importCurrencyTitle')}
        body={t('onboarding.importCurrencyBody')}
      />
      <StepChunk>
        <Card>
          <Text size="footnote" color="textMuted">
            {t('onboarding.accountCurrency')}
          </Text>
          <CurrencyChips value={currency} onChange={setCurrency} />
        </Card>
      </StepChunk>
    </Screen>
  );
}
```

- [x] **Step 2: Replace `import-file.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/import-file.tsx` with:

```tsx
import { useTranslation } from 'react-i18next';
import { Screen } from '../../src/components/Screen';
import { ImportWizard } from '../../src/features/import/ImportWizard';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';

/**
 * §6.29, import path: the §11.3 wizard of 3.6g, kept in the draft instead of written. One dot for File, Colonne and
 * Anteprima (redesign 3.7, A1); the wizard shows those three itself (D11).
 */
export default function ImportFileStep() {
  const { t } = useTranslation();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('importFile');

  return (
    <Screen>
      <StepHeader
        step={step.position}
        title={t('onboarding.importFileTitle')}
        body={t('onboarding.importFileBody')}
      />
      <StepChunk>
        <ImportWizard
          currency={draft.currency}
          steps
          // Nothing exists yet: every account, category and tag in the file is new.
          context={() => ({
            accounts: [],
            categories: [],
            tags: [],
            existingFingerprints: new Set(),
          })}
          confirmLabel={() => step.actionLabel}
          onConfirm={(importPlan) => {
            setDraft({ importPlan });
            step.goNext();
          }}
        />
      </StepChunk>
    </Screen>
  );
}
```

- [x] **Step 3: Replace `import-balances.tsx`**

Replace the whole file `apps/mobile/app/(onboarding)/import-balances.tsx` with:

```tsx
import { getCurrency, importedBalances, minorToAmountBuffer, todayLocal } from '@saldo/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountInput } from '../../src/components/AmountInput';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { StepFooter } from '../../src/features/onboarding/StepFooter';
import { StepChunk, StepHeader } from '../../src/features/onboarding/StepHeader';
import { useOnboarding } from '../../src/features/onboarding/state';
import { useFirstRunStep } from '../../src/features/onboarding/steps';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * §6.29, import path: today's balance of every imported account. Each field starts at what the
 * history adds up to, so «Continua» untouched keeps the file as the whole story; a different number
 * becomes the opening balance that reaches it (§6.22), written by «Inizia» on the permissions step.
 * The fields stay readable in hidden mode, as every amount field does (redesign 3.7, D4).
 */
export default function ImportBalancesStep() {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { draft, setDraft } = useOnboarding();
  const step = useFirstRunStep('importBalances');
  const plan = draft.importPlan;
  const { minorDigits } = getCurrency(draft.currency);
  const today = useMemo(() => todayLocal(), []);
  const imported = useMemo(
    () => (plan === null ? new Map<string, number>() : importedBalances(plan, today)),
    [plan, today],
  );
  const [buffers, setBuffers] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      [...imported].map(([name, balance]) => [name, minorToAmountBuffer(balance, minorDigits)]),
    ),
  );
  // The keypad stays up on this step, so its tall key is what continues the flow (§5.1).
  const goOn = () => {
    setDraft({ importBalanceBuffers: buffers });
    step.goNext();
  };

  return (
    <Screen
      footer={
        <StepFooter
          testID="onboarding-import-balances-continue"
          label={step.actionLabel}
          disabled={plan === null}
          onPress={goOn}
        />
      }
    >
      <StepHeader
        step={step.position}
        title={t('onboarding.importBalancesTitle')}
        body={t('onboarding.importBalancesBody')}
      />

      <StepChunk>
        <View style={{ gap: theme.layout.cardGap }}>
          {[...imported.keys()].map((name) => (
            <Card key={name}>
              <Text size="footnote" color="textMuted">
                {name}
              </Text>
              <View style={{ marginTop: 6 }}>
                <AmountInput
                  buffer={buffers[name] ?? ''}
                  onChange={(buffer) => setBuffers((current) => ({ ...current, [name]: buffer }))}
                  currency={draft.currency}
                  locale={locale}
                  label={name}
                  doneLabel={t('common.done')}
                  allowNegative
                  negativeLabel={t('common.negative')}
                  keypadPinned
                  keypadActionLabel={step.actionLabel}
                  onKeypadAction={goOn}
                />
              </View>
            </Card>
          ))}
        </View>
      </StepChunk>
    </Screen>
  );
}
```

- [x] **Step 4: Remove `ONBOARDING_STEPS`**

Run: `git grep -n "ONBOARDING_STEPS" -- apps`
Expected: only the definition in `apps/mobile/src/features/onboarding/state.tsx`.

In `apps/mobile/src/features/onboarding/state.tsx`, delete these lines and the empty line after them:

```tsx
/** Every numbered step on either path: period, two of the path's own, balance(s), permissions. */
export const ONBOARDING_STEPS = 5;
```

- [x] **Step 5: Typecheck, test, lint and commit**

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: no `error TS`.

Run: `rtk proxy pnpm --filter mobile test -- src/features/onboarding src/features/import`
Expected: PASS.

Run: `rtk proxy pnpm exec biome check "apps/mobile/app/(onboarding)" apps/mobile/src/features/onboarding`
Expected: no `lint/…` line.

```bash
git commit -m "feat(mobile): import path of the redesign v2 first run" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "apps/mobile/app/(onboarding)/import-currency.tsx" "apps/mobile/app/(onboarding)/import-file.tsx" "apps/mobile/app/(onboarding)/import-balances.tsx" apps/mobile/src/features/onboarding/state.tsx
```

---

### Task 7: The phone's handoff with `/auth/mobile` (E16, check only)

**Files:** none changed. Plan 3.7b owns `apps/web/app/auth/mobile/**`.

Sign in and register stay on the browser page `/auth/mobile` (POC §9.3). Plan 3.7b moves its register steps to the
E1 order (invite code → name and email → passkey). This task checks that the phone does not depend on that order.

- [x] **Step 1: Read what the phone sends and reads**

Run:

```bash
git grep -n "searchParams" -- apps/mobile/src/auth/link.ts
git grep -n "mode" -- apps/mobile/src/auth/session.ts apps/mobile/src/features/server/useServerSignIn.ts
```

Expected:

- `authorizeUrl` (`apps/mobile/src/auth/link.ts:59-68`) sets only `redirect_uri`, `state` and `mode` (`'login'` or
  `'register'`) on `/auth/mobile`.
- `callbackParams` (`link.ts:74-81`) reads only `ott` and `state` from the redirect.
- `signIn` (`apps/mobile/src/auth/session.ts:57-100`) checks `state` and exchanges `ott`. Nothing reads a step name,
  a step count or the order of the register fields.

- [x] **Step 2: Read what the page reads**

Run:

```bash
git grep -n "params.mode\|redirect_uri\|params.state" -- apps/web/app/auth/mobile/page.tsx
git grep -n "searchParams.set" -- apps/web/app/auth/mobile/MobileAuth.tsx
```

Expected: the page reads `redirect_uri`, `state` and `mode` (`mode === 'register'` opens the register flow when
registration is open), and `MobileAuth.tsx` sets `ott` and `state` on the redirect. If plan 3.7b already changed these
files, the same four names must still be there.

- [x] **Step 3: Write the result in «Report»**

Write in «Report», item 3:

- The phone needs no change for the E1 order (D15).
- The contract that plan 3.7b must keep: `/auth/mobile` accepts `redirect_uri`, `state` and `mode=login|register`;
  it ends with a redirect to `redirect_uri` that carries `ott` and the same `state`; «Riprova» after a failed handoff
  (`web.auth.handoffFailed*`) stays on the page.
- After a register, the phone's first sync comes back empty, the boot router opens `/start` (no «Indietro», because
  the session is signed in), and the first run of this plan follows.

If a step finds something else, stop and report it. Do not change a web file.

---

### Task 8: Maestro flows

**Files:**
- Modify: `apps/mobile/maestro/onboarding-and-first-expense.yaml:34-56`, `:73-75`, `:77-103`
- Modify: `apps/mobile/maestro/budget.yaml:47-49`, `:92-93`
- Modify: `apps/mobile/maestro/guide.yaml:1-8`, `:21`

The flows read English text. The values below come from `packages/i18n/src/locales/en.ts`: «Step {{current}} of
{{total}}» (`onboarding.step`), «Main account» and «Cash» (`accounts.namePlaceholder`), «Currency: {{name}} ·
{{code}}» (`onboarding.currencyLine`), «{{count}} selected» (`onboarding.categoriesSelected`), «All set»
(`onboarding.doneTitle`), «Go to Home» (`onboarding.goHome`). The fresh path with the month has six dots: the chooser,
the period, the account, the balance, the categories, the permissions. «Step N of 6» is not drawn as text:
`StepSegments` gives it as the `accessibilityLabel` of the progress bar (`StepSegments.tsx:26`), and Maestro matches
`text` against that label on iOS. If a run shows that Maestro does not find it, delete the two
`assertVisible: "Step …"` lines and write that in «Report».

- [x] **Step 1: `onboarding-and-first-expense.yaml`, the chooser to the account**

Replace lines 34–56 (from `# Before step 1 — where the data comes from.` to the `tapOn` of
`onboarding-account-continue`) with:

```yaml
# Dot 1 of 6 — where the data comes from (redesign 3.7, A1). This flow starts from scratch. The wait
# is long because a freshly signed-in device shows the "first sync" spinner until a cycle comes back.
- extendedWaitUntil:
    visible:
      id: "onboarding-start-fresh"
    timeout: 30000
- assertVisible: "Step 1 of 6"
- tapOn:
    id: "onboarding-start-fresh"

# Dot 2 of 6 — how you track spending. The month is already selected (`FIRST_RUN_DEFAULTS` of
# `@saldo/core`), so there is nothing to choose.
- assertVisible:
    id: "onboarding-period-month"
- tapOn:
    id: "onboarding-period-continue"

# Dot 3 of 6 — the first account. The name follows the type until the user types one (E10): it
# starts as «Main account», becomes «Cash» on the cash tile, and comes back on the bank tile.
- assertVisible:
    id: "onboarding-account-name"
    text: "Main account"
- tapOn:
    id: "onboarding-account-type-cash"
- assertVisible:
    id: "onboarding-account-name"
    text: "Cash"
- tapOn:
    id: "onboarding-account-type-checking"
- assertVisible:
    id: "onboarding-account-name"
    text: "Main account"
- tapOn:
    id: "onboarding-account-name"
- eraseText
- inputText: "Maestro account"
# Return closes the keyboard; the footer's «Continue» sits under it otherwise. `hideKeyboard` fails on iOS.
- pressKey: Enter
- tapOn:
    id: "onboarding-account-continue"
```

- [x] **Step 2: `onboarding-and-first-expense.yaml`, the balance and the categories**

Replace line 58 (`# Step 3 of 5 — opening balance, typed on Saldo's own keypad (D23). The pad is pinned open on this`)
with:

```yaml
# Dot 4 of 6 — opening balance, typed on Saldo's own keypad (D23). The pad is pinned open on this
```

After the `tapOn` of `onboarding-balance-amount` (lines 60–61), add:

```yaml
- assertVisible: "Currency: Euro · EUR"
```

Replace lines 73–75:

```yaml
# Step 4 of 5 — the category grid, every tile selected by default.
- tapOn:
    id: "onboarding-categories-continue"
```

with:

```yaml
# Dot 5 of 6 — the category chips, all 12 selected by default (E11).
- assertVisible: "12 selected"
- tapOn:
    id: "onboarding-categories-continue"
```

- [x] **Step 3: `onboarding-and-first-expense.yaml`, the permissions and «All set»**

Replace lines 77–80 (the comment that starts `# Step 5 of 5 — the permissions`) with:

```yaml
# Dot 6 of 6 — the permissions, one row open at a time. «Later» on each: the flow must not
# depend on a system prompt it cannot answer. On a fresh install all three rows are pending; a
# permission the OS already decided starts closed and has no «Later». «Start» writes settings,
# the account and the categories, then «All set» replaces every step (redesign 3.7, D2).
- assertVisible: "Step 6 of 6"
```

Replace lines 102–106:

```yaml
- tapOn:
    id: "onboarding-start"

# The first-run intro (§6.40), over the tabs once per finished onboarding. «Continua» is its only
# button.
```

with:

```yaml
- tapOn:
    id: "onboarding-start"

# «All set» (redesign 3.7): what «Start» wrote, in one sentence. No dots, no «Back».
- extendedWaitUntil:
    visible:
      id: "onboarding-done"
    timeout: 20000
- assertVisible: "All set"
- assertVisible: "Maestro account with .* 12 categories.*"
- assertNotVisible:
    id: "back-button"
- takeScreenshot: onboarding-done
- tapOn:
    id: "onboarding-go-home"

# The first-run intro (§6.40), over the tabs once per finished onboarding (Q8). «Continue» is its
# only button.
```

- [x] **Step 4: `budget.yaml`**

In `apps/mobile/maestro/budget.yaml`, replace lines 47–49:

```yaml
- tapOn:
    id: "onboarding-account-name"
- inputText: "Maestro account"
```

with:

```yaml
# The name starts as the default of the type («Main account», redesign 3.7 E10): erase it first.
- tapOn:
    id: "onboarding-account-name"
- eraseText
- inputText: "Maestro account"
```

Then replace the two lines (92–93 before the edit above, 94–95 after it):

```yaml
- tapOn:
    id: "onboarding-start"
```

with:

```yaml
- tapOn:
    id: "onboarding-start"
# «All set» (redesign 3.7) comes before Home.
- extendedWaitUntil:
    visible:
      id: "onboarding-go-home"
    timeout: 20000
- tapOn:
    id: "onboarding-go-home"
```

- [x] **Step 5: `guide.yaml`**

`guide.yaml` runs with `--seed` and never walks the first run. Only its comments change. Replace lines 6–8:

```yaml
# Run with --seed: the demo data gives the app a finished onboarding, so it opens on the tabs and
# the first-run intro is due. The flow does not tap «Continue» for the first time until it has
# checked the intro text.
```

with:

```yaml
# Run with --seed: the demo data gives the app a finished onboarding, so it opens on the tabs and
# the first-run intro is due. The flow does not tap «Continue» for the first time until it has
# checked the intro text. After a real first run the intro opens when «Go to Home» on «All set»
# opens the tabs (redesign 3.7, Q8): `onboarding-and-first-expense.yaml` walks that path.
```

Replace line 21:

```yaml
# The intro shows once per finished onboarding (§5.16). It opens over the tabs.
```

with:

```yaml
# The intro shows once per finished onboarding (§5.16). It opens over the tabs, after «All set».
```

- [x] **Step 6: Find every other flow that walks the first run**

Run: `git grep -ln "onboarding-\|welcome-phone" -- apps/mobile/maestro`
Expected: `budget.yaml` and `onboarding-and-first-expense.yaml`, and `guide.yaml` only through the comment of Step 5,
which names `onboarding-and-first-expense.yaml`. If another flow walks the first run, give it the same two changes
(erase the name; «All set» before Home) and add it to the commit.

- [ ] **Step 7: Run the flows**

Maestro cannot run on this machine. If a machine with a simulator is available, build the Release app once (see the
header of `apps/mobile/maestro/run.sh`), then run:

```bash
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/onboarding-and-first-expense.yaml
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/budget.yaml
apps/mobile/maestro/run.sh <udid> apps/mobile/maestro/guide.yaml --seed
```

Expected: each flow passes. Otherwise write «written, not run: no simulator» in «Report» and leave this step open.
Do not mark it done.

- [x] **Step 8: Commit**

```bash
git commit -m "test(mobile): Maestro flows of the redesign v2 first run" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- apps/mobile/maestro/onboarding-and-first-expense.yaml apps/mobile/maestro/budget.yaml apps/mobile/maestro/guide.yaml
```

---

### Task 9: The site, hidden mode, the unread keys, the gates

- [x] **Step 1: The site**

AGENTS.md: a change to a screen that the site shows needs the same change in
`apps/site/src/components/phone/screens/`. Spec 0.8a §04 lists the shown screens. Run:

```bash
ls apps/site/src/components/phone/screens
git grep -ln "onboarding\.\|welcome\|firstRun" -- apps/site/src/components/phone/screens
```

Expected: Accounts, Budgets, Card, Goals, Home, NewTransaction, Recap, Recurring, Stats, Transactions, and no match
of the grep. No first-run screen is shown (E17). This plan does not change `apps/site/**`. If a first-run screen
exists there, stop and report.

- [x] **Step 2: Hidden mode**

Run: `git grep -n "formatMoney\|AmountText\|useHiddenMoney" -- "apps/mobile/app/(onboarding)"`
Expected: one match, `useHiddenMoney` in `done.tsx`. No screen of the first run formats money another way (D4).

- [x] **Step 3: List the i18n keys that the phone no longer reads**

Do not delete keys: plan 3.7e does. For each key below, search the apps and the packages, the locale files
excluded:

```bash
git grep -n "seed\.firstAccount\|'firstAccount'\|accountNamePlaceholder" -- apps packages ':!packages/i18n/src/locales'
```

The phone stops reading:

- `seed.firstAccount` (`finish.ts` read it as `translate('firstAccount')`; A3).
- `onboarding.accountNamePlaceholder` (the name field's placeholder is the type's default now; D6).

Write in «Report» which of them still have a reader (the web of plan 3.7c may still read them) and which have none.
Also write that `AccountTypeGrid` (deleted) and `ONBOARDING_STEPS` (removed) have no reader.

- [x] **Step 4: Run the gates, unfiltered**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm --filter mobile typecheck
rtk proxy pnpm --filter mobile test
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.` in the lint output; no
TypeScript error; every phone test passes (Test Suites and Tests counts in «Report»). Plans 3.7b and 3.7c run in the
same checkout: a lint failure in `apps/web/**` is not from this plan. Then run
`rtk proxy pnpm exec biome check apps/mobile` and write its last lines in «Report».

- [ ] **Step 5: Look at the screens, if you can**

If a simulator is available, open the app on a fresh install and take one screenshot of each step (chooser, period,
cycle day, account, balance, categories, permissions, «Tutto pronto»), in the light and the dark theme. Check that no
text clips and that «Indietro» shows on top of each step but the chooser of a signed-in account and «Tutto pronto».
If no simulator is available, write «not looked at: no simulator» in «Report».

- [x] **Step 5b: Fill «Report», tick the steps and commit**

```bash
git commit -m "docs(plans): tick redesign 3.7d" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-06-redesign-3-7d-access-expo.md
```

---

## The 3.3–3.6 lessons, as steps of this plan

| Lesson | Where |
| --- | --- |
| Every write checks what it changes; a second «Inizia» writes nothing | Task 2 (`finishOnboarding` returns false and writes nothing when settings exist), D3 |
| A double tap does not write twice | Task 3 Step 5 (`finishing` ref) |
| No way back to a step that writes | D2, Task 3 Steps 4–5 (`dismissAll` + `replace`, `gestureEnabled: false`) |
| Hidden mode covers every money string | D4, Task 3 Step 3 (`useHiddenMoney`), Task 9 Step 2 |
| No rule in the app | Task 3 (`firstRunSteps` and friends), Task 5 (`accountNameForType`), Task 4 (`CYCLE_START_DAY_CHOICES`, Step 4 grep), Task 2 (`firstRunAccountName`) |
| The step heading is a header; each choice group is a labelled radio group | Task 1 (`accessibilityRole="header"` kept), Tasks 4–5 (`radiogroup` with a label) |
| List the keys that stop being read; do not delete them | Task 9 Step 3 |

---

## Report

Filled on 2026-12-06 by the agent that ran this plan.

1. **Commits** (branch `redesign/3-7-access`, not pushed):
   - `06840b98` feat(mobile): the onboarding frame of redesign v2 (Task 1)
   - `dfcfe150` feat(mobile): first account named and coloured after its type (Task 2)
   - `4e5b1ca9` feat(mobile): first-run steps from core and the «Tutto pronto» screen (Task 3)
   - `4e6c0faa` docs(plans): tick redesign 3.7d task 3 (the ticks of Task 3, see item 7)
   - `45d176df` feat(mobile): chooser, period and cycle day of redesign v2 (Task 4)
   - `077632fb` feat(mobile): account tiles, balance and category chips of redesign v2 (Task 5)
   - `32a04e61` feat(mobile): import path of the redesign v2 first run (Task 6)
   - `2cb95496` test(mobile): Maestro flows of the redesign v2 first run (Task 8)
   - The commit of this report: «docs(plans): tick redesign 3.7d» (Tasks 7 and 9).
2. **Gates** (unfiltered, Node 22):
   - `rtk proxy pnpm --filter mobile test`: `Test Suites: 39 passed, 39 total`, `Tests: 264 passed, 264 total`.
     `finish.test.ts` has 5 tests (3 new). Each new test failed first, with the three messages of Task 2 Step 2.
   - `rtk proxy pnpm --filter mobile typecheck`: `tsc --noEmit`, no `error TS`.
   - `rtk proxy pnpm exec biome check apps/mobile`: `Checked 397 files in 217ms. No fixes applied.` No `lint/…`
     line, no error.
   - `rtk proxy pnpm lint`: no `lint/…` line, but `Found 1 error.` and `× Some errors were emitted while running
     checks.` The one error is a format error in `apps/web/app/(auth)/recover/page.tsx`. That file belongs to plan
     3.7b, which another agent was running in this checkout at the same time. No error is in a path of this plan.
   - Maestro: `onboarding-and-first-expense.yaml`, `budget.yaml`, `guide.yaml`: written, not run: no simulator.
     Task 8 Step 7 stays open. Not proved by a run: `assertVisible: "Step 1 of 6"` and `"Step 6 of 6"` (the label
     of the progress bar), the `text` of the name field, and «Currency: Euro · EUR» while the keypad is up.
3. **Handoff check (Task 7).** The code agrees with the plan. The phone needs no change for the E1 order (D15).
   - The phone: `authorizeUrl` (`apps/mobile/src/auth/link.ts:59-68`) sets only `redirect_uri`, `state` and `mode`
     (`'login' | 'register'`) on `/auth/mobile`. `callbackParams` (`link.ts:74-81`) reads only `ott` and `state`.
     `signIn` (`apps/mobile/src/auth/session.ts:57-100`) checks that `state` is the one it sent, then exchanges
     `ott` with `client.oneTimeToken.verify`. Nothing reads a step name, a step count or the order of the fields.
   - The page today: `page.tsx` reads `redirect_uri`, `state` and `mode`, refuses an empty `redirect_uri` or
     `state`, and checks `redirect_uri` with `validateRedirectUri` against `APP_REDIRECT_SCHEMES`.
     `mode === 'register' && canRegister` opens the register flow, any other value opens the sign in.
     `MobileAuth.tsx:134-135` sets `ott` and `state` on the redirect. A failed token mint shows `handoff_failed`
     with «Riprova» on the page.
   - **The contract that plan 3.7b must keep:** `/auth/mobile` accepts `redirect_uri`, `state` and
     `mode=login|register`. It validates `redirect_uri` on the server before any ceremony. It ends with a redirect
     to `redirect_uri` that carries `ott` (a Better Auth one-time token that `oneTimeToken.verify` accepts) and the
     same `state`. «Riprova» after a failed handoff (`web.auth.handoffFailed*`) stays on the page.
   - After a register, the phone's first sync comes back empty, the boot router (`app/index.tsx`, `onboarding`)
     opens `/start` with no «Indietro» (the session is `signed-in`), and the first run of this plan follows.
4. **Site check (Task 9 Step 1).** `apps/site/src/components/phone/screens` holds Accounts, Budgets, Card, Goals,
   Home, NewTransaction, Recap, Recurring, Stats and Transactions. The grep finds no match. No first-run screen is
   shown (E17). No site change.
5. **Keys that the phone no longer reads (Task 9 Step 3).**
   - `seed.firstAccount`: no phone reader. Readers left: `apps/web/src/server/write/onboarding.ts:95` and
     `apps/web/e2e/home-stats.spec.ts:153` (plan 3.7c may change them).
   - `onboarding.accountNamePlaceholder`: no phone reader. Readers left: `apps/web/app/onboarding/page.tsx:65` and
     `apps/web/app/onboarding/OnboardingFlow.tsx:42`, `:253`.
   - `AccountTypeGrid` (deleted) and `ONBOARDING_STEPS` (removed): no reader in `apps` or `packages`.
   - Hidden mode (Task 9 Step 2): the only match is `useHiddenMoney` in `done.tsx` (its import and its call).
6. **Screens (Task 9 Step 5):** not looked at: no simulator. Step 5 stays open.
7. **Where this run did not follow the plan, and why:**
   - Task 4 Step 3: the comment above `ROWS` in `cycle-day.tsx` said «1–28», so the grep of Step 4 found a match.
     The comment now names only the constant. The plan text of Step 3 and Step 4 is changed to match.
   - Task 8 Step 6: the grep also lists `guide.yaml`, because the new comment of Step 5 names
     `onboarding-and-first-expense.yaml`. `guide.yaml` does not walk the first run. The expected result of Step 6
     is changed to say so.
   - Task 3: the commit of the code went out without the ticks. A shared scratchpad helper had been replaced by
     another agent's helper for plan 3.7b, so the tick went to the 3.7b plan. Those five ticks (3.7b Task 3) were
     put back to `- [ ]` before the 3.7b agent committed, and the 3.7d ticks went in `4e6c0faa`.
   - Every other step ran as written: the code matched the line numbers and the APIs that the plan names.
8. **Decisions to confirm:** E7–E17 and A1–A15 of plan 3.7a, and D1–D15 of this plan. None was changed.
