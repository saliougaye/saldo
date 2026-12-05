import {
  amountBufferToMinor,
  getCurrency,
  type LocalDate,
  minorToAmountBuffer,
  NEUTRAL_COLOR_INDEX,
  nextOccurrence,
  nextOccurrences,
  RECURRENCE_PRESETS,
  type Recurrence,
  type RecurrenceFormScope,
  type RecurrencePresetKey,
  type RecurrenceRule,
  recurrencePresetCadence,
  recurrencePresetOf,
  touchesClosedGoal,
} from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountInput } from '../../components/AmountInput';
import { AmountText } from '../../components/AmountText';
import { SecondaryButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ChoiceTiles, FormField, SheetRoute } from '../../components/form';
import { IconBox, ListRow } from '../../components/ListRow';
import { TextField } from '../../components/TextField';
import { useToast } from '../../components/Toast';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';
import { useAccounts, useCategories, useOccurrences, useSettings } from '../../db/hooks';
import { saveRecurrenceForm, stopRecurrence, undoStopRecurrence } from '../../db/recurrenceService';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { usePeriod } from '../period/PeriodProvider';
import { RecurrenceSheet } from '../transactions/RecurrenceSheet';
import { recurrenceTitle } from './recurrenceViews';

const PRESET_LABELS: Record<RecurrencePresetKey, string> = {
  monthly: 'recurrence.everyMonth',
  bimonthly: 'recurrence.everyTwoMonths',
  weekly: 'recurrence.everyWeek',
  yearly: 'recurrence.everyYear',
};

/** How many recorded rows «Ultime registrate» lists (G5). */
const RECENT_ROWS = 3;

/**
 * «Modifica ricorrenza» (redesign 3.6, D14): the amount, the name, the cadence with the next dates, the end, the
 * scope of the change and «Smetti di ripetere» with «Annulla» (D4). The writes are `saveRecurrenceForm` and
 * `stopRecurrence`, both on core plans. An ended series, or a contribution to a closed goal, opens read-only (G6).
 */
