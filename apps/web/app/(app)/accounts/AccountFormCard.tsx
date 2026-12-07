'use client';

import {
  ACCOUNT_TYPES,
  type AccountFormType,
  type AccountFormValues,
  accountDraftTotals,
  accountFormForType,
  accountFormMissing,
  balanceEntryOf,
  bufferOfDebt,
  CREDIT_CHARGE_DAY_DEFAULT,
  CREDIT_CLOSE_DAY_DEFAULT,
  debtOfBuffer,
  type MinorDigits,
  paymentAccountCandidates,
} from '@saldo/core';
import { accountDraftMessage } from '@saldo/i18n/formText';
import type { Translate } from '@saldo/i18n/translate';
import {
  ACCOUNT_FORM_ICONS,
  accountTypeColorIndex,
  accountTypeIcons,
  categoryColorNames,
  FORM_SWATCH_INDEXES,
  type IconName,
  withCurrent,
} from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { useEffect, useId, useRef, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { messageText } from '../../../src/i18n/messageText';
import type { AppRouter } from '../../../src/server/trpc/router';
import { Alert } from '../../../src/ui/Alert';
import { EmptyState } from '../../../src/ui/EmptyState';
import { AppearancePicker } from '../../../src/ui/form/AppearancePicker';
import { ChipGroup } from '../../../src/ui/form/ChipGroup';
import { ChoiceTiles } from '../../../src/ui/form/ChoiceTiles';
import { DayStepper } from '../../../src/ui/form/DayStepper';
import { Field, TextInput } from '../../../src/ui/form/Field';
import { FormAmount } from '../../../src/ui/form/FormAmount';
import { FormFrame } from '../../../src/ui/form/FormFrame';
import formStyles from '../../../src/ui/form/form.module.css';
import { LiveSummary } from '../../../src/ui/form/LiveSummary';
import { SwitchRow } from '../../../src/ui/form/SwitchRow';
import { TypeChip } from '../../../src/ui/form/TypeChip';
import { paletteIndex } from '../../../src/ui/IconBox';
import { Rich } from '../../../src/ui/Rich';
import { ArchiveAccount } from './ArchiveAccount';
import styles from './accounts.module.css';
import { useAccounts, useDetailHeading } from './accountsContext';

type FormSectionOf = NonNullable<inferRouterOutputs<AppRouter>['accounts']['form']>;

/** The colour of a palette index, as the icon boxes draw it. */
export function swatch(index: number): string {
  return `var(--category-${paletteIndex(index)})`;
}

const look = (type: AccountFormType) => ({
  icon: accountTypeIcons[type],
  colorIndex: accountTypeColorIndex[type],
});

/** The money pieces of a form section: what `AmountField` needs besides the buffer. */
export function amountParts(data: {
  minorDigits: MinorDigits;
  decimalSeparator: string;
  symbol: string;
  symbolPosition: 'prefix' | 'suffix';
}) {
  return {
    minorDigits: data.minorDigits,
    decimalSeparator: data.decimalSeparator,
    symbol: data.symbol,
    symbolPosition: data.symbolPosition,
    placeholder:
      data.minorDigits === 0 ? '0' : `0${data.decimalSeparator}${'0'.repeat(data.minorDigits)}`,
  };
}

/**
 * The accessible name of a choice of «Colore e icona»: a colour by its name, an icon by its place in the group
 * («Icona, 2 di 6»), as the older pickers name it.
 */
export function appearanceName(
  t: Translate,
  value: string,
  icons: readonly string[],
  iconLabel: string,
): string {
  if (/^\d+$/.test(value)) {
    const name = categoryColorNames[paletteIndex(Number(value))];
    return name === undefined ? value : t(`colors.${name}`);
  }
  return t('web.form.pickerOption', {
    label: iconLabel,
    index: icons.indexOf(value) + 1,
    total: icons.length,
  });
}

/**
 * «Nuovo conto» and «Modifica conto» in the right card (§6.22 v2, D10–D13, D16). A new account starts with the
 * type tiles unless the URL names a type; «Cambia» goes back to them and keeps what was typed. The live box is core
 * `accountDraftTotals`; the text is `accountDraftMessage`.
 */
export function AccountFormCard({ id, type }: { id: string | null; type: string | null }) {
  const { t } = useAccounts();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.accounts.form.queryOptions({ id }));
  if (data === null) return <EmptyState title={t('web.accounts.error_notFound')} />;
  return <AccountFormBody key={data.id ?? 'new'} data={data} type={type} />;
}

