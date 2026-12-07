'use client';

import {
  ACCOUNT_NAME_MAX,
  type CurrencyCode,
  CYCLE_START_DAY_CHOICES,
  FIRST_RUN_ACCOUNT_TYPES,
  type FirstRunAccountType,
  type FirstRunPath,
  getCurrency,
  type LocalDate,
  PERIOD_KINDS,
  type PeriodKind,
  PICKABLE_SEED_CATEGORIES,
  periodContaining,
} from '@saldo/core';
import { type AppLocale, formatDayMonth, formatMoneyParts } from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import { accountTypeColorIndex, accountTypeIcons, type IconName } from '@saldo/ui';
import { type ReactNode, type Ref, useState } from 'react';
import { AmountField } from '../../src/ui/AmountField';
import kit from '../../src/ui/auth/authUi.module.css';
import { Button } from '../../src/ui/Button';
import { ChipGroup } from '../../src/ui/form/ChipGroup';
import { ChoiceTiles } from '../../src/ui/form/ChoiceTiles';
import { Icon } from '../../src/ui/Icon';
import { paletteIndex } from '../../src/ui/IconBox';
import { Rich } from '../../src/ui/Rich';
import { Select } from '../../src/ui/Select';
import { TextField } from '../../src/ui/TextField';
import own from './firstRun.module.css';

/** A row of the currency `Select`, named on the server (`currencyName` is in the root of `@saldo/i18n`). */
export interface CurrencyOption {
  value: CurrencyCode;
  label: string;
  group: string;
}

/** What an amount field of `currency` needs: decimals, separator, symbol, and `0` or `0,00` as placeholder. */
export function amountFieldParts(currency: CurrencyCode, locale: AppLocale) {
  const { minorDigits } = getCurrency(currency);
  const parts = formatMoneyParts(0, currency, locale);
  return {
    minorDigits,
    decimalSeparator: parts.decimalSeparator,
    symbol: parts.symbol,
    symbolPosition: parts.symbolPosition,
    placeholder: minorDigits === 0 ? '0' : `0${parts.decimalSeparator}${'0'.repeat(minorDigits)}`,
  };
}

/** The heading of a step. It takes the focus when the step opens (E18, lesson «focus on the step heading»). */
export function StepHeading({
  title,
  body,
  headingRef,
}: {
  title: string;
  body?: string;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <>
      <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
        {title}
      </h1>
      {body === undefined ? null : <p className={kit.lede}>{body}</p>}
    </>
  );
}

const START_OPTIONS = [
  {
    value: 'fresh',
    icon: 'plus',
    title: 'onboarding.startFresh',
    hint: 'onboarding.startFreshHint',
  },
  {
    value: 'import',
    // The phone's icon for an import (D9): one icon, one meaning, on both (accesso G11).
    icon: 'arrowDL',
    title: 'onboarding.startImport',
    hint: 'onboarding.startImportHint',
  },
  {
    value: 'restore',
    icon: 'archive',
    title: 'onboarding.startRestore',
    hint: 'onboarding.startRestoreHint',
  },
] as const;

/** «Come vuoi iniziare?» (E7, E12). Restore is a phone action: its row shows one sentence and stays here. */
export function StartStep({
  t,
  heading,
  restoreAsked,
  onChoose,
  onRestore,
}: {
  t: Translate;
  heading: ReactNode;
  restoreAsked: boolean;
  onChoose: (path: FirstRunPath) => void;
  onRestore: () => void;
}) {
  return (
    <>
      {heading}
      <ul className={own.options}>
        {START_OPTIONS.map((option) => (
          <li key={option.value}>
            <button
              type="button"
              className={own.option}
              onClick={() => (option.value === 'restore' ? onRestore() : onChoose(option.value))}
            >
              <span className={own.optionIcon}>
                <Icon name={option.icon} size={18} />
              </span>
              <span className={own.optionText}>
                <span className={own.optionTitle}>{t(option.title)}</span>
                <span className={own.optionHint}>{t(option.hint)}</span>
              </span>
              <Icon name="chevR" size={16} className={own.optionChevron} />
            </button>
          </li>
        ))}
      </ul>
      <p className={own.note} role="status">
        {restoreAsked ? t('onboarding.restoreOnPhone') : ''}
      </p>
    </>
  );
}

