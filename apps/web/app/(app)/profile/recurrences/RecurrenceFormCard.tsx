'use client';

import {
  amountBufferToMinor,
  endDateAfterCount,
  getCurrency,
  isLocalDate,
  type LocalDate,
  minorToAmountBuffer,
  nextOccurrences,
  RECURRENCE_PRESETS,
  type RecurrencePresetKey,
  recurrenceCountAnchor,
  recurrencePresetCadence,
  recurrencePresetOf,
  recurrenceTitle,
} from '@saldo/core';
import { formatDayMonth, formatMoneyParts } from '@saldo/i18n/format';
import type { IconName } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { recurrenceWriteErrors } from '../../../../src/features/recurrences/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import { dateFieldStrings } from '../../../../src/i18n/dateFieldStrings';
import type { AppRouter } from '../../../../src/server/trpc/router';
import { Alert } from '../../../../src/ui/Alert';
import { AmountField } from '../../../../src/ui/AmountField';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { DateField } from '../../../../src/ui/DateField';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import formStyles from '../../../../src/ui/form/form.module.css';
import { Icon } from '../../../../src/ui/Icon';
import { IconBox } from '../../../../src/ui/IconBox';
import profileStyles from '../../../../src/ui/profile/profile.module.css';
import { Select } from '../../../../src/ui/Select';
import { useToast } from '../../../../src/ui/ToastProvider';
import { signedMoney } from './RecurrencesView';
import styles from './recurrences.module.css';
import { useRecurrences } from './recurrencesContext';

type FormData = NonNullable<inferRouterOutputs<AppRouter>['profile']['recurrences']['form']>;
type Frequency = FormData['frequency'];
type Cadence = RecurrencePresetKey | 'custom';
type EndKind = 'never' | 'date' | 'count';
const FREQUENCIES: readonly Frequency[] = ['daily', 'weekly', 'monthly', 'yearly'];

function RecurrencesCrumb({ rowKey }: { rowKey: string | null }) {
  const { t, close } = useRecurrences();
  return (
    <button type="button" className={profileStyles.crumb} onClick={() => close(rowKey)}>
      <Icon name="chevL" size={16} />
      {t('recurrence.title')}
    </button>
  );
}

/** «Modifica ricorrenza» (mockup `rForm`) in place of the list; read-only once the series has ended (A6). */
export function RecurrenceFormCard({ id }: { id: string }) {
  const { t, close, takeFocus } = useRecurrences();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.recurrences.form.queryOptions({ id }));
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  if (data === null) {
    return (
      <div className={styles.page}>
        <RecurrencesCrumb rowKey={null} />
        <EmptyState title={t('web.form.error_notFound')} />
      </div>
    );
  }
  if (data.next === null) {
    return (
      <div className={styles.page}>
        <RecurrencesCrumb rowKey={data.id} />
        <section className={styles.formCard} aria-labelledby={`ended-${data.id}`}>
          <h2 id={`ended-${data.id}`} ref={heading} tabIndex={-1} className={styles.title}>
            {recurrenceTitle(data, data.categoryName, t('kinds.transfer')) || t('common.missing')}
          </h2>
          <p className={styles.note}>{t('recurrence.endedNote')}</p>
          <button type="button" className={profileStyles.action} onClick={() => close(data.id)}>
            {t('common.close')}
          </button>
        </section>
      </div>
    );
  }
  return <RecurrenceForm data={data} next={data.next} heading={heading} />;
}

