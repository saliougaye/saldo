import {
  ACCOUNT_TYPES,
  type Account,
  type AccountFormType,
  type AccountFormValues,
  accountBalances,
  accountDraftTotals,
  accountFormForType,
  accountFormMissing,
  balanceEntryOf,
  bufferOfDebt,
  debtOfBuffer,
  getCurrency,
  paymentAccountCandidates,
  pocketsOf,
  type Transaction,
} from '@saldo/core';
import { accountDraftMessage } from '@saldo/i18n';
import {
  ACCOUNT_FORM_ICONS,
  accountTypeColorIndex,
  accountTypeIcons,
  type IconName,
} from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountInput } from '../../components/AmountInput';
import { SecondaryButton } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorNote } from '../../components/ErrorNote';
import {
  ChipGroup,
  ChoiceTiles,
  DayStepper,
  FormAppearance,
  FormField,
  LiveSummary,
  RichLine,
  SheetRoute,
  SwitchRow,
  TypeChip,
} from '../../components/form';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { saveAccount } from '../../db/accountService';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';
import { useSettings } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useLeaveGone } from '../../navigation/leave';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { InfoButton } from '../guide/InfoButton';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { usePeriod } from '../period/PeriodProvider';
import { useAccountWrites } from './useAccountWrites';

/** The icon and the colour that a type tile gives a new account (mockup `f-type`). */
const lookOf = (type: AccountFormType) => ({
  icon: accountTypeIcons[type],
  colorIndex: accountTypeColorIndex[type],
});

export interface AccountSheetProps {
  mode: 'new' | 'edit';
  /** The account of an edit; null for a new one. */
  account: Account | null;
  /** Every account, the archived ones too (the paying account of a card reads its name there). */
  accounts: readonly Account[];
  /** The ledger up to today: the live box measures the totals with it. */
  rows: readonly Transaction[];
  /** A new account: `emptyAccountForm()`. An edit: `accountFormFrom` with today's balance. */
  initial: AccountFormValues;
  /** A tile of «Che conto vuoi aggiungere?» chosen before the sheet opened; null opens the type step. */
  startType: AccountFormType | null;
  onDone: () => void;
}

/**
 * The account sheet of redesign v2 (docs/redesign.md 3.5, mockup `f-type` and `f-acc`): a new account first picks its
 * type, then the form; an edit opens on the form with the type locked (D10). The live box says what the totals
 * become, and «Archivia conto» is at the bottom of an edit (D11).
 */