/** «In questo momento va dal … al …»: the period that the answers give today. */
function Timeline({
  t,
  locale,
  periodKind,
  cycleStartDay,
  today,
}: {
  t: Translate;
  locale: AppLocale;
  periodKind: PeriodKind;
  cycleStartDay: number;
  today: LocalDate;
}) {
  const range = periodContaining({ kind: periodKind, startDay: cycleStartDay }, today);
  // The dates in bold, in a raised box (mockup `.xtl`).
  return (
    <p className={own.timeline}>
      <Rich
        text={t(periodKind === 'cycle' ? 'onboarding.cycleTimeline' : 'onboarding.periodTimeline', {
          start: `<b>${formatDayMonth(range.start, locale)}</b>`,
          end: `<b>${formatDayMonth(range.end, locale)}</b>`,
        })}
        strongClassName={own.timelineDate}
      />
    </p>
  );
}

/** «Come segui le spese?» (E8): the four kinds in `PERIOD_KINDS` order, two a row (mockup `.xkinds`). */
export function PeriodStep({
  t,
  locale,
  heading,
  periodKind,
  cycleStartDay,
  today,
  onKind,
}: {
  t: Translate;
  locale: AppLocale;
  heading: ReactNode;
  periodKind: PeriodKind;
  cycleStartDay: number;
  today: LocalDate;
  onKind: (kind: PeriodKind) => void;
}) {
  return (
    <>
      {heading}
      <ChoiceTiles
        label={t('onboarding.periodTitle')}
        columns={2}
        selected={periodKind}
        onSelect={onKind}
        tiles={PERIOD_KINDS.map((kind) => ({
          value: kind,
          title: t(`period.kind_${kind}`),
          note: t(`period.kindBody_${kind}`),
        }))}
      />
      <Timeline
        t={t}
        locale={locale}
        periodKind={periodKind}
        cycleStartDay={cycleStartDay}
        today={today}
      />
    </>
  );
}

/** «Quando inizia il tuo mese?» (E9): the days of `CYCLE_START_DAY_CHOICES`, seven a row (mockup `.xdays`). */
export function CycleDayStep({
  t,
  locale,
  heading,
  cycleStartDay,
  today,
  onDay,
}: {
  t: Translate;
  locale: AppLocale;
  heading: ReactNode;
  cycleStartDay: number;
  today: LocalDate;
  onDay: (day: number) => void;
}) {
  return (
    <>
      {heading}
      <div className={own.days} role="radiogroup" aria-label={t('onboarding.cycleTitle')}>
        {CYCLE_START_DAY_CHOICES.map((day) => (
          // biome-ignore lint/a11y/useSemanticElements: a styled button in a radiogroup, as `ChoiceTiles`.
          <button
            key={day}
            type="button"
            role="radio"
            aria-checked={day === cycleStartDay}
            className={own.day}
            onClick={() => onDay(day)}
          >
            {day}
          </button>
        ))}
      </div>
      <Timeline
        t={t}
        locale={locale}
        periodKind="cycle"
        cycleStartDay={cycleStartDay}
        today={today}
      />
    </>
  );
}

/** «Il tuo primo conto» (E10, A3, A4): four tiles, and the name that follows the type until the user types one. */
export function AccountStep({
  t,
  heading,
  accountType,
  accountName,
  defaultName,
  onType,
  onName,
}: {
  t: Translate;
  heading: ReactNode;
  accountType: FirstRunAccountType;
  accountName: string;
  defaultName: string;
  onType: (type: FirstRunAccountType) => void;
  onName: (name: string) => void;
}) {
  return (
    <>
      {heading}
      <div className={kit.fields}>
        <ChoiceTiles
          label={t('onboarding.accountType')}
          columns={2}
          inline
          selected={accountType}
          onSelect={onType}
          tiles={FIRST_RUN_ACCOUNT_TYPES.map((type) => ({
            value: type,
            title: t(`accountTypes.${type}`),
            icon: accountTypeIcons[type],
            colour: `var(--category-${paletteIndex(accountTypeColorIndex[type])})`,
          }))}
        />
        <TextField
          label={t('onboarding.accountName')}
          placeholder={defaultName}
          value={accountName}
          onChange={(event) => onName(event.target.value)}
          maxLength={ACCOUNT_NAME_MAX}
          autoComplete="off"
        />
      </div>
    </>
  );
}

