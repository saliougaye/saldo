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
  recentPayees,
  type TransactionFormValues,
  topCategories,
  toTransactionInput,
} from '@saldo/core';
import { formatDayMonth, formatLongDate } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  const suggestions = useMemo(
    () =>
      values.description.trim() === '' ? [] : payeeSuggestions(history, values.description, 3),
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

  return (
    <>
      <Screen sheet>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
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
              // Categories belong to one direction, so the choice does not carry over.
              setValues((current) => ({ ...changeKind(current, kind), categoryId: null }));
            }}
          />
        </View>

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
          onKeypadAction={save}
        />

        <View style={{ gap: 8 }}>
          <TextField
            testID="quickadd-where"
            label={t('quickAdd.where')}
            value={values.description}
            onChangeText={(description) => set({ description })}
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
            contentContainerStyle={{ gap: 6 }}
          >
            <ChipGroup
              options={recent.map((payee) => ({
                value: payee.description,
                label: payee.description,
              }))}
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
          contentContainerStyle={{ gap: 4 }}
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
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: theme.tint(colour, 0.18),
                    borderWidth: on ? 2 : 0,
                    borderColor: colour,
                  }}
                >
                  <Icon name={category.icon as IconName} size={16} color={colour} />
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
            { value: 'date', label: dateLabel, icon: 'cal' },
          ]}
          selected={pick === null ? [] : [pick]}
          onToggle={(which) => setPick(pick === which ? null : which)}
        />
        {pick === 'account' ? (
          <AccountRadioList
            accounts={accountChoices(liveAccounts, {
              includePockets: false,
              keepId: values.accountId,
            }).map((item) => ({
              id: item.id,
              name: item.name,
              note: money(balances.get(item.id) ?? 0, currency, locale),
              icon: item.icon as IconName,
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
                label: t(`txForm.${choice.key}`),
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