function AccountFormBody({ data, type }: { data: FormSectionOf; type: string | null }) {
  const { t, plural, money, locale, url, focus, writes } = useAccounts();
  const heading = useDetailHeading();
  const closeLabelId = useId();
  const chargeLabelId = useId();
  const editing = data.id !== null;
  const initialType = ACCOUNT_TYPES.find((entry) => entry === type);
  const [values, setValues] = useState<AccountFormValues>(() =>
    !editing && initialType !== undefined
      ? accountFormForType(data.initial, initialType, look(initialType), data.accounts, null)
      : data.initial,
  );
  const [step, setStep] = useState<'type' | 'form'>(
    editing || initialType !== undefined ? 'form' : 'type',
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // A change of step draws another heading: it takes the focus, as the first one did on open.
  const firstStep = useRef(step);
  useEffect(() => {
    if (step === firstStep.current) return;
    firstStep.current = step;
    heading.current?.focus();
  }, [step, heading]);

  const set = (patch: Partial<AccountFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setError(null);
  };

  const close = () => {
    focus.requestDetail();
    url.select(data.id === null ? null : { kind: 'account', id: data.id, view: 'detail' });
  };

  const frameStrings = {
    close: t('common.close'),
    back: t('common.back'),
    cancel: t('common.cancel'),
    escHint: t('web.form.escHint'),
  };

  // The type step is a form of its own (mockup `f-type`): ✕, Esc and «Annulla» close it; «Crea» waits for a type.
  if (step === 'type') {
    return (
      <FormFrame
        title={t('accounts.whichType')}
        submitLabel={t('common.create')}
        onSubmit={() => undefined}
        onCancel={close}
        submitDisabled
        headingRef={heading}
        strings={frameStrings}
      >
        <p className={styles.lead}>{t('accounts.whichTypeBody')}</p>
        <ChoiceTiles
          label={t('accounts.whichType')}
          columns={2}
          tiles={ACCOUNT_TYPES.map((entry) => ({
            value: entry,
            title: t(`accountTypes.${entry}`),
            note: t(`accounts.typeHint.${entry}`),
            icon: accountTypeIcons[entry],
            colour: swatch(accountTypeColorIndex[entry]),
          }))}
          selected={null}
          onSelect={(picked) => {
            setValues((current) =>
              accountFormForType(current, picked, look(picked), data.accounts, data.id),
            );
            setStep('form');
            url.select({ kind: 'new', type: picked });
          }}
        />
      </FormFrame>
    );
  }

  const formType = values.type === 'pocket' ? 'checking' : values.type;
  const candidates = paymentAccountCandidates(data.accounts, data.id);
  const missing = accountFormMissing(values, candidates.length);
  const parts = amountParts(data);
  const totals = accountDraftTotals({
    accounts: data.refs,
    balances: new Map(Object.entries(data.balances)),
    id: data.id,
    values,
    minorDigits: data.minorDigits,
  });

  const submit = async () => {
    setBusy(true);
    const result = await writes.saveAccount(
      {
        id: data.id,
        name: values.name,
        institution: values.institution,
        type: values.type,
        // §6.22: a balance that the user did not change is not sent again.
        buffer: editing && values.buffer === data.initial.buffer ? null : values.buffer,
        includeInSpendable: values.includeInSpendable,
        colorIndex: values.colorIndex,
        icon: values.icon,
        creditCloseDay: values.creditCloseDay,
        creditChargeDay: values.creditChargeDay,
        creditPaymentAccountId: values.creditPaymentAccountId,
        ...(data.updatedAt === null ? {} : { expectedUpdatedAt: data.updatedAt }),
      },
      values.name.trim(),
    );
    setBusy(false);
    if ('error' in result) setError(result.error);
  };

  const card = values.type === 'credit_card';
  const colours = withCurrent<number>(FORM_SWATCH_INDEXES, values.colorIndex);
  const icons = withCurrent<IconName>(ACCOUNT_FORM_ICONS, values.icon as IconName);

  return (
    <FormFrame
      title={t(editing ? 'accounts.editAccount' : 'accounts.newAccount')}
      submitLabel={t(editing ? 'common.save' : 'common.create')}
      onSubmit={() => void submit()}
      onCancel={close}
      {...(editing
        ? {}
        : {
            onBack: () => {
              setStep('type');
              url.select({ kind: 'new', type: null });
            },
          })}
      submitDisabled={missing !== null}
      busy={busy}
      headingRef={heading}
      strings={frameStrings}
      {...(editing
        ? {
            danger: data.canArchive ? (
              <ArchiveAccount
                id={data.id ?? ''}
                name={data.name}
                updatedAt={data.updatedAt ?? ''}
                label={t('accounts.archive')}
                inForm
              />
            ) : (
              <span className={formStyles.hint}>
                {plural('accounts.closeGoalsFirst', data.openGoals)}
              </span>
            ),
          }
        : {})}
    >
      <div className={formStyles.field}>
        {editing ? (
          <TypeChip
            icon={accountTypeIcons[formType]}
            colour={swatch(accountTypeColorIndex[formType])}
            label={t(`accountTypes.${formType}`)}
          />
        ) : (
          <TypeChip
            icon={accountTypeIcons[formType]}
            colour={swatch(accountTypeColorIndex[formType])}
            label={t(`accountTypes.${formType}`)}
            changeLabel={t('recurrence.change')}
            onChange={() => {
              setStep('type');
              url.select({ kind: 'new', type: null });
            }}
          />
        )}
        {editing ? <p className={formStyles.fieldNote}>{t('accounts.typeLockedHint')}</p> : null}
      </div>

      <Field label={t('accounts.name')}>
        {(inputId) => (
          <TextInput
            id={inputId}
            value={values.name}
            placeholder={t(`accounts.namePlaceholder.${formType}`)}
            maxLength={60}
            autoComplete="off"
            onChange={(event) => set({ name: event.target.value })}
          />
        )}
      </Field>

      {balanceEntryOf(values, data.minorDigits) === 'debt' ? (
        <FormAmount
          label={t('accounts.toRepayToday')}
          buffer={debtOfBuffer(values.buffer)}
          onChange={(debt) => set({ buffer: bufferOfDebt(debt) })}
          sign="−"
          {...parts}
        />
      ) : (
        <FormAmount
          label={t('accounts.balanceToday')}
          buffer={values.buffer}
          onChange={(buffer) => set({ buffer })}
          sign=""
          allowNegative
          {...parts}
        />
      )}

      {card ? (
        <>
          <div className={styles.formPair}>
            <div className={formStyles.field}>
              <span className={formStyles.label} id={closeLabelId}>
                {t('accounts.closesOn')}
              </span>
              <DayStepper
                value={values.creditCloseDay ?? CREDIT_CLOSE_DAY_DEFAULT}
                onChange={(day) => set({ creditCloseDay: day })}
                min={1}
                max={28}
                decreaseLabel={t('accounts.dayDecrease')}
                increaseLabel={t('accounts.dayIncrease')}
                labelledBy={closeLabelId}
              />
            </div>
            <div className={formStyles.field}>
              <span className={formStyles.label} id={chargeLabelId}>
                {t('accounts.chargedOnLabel')}
              </span>
              <DayStepper
                value={values.creditChargeDay ?? CREDIT_CHARGE_DAY_DEFAULT}
                onChange={(day) => set({ creditChargeDay: day })}
                min={1}
                max={28}
                decreaseLabel={t('accounts.dayDecrease')}
                increaseLabel={t('accounts.dayIncrease')}
                labelledBy={chargeLabelId}
              />
            </div>
          </div>
          <div className={formStyles.field}>
            <span className={formStyles.label}>{t('accounts.creditPaymentAccount')}</span>
            {candidates.length === 0 ? (
              <p className={formStyles.fieldNote}>{t('accounts.noPaymentAccount')}</p>
            ) : (
              <ChipGroup
                label={t('accounts.creditPaymentAccount')}
                options={candidates.map((account) => ({
                  value: account.id,
                  label: account.name,
                  icon: account.icon as IconName,
                  colour: swatch(account.colorIndex),
                }))}
                selected={
                  values.creditPaymentAccountId === null ? [] : [values.creditPaymentAccountId]
                }
                onToggle={(value) => set({ creditPaymentAccountId: value })}
              />
            )}
          </div>
        </>
      ) : null}

      <SwitchRow
        title={t('accounts.includeInSpendable')}
        hint={t('accounts.includeNote')}
        checked={values.includeInSpendable}
        onChange={(includeInSpendable) => set({ includeInSpendable })}
      />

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

      <Field label={t('accounts.institution')}>
        {(inputId) => (
          <TextInput
            id={inputId}
            value={values.institution}
            placeholder={t('accounts.institutionPlaceholder')}
            maxLength={60}
            autoComplete="off"
            onChange={(event) => set({ institution: event.target.value })}
          />
        )}
      </Field>

      <LiveSummary>
        <Rich text={messageText(accountDraftMessage(totals, money), t, locale)} />
      </LiveSummary>

      {error === null ? null : <Alert body={error} />}
    </FormFrame>
  );
}