/** The currency `Select` of the balance step (C6) and of the import path's currency step. */
export function CurrencySelect({
  t,
  currencies,
  currency,
  onCurrency,
  defaultOpen,
}: {
  t: Translate;
  currencies: readonly CurrencyOption[];
  currency: CurrencyCode;
  onCurrency: (currency: CurrencyCode) => void;
  /** «Cambia» asked for the list: it opens at once, and the focus goes into it, not to the page. */
  defaultOpen?: boolean;
}) {
  return (
    <Select
      label={t('onboarding.accountCurrency')}
      value={currency}
      defaultOpen={defaultOpen}
      options={currencies.map((option) => ({ ...option, hint: option.value }))}
      placeholder={t('onboarding.accountCurrency')}
      onChange={(value) => {
        const chosen = currencies.find((option) => option.value === value);
        if (chosen !== undefined) onCurrency(chosen.value);
      }}
    />
  );
}

/** «Quanto hai adesso?»: the balance, with the currency as a line and «Cambia» (C6). */
export function BalanceStep({
  t,
  locale,
  heading,
  currency,
  currencies,
  buffer,
  onBuffer,
  onCurrency,
}: {
  t: Translate;
  locale: AppLocale;
  heading: ReactNode;
  currency: CurrencyCode;
  currencies: readonly CurrencyOption[];
  buffer: string;
  onBuffer: (buffer: string) => void;
  onCurrency: (currency: CurrencyCode) => void;
}) {
  const [changing, setChanging] = useState(false);
  const name = currencies.find((option) => option.value === currency)?.label ?? currency;
  return (
    <>
      {heading}
      <div className={kit.fields}>
        {/* The hero amount field of the mockup: an underline, no box; the label is for a screen reader. */}
        <AmountField
          allowNegative
          sign=""
          label={t('onboarding.accountBalance')}
          buffer={buffer}
          onChange={onBuffer}
          {...amountFieldParts(currency, locale)}
        />
        {changing ? (
          <CurrencySelect
            t={t}
            currencies={currencies}
            currency={currency}
            onCurrency={onCurrency}
            defaultOpen
          />
        ) : (
          <p className={own.currencyLine}>
            <span>{t('onboarding.currencyLine', { name, code: currency })}</span>
            <Button variant="link" onClick={() => setChanging(true)}>
              {t('recurrence.change')}
            </Button>
          </p>
        )}
      </div>
    </>
  );
}

/** «Scegli le tue categorie» (E11): the 12 tiles of §4.2 as chips, every one on at first. */
export function CategoriesStep({
  t,
  heading,
  selected,
  onToggle,
}: {
  t: Translate;
  heading: ReactNode;
  selected: readonly string[];
  onToggle: (key: string) => void;
}) {
  return (
    <>
      {heading}
      <ChipGroup
        label={t('onboarding.categoriesTitle')}
        selected={selected}
        onToggle={onToggle}
        options={PICKABLE_SEED_CATEGORIES.map((category) => ({
          value: category.nameKey,
          label: t(`seed.${category.nameKey}`),
          icon: category.icon as IconName,
          // The tint of a chosen chip; a chip with an icon draws no dot (accesso R1).
          colour: `var(--category-${paletteIndex(category.colorIndex)})`,
        }))}
      />
      {/* Under the chips (mockup). */}
      <p className={own.count} aria-live="polite">
        {t('onboarding.categoriesSelected', { count: selected.length })}
      </p>
    </>
  );
}

/** «Tutto pronto»: the check, the heading and the summary sentence. No «Indietro»: the write is done (A2). */
export function DoneStep({ heading }: { heading: ReactNode }) {
  return (
    <div className={kit.done}>
      <span className={kit.check} aria-hidden="true">
        <Icon name="check" size={26} />
      </span>
      {heading}
    </div>
  );
}
