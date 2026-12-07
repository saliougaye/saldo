import {
  type Account,
  accountBalances,
  amountBufferToMinor,
  applyGoalPreset,
  type GoalFormValues,
  type GoalPresetKey,
  type GoalView,
  getCurrency,
  goalDeadlineChoices,
  goalDraftPreview,
  goalPresets,
  goalStepMissing,
  type LocalDate,
  type MinorUnits,
  pocketParentCandidates,
  type Transaction,
} from '@saldo/core';
import { goalDeadlineChipLabel, goalDraftMessage } from '@saldo/i18n';
import { GOAL_FORM_ICONS, type IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountInput } from '../../components/AmountInput';
import { SecondaryButton } from '../../components/Button';
import { DateSheet } from '../../components/DateSheet';
import {
  AccountRadioList,
  ChipGroup,
  FormAppearance,
  FormField,
  LiveSummary,
  RichLine,
  SheetRoute,
} from '../../components/form';
import { TargetRing } from '../../components/TargetRing';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';
import { createGoal } from '../../db/goalService';
import { useSettings } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { useLeaveGone } from '../../navigation/leave';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useAccountWrites } from '../accounts/useAccountWrites';
import { InfoButton } from '../guide/InfoButton';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { usePeriod } from '../period/PeriodProvider';
import { CloseGoalConfirm } from './CloseGoalConfirm';
import { goalExpenseParams } from './goalLinks';
import { goalPresetText } from './goalPresetText';

/** The chip of «Entro» that opens the calendar. */
const PICK = 'pick';

export interface GoalSheetProps {
  mode: 'new' | 'edit';
  /** The open goal of an edit, with its account and progress; null for a new goal. */
  view: GoalView | null;
  /** Every account: «In quale conto» offers `pocketParentCandidates`. */
  accounts: readonly Account[];
  /** A new goal: the ledger up to today (the free money of each account). An edit: the goal's own rows. */
  rows: readonly Transaction[];
  initial: GoalFormValues;
  /** The preset of the link that opened the sheet, shown as chosen. */
  startPreset: GoalPresetKey | null;
  /** `emergencyFundTarget`: the target of «Fondo emergenza». */
  emergency: MinorUnits | null;
  onDone: () => void;
}

/**
 * The goal sheet of redesign v2 (docs/redesign.md 3.5, mockup `f-goal`): one page with the presets, the name, the
 * target, «Entro», the account and what is already aside, the colour and icon, and a live box with the pace. An
 * edit keeps the account (D4) and offers «Chiudi obiettivo».
 */
