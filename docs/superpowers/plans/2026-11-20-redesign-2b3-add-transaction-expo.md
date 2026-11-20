# Redesign v2 — 2B-3 add a transaction (Expo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Expo half of docs/redesign.md 2.3: the add bar that turns into a floating button on scroll,
and the add sheet where the Conto and Data chips open a picker.

**Architecture:** The add bar is a component plus a scroll hook (`useAddBarScroll`), both on the UI thread with
Reanimated; Home mounts them in phase 3.1. The add sheet is a new modal route, `app/transaction/add.tsx`, next to
the full form (`transaction/new`). It uses `Screen` (which hosts Saldo's amount keypad), `AmountInput` with the
pinned keypad and its tall «Aggiungi» key, the form pieces of 2B-1, and the core rules of 2B-2
(`recentPayees`, `payeeSuggestions`, `composerDateRange`, `missingForSave`). It saves exactly as
`transaction/new` saves.

**Tech Stack:** Expo Router, React Native, Reanimated, `@saldo/core`, `@saldo/i18n`.

**Branch:** `redesign/2-components`.

**Source of the values:** `home-registro.html`, `Confirmed` variant: the `.addbar` (52 px high, 16 px radius,
12 px from each side; collapsed: 56 × 56, 18 px radius, ink) and the phone `.sheet`.

**Decisions made while writing this plan:**

- The add sheet adds an expense or an income, as the web composer. The mockup's «Trasf.» segment opens the full
  form instead (`/transaction/new`), where transfers already work.
- `transaction/new` stays as it is: the settlement («Salda carta») and «Registra la spesa» flows use it.
- No simulator is booted on this machine, and `docs/redesign.md` asks for no unit tests of components. This plan
  checks with typecheck and the Jest suite. Phase 3.1 mounts the bar on Home, and its Maestro flow
  (`onboarding-and-first-expense.yaml`) covers the sheet on a device.

---

### Task 1: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{en,it,fr,de,es,pt,sv}.ts`

- [x] **Step 1: Add the `quickAdd` block**

Add a top-level block `quickAdd` (beside `txForm`) in `en.ts`:

```ts
  quickAdd: {
    bar: 'Add an expense…',
    title: 'Add',
    where: 'Where',
    expense: 'Expense',
    income: 'Income',
    transfer: 'Transf.',
    add: 'Add',
    kind: 'Kind',
  },
```

and in `it.ts`:

```ts
  quickAdd: {
    bar: 'Aggiungi una spesa…',
    title: 'Aggiungi',
    where: 'Dove',
    expense: 'Uscita',
    income: 'Entrata',
    transfer: 'Trasf.',
    add: 'Aggiungi',
    kind: 'Tipo',
  },
```

Translate the same keys in `fr`, `de`, `es`, `pt`, `sv`, in the tone of their `txForm` block. The sheet also
reuses `txForm.amount`, `txForm.missing_*`, `txForm.today`, `txForm.yesterday`, `txForm.account`,
`txForm.date`, `common.cancel` and `transactions.created`: open `en.ts` and confirm each path before Task 3; use
the real ones.

- [x] **Step 2: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS.

```bash
git add packages/i18n/src/locales
git commit -m "feat(i18n): strings of the phone's add bar and add sheet"
```

---

### Task 2: `AddBar` and `useAddBarScroll`

**Files:**
- Create: `apps/mobile/src/components/AddBar.tsx`
- Modify: `apps/mobile/src/components/index.ts`

- [x] **Step 1: Load the `animate-expo` skill**

Read it before writing. The bar's change is a state change driven by the scroll direction: it runs on the UI
thread, eases with the codebase's easing, takes 240 ms, and respects reduced motion (`useMotion().duration`).

- [x] **Step 2: Write the bar**

```tsx
// apps/mobile/src/components/AddBar.tsx
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, {
  type SharedValue,
  interpolate,
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useMotion } from '../theme/motion';
import { Icon } from '../theme/Icon';
import { Text } from '../theme/Text';
import { useTheme } from '../theme/ThemeProvider';

/** Pixels of scroll that count as a direction: a resting finger must not flip the bar back and forth. */
const SLACK = 6;
/** Near the top the bar always shows in full. */
const TOP = 40;

/**
 * docs/redesign.md 2.3: the add bar becomes the floating button while the list scrolls down, and comes back when
 * it scrolls up. Give `onScroll` to an `Animated.ScrollView` / `Animated.FlatList` and `collapsed` to `AddBar`.
 */
export function useAddBarScroll(): {
  onScroll: ReturnType<typeof useAnimatedScrollHandler>;
  collapsed: SharedValue<number>;
} {
  const collapsed = useSharedValue(0);
  const last = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    const y = event.contentOffset.y;
    const delta = y - last.value;
    if (Math.abs(delta) < SLACK) return;
    collapsed.value = delta > 0 && y > TOP ? 1 : 0;
    last.value = y;
  });
  return { onScroll, collapsed };
}

/**
 * «Aggiungi una spesa…» above the tab bar, with the recent payees as chips (mockup `.addbar`). Collapsed, it is
 * the 56 px ink floating button. One `Pressable`: the whole bar opens the add sheet; a recent chip opens it
 * filled with that payee.
 */
export function AddBar({
  collapsed,
  label,
  recent,
  onPress,
  onPressRecent,
}: {
  collapsed: SharedValue<number>;
  label: string;
  recent: readonly string[];
  onPress: () => void;
  onPressRecent: (description: string) => void;
}) {
  const theme = useTheme();
  const { duration } = useMotion();
  const { width } = useWindowDimensions();
  const full = width - 24;
  const fab = theme.layout.fabSize;
  const progress = useDerivedValue(() => withTiming(collapsed.value, { duration: duration(240) }));

  const shell = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [full, fab]),
    height: interpolate(progress.value, [0, 1], [52, fab]),
    borderRadius: theme.radii.fab,
    backgroundColor: interpolateColor(progress.value, [0, 1], [theme.palette.card, theme.palette.text]),
    borderColor: interpolateColor(progress.value, [0, 1], [theme.palette.borderStrong, theme.palette.text]),
  }));
  const text = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.4], [1, 0], 'clamp'),
    transform: [{ translateX: interpolate(progress.value, [0, 1], [0, 10]) }],
  }));
  const inkIcon = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const lightIcon = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          right: 12,
          bottom: theme.layout.fabLift,
          overflow: 'hidden',
          borderWidth: 1,
          shadowColor: theme.palette.shadow,
          shadowOpacity: 0.25,
          shadowRadius: 15,
          shadowOffset: { width: 0, height: 10 },
          elevation: 6,
        },
        shell,
      ]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <View style={{ width: 54, height: '100%', alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute' }, inkIcon]}>
            <Icon name="plus" size={20} color={theme.palette.text} />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute' }, lightIcon]}>
            <Icon name="plus" size={20} color={theme.palette.bg} />
          </Animated.View>
        </View>
        <Animated.View
          style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 }, text]}
        >
          <Text color="textFaint" numberOfLines={1} style={{ flexShrink: 1 }}>
            {label}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginLeft: 'auto' }}>
            {recent.slice(0, 2).map((description) => (
              <Pressable
                key={description}
                onPress={() => onPressRecent(description)}
                accessibilityRole="button"
                hitSlop={4}
                style={{
                  height: 28,
                  paddingHorizontal: 10,
                  borderRadius: theme.radii.pill,
                  backgroundColor: theme.palette.raised,
                  justifyContent: 'center',
                }}
              >
                <Text size="figureNote" numberOfLines={1}>
                  {description}
                </Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
```

Before you save, check against the code: `useMotion()` and its `duration(ms)` in `apps/mobile/src/theme/motion.ts`
(how `AmountKeypad.tsx` uses it); `theme.palette.shadow`, `borderStrong`, `card`, `raised`, `bg`;
`theme.radii.fab`; `theme.layout.fabSize` and `fabLift`. If the screen's tab bar is not in flow (the bar would sit
under it), use the same bottom offset the current FAB uses — find it with `rtk grep -rn "fabLift" apps/mobile/src`.

