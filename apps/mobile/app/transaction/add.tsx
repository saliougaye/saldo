import {
  accountBalances,
  accountChoices,
  changeKind,
  composerDateRange,
  dateChoices,
  emptyForm,
  getCurrency,
  isLocalDate,
  type LocalDate,
  missingForSave,
  newId,
  type PayeeSuggestion,
  payeeSuggestions,
  periodContaining,
  recentPayees,
  type TransactionFormValues,
  topCategories,
  toTransactionInput,
} from '@saldo/core';
import { formatCycleRange, formatDayMonth, formatLongDate } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AmountInput } from '../../src/components/AmountInput';
import { Calendar } from '../../src/components/Calendar';
import { ChipGroup } from '../../src/components/form';
import { Screen } from '../../src/components/Screen';
import { Segmented } from '../../src/components/Segmented';
import { useToast } from '../../src/components/Toast';
import { useDatabase } from '../../src/db/DatabaseProvider';
import {
  useAccounts,
  useCategories,
  useSettings,
  useTransactionsInRange,
} from '../../src/db/hooks';
import { useHiddenMoney } from '../../src/features/hidden/hiddenAmounts';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';
import { usePeriod } from '../../src/features/period/PeriodProvider';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Icon } from '../../src/theme/Icon';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/** The categories the row offers: the full form's ranking, with room for one row of the phone. */
const CATEGORY_LIMIT = 10;

function withPayee(
  values: TransactionFormValues,
  payee: PayeeSuggestion,
  accountIds: readonly string[],
): TransactionFormValues {
  return {
    ...values,
    description: payee.description,
    kind: payee.kind,
    categoryId: payee.categoryId,
    accountId: accountIds.includes(payee.accountId) ? payee.accountId : values.accountId,
  };
}

/**
 * The add sheet of redesign v2 (docs/redesign.md 2.3): the kind, the amount with Saldo's keypad and its tall
 * «Aggiungi» key, «Dove» with the payees it remembers, the categories in a row, and the Conto and Data chips
 * that open their choice in place. The full form stays at `/transaction/new`.
 *
 * `?where=` opens it filled with a payee: a recent chip of the add bar. `?date=` starts it on a day chosen in the
 * Home calendar; a value that is not a day the composer offers, or a day after today, is ignored.
 */
