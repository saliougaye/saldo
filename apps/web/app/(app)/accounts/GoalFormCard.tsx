'use client';

import {
  addDays,
  amountBufferToMinor,
  applyGoalPreset,
  type GoalFormValues,
  type GoalPresetKey,
  goalDeadlineChoices,
  goalDraftPreview,
  goalStepMissing,
  type LocalDate,
} from '@saldo/core';
import { goalDeadlineChipLabel, goalDraftMessage } from '@saldo/i18n/formText';
import { FORM_SWATCH_INDEXES, GOAL_FORM_ICONS, type IconName, withCurrent } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { dateFieldStrings } from '../../../src/i18n/dateFieldStrings';
import { messageText } from '../../../src/i18n/messageText';
import type { AppRouter } from '../../../src/server/trpc/router';
import { Alert } from '../../../src/ui/Alert';
import { AmountField } from '../../../src/ui/AmountField';
import { DatePicker } from '../../../src/ui/DatePicker';
import { EmptyState } from '../../../src/ui/EmptyState';
import { AccountRadioList } from '../../../src/ui/form/AccountRadioList';
import { AppearancePicker } from '../../../src/ui/form/AppearancePicker';
import { ChipGroup } from '../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../src/ui/form/Field';
import { FormAmount } from '../../../src/ui/form/FormAmount';
import { FormFrame } from '../../../src/ui/form/FormFrame';
import formStyles from '../../../src/ui/form/form.module.css';
import { LiveSummary } from '../../../src/ui/form/LiveSummary';
import { Icon } from '../../../src/ui/Icon';
import { Rich } from '../../../src/ui/Rich';
import { TargetRing } from '../../../src/ui/TargetRing';
import { amountParts, appearanceName, swatch } from './AccountFormCard';
import styles from './accounts.module.css';
import { useAccounts, useDetailHeading } from './accountsContext';
import { CloseGoalDialog } from './CloseGoalDialog';

type GoalFormSectionOf = NonNullable<inferRouterOutputs<AppRouter>['accounts']['goalForm']>;

/** The value of the chip that opens the date field. */
const PICK = 'pick';
/** The ring beside «Nome» (mockup `nuovo.html`, `goalRingPrev`). */
const GOAL_FORM_RING = 52;

/**
 * «Nuovo obiettivo» and «Modifica obiettivo» in the right card (§6.37 v2, D2–D5, D15). The presets, the deadline
 * chips and the live box are core rules (`applyGoalPreset`, `goalDeadlineChoices`, `goalDraftPreview`); the
 * sentences are `@saldo/i18n/formText`.
 */