> Note (as built): the timing uses `EASE` from `theme/motion` and `.get()`/`.set()`. The radius goes from
> `radii.dialog` (16) to `radii.fab` (18), as the mockup says, instead of `radii.fab` alone.

- [x] **Step 3: Export, typecheck, commit**

Add the exports of `AddBar` and `useAddBarScroll` to `apps/mobile/src/components/index.ts`.

Run: `rtk proxy pnpm --filter mobile typecheck`
Expected: only the known `app/profile.tsx` error.

```bash
git add apps/mobile/src/components/AddBar.tsx apps/mobile/src/components/index.ts
git commit -m "feat(mobile): the add bar that becomes the floating button on scroll"
```

---

### Task 3: The add sheet — `app/transaction/add.tsx`

**Files:**
- Create: `apps/mobile/app/transaction/add.tsx`
- Modify: `apps/mobile/app/_layout.tsx`

- [x] **Step 1: Read how the full form loads and saves**

Read `apps/mobile/app/transaction/new.tsx` and the top of
`apps/mobile/src/features/transactions/TransactionForm.tsx` (its props, how it lists accounts and categories for
a kind, how it filters archived ones, and its footer with the `missing` line). The add sheet must offer the same
accounts and categories as the full form, and save the same way.

- [x] **Step 2: Write the route**