function RecurrenceForm({
  data,
  next,
  heading,
}: {
  data: FormData;
  next: LocalDate;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const { t, plural: count, locale, close, messages } = useRecurrences();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const save = useMutation(trpc.profile.recurrences.save.mutationOptions());
  const stop = useMutation(trpc.profile.recurrences.stop.mutationOptions());
  const undoStop = useMutation(trpc.profile.recurrences.undoStop.mutationOptions());

  const { minorDigits } = getCurrency(data.currency);
  const parts = formatMoneyParts(0, data.currency, locale, 'never');
  const [buffer, setBuffer] = useState(minorToAmountBuffer(data.amount, minorDigits));
  const title = recurrenceTitle(data, data.categoryName, t('kinds.transfer'));
  // R1: the field edits the stored description; the title is only a placeholder.
  const [name, setName] = useState(data.description);
  const [missingEnd, setMissingEnd] = useState(false);
  const [cadence, setCadence] = useState<Cadence>(recurrencePresetOf(data));
  const [frequency, setFrequency] = useState<Frequency>(data.frequency);
  const [intervalText, setIntervalText] = useState(String(data.interval));
  const [endKind, setEndKind] = useState<EndKind>(data.endDate === null ? 'never' : 'date');
  const [endDate, setEndDate] = useState<string>(data.endDate ?? '');
  const [times, setTimes] = useState('12');
  const [scope, setScope] = useState<'following' | 'all'>('following');
  const [missingAmount, setMissingAmount] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);

  const errors = recurrenceWriteErrors({ ...messages.web.form, ended: t('recurrence.endedNote') });
  const errorOf = (failure: unknown) => {
    const reason = reasonOf(failure);
    return reason !== null && reason in errors
      ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
      : errors.unexpected;
  };
  const refresh = () => Promise.all([invalidate.profile(), invalidateFinance()]);

  // The rule that the chips and fields describe now (C11).
  const rule = (() => {
    const shape =
      cadence === 'custom'
        ? { frequency, interval: Math.min(99, Math.max(1, Math.floor(Number(intervalText)) || 1)) }
        : recurrencePresetCadence(cadence);
    const end =
      endKind === 'never'
        ? null
        : endKind === 'date'
          ? isLocalDate(endDate)
            ? endDate
            : null
          : // R2: a new cadence counts from the first date of the new series (core `recurrenceCountAnchor`).
            endDateAfterCount(
              { ...shape, startDate: recurrenceCountAnchor(data, shape, data.today) },
              Math.max(1, Math.floor(Number(times)) || 1),
            );
    return { ...shape, endDate: end };
  })();
  const upcoming = nextOccurrences({ ...rule, startDate: data.startDate }, data.today, 3);
  const templateChanged =
    buffer !== minorToAmountBuffer(data.amount, minorDigits) || name.trim() !== data.description;
  // 3.6i I7, as the phone's G4: the scope matters only when some rows are already recorded.
  const asksScope = templateChanged && data.recent.length > 0;

  const submit = async () => {
    if (endKind === 'date' && !isLocalDate(endDate)) {
      setMissingEnd(true);
      return;
    }
    const minor = buffer === '' ? 0 : amountBufferToMinor(buffer, minorDigits);
    if (!(minor > 0)) {
      setMissingAmount(true);
      return;
    }
    setError(null);
    let saved: { id: string };
    try {
      saved = await save.mutateAsync({
        id: data.id,
        expectedUpdatedAt: data.updatedAt,
        buffer,
        description: name.trim(),
        frequency: rule.frequency,
        interval: rule.interval,
        endDate: rule.endDate,
        scope: asksScope ? scope : 'following',
      });
    } catch (failure) {
      setError(errorOf(failure));
      return;
    }
    await refresh();
    close(saved.id);
    toast.show({ message: t('recurrence.updatedToast') });
  };

  const confirmStop = async () => {
    let token: Awaited<ReturnType<typeof stop.mutateAsync>>['undo'];
    try {
      token = (await stop.mutateAsync({ id: data.id, expectedUpdatedAt: data.updatedAt })).undo;
    } catch (failure) {
      setStopError(errorOf(failure));
      return;
    }
    await refresh();
    setStopping(false);
    close(null);
    toast.show({
      message: t('recurrence.stopped'),
      undo: {
        label: t('common.undo'),
        onUndo: () => {
          undoStop
            .mutateAsync(token)
            .then(refresh, () => toast.show({ message: t('common.undoFailed') }))
            .catch(() => undefined);
        },
      },
    });
  };

  const cadenceOptions: { value: Cadence; label: string }[] = [
    ...RECURRENCE_PRESETS.map((preset) => ({
      value: preset.key,
      label: t(
        preset.key === 'monthly'
          ? 'recurrence.everyMonth'
          : preset.key === 'bimonthly'
            ? 'recurrence.everyTwoMonths'
            : preset.key === 'weekly'
              ? 'recurrence.everyWeek'
              : 'recurrence.everyYear',
      ),
    })),
    { value: 'custom', label: t('recurrence.customMore') },
  ];
  const sign = data.kind === 'expense' ? '−' : data.kind === 'income' ? '+' : '';

  return (
    <div className={styles.page}>
      <RecurrencesCrumb rowKey={data.id} />
      <div className={styles.formCard}>
        <FormFrame
          title={t('recurrence.editTitle')}
          submitLabel={t('common.save')}
          onSubmit={() => void submit()}
          onCancel={() => close(data.id)}
          busy={save.isPending}
          headingRef={heading}
          strings={{
            close: t('common.close'),
            back: t('common.back'),
            cancel: t('common.cancel'),
            escHint: t('web.form.escHint'),
          }}
          danger={
            <button
              type="button"
              className={styles.dangerButton}
              onClick={() => {
                setStopError(null);
                setStopping(true);
              }}
            >
              {t('recurrence.stopShort')}
            </button>
          }
        >
          <div className={styles.preview} aria-hidden="true">
            <IconBox
              name={(data.icon ?? 'repeat') as IconName}
              {...(data.colorIndex === null ? {} : { colorIndex: data.colorIndex })}
            />
            <span className={styles.previewText}>
              <span className={styles.previewName}>{name.trim() === '' ? title : name.trim()}</span>
              <span className={styles.previewMeta}>
                {[data.categoryName, data.accountName].filter((part) => part !== null).join(' · ')}
              </span>
            </span>
          </div>
          <AmountField
            label={t('txForm.amount')}
            buffer={buffer}
            onChange={(value) => {
              setBuffer(value);
              setMissingAmount(false);
            }}
            sign={sign}
            minorDigits={minorDigits}
            decimalSeparator={parts.decimalSeparator}
            symbol={parts.symbol}
            symbolPosition={parts.symbolPosition}
            placeholder={
              minorDigits === 0 ? '0' : `0${parts.decimalSeparator}${'0'.repeat(minorDigits)}`
            }
            invalid={missingAmount}
          />
          {missingAmount ? <Alert body={t('recurrence.missing_amount')} /> : null}
          <Field label={t('recurrence.nameLabel')}>
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={name}
                maxLength={120}
                placeholder={title}
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </Field>
          <div className={formStyles.field}>
            {/* The visible label; the group is named by the same words. */}
            <span className={formStyles.label} aria-hidden="true">
              {t('recurrence.repeats')}
            </span>
            <ChipGroup
              label={t('recurrence.repeats')}
              options={cadenceOptions}
              selected={[cadence]}
              onToggle={(value) => setCadence(value)}
            />
          </div>
          {cadence === 'custom' ? (
            <div className={styles.custom}>
              <Field label={t('recurrence.every')}>
                {(fieldId) => (
                  <TextInput
                    id={fieldId}
                    inputMode="numeric"
                    value={intervalText}
                    onChange={(event) =>
                      setIntervalText(event.target.value.replace(/\D/g, '').slice(0, 2))
                    }
                  />
                )}
              </Field>
              <Select
                label={t('recurrence.custom')}
                value={frequency}
                options={FREQUENCIES.map((each) => ({
                  value: each,
                  label: t(`recurrence.unit_${each}`),
                }))}
                onChange={(value) => setFrequency(value as Frequency)}
                placeholder={t('recurrence.custom')}
              />
            </div>
          ) : null}
          {upcoming.length === 0 ? null : (
            <p className={styles.hint}>
              {t('recurrence.nextDates', {
                dates: upcoming.map((date) => formatDayMonth(date, locale)).join(', '),
              })}
            </p>
          )}
          <div className={formStyles.field}>
            <span className={formStyles.label} aria-hidden="true">
              {t('recurrence.end')}
            </span>
            <ChipGroup
              label={t('recurrence.end')}
              options={[
                { value: 'never', label: t('recurrence.endNever') },
                { value: 'date', label: t('recurrence.endOnDate') },
                { value: 'count', label: t('recurrence.endAfterCount') },
              ]}
              selected={[endKind]}
              onToggle={(value) => setEndKind(value as EndKind)}
            />
          </div>
          {endKind === 'date' ? (
            <>
              <Field label={t('recurrence.lastOccurrence')}>
                {(fieldId) => (
                  <DateField
                    id={fieldId}
                    className={formStyles.input}
                    value={isLocalDate(endDate) ? endDate : null}
                    onChange={(date) => {
                      setEndDate(date);
                      setMissingEnd(false);
                    }}
                    today={data.today}
                    min={data.today}
                    muteFuture={false}
                    invalid={missingEnd}
                    strings={dateFieldStrings(t, locale, data.today)}
                  />
                )}
              </Field>
              {missingEnd ? <Alert body={t('recurrence.missing_endDate')} /> : null}
            </>
          ) : null}
          {endKind === 'count' ? (
            <Field label={t('recurrence.times')}>
              {(fieldId) => (
                <TextInput
                  id={fieldId}
                  inputMode="numeric"
                  value={times}
                  onChange={(event) => setTimes(event.target.value.replace(/\D/g, '').slice(0, 3))}
                />
              )}
            </Field>
          ) : null}
          {asksScope ? (
            <>
              <ChipGroup
                label={t('recurrence.scopeLabel')}
                options={[
                  { value: 'following', label: t('recurrence.scopeFollowing') },
                  { value: 'all', label: t('recurrence.scopeAll') },
                ]}
                selected={[scope]}
                onToggle={(value) => setScope(value as 'following' | 'all')}
              />
              <p className={styles.hint}>
                {scope === 'following'
                  ? t('recurrence.scopeFollowingNote', { date: formatDayMonth(next, locale) })
                  : t('recurrence.scopeAllNote')}
              </p>
            </>
          ) : null}
          {data.recent.length === 0 ? null : (
            <div className={styles.recent}>
              <h3 className={styles.recentTitle}>{t('recurrence.recent')}</h3>
              {data.recent.map((row) => (
                <div key={row.id} className={styles.recentRow}>
                  <span>{formatDayMonth(row.date, locale)}</span>
                  <span>
                    {signedMoney({ kind: data.kind, amount: row.amount }, data.currency, locale)}
                  </span>
                </div>
              ))}
            </div>
          )}
          {error === null ? null : <Alert body={error} />}
        </FormFrame>
      </div>
      <ConfirmDialog
        open={stopping}
        onOpenChange={(open) => {
          if (!stop.isPending) setStopping(open);
        }}
        title={t('recurrence.stopTitle', { name: title === '' ? t('common.missing') : title })}
        body={
          data.upcomingCount === 0
            ? t('recurrence.stopBodyNone')
            : count('recurrence.stopBody', data.upcomingCount)
        }
        confirmLabel={t('recurrence.stopShort')}
        cancelLabel={t('common.cancel')}
        busy={stop.isPending}
        {...(stopError === null ? {} : { error: stopError })}
        onConfirm={() => void confirmStop()}
      />
    </div>
  );
}