export function AccountSheet({
  mode,
  account,
  accounts,
  rows,
  initial,
  startType,
  onDone,
}: AccountSheetProps) {
  const theme = useTheme();
  const router = useRouter();
  const leaveGone = useLeaveGone();
  const { t } = useTranslation();
  const toast = useToast();
  const locale = useAppLocale();
  const repos = useRepositories();
  const writes = useAccountWrites();
  const settings = useSettings();
  const { today } = usePeriod();
  const { format } = useHiddenMoney();
  const currency = settings?.currency ?? 'EUR';
  const { minorDigits } = getCurrency(currency);
  const money = (minor: number) => format(minor, currency, locale);
  const accountId = account?.id ?? null;

  const [values, setValues] = useState<AccountFormValues>(() =>
    startType === null
      ? initial
      : accountFormForType(initial, startType, lookOf(startType), accounts, accountId),
  );
  // The balance field as the sheet opened: an untouched field keeps the stored opening balance (§6.22), even when a
  // synced row moves the balance while the sheet is open.
  const [initialBuffer] = useState(initial.buffer);
  const [step, setStep] = useState<'type' | 'form'>(
    mode === 'new' && startType === null ? 'type' : 'form',
  );
  const [failed, setFailed] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const set = (patch: Partial<AccountFormValues>) => setValues({ ...values, ...patch });

  const candidates = paymentAccountCandidates(accounts, accountId);
  const missing = accountFormMissing(values, candidates.length);
  const balances = useMemo(() => accountBalances(accounts, rows, today), [accounts, rows, today]);
  const totals = accountDraftTotals({ accounts, balances, id: accountId, values, minorDigits });
  const card = values.type === 'credit_card';
  const debt = balanceEntryOf(values, minorDigits) === 'debt';
  const openGoals = account === null ? 0 : pocketsOf(accounts, account.id).length;
  const typeColour = theme.categoryColor(accountTypeColorIndex[values.type]);

  const submit = () => {
    if (missing !== null) return;
    try {
      saveAccount(db, repos, {
        id: accountId,
        values,
        initialBuffer: mode === 'edit' ? initialBuffer : null,
        minorDigits,
        today,
      });
    } catch {
      setFailed(true);
      return;
    }
    toast.show(
      mode === 'new'
        ? t('accounts.created', { name: values.name.trim() })
        : t('transactions.changesSaved'),
    );
    onDone();
  };

  if (step === 'type') {
    return (
      <SheetRoute
        title={t('accounts.newAccount')}
        cancelLabel={t('common.cancel')}
        submitLabel={t('common.create')}
        onCancel={() => router.back()}
        onSubmit={() => {}}
        submitDisabled
        submitTestID="account-save"
      >
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text size="headline" weight="semibold" tracking="tight">
              {t('accounts.whichType')}
            </Text>
            <InfoButton concept="accountTypes" />
          </View>
          <Text size="footnote" color="textMuted">
            {t('accounts.whichTypeBody')}
          </Text>
        </View>
        <ChoiceTiles
          tiles={ACCOUNT_TYPES.map((type) => ({
            value: type,
            title: t(`accountTypes.${type}`),
            note: t(`accounts.typeHint.${type}`),
            icon: accountTypeIcons[type],
            colour: theme.categoryColor(accountTypeColorIndex[type]),
            testID: `account-type-${type}`,
          }))}
          selected={null}
          onSelect={(type) => {
            setValues(accountFormForType(values, type, lookOf(type), accounts, accountId));
            setStep('form');
          }}
        />
      </SheetRoute>
    );
  }

  return (
    <SheetRoute
      title={mode === 'new' ? t('accounts.newAccount') : t('accounts.editAccount')}
      cancelLabel={t('common.cancel')}
      submitLabel={mode === 'new' ? t('common.create') : t('common.save')}
      onCancel={() => router.back()}
      onSubmit={submit}
      submitDisabled={missing !== null}
      submitTestID="account-save"
    >
      {failed ? <ErrorNote message={t('common.retry')} /> : null}

      <View style={{ gap: 6 }}>
        <TypeChip
          icon={accountTypeIcons[values.type]}
          colour={typeColour}
          label={t(`accountTypes.${values.type}`)}
          {...(mode === 'new'
            ? { changeLabel: t('recurrence.change'), onChange: () => setStep('type') }
            : {})}
        />
        {mode === 'edit' ? (
          <Text size="figureNote" color="textMuted">
            {t('accounts.typeLockedHint')}
          </Text>
        ) : null}
      </View>

      <TextField
        testID="account-name"
        label={t('accounts.name')}
        placeholder={t(`accounts.namePlaceholder.${values.type}`)}
        value={values.name}
        onChangeText={(name) => set({ name })}
      />

      <FormField label={debt ? t('accounts.toRepayToday') : t('accounts.balanceToday')}>
        {debt ? (
          <AmountInput
            testID="account-balance"
            buffer={debtOfBuffer(values.buffer)}
            onChange={(buffer) => set({ buffer: bufferOfDebt(buffer) })}
            currency={currency}
            locale={locale}
            label={t('accounts.toRepayToday')}
            doneLabel={t('common.done')}
          />
        ) : (
          <AmountInput
            testID="account-balance"
            buffer={values.buffer}
            onChange={(buffer) => set({ buffer })}
            currency={currency}
            locale={locale}
            label={t('accounts.balanceToday')}
            doneLabel={t('common.done')}
            allowNegative
            negativeLabel={t('common.negative')}
          />
        )}
      </FormField>

      {card ? (
        <>
          {/*
            The days come from core (`accountFormForType`, `accountFormFrom`): a card always has them in the form,
            so what the steppers show is what «Salva» writes (review of 3.5: the sheet showed 28/15 and saved null).
          */}
          {values.creditCloseDay === null || values.creditChargeDay === null ? null : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField label={t('accounts.closesOn')}>
                  <DayStepper
                    value={values.creditCloseDay}
                    onChange={(creditCloseDay) => set({ creditCloseDay })}
                    min={1}
                    max={28}
                    decreaseLabel={t('accounts.dayDecrease')}
                    increaseLabel={t('accounts.dayIncrease')}
                  />
                </FormField>
              </View>
              <View style={{ flex: 1 }}>
                <FormField label={t('accounts.chargedOnLabel')}>
                  <DayStepper
                    value={values.creditChargeDay}
                    onChange={(creditChargeDay) => set({ creditChargeDay })}
                    min={1}
                    max={28}
                    decreaseLabel={t('accounts.dayDecrease')}
                    increaseLabel={t('accounts.dayIncrease')}
                  />
                </FormField>
              </View>
            </View>
          )}
          <FormField
            label={t('accounts.creditPaymentAccount')}
            info={<InfoButton concept="creditCard" />}
          >
            {candidates.length === 0 ? (
              <Text size="footnote" color="textMuted">
                {t('accounts.noPaymentAccount')}
              </Text>
            ) : (
              <ChipGroup
                options={candidates.map((candidate) => ({
                  value: candidate.id,
                  label: candidate.name,
                  colour: theme.categoryColor(candidate.colorIndex),
                }))}
                selected={
                  values.creditPaymentAccountId === null ? [] : [values.creditPaymentAccountId]
                }
                onToggle={(creditPaymentAccountId) => set({ creditPaymentAccountId })}
              />
            )}
          </FormField>
        </>
      ) : null}

      <SwitchRow
        title={t('accounts.includeInSpendable')}
        hint={t('accounts.includeNote')}
        checked={values.includeInSpendable}
        onChange={(includeInSpendable) => set({ includeInSpendable })}
      />

      <FormField label={t('accounts.appearance')}>
        <FormAppearance
          colorIndex={values.colorIndex}
          icon={values.icon as IconName}
          icons={ACCOUNT_FORM_ICONS}
          onChange={({ colorIndex, icon }) => set({ colorIndex, icon })}
        />
      </FormField>

      <TextField
        label={t('accounts.institution')}
        placeholder={t('accounts.institutionPlaceholder')}
        value={values.institution}
        onChangeText={(institution) => set({ institution })}
      />

      <LiveSummary>
        <RichLine message={accountDraftMessage(totals, money)} />
      </LiveSummary>

      {missing === null ? null : (
        // Not an error — nothing is wrong yet — so it is a muted line, not a red one.
        <Text size="footnote" color="textMuted">
          {t(`accounts.missing_${missing}`)}
        </Text>
      )}

      {account === null ? null : openGoals > 0 ? (
        <Text size="footnote" color="textMuted" style={{ textAlign: 'center' }}>
          {t('accounts.closeGoalsFirst', { count: openGoals })}
        </Text>
      ) : (
        <SecondaryButton
          testID="account-archive"
          label={t('accounts.archive')}
          onPress={() => setConfirmArchive(true)}
        />
      )}

      {account === null ? null : (
        <ConfirmDialog
          visible={confirmArchive}
          title={t('accounts.archiveConfirmTitle', { name: account.name })}
          body={t('accounts.archiveConfirmBody')}
          confirmLabel={t('common.archive')}
          cancelLabel={t('common.cancel')}
          confirmTestID="account-archive-confirm"
          onConfirm={() => {
            setConfirmArchive(false);
            // The sheet and the detail behind it both show the archived account: one reset takes both away.
            if (writes.archive(account)) leaveGone({ kind: 'account', ids: [account.id] });
          }}
          onCancel={() => setConfirmArchive(false)}
        />
      )}
    </SheetRoute>
  );
}