```tsx
// apps/mobile/app/transaction/add.tsx
import {
  composerDateRange,
  dateChoices,
  emptyForm,
  getCurrency,
  type LocalDate,
  missingForSave,
  newId,
  type PayeeSuggestion,
  payeeSuggestions,
  recentPayees,
  toTransactionInput,
  type TransactionFormValues,
} from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { AmountInput } from '../../src/components/AmountInput';
import { Calendar } from '../../src/components/Calendar';
import { AccountRadioList, ChipGroup } from '../../src/components/form';
import { Screen } from '../../src/components/Screen';
import { Segmented } from '../../src/components/Segmented';
import { TextField } from '../../src/components/TextField';
import { useToast } from '../../src/components/Toast';
import { useDatabase } from '../../src/db/DatabaseProvider';
import { useAccounts, useCategories, useSettings, useTransactionsInRange } from '../../src/db/hooks';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';
import { usePeriod } from '../../src/features/period/PeriodProvider';
import { Icon } from '../../src/theme/Icon';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * The add sheet of redesign v2 (docs/redesign.md 2.3): the kind, the amount with Saldo's keypad and its tall
 * «Aggiungi» key, «Dove» with the payees it remembers, the categories in a row, and the Conto and Data chips
 * that open their choice in place. The full form stays at `/transaction/new`.
 *
 * `?where=` opens it filled with a payee: a recent chip of the add bar.
 */
export default function AddTransaction() {
  const router = useRouter();
  const { t } = useTranslation();
  const toast = useToast();
  const theme = useTheme();
  const { repos } = useDatabase();
  const settings = useSettings();
  const accounts = useAccounts();
  const categories = useCategories();
  const { today, def } = usePeriod();
  const currency = settings?.currency ?? 'EUR';
  const { minorDigits } = getCurrency(currency);
  const range = composerDateRange(def, today);
  const history = useTransactionsInRange(range.min, today);
  const params = useLocalSearchParams<{ where?: string }>();

  const recent = useMemo(() => recentPayees(history, today, 6), [history, today]);
  const [values, setValues] = useState<TransactionFormValues>(() => {
    const start = emptyForm(today, accounts[0]?.id ?? null);
    const payee = recent.find((item) => item.description === params.where);
    return payee === undefined ? start : withPayee(start, payee, accounts.map((a) => a.id));
  });
  const [pick, setPick] = useState<'account' | 'date' | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<TransactionFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const missing = missingForSave(values, minorDigits);
  const suggestions = values.description.trim() === '' ? [] : payeeSuggestions(history, values.description, 3);
  const offered = categories.filter((category) => category.kind === values.kind);
  const account = accounts.find((item) => item.id === values.accountId);

  const save = () => {
    if (missing !== null || saving) return;
    setSaving(true);
    repos.transactions.create({ id: newId(), ...toTransactionInput(values, minorDigits), recurrenceId: null });
    toast.show(t('transactions.created'));
    router.back();
  };

  const choose = (payee: PayeeSuggestion) => setValues((current) => withPayee(current, payee, accounts.map((a) => a.id)));

  return (
    <>
      <Screen sheet>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={8}>
            <Text color="textMuted">{t('common.cancel')}</Text>
          </Pressable>
          <Segmented
            accessibilityLabel={t('quickAdd.kind')}
            value={values.kind === 'income' ? 'income' : 'expense'}
            options={[
              { value: 'expense', label: t('quickAdd.expense') },
              { value: 'income', label: t('quickAdd.income') },
              { value: 'transfer', label: t('quickAdd.transfer') },
            ]}
            onChange={(kind) => {
              // Transfers live in the full form.
              if (kind === 'transfer') {
                router.replace('/transaction/new');
                return;
              }
              set({ kind, categoryId: null });
            }}
          />
        </View>

        <AmountInput
          buffer={values.buffer}
          onChange={(buffer) => set({ buffer })}
          currency={currency}
          locale={settings?.language === 'system' || settings === null ? 'it' : settings.language}
          autoFocus
          label={t('txForm.amount')}
          doneLabel={t('quickAdd.add')}
          keypadPinned
          keypadActionLabel={t('quickAdd.add')}
          onKeypadAction={save}
        />

        <View style={{ gap: 8 }}>
          <TextField
            label={t('quickAdd.where')}
            value={values.description}
            onChangeText={(description) => set({ description })}
          />
          {suggestions.map((payee) => (
            <Pressable
              key={payee.description}
              onPress={() => choose(payee)}
              accessibilityRole="button"
              style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: theme.radii.input, backgroundColor: theme.palette.raised }}
            >
              <Text>{payee.description}</Text>
            </Pressable>
          ))}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            <ChipGroup
              options={recent.map((payee) => ({ value: payee.description, label: payee.description }))}
              selected={[]}
              onToggle={(description) => {
                const payee = recent.find((item) => item.description === description);
                if (payee !== undefined) choose(payee);
              }}
            />
          </ScrollView>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
          {offered.map((category) => {
            const on = category.id === values.categoryId;
            const colour = theme.categoryColor(category.colorIndex);
            return (
              <Pressable
                key={category.id}
                onPress={() => set({ categoryId: category.id })}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={{ width: 64, alignItems: 'center', gap: 6 }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: `${colour}21`,
                    borderWidth: on ? 2 : 0,
                    borderColor: colour,
                  }}
                >
                  <Icon name={category.icon} size={16} color={colour} />
                </View>
                <Text size="caption" color={on ? 'text' : 'textMuted'} numberOfLines={1}>
                  {category.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ChipGroup
          options={[
            { value: 'account', label: account?.name ?? t('txForm.account'), icon: 'card' },
            {
              value: 'date',
              label: values.date === today ? t('txForm.today') : values.date,
              icon: 'cal',
            },
          ]}
          selected={pick === null ? [] : [pick]}
          onToggle={(which) => setPick(pick === which ? null : which)}
        />
        {pick === 'account' ? (
          <AccountRadioList
            accounts={accounts.map((item) => ({
              id: item.id,
              name: item.name,
              note: '',
              icon: item.icon,
              colour: theme.categoryColor(item.colorIndex),
            }))}
            selected={values.accountId}
            onSelect={(accountId) => {
              set({ accountId });
              setPick(null);
            }}
          />
        ) : null}
        {pick === 'date' ? (
          <View style={{ gap: 8 }}>
            <ChipGroup
              options={dateChoices(today).map((choice) => ({
                value: choice.date,
                label: t(choice.key === 'today' ? 'txForm.today' : 'txForm.yesterday'),
              }))}
              selected={[values.date]}
              onToggle={(date: LocalDate) => {
                set({ date });
                setPick(null);
              }}
            />
            <Calendar
              value={values.date}
              today={today}
              minDate={range.min}
              maxDate={range.max}
              onSelect={(date) => {
                set({ date });
                setPick(null);
              }}
            />
          </View>
        ) : null}

        {missing === null ? null : (
          <Text size="footnote" color="textMuted">
            {t(`txForm.missing_${missing}`, { available: '' })}
          </Text>
        )}
      </Screen>
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}

function withPayee(values: TransactionFormValues, payee: PayeeSuggestion, accountIds: readonly string[]): TransactionFormValues {
  return {
    ...values,
    description: payee.description,
    kind: payee.kind,
    categoryId: payee.categoryId,
    accountId: accountIds.includes(payee.accountId) ? payee.accountId : values.accountId,
  };
}
```