export function GoalFormCard({ id, preset }: { id: string | null; preset: string | null }) {
  const { t } = useAccounts();
  const trpc = useTRPC();
  // The preset that the card opened with. A preset chip writes `&preset=` to the URL, but the query keeps its first
  // input: a new key would suspend the card, show the skeleton and drop the focus.
  const [openedWith] = useState(preset);
  const { data } = useSuspenseQuery(
    trpc.accounts.goalForm.queryOptions(openedWith === null ? { id } : { id, preset: openedWith }),
  );
  if (data === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  return <GoalFormBody key={data.id ?? 'new'} data={data} preset={openedWith} />;
}

function GoalFormBody({ data, preset }: { data: GoalFormSectionOf; preset: string | null }) {
  const { t, locale, money, url, focus, writes } = useAccounts();
  const heading = useDetailHeading();
  const editing = data.id !== null;
  const [values, setValues] = useState<GoalFormValues>(data.initial);
  const [presetKey, setPresetKey] = useState<GoalPresetKey | null>(
    data.presets.find((entry) => entry.key === preset)?.key ?? null,
  );
  // «Entro il {data}»: the stored deadline of an edit, or the last date picked.
  const [extra, setExtra] = useState<LocalDate | null>(editing ? data.initial.deadline : null);
  const [picking, setPicking] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);

  const set = (patch: Partial<GoalFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setTouched(true);
    setError(null);
  };

  const close = () => {
    focus.requestDetail();
    url.select(data.id === null ? null : { kind: 'goal', id: data.id, view: 'detail' });
  };

  const missing = goalStepMissing(
    editing ? 'edit' : 'account',
    values,
    data.today,
    data.minorDigits,
  );
  const parts = amountParts(data);
  const target = amountBufferToMinor(values.buffer, data.minorDigits);
  const saved = editing ? data.saved : amountBufferToMinor(values.savedBuffer, data.minorDigits);
  const preview = goalDraftPreview({
    target,
    deadline: values.deadline,
    today: data.today,
    def: data.def,
    alreadySaved: amountBufferToMinor(values.savedBuffer, data.minorDigits),
    pocket: data.pocket,
  });
  const { action, note } = goalDraftMessage(preview, {
    money: (minor) => money(minor),
    periodKind: data.def.kind,
    locale,
  });
  const choices = goalDeadlineChoices(data.today, extra);
  const chosen = picking
    ? PICK
    : (choices.find((choice) => choice.date === values.deadline)?.key ?? null);
  const colours = withCurrent<number>(FORM_SWATCH_INDEXES, values.colorIndex);
  const icons = withCurrent<IconName>(GOAL_FORM_ICONS, values.icon as IconName);

  const submit = async () => {
    setBusy(true);
    const result = await writes.saveGoal(
      {
        id: data.id,
        name: values.name,
        icon: values.icon,
        colorIndex: values.colorIndex,
        buffer: values.buffer,
        deadline: values.deadline,
        // An edit sends the stored account: the server keeps it anyway (D4).
        parentAccountId: editing
          ? (data.parent?.id ?? values.parentAccountId)
          : values.parentAccountId,
        savedBuffer: editing ? '' : values.savedBuffer,
        ...(data.updatedAt === null ? {} : { expectedUpdatedAt: data.updatedAt }),
      },
      values.name.trim(),
    );
    setBusy(false);
    if ('error' in result) setError(result.error);
  };

  return (
    <>
      <FormFrame
        title={t(editing ? 'goals.editGoal' : 'goals.newGoal')}
        submitLabel={t(editing ? 'common.save' : 'common.create')}
        onSubmit={() => void submit()}
        onCancel={close}
        submitDisabled={missing !== null}
        busy={busy}
        headingRef={heading}
        strings={{
          close: t('common.close'),
          back: t('common.back'),
          cancel: t('common.cancel'),
          escHint: t('web.form.escHint'),
        }}
        {...(editing && data.updatedAt !== null
          ? {
              danger: (
                <button
                  type="button"
                  className={formStyles.dangerAction}
                  onClick={() => setClosing(true)}
                >
                  <Icon name="check" size={15} />
                  {t('goals.close')}
                </button>
              ),
            }
          : {})}
      >
        {editing ? null : (
          <div className={formStyles.field}>
            <span className={formStyles.label}>{t('goals.presetLabel')}</span>
            <ChipGroup
              label={t('goals.presetLabel')}
              options={data.presets.map((entry) => ({
                value: entry.key,
                label: entry.label,
                icon: entry.icon,
                colour: swatch(entry.colorIndex),
              }))}
              selected={presetKey === null ? [] : [presetKey]}
              onToggle={(key) => {
                const picked = data.presets.find((entry) => entry.key === key);
                if (picked === undefined) return;
                setValues((current) =>
                  applyGoalPreset(current, picked, {
                    today: data.today,
                    minorDigits: data.minorDigits,
                    candidates: data.candidates,
                  }),
                );
                setPresetKey(picked.key);
                setPicking(false);
                url.select({ kind: 'newGoal', preset: picked.key });
              }}
            />
          </div>
        )}

        {/* The ring of the goal as it will be: its icon and colour, what is saved of the target (mockup `.gtop`). */}
        <div className={styles.goalNameRow}>
          <TargetRing
            size={GOAL_FORM_RING}
            ratio={target > 0 ? saved / target : 0}
            icon={values.icon as IconName}
            colorIndex={values.colorIndex}
            bold
          />
          <Field label={t('goals.name')}>
            {(inputId) => (
              <TextInput
                id={inputId}
                value={values.name}
                placeholder={t('goals.namePlaceholder')}
                maxLength={60}
                autoComplete="off"
                onChange={(event) => set({ name: event.target.value })}
              />
            )}
          </Field>
        </div>

        <FormAmount
          label={t('goals.targetLabel')}
          buffer={values.buffer}
          onChange={(buffer) => set({ buffer })}
          sign=""
          {...parts}
        />

        <div className={formStyles.field}>
          <span className={formStyles.label}>{t('goals.dueLabel')}</span>
          <ChipGroup
            label={t('goals.dueLabel')}
            options={[
              ...choices.map((choice) => ({
                value: choice.key as string,
                label: goalDeadlineChipLabel(choice, t, locale),
              })),
              { value: PICK, label: t('goals.deadlinePick') },
            ]}
            selected={chosen === null ? [] : [chosen]}
            onToggle={(key) => {
              if (key === PICK) {
                setPicking(true);
                return;
              }
              const choice = choices.find((entry) => entry.key === key);
              if (choice === undefined) return;
              setPicking(false);
              set({ deadline: choice.date });
            }}
          />
          {picking ? (
            // Choosing a day closes the calendar: the day becomes the chip «Entro il {data}», chosen.
            <div className={styles.deadlinePicker}>
              <DatePicker
                value={values.deadline}
                onChange={(date) => {
                  setExtra(date);
                  set({ deadline: date });
                  setPicking(false);
                }}
                today={data.today}
                min={addDays(data.today, 1)}
                def={data.def}
                muteFuture={false}
                strings={dateFieldStrings(t, locale, data.today)}
              />
            </div>
          ) : null}
        </div>

        {editing ? (
          <div className={formStyles.field}>
            <span className={formStyles.label}>{t('goals.accountLabel')}</span>
            <p className={styles.lockedRow}>{data.parent?.name ?? t('common.missing')}</p>
            <p className={formStyles.fieldNote}>{t('goals.accountLockedHint')}</p>
          </div>
        ) : (
          <div className={formStyles.field}>
            <span className={formStyles.label}>{t('goals.accountLabel')}</span>
            <AccountRadioList
              label={t('goals.accountLabel')}
              accounts={data.candidates.map((candidate) => ({
                id: candidate.id,
                name: candidate.name,
                note: t('goals.freeAmount', { amount: money(candidate.free) }),
                icon: candidate.icon as IconName,
                colour: swatch(candidate.colorIndex),
              }))}
              selected={values.parentAccountId}
              onSelect={(parentAccountId) => set({ parentAccountId })}
            />
          </div>
        )}

        {editing ? (
          <div className={formStyles.field}>
            <span className={formStyles.label}>{t('goals.savedLabel')}</span>
            <p className={formStyles.fieldNote}>
              <Rich text={t('goals.savedNote', { amount: money(data.saved) })} />
            </p>
          </div>
        ) : (
          <div className={formStyles.field}>
            <AmountField
              label={t('goals.alreadySaved')}
              buffer={values.savedBuffer}
              onChange={(savedBuffer) => set({ savedBuffer })}
              sign=""
              size="body"
              {...parts}
            />
            <p className={formStyles.fieldNote}>{t('goals.alreadySavedHint')}</p>
          </div>
        )}

        <div className={formStyles.field}>
          <span className={formStyles.label}>{t('accounts.appearance')}</span>
          <AppearancePicker<string, IconName>
            colours={colours.map((index) => ({ value: String(index), css: swatch(index) }))}
            colour={String(values.colorIndex)}
            onColour={(value) => set({ colorIndex: Number(value) })}
            icons={icons}
            icon={values.icon as IconName}
            onIcon={(icon) => set({ icon })}
            colourLabel={t('accounts.colour')}
            iconLabel={t('accounts.icon')}
            nameOf={(value) => appearanceName(t, value, icons, t('accounts.icon'))}
          />
        </div>

        <LiveSummary>
          <Rich text={messageText(action, t, locale)} />
          {note === null ? null : (
            <span className={styles.liveNote}>{messageText(note, t, locale)}</span>
          )}
        </LiveSummary>

        {touched && missing !== null ? (
          <p className={formStyles.fieldNote}>{t(`goals.missing_${missing}`)}</p>
        ) : null}
        {error === null ? null : <Alert body={error} />}
      </FormFrame>
      {editing && data.id !== null && data.updatedAt !== null ? (
        <CloseGoalDialog
          open={closing}
          onOpenChange={setClosing}
          id={data.id}
          name={data.name}
          updatedAt={data.updatedAt}
          saved={data.saved}
          parentName={data.close?.parentName ?? t('common.missing')}
        />
      ) : null}
    </>
  );
}