export function GoalSheet({
  mode,
  view,
  accounts,
  rows,
  initial,
  startPreset,
  emergency,
  onDone,
}: GoalSheetProps) {
  const theme = useTheme();
  const router = useRouter();
  const leaveGone = useLeaveGone();
  const { t } = useTranslation();
  const toast = useToast();
  const locale = useAppLocale();
  const repos = useRepositories();
  const writes = useAccountWrites();
  const settings = useSettings();
  const { today, def } = usePeriod();
  const { format } = useHiddenMoney();
  const currency = settings?.currency ?? 'EUR';
  const { minorDigits } = getCurrency(currency);
  const money = (minor: number) => format(minor, currency, locale);
  const goal = view?.account ?? null;

  const [values, setValues] = useState<GoalFormValues>(initial);
  const [preset, setPreset] = useState<GoalPresetKey | null>(startPreset);
  // «Entro il {data}»: the stored deadline of an edit, or the last date picked in the calendar.
  const [extra, setExtra] = useState<LocalDate | null>(initial.deadline);
  const [picking, setPicking] = useState(false);
  const [closing, setClosing] = useState(false);
  const set = (patch: Partial<GoalFormValues>) => setValues({ ...values, ...patch });

  const candidates = pocketParentCandidates(accounts);
  const balances = useMemo(() => accountBalances(accounts, rows, today), [accounts, rows, today]);
  const presets = goalPresets({ text: goalPresetText(t), emergency });
  const choices = goalDeadlineChoices(today, extra);
  const chosenDeadline = choices.find((choice) => choice.date === values.deadline)?.key ?? null;
  const missing = goalStepMissing(mode === 'new' ? 'account' : 'edit', values, today, minorDigits);
  const target = amountBufferToMinor(values.buffer, minorDigits);
  const preview = goalDraftPreview({
    target,
    deadline: values.deadline,
    today,
    def,
    alreadySaved: amountBufferToMinor(values.savedBuffer, minorDigits),
    pocket:
      goal === null
        ? null
        : {
            goal: {
              id: goal.id,
              openingBalance: goal.openingBalance,
              goalStartDate: goal.goalStartDate ?? today,
            },
            txs: rows,
          },
  });
  // What the ring fills with: the goal's money of an edit, or «Già messi da parte» of a new one.
  const ringSaved =
    view === null ? amountBufferToMinor(values.savedBuffer, minorDigits) : view.progress.saved;
  const ringRatio = target > 0 ? ringSaved / target : 0;
  const live = goalDraftMessage(preview, { money, periodKind: def.kind, locale });
  const parentName = accounts.find((account) => account.id === values.parentAccountId)?.name ?? '';

  const submit = () => {
    if (missing !== null) return;
    if (goal === null) {
      if (values.parentAccountId === null) return;
      createGoal(db, repos, {
        name: values.name.trim(),
        icon: values.icon,
        colorIndex: values.colorIndex,
        parentAccountId: values.parentAccountId,
        goalTarget: target,
        goalDeadline: values.deadline,
        alreadySaved: amountBufferToMinor(values.savedBuffer, minorDigits),
        today,
        sortOrder: accounts.length,
      });
      toast.show(t('goals.createdToast', { name: values.name.trim() }));
    } else {
      // Never the account (D4): the money of a goal stays where it is.
      repos.accounts.update(goal.id, {
        name: values.name.trim(),
        icon: values.icon,
        colorIndex: values.colorIndex,
        goalTarget: target,
        goalDeadline: values.deadline,
      });
      toast.show(t('transactions.changesSaved'));
    }
    onDone();
  };

  return (
    <SheetRoute
      title={mode === 'new' ? t('goals.newGoal') : t('goals.editGoal')}
      cancelLabel={t('common.cancel')}
      submitLabel={mode === 'new' ? t('common.create') : t('common.save')}
      onCancel={() => router.back()}
      onSubmit={submit}
      submitDisabled={missing !== null}
      submitTestID="goal-save"
    >
      {mode === 'new' ? (
        <FormField label={t('goals.presetLabel')}>
          <ChipGroup
            options={presets.map((option) => ({
              value: option.key,
              label: option.label,
              icon: option.icon,
            }))}
            selected={preset === null ? [] : [preset]}
            onToggle={(key) => {
              const chosen = presets.find((option) => option.key === key);
              if (chosen === undefined) return;
              setPreset(key);
              setValues(applyGoalPreset(values, chosen, { today, minorDigits, candidates }));
            }}
          />
        </FormField>
      ) : null}

      {/* The goal's ring beside its name, live (mockup `f-goal`): the icon and colour, and what is aside of the target. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <TargetRing
          testID="goal-ring"
          size={theme.layout.minHitTarget + 8}
          ratio={ringRatio}
          pace={null}
          tone={ringRatio >= 1 ? 'done' : 'plain'}
          icon={values.icon as IconName}
          colour={theme.categoryColor(values.colorIndex)}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <TextField
            testID="goal-name"
            label={t('goals.name')}
            placeholder={t('goals.namePlaceholder')}
            value={values.name}
            onChangeText={(name) => set({ name })}
          />
        </View>
      </View>

      <FormField label={t('goals.targetLabel')}>
        <AmountInput
          testID="goal-target"
          buffer={values.buffer}
          onChange={(buffer) => set({ buffer })}
          currency={currency}
          locale={locale}
          label={t('goals.targetLabel')}
          doneLabel={t('common.done')}
        />
      </FormField>

      <FormField label={t('goals.dueLabel')}>
        <ChipGroup
          options={[
            ...choices.map((choice) => ({
              value: choice.key,
              label: goalDeadlineChipLabel(choice, t, locale),
            })),
            { value: PICK, label: t('goals.deadlinePick'), icon: 'cal' as const },
          ]}
          selected={chosenDeadline === null ? [] : [chosenDeadline]}
          onToggle={(key) => {
            if (key === PICK) {
              setPicking(true);
              return;
            }
            const choice = choices.find((candidate) => candidate.key === key);
            if (choice !== undefined) set({ deadline: choice.date });
          }}
        />
      </FormField>

      {goal === null ? (
        <FormField label={t('goals.accountLabel')} info={<InfoButton concept="goals" />}>
          <AccountRadioList
            accounts={candidates.map((account) => ({
              id: account.id,
              name: account.name,
              note: t('goals.freeAmount', { amount: money(balances.get(account.id) ?? 0) }),
              icon: account.icon as IconName,
              colour: theme.categoryColor(account.colorIndex),
            }))}
            selected={values.parentAccountId}
            onSelect={(parentAccountId) => set({ parentAccountId })}
          />
        </FormField>
      ) : (
        <FormField label={t('goals.accountLabel')} info={<InfoButton concept="goals" />}>
          <View style={{ gap: 4 }}>
            <Text size="control" weight="medium">
              {parentName}
            </Text>
            <Text size="figureNote" color="textMuted">
              {t('goals.accountLockedHint')}
            </Text>
          </View>
        </FormField>
      )}

      {goal === null ? (
        <FormField label={t('goals.alreadySaved')}>
          <AmountInput
            testID="goal-saved"
            buffer={values.savedBuffer}
            onChange={(savedBuffer) => set({ savedBuffer })}
            currency={currency}
            locale={locale}
            label={t('goals.alreadySaved')}
            doneLabel={t('common.done')}
          />
          <Text size="figureNote" color="textMuted">
            {t('goals.alreadySavedHint')}
          </Text>
        </FormField>
      ) : (
        <FormField label={t('goals.savedLabel')}>
          <Text size="footnote" color="textMuted">
            <RichLine
              message={{
                key: 'goals.savedNote',
                vars: { amount: money(view?.progress.saved ?? 0) },
              }}
            />
          </Text>
        </FormField>
      )}

      <FormField label={t('accounts.appearance')}>
        <FormAppearance
          colorIndex={values.colorIndex}
          icon={values.icon as IconName}
          icons={GOAL_FORM_ICONS}
          onChange={({ colorIndex, icon }) => set({ colorIndex, icon })}
        />
      </FormField>

      <LiveSummary>
        <RichLine message={live.action} />
        {live.note === null ? null : (
          <>
            {'\n'}
            <Text size="footnote" color="textFaint">
              <RichLine message={live.note} />
            </Text>
          </>
        )}
      </LiveSummary>

      {missing === null ? null : (
        // Not an error — nothing is wrong yet — so it is a muted line, not a red one.
        <Text size="footnote" color="textMuted">
          {t(`goals.missing_${missing}`)}
        </Text>
      )}

      {view === null ? null : (
        <>
          <SecondaryButton
            testID="goal-close"
            label={t('goals.close')}
            onPress={() => setClosing(true)}
          />
          <CloseGoalConfirm
            visible={closing}
            view={view}
            onCancel={() => setClosing(false)}
            onFree={() => {
              setClosing(false);
              const balance = view.progress.saved;
              if (writes.closeGoal(view.account, balance > 0 ? money(balance) : null)) {
                // The sheet and the goal's detail behind it both go: one reset.
                leaveGone({ kind: 'goal', ids: [view.account.id] });
              }
            }}
            onSpent={() => {
              setClosing(false);
              // The expense form takes the sheet's place: saving it closes the goal (§6.38).
              router.replace({
                pathname: '/transaction/new',
                params: goalExpenseParams(view.account.id, view.progress.saved, view.account.name),
              });
            }}
          />
        </>
      )}

      <DateSheet
        visible={picking}
        value={values.deadline ?? today}
        today={today}
        title={t('goals.dueLabel')}
        onSelect={(date) => {
          setExtra(date);
          set({ deadline: date });
        }}
        onClose={() => setPicking(false)}
      />
    </SheetRoute>
  );
}