export function RecurrenceEditSheet({ recurrence }: { recurrence: Recurrence }) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const toast = useToast();
  const locale = useAppLocale();
  const repos = useRepositories();
  const settings = useSettings();
  const categories = useCategories();
  const accounts = useAccounts();
  const occurrences = useOccurrences(recurrence.id);
  const { today, def } = usePeriod();
  const currency = settings?.currency ?? 'EUR';
  const { minorDigits } = getCurrency(currency);
  const { template } = recurrence;

  const [amountBuffer, setAmountBuffer] = useState(() =>
    minorToAmountBuffer(template.amount, minorDigits),
  );
  const [description, setDescription] = useState(template.description);
  const [rule, setRule] = useState<RecurrenceRule>({
    frequency: recurrence.frequency,
    interval: recurrence.interval,
    endDate: recurrence.endDate,
  });
  const [scope, setScope] = useState<RecurrenceFormScope>('following');
  const [ruleOpen, setRuleOpen] = useState(false);
  const [stopOpen, setStopOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const category = categories.find((row) => row.id === template.categoryId);
  const accountName = (id: string | null) => accounts.find((row) => row.id === id)?.name ?? '';
  const colour = theme.categoryColor(category?.colorIndex ?? NEUTRAL_COLOR_INDEX);
  const icon = (template.kind === 'transfer' ? 'swap' : (category?.icon ?? 'grip')) as IconName;
  const title = recurrenceTitle(
    recurrence,
    (id) => categories.find((row) => row.id === id)?.name ?? '',
    t('kinds.transfer'),
  );
  const where =
    template.kind === 'transfer'
      ? `${accountName(template.accountId)} → ${accountName(template.toAccountId)}`
      : `${category?.name ?? ''} · ${accountName(template.accountId)}`;
  const signedOf = (kind: Recurrence['template']['kind'], amount: number) =>
    kind === 'income' ? amount : -amount;

  // The hook gives the newest first.
  const recorded = occurrences.filter((tx) => tx.date <= today);
  const upcoming = occurrences.filter((tx) => tx.date > today);
  const next = nextOccurrence(recurrence, today);
  const ended = next === null || touchesClosedGoal(template, accounts);

  const preview = (name: string) => (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconBox name={icon} colour={colour} badge="repeat" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text weight="medium" tracking="tight" numberOfLines={1}>
            {name}
          </Text>
          <Text size="footnote" color="textMuted" numberOfLines={1}>
            {where}
          </Text>
        </View>
      </View>
    </Card>
  );

  const recent =
    recorded.length === 0 ? null : (
      <FormField label={t('recurrence.recent')}>
        <Card padded={false}>
          <View style={{ paddingHorizontal: theme.layout.cardPadding }}>
            {recorded.slice(0, RECENT_ROWS).map((tx) => (
              <ListRow
                key={tx.id}
                title={formatDayMonth(tx.date, locale)}
                trailing={
                  <AmountText
                    align="end"
                    minor={tx.kind === 'transfer' ? tx.amount : signedOf(tx.kind, tx.amount)}
                    currency={currency}
                    locale={locale}
                    signDisplay={tx.kind === 'transfer' ? 'never' : 'always'}
                    color={tx.kind === 'income' ? 'positive' : undefined}
                  />
                }
              />
            ))}
          </View>
        </Card>
      </FormField>
    );

  if (ended) {
    return (
      <SheetRoute
        title={title}
        cancelLabel={t('common.close')}
        submitLabel={t('common.done')}
        onCancel={() => router.back()}
        onSubmit={() => router.back()}
      >
        {preview(title)}
        <Text size="footnote" color="textMuted">
          {t('recurrence.endedNote')}
        </Text>
        {recent}
      </SheetRoute>
    );
  }

  const amount = amountBufferToMinor(amountBuffer, minorDigits);
  const trimmed = description.trim();
  const templateChanged = amount !== template.amount || trimmed !== template.description;
  const ruleChanged =
    rule.frequency !== recurrence.frequency ||
    rule.interval !== recurrence.interval ||
    rule.endDate !== recurrence.endDate;
  // G4: ask only when the amount or the name changed and some rows are already recorded.
  const asksScope = templateChanged && recorded.length > 0;
  const effectiveScope: RecurrenceFormScope = asksScope ? scope : 'following';
  const preset = recurrencePresetOf(rule);
  const nextDates = nextOccurrences({ ...rule, startDate: recurrence.startDate }, today, 3);

  const save = () => {
    const result = saveRecurrenceForm(db, repos, {
      recurrenceId: recurrence.id,
      values: { amount, description: trimmed, rule, scope: effectiveScope },
      today,
      def,
    });
    if (!result.ok && result.reason === 'invalid') {
      setError(t('recurrence.missing_amount'));
      return;
    }
    // G7: any other refusal closes the sheet, and the list shows the state now.
    router.back();
    if (result.ok && result.changed) toast.show(t('recurrence.updatedToast'));
  };

  const stop = () => {
    const undo = stopRecurrence(db, repos, recurrence, today, new Date().toISOString());
    setStopOpen(false);
    router.back();
    toast.show(t('recurrence.stopped'), {
      label: t('common.undo'),
      onPress: () => {
        if (!undoStopRecurrence(db, repos, undo, Date.now())) toast.show(t('common.undoFailed'));
      },
    });
  };

  const anchorFor = (candidate: RecurrenceRule): LocalDate =>
    candidate.frequency === recurrence.frequency && candidate.interval === recurrence.interval
      ? recurrence.startDate
      : // A new cadence starts on its first date after today (core `planRecurrenceFormSave`); the end is unknown
        // until the rule is complete, so count from the open-ended schedule.
        (nextOccurrence({ ...candidate, endDate: null, startDate: recurrence.startDate }, today) ??
        recurrence.startDate);

  const stopBody =
    upcoming.length === 0
      ? t('recurrence.stopBodyNone')
      : t('recurrence.stopBody', { count: upcoming.length });

  return (
    <>
      <SheetRoute
        title={t('recurrence.editTitle')}
        cancelLabel={t('common.cancel')}
        submitLabel={t('common.save')}
        onCancel={() => router.back()}
        onSubmit={save}
        submitDisabled={(!templateChanged && !ruleChanged) || amount <= 0}
        submitTestID="recurrence-save"
      >
        {preview(trimmed.length > 0 ? trimmed : title)}

        <FormField label={t('txForm.amount')}>
          <AmountInput
            testID="recurrence-amount"
            buffer={amountBuffer}
            onChange={(buffer) => {
              setAmountBuffer(buffer);
              setError(null);
            }}
            currency={currency}
            locale={locale}
            label={t('txForm.amount')}
            doneLabel={t('common.done')}
          />
          {amount > 0 ? null : (
            <Text size="caption" color="textMuted">
              {t('recurrence.missing_amount')}
            </Text>
          )}
        </FormField>
        {error === null ? null : (
          <Text size="footnote" color="accent">
            {error}
          </Text>
        )}

        <TextField
          testID="recurrence-name"
          label={t('categories.name')}
          value={description}
          onChangeText={setDescription}
          placeholder={title}
          returnKeyType="done"
        />

        <FormField label={t('recurrence.repeats')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {RECURRENCE_PRESETS.map((each) => (
              <Chip
                key={each.key}
                testID={`recurrence-preset-${each.key}`}
                label={t(PRESET_LABELS[each.key])}
                active={preset === each.key}
                onPress={() => setRule({ ...rule, ...recurrencePresetCadence(each.key) })}
              />
            ))}
            <Chip
              testID="recurrence-preset-custom"
              label={t('recurrence.customMore')}
              active={preset === 'custom'}
              onPress={() => setRuleOpen(true)}
            />
          </View>
          {nextDates.length === 0 ? null : (
            <Text size="caption" color="textMuted">
              {t('recurrence.nextDates', {
                dates: nextDates.map((date) => formatDayMonth(date, locale)).join(', '),
              })}
            </Text>
          )}
        </FormField>

        <Card padded={false}>
          <View style={{ paddingHorizontal: theme.layout.cardPadding }}>
            <ListRow
              testID="recurrence-end"
              title={t('recurrence.end')}
              subtitle={
                rule.endDate === null
                  ? t('recurrence.noEnd')
                  : t('recurrence.untilDate', { date: formatDayMonth(rule.endDate, locale) })
              }
              chevron
              onPress={() => setRuleOpen(true)}
            />
          </View>
        </Card>

        {asksScope && next !== null ? (
          <FormField label={t('recurrence.scopeLabel')}>
            <ChoiceTiles
              tiles={[
                {
                  value: 'following',
                  title: t('recurrence.scopeFollowing'),
                  note: t('recurrence.scopeFollowingNote', {
                    date: formatDayMonth(next, locale),
                  }),
                  testID: 'recurrence-scope-following',
                },
                {
                  value: 'all',
                  title: t('recurrence.scopeAll'),
                  note: t('recurrence.scopeAllNote'),
                  testID: 'recurrence-scope-all',
                },
              ]}
              selected={scope}
              onSelect={setScope}
            />
          </FormField>
        ) : null}

        {recent}

        <SecondaryButton
          testID="recurrence-stop"
          label={t('recurrence.stop')}
          onPress={() => setStopOpen(true)}
        />
      </SheetRoute>

      <RecurrenceSheet
        visible={ruleOpen}
        onClose={() => setRuleOpen(false)}
        value={rule}
        startDate={recurrence.startDate}
        today={today}
        onChange={(changed) => {
          if (changed !== null) {
            setRule(changed);
            return;
          }
          // G3: «Mai» here means «stop», as in the old detail.
          setRuleOpen(false);
          setStopOpen(true);
        }}
        anchorFor={anchorFor}
      />

      <ConfirmDialog
        visible={stopOpen}
        title={t('recurrence.stopTitle', { name: title })}
        body={stopBody}
        confirmLabel={t('recurrence.stopShort')}
        cancelLabel={t('common.cancel')}
        confirmTestID="recurrence-stop-confirm"
        onConfirm={stop}
        onCancel={() => setStopOpen(false)}
      />
    </>
  );
}