Before you save, replace the placeholders that the code above marks by guessing, using what you read in Step 1:

- **Locale:** use the same hook the full form uses for the locale (`useAppLocale()` or similar), not the
  `settings.language` expression above.
- **Categories and accounts:** filter them exactly as `TransactionForm` does (kind, archived, order). The field
  names `category.kind`, `category.icon`, `category.colorIndex`, `account.icon`, `account.colorIndex` must be the
  real ones.
- **Account note:** pass the formatted balance as `note` (as the full form or the account list formats it), so the
  Conto choice shows «con il saldo» (docs/redesign.md 2.3).
- **Date chip label:** format a date that is not today with the app's short date formatter (the one the
  transaction list uses), not the raw `LocalDate`.
- **The `missing` line:** call it the way `TransactionForm`'s footer does.
- **Kind of the payee:** when a payee is an income and the sheet shows expenses, the kind switches; keep that.
- `Segmented`'s props: use the real names (`accessibilityLabel`, `options`, `value`, `onChange`).
- `TextField`'s props (`label`, `value`, `onChangeText`).
- Make sure `ChipGroup` from `src/components/form` accepts the generic value types used here; if a type error
  needs it, give the `onToggle` parameter its real type.

> Note (as built): `Category` has `direction`, not `kind`; the row uses `topCategories` (the full form's ranking,
> limit 10, archived left out, a payee's category kept). The locale comes from `useAppLocale()`. The history is read
> from `1970-01-01` to today, as `TransactionForm` does, for balances, payees and ranking. Accounts go through
> `accountChoices` (live only, no pockets), with the balance from `accountBalances` and `useHiddenMoney().format` as
> the note. The date chip uses `formatDayMonth` (`formatLongDate` in another year). Category tints use
> `theme.tint`. `changeKind` runs on a kind switch, then `categoryId` is cleared. The typed routes needed no
> regeneration: nothing links to `/transaction/add` yet.

- [x] **Step 3: Register the route as a modal**

In `apps/mobile/app/_layout.tsx`, next to `<Stack.Screen name="transaction/new" options={{ presentation: 'modal' }} />`,
add `<Stack.Screen name="transaction/add" options={{ presentation: 'modal' }} />`.

- [x] **Step 4: Typecheck, test, commit**

Run: `rtk proxy pnpm --filter mobile typecheck && rtk proxy pnpm --filter mobile test`
Expected: only the known `app/profile.tsx` error; every suite passes. The typed routes must accept
`'/transaction/add'` after Expo regenerates them; if the typecheck still rejects the new route name, run the
command the project uses to regenerate typed routes (see `apps/mobile/package.json`) and note it here.

```bash
git add apps/mobile/app/transaction/add.tsx apps/mobile/app/_layout.tsx
git commit -m "feat(mobile): the add sheet, with Conto and Data chips that open in place"
```

---

### Task 4: Gates and docs

- [ ] **Step 1: Run every gate and read the output**

```bash
rtk proxy pnpm lint
rtk proxy pnpm typecheck
rtk proxy pnpm test
```

Expected: no `lint/…` lines; typecheck clean except the known mobile `app/profile.tsx` error; no failed tests
(read the mobile Jest count too).

- [ ] **Step 2: Tick 2.3**

In `docs/redesign.md`, tick 2.3 and change its «(Web done: …)» note to: «(Web: `apps/web/src/ui/composer/`.
Expo: `AddBar` + `useAddBarScroll`, the `transaction/add` sheet. Core: `payeeSuggestions`, `recentPayees`,
`composerDateRange`.)»

- [ ] **Step 3: Commit**

```bash
git add docs/redesign.md docs/superpowers/plans/2026-11-20-redesign-2b3-add-transaction-expo.md
git commit -m "docs: the phone's add bar and add sheet are done"
```