export default function AddTransaction() {
  const router = useRouter();
  const { t } = useTranslation();
  const toast = useToast();
  const theme = useTheme();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const { repos } = useDatabase();
  const settings = useSettings();
  const accounts = useAccounts();
  const categories = useCategories();
  const { today, def } = usePeriod();
  const currency = settings?.currency ?? 'EUR';
  const { minorDigits } = getCurrency(currency);
  const range = composerDateRange(def, today);
  // The whole history up to today, as the full form reads it: balances, payees and category ranking.
  const history = useTransactionsInRange('1970-01-01', today);
  const params = useLocalSearchParams<{ where?: string; date?: string }>();
  const startDate: LocalDate =
    params.date !== undefined &&
    isLocalDate(params.date) &&
    params.date >= range.min &&
    params.date <= today
      ? params.date
      : today;

  const liveAccounts = accounts.filter((account) => account.archivedAt === null);
  const recent = useMemo(() => recentPayees(history, today, 6), [history, today]);
  const [values, setValues] = useState<TransactionFormValues>(() => {
    const start = emptyForm(startDate, liveAccounts[0]?.id ?? null);
    const payee = recent.find((item) => item.description === params.where);
    return payee === undefined
      ? start
      : withPayee(
          start,
          payee,
          accounts.map((a) => a.id),
        );
  });
  /**
   * The live queries answer after the first render, so the initial state above usually sees no accounts and no
   * payees. Fill what it could not, once the rows arrive, without overwriting what the user already chose: the
   * first live account, and the payee of `?where=` (a recent chip of the add bar).
   */
  const firstLive = liveAccounts[0]?.id ?? null;
  useEffect(() => {
    if (firstLive === null) return;
    setValues((current) =>
      current.accountId === null ? { ...current, accountId: firstLive } : current,
    );
  }, [firstLive]);
  const payeeApplied = useRef(false);
  useEffect(() => {
    if (payeeApplied.current || params.where === undefined) return;
    const payee = recent.find((item) => item.description === params.where);
    if (payee === undefined) return;
    payeeApplied.current = true;
    const ids = liveAccounts.map((account) => account.id);
    setValues((current) => (current.description === '' ? withPayee(current, payee, ids) : current));
  }, [recent, params.where, liveAccounts]);
  const [pick, setPick] = useState<'account' | 'date' | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<TransactionFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));
  const missing = missingForSave(values, minorDigits);
  // A payee already written in full is not offered again under the field.
  const suggestions = useMemo(
    () =>
      values.description.trim() === ''
        ? []
        : payeeSuggestions(history, values.description, 3).filter(
            (payee) => payee.description !== values.description,
          ),
    [history, values.description],
  );
  const grid = useMemo(
    () => topCategories(categories, history, values.kind, { today, limit: CATEGORY_LIMIT }),
    [categories, history, values.kind, today],
  );
  // A category chosen by a payee may sit outside the ranking: the row grows to hold it.
  const offered = useMemo(() => {
    const outside =
      values.categoryId === null || grid.some((category) => category.id === values.categoryId)
        ? undefined
        : categories.find((category) => category.id === values.categoryId);
    return outside === undefined ? grid : [outside, ...grid.slice(0, CATEGORY_LIMIT - 1)];
  }, [categories, grid, values.categoryId]);
  const balances = useMemo(
    () => accountBalances(accounts, history, today),
    [accounts, history, today],
  );
  const account = accounts.find((item) => item.id === values.accountId);
  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );

  const save = () => {
    if (missing !== null || saving) return;
    setSaving(true);
    repos.transactions.create({
      id: newId(),
      ...toTransactionInput(values, minorDigits),
      recurrenceId: null,
    });
    toast.show(t('transactions.created'));
    router.back();
  };

  const choose = (payee: PayeeSuggestion) =>
    setValues((current) =>
      withPayee(
        current,
        payee,
        accounts.map((a) => a.id),
      ),
    );

  const dateLabel =
    values.date === today
      ? t('txForm.today')
      : values.date.slice(0, 4) === today.slice(0, 4)
        ? formatDayMonth(values.date, locale)
        : formatLongDate(values.date, locale);

  const sheetPadding = theme.layout.screenPaddingX;
  const insets = useSafeAreaInsets();
  // The pickers open at the end of the content: once one has laid out, the sheet scrolls it above the keypad
  // (mockup `composer-data`, the month from «Oggi / Ieri» to «Periodo in corso…»).
  const scroller = useRef<ScrollView>(null);
  const revealPick = useRef(false);
  // The top of the «Conto / Data» row and the height of the scroller: a picker scrolls to its end, but never past
  // its chips (round 2 R5: the chips scrolled under the sheet head).
  const chipsTop = useRef(0);
  const [cancelWidth, setCancelWidth] = useState(0);
  const viewport = useRef(0);
  const togglePick = (which: 'account' | 'date') => {
    const next = pick === which ? null : which;
    revealPick.current = next !== null;
    setPick(next);
  };

  return (
    <>
      <Screen sheet scroll={false}>
        <View style={{ gap: 8, marginTop: -4 }}>
          {/* The grab handle of the mockup's sheet (`.handle`): the sheet closes on a swipe down. */}
          <View
            style={{
              alignSelf: 'center',
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: theme.palette.track,
            }}
          />
          {/* «Annulla», the switch in the middle, an empty end of the same width (mockup `.sh-h`). */}
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Pressable
              testID="quickadd-cancel"
              onPress={() => router.back()}
              onLayout={(event) => setCancelWidth(event.nativeEvent.layout.width)}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text color="textMuted">{t('common.cancel')}</Text>
            </Pressable>
            <Segmented
              fit
              accessibilityLabel={t('quickAdd.kind')}
              value={values.kind === 'income' ? 'income' : 'expense'}
              options={[
                { value: 'expense', label: t('quickAdd.expense'), testID: 'quickadd-kind-expense' },
                { value: 'income', label: t('quickAdd.income'), testID: 'quickadd-kind-income' },
                {
                  value: 'transfer',
                  label: t('quickAdd.transfer'),
                  testID: 'quickadd-kind-transfer',
                },
              ]}
              onChange={(kind) => {
                // Transfers live in the full form, which opens on a transfer out of the chosen account.
                if (kind === 'transfer') {
                  router.replace(
                    values.accountId === null
                      ? '/transaction/new'
                      : {
                          pathname: '/transaction/new',
                          params: { from: values.accountId, kind: 'transfer' },
                        },
                  );
                  return;
                }
                // Categories belong to one direction, so the choice does not carry over.
                setValues((current) => ({ ...changeKind(current, kind), categoryId: null }));
              }}
            />
            <View style={{ width: cancelWidth, flexShrink: 1 }} />
          </View>
        </View>

        <ScrollView
          ref={scroller}
          style={{ flex: 1, marginHorizontal: -sheetPadding }}
          // The pinned keypad's frame leaves out its own bottom inset, which `Screen` does not reserve: add it here,
          // so the end of a picker stops above the keys.
          contentContainerStyle={{
            paddingHorizontal: sheetPadding,
            paddingBottom: 12 + insets.bottom + theme.layout.keypadPaddingY,
            gap: 16,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onLayout={(event) => {
            viewport.current = event.nativeEvent.layout.height;
          }}
          onContentSizeChange={(_width, height) => {
            if (!revealPick.current) return;
            revealPick.current = false;
            const end = Math.max(0, height - viewport.current);
            scroller.current?.scrollTo({
              y: Math.min(end, Math.max(0, chipsTop.current - 8)),
              animated: true,
            });
          }}
        >
          <View style={{ paddingTop: 14, paddingBottom: 6 }}>
            <AmountInput
              testID="quickadd-amount"
              buffer={values.buffer}
              onChange={(buffer) => set({ buffer })}
              currency={currency}
              locale={locale}
              autoFocus
              label={t('txForm.amount')}
              doneLabel={t('quickAdd.add')}
              keypadPinned
              keypadActionLabel={t('quickAdd.add')}
              keypadActionDisabled={missing !== null}
              onKeypadAction={save}
              sign={values.kind === 'income' ? '+' : '−'}
              centred
            />
          </View>

          <View style={{ gap: 8 }}>
            <TextInput
              testID="quickadd-where"
              accessibilityLabel={t('quickAdd.where')}
              placeholder={t('quickAdd.where')}
              placeholderTextColor={theme.palette.textFaint}
              value={values.description}
              onChangeText={(description) => set({ description })}
              style={{
                minHeight: theme.layout.minHitTarget,
                borderRadius: theme.radii.input,
                borderWidth: 1,
                borderColor: theme.palette.border,
                backgroundColor: theme.palette.raised,
                paddingHorizontal: 12,
                color: theme.palette.text,
                fontFamily: 'Geist_400Regular',
                fontSize: theme.fontSize.body,
              }}
            />
            {suggestions.map((payee) => (
              <Pressable
                key={payee.description}
                onPress={() => choose(payee)}
                accessibilityRole="button"
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderRadius: theme.radii.input,
                  backgroundColor: theme.palette.raised,
                }}
              >
                <Text>{payee.description}</Text>
              </Pressable>
            ))}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -sheetPadding }}
              contentContainerStyle={{ gap: 6, paddingHorizontal: sheetPadding }}
            >
              {/* A recent payee with the colour of its category (mockup `.chip .dot`). */}
              <ChipGroup
                options={recent.map((payee) => {
                  const category =
                    payee.categoryId === null ? undefined : categoryById.get(payee.categoryId);
                  return {
                    value: payee.description,
                    label: payee.description,
                    colour:
                      category === undefined ? undefined : theme.categoryColor(category.colorIndex),
                  };
                })}
                selected={[]}
                onToggle={(description) => {
                  const payee = recent.find((item) => item.description === description);
                  if (payee !== undefined) choose(payee);
                }}
              />
            </ScrollView>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -sheetPadding }}
            contentContainerStyle={{ gap: 4, paddingHorizontal: sheetPadding }}
          >
            {offered.map((category, index) => {
              const on = category.id === values.categoryId;
              const colour = theme.categoryColor(category.colorIndex);
              return (
                <Pressable
                  key={category.id}
                  testID={`quickadd-category-${index}`}
                  onPress={() => set({ categoryId: category.id })}
                  accessibilityRole="radio"
                  accessibilityLabel={category.name}
                  accessibilityState={{ checked: on }}
                  style={{ width: 64, alignItems: 'center', gap: 6 }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: theme.tint(colour, 0.18),
                      borderWidth: on ? 2 : 0,
                      borderColor: colour,
                    }}
                  >
                    <Icon name={category.icon as IconName} size={16} color={colour} />
                  </View>
                  <Text
                    size="caption"
                    color={on ? 'text' : 'textMuted'}
                    weight={on ? 'medium' : 'regular'}
                    numberOfLines={1}
                  >
                    {category.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            onLayout={(event) => {
              chipsTop.current = event.nativeEvent.layout.y;
            }}
          >
            <PickChip
              testID="quickadd-account"
              icon="card"
              label={account?.name ?? t('txForm.account')}
              open={pick === 'account'}
              onPress={() => togglePick('account')}
            />
            <PickChip
              testID="quickadd-date"
              icon="cal"
              label={dateLabel}
              open={pick === 'date'}
              onPress={() => togglePick('date')}
            />
            {/* Beside the chips, as in the mockup: what the faint «Aggiungi» still waits for. */}
            {missing === null ? null : (
              <Text
                size="figureNote"
                color="textMuted"
                style={{ flex: 1, textAlign: 'right' }}
                numberOfLines={3}
              >
                {t(`txForm.missing_${missing}`, { available: '' })}
              </Text>
            )}
          </View>

          {pick === 'account' ? (
            <PickCard>
              {accountChoices(liveAccounts, {
                includePockets: false,
                keepId: values.accountId,
              }).map((item) => {
                const on = item.id === values.accountId;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={item.name}
                    onPress={() => {
                      set({ accountId: item.id });
                      setPick(null);
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: theme.layout.minHitTarget,
                      paddingHorizontal: 12,
                      borderRadius: theme.radii.input,
                      backgroundColor: on || pressed ? theme.palette.raised : 'transparent',
                    })}
                  >
                    <Icon name={item.icon as IconName} size={18} color={theme.palette.text} />
                    <Text style={{ flex: 1 }} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text size="footnote" color="textMuted" tabular>
                      {money(balances.get(item.id) ?? 0, currency, locale)}
                    </Text>
                    {on ? <Icon name="check" size={16} color={theme.palette.text} /> : null}
                  </Pressable>
                );
              })}
            </PickCard>
          ) : null}
          {pick === 'date' ? (
            <PickCard>
              <View style={{ gap: 8, padding: 4 }}>
                {/* «Oggi / Ieri», and the current period beside them: under the calendar it fell behind the keypad
                    once the chip row above stayed in view (round 2 R5). */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ChipGroup
                    options={dateChoices(today).map((choice) => ({
                      value: choice.date,
                      label: t(`txForm.${choice.key}`),
                    }))}
                    selected={[values.date]}
                    onToggle={(date: LocalDate) => {
                      set({ date });
                      setPick(null);
                    }}
                  />
                  <Text
                    size="figureNote"
                    color="textMuted"
                    numberOfLines={2}
                    style={{ flex: 1, textAlign: 'right' }}
                  >
                    {t('web.composer.currentPeriod', {
                      range: formatCycleRange(periodContaining(def, today), locale, today),
                    })}
                  </Text>
                </View>
                <View style={{ height: 1, backgroundColor: theme.palette.border }} />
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
            </PickCard>
          ) : null}
        </ScrollView>
      </Screen>
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}

/** «Carta di credito ⌄», «Oggi ⌄» (mockup `.chip` with its caret): a chip that opens its picker under the row. */
function PickChip({
  testID,
  icon,
  label,
  open,
  onPress,
}: {
  testID: string;
  icon: IconName;
  label: string;
  open: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: theme.layout.chipHeight,
        paddingHorizontal: 11,
        borderRadius: theme.radii.pill,
        borderWidth: 1,
        borderColor: open ? theme.palette.text : theme.palette.border,
        flexShrink: 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <Icon name={icon} size={14} color={theme.palette.text} />
      <Text size="footnote" numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Text>
      <Icon name="chevD" size={12} color={theme.palette.textMuted} />
    </Pressable>
  );
}

/** The card a chip's picker opens in (mockup `.pick`). */
function PickCard({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        padding: 6,
        gap: 2,
        borderRadius: theme.radii.card,
        borderWidth: 1,
        borderColor: theme.palette.border,
        backgroundColor: theme.palette.card,
      }}
    >
      {children}
    </View>
  );
}
