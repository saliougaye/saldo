'use client';

import {
  type CurrencyCode,
  CYCLE_START_DAY_MAX,
  type LocalDate,
  PERIOD_KINDS,
  type PeriodKind,
  periodContaining,
  type Settings,
} from '@saldo/core';
import { type AppLocale, formatCycleRange } from '@saldo/i18n/format';
import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import type {
  ChoiceOption,
  CurrencyOption,
} from '../../../../src/features/profile/preferenceOptions';
import { minuteOf } from '../../../../src/features/profile/timeZoneRows';
import type { ProfileMessages } from '../../../../src/i18n/profileMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { ChoiceTiles } from '../../../../src/ui/form/ChoiceTiles';
import { DayStepper } from '../../../../src/ui/form/DayStepper';
import { Icon } from '../../../../src/ui/Icon';
import { Crumb } from '../../../../src/ui/profile/Crumb';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard, SettingsCardBody } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';
import { Segmented } from '../../../../src/ui/Segmented';
import { Select } from '../../../../src/ui/Select';
import { CurrencyPanel } from './CurrencyPanel';
import styles from './preferences.module.css';
import { editorOf } from './preferencesEditor';
import { TimeZonePanel, TimeZoneWarmup } from './TimeZonePanel';
import { type SettingErrors, SettingErrorsContext, useSaveSetting } from './useSaveSetting';

/** The wait after the last step of the stepper before the day is saved (B7). */
const DAY_SAVE_DELAY_MS = 500;

const PREFERENCES_HREF = '/profile/preferences';

type Shown = {
  language: Settings['language'];
  theme: Settings['theme'];
  currency: CurrencyCode;
  periodKind: PeriodKind;
  cycleStartDay: number;
  timeZone: string | null;
};

/**
 * Profilo → Preferenze (§6.8, redesign 3.6): Aspetto e lingua, Periodo, Valuta e fuso orario (mockup order). Each choice saves on tap.
 * Currency and time zone open their editor in place of the page. The lists that need the catalogs (the language
 * names, the currencies) come from the server page: a client component does not import the root of `@saldo/i18n`.
 */
export function PreferencesView({
  locale,
  messages,
  languages,
  currencies,
}: {
  locale: AppLocale;
  messages: ProfileMessages;
  languages: readonly ChoiceOption<Settings['language']>[];
  /** Only while the currency editor is open: the page sends the list for it alone. */
  currencies: readonly CurrencyOption[] | null;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const errors: SettingErrors = useMemo(
    () => ({
      invalid: t('web.preferences.error_invalid'),
      notFound: t('web.preferences.error_notFound'),
      conflict: t('web.preferences.error_conflict'),
      unexpected: t('web.preferences.error_unexpected'),
    }),
    [t],
  );
  return (
    <SettingErrorsContext.Provider value={errors}>
      <AsyncSection
        skeleton={<div className={profileCss.pageSkeleton} aria-hidden="true" />}
        strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
      >
        <Body locale={locale} t={t} languages={languages} currencies={currencies} />
      </AsyncSection>
    </SettingErrorsContext.Provider>
  );
}

function Body({
  locale,
  t,
  languages,
  currencies,
}: {
  locale: AppLocale;
  t: Translate;
  languages: readonly ChoiceOption<Settings['language']>[];
  currencies: readonly CurrencyOption[] | null;
}) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.preferences.get.queryOptions());
  const asked = editorOf(useSearchParams().get('edit'));
  const editor = asked === 'currency' && currencies === null ? null : asked;
  const heading = useRef<HTMLHeadingElement>(null);
  const zoneHeading = useId();
  const opened = useRef(false);
  // The focus goes to the heading of what opened: the editor, or the card of its row when the editor closes. Not on the
  // first render: a page that loads keeps the browser's focus.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the editor is the trigger, not a read.
  useEffect(() => {
    if (!opened.current) {
      opened.current = true;
      return;
    }
    heading.current?.focus();
  }, [editor]);

  if (editor === 'currency' && currencies !== null) {
    return (
      <>
        <Crumb href={PREFERENCES_HREF} label={t('settings.preferences')} />
        <h2 ref={heading} tabIndex={-1} className={profileCss.pageTitle}>
          {t('profile.currency')}
        </h2>
        <CurrencyPanel
          value={data.settings.currency}
          locale={locale}
          options={currencies}
          strings={{
            title: t('profile.currency'),
            search: t('currencyPicker.search'),
            common: t('currencyPicker.common'),
            all: t('currencyPicker.all'),
            noResults: t('currencyPicker.noResults'),
            confirmTitle: t('profile.currencyConfirmTitle'),
            confirmBody: t('profile.currencyConfirmBody'),
            confirmScale: t('profile.currencyConfirmScale'),
            save: t('common.save'),
            cancel: t('common.cancel'),
            busy: t('common.loading'),
          }}
        />
      </>
    );
  }
  if (editor === 'timeZone') {
    return (
      <>
        <Crumb href={PREFERENCES_HREF} label={t('settings.preferences')} />
        <h2 ref={heading} tabIndex={-1} className={profileCss.pageTitle}>
          {t('profile.timeZone')}
        </h2>
        <TimeZonePanel
          saved={data.settings.timeZone}
          locale={locale}
          renderedAt={minuteOf(new Date())}
          strings={{
            title: t('profile.timeZone'),
            note: t('timeZone.subtitle'),
            search: t('timeZone.search'),
            current: t('timeZone.current'),
            currentAndDevice: t('web.preferences.zoneCurrentAndDevice'),
            all: t('timeZone.all'),
            noResults: t('timeZone.noResults'),
          }}
        />
      </>
    );
  }
  return (
    <>
      <AppearanceCard settings={data.settings} languages={languages} t={t} />
      <PeriodCard settings={data.settings} today={data.today} locale={locale} t={t} />
      <SettingsCard
        title={t('profile.currencyZoneSection')}
        headingId={zoneHeading}
        headingRef={heading}
      >
        <SettingsRow
          title={t('profile.currency')}
          hint={t('profile.currencyConfirmBody')}
          value={data.settings.currency}
        >
          <Link className={profileCss.action} href={`${PREFERENCES_HREF}?edit=currency`}>
            {t('common.edit')}
          </Link>
        </SettingsRow>
        <SettingsRow
          title={t('profile.timeZone')}
          hint={<ZoneHint zone={data.settings.timeZone} t={t} />}
          value={data.settings.timeZone ?? t('profile.system')}
        >
          <Link className={profileCss.action} href={`${PREFERENCES_HREF}?edit=timeZone`}>
            {t('common.edit')}
          </Link>
        </SettingsRow>
        <p className={profileCss.cardNote}>
          <Icon name="phone" size={13} />
          {t('settings.appliesToPhone')}
        </p>
      </SettingsCard>
      {/* Renders nothing: it makes the time zone list in idle time, so its editor opens at once. */}
      <TimeZoneWarmup locale={locale} saved={data.settings.timeZone} />
    </>
  );
}

function PeriodCard({
  settings,
  today,
  locale,
  t,
}: {
  settings: Shown;
  today: LocalDate;
  locale: AppLocale;
  t: Translate;
}) {
  const kind = useSaveSetting(settings.periodKind);
  const day = useSaveSetting(settings.cycleStartDay);
  // The stepper moves at once; the save waits for the last step (B7).
  const [pendingDay, setPendingDay] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  const shownDay = pendingDay ?? day.shown;
  const stepDay = (next: number) => {
    setPendingDay(next);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      day.save({ key: 'cycleStartDay', value: next }, next, () => setPendingDay(null));
    }, DAY_SAVE_DELAY_MS);
  };
  const preview = periodContaining({ kind: kind.shown, startDay: shownDay }, today);
  const dayLabel = useId();
  const error = kind.error ?? day.error;
  return (
    <SettingsCard title={t('period.title')}>
      <SettingsCardBody>
        {error === null ? null : <Alert body={error} />}
        <ChoiceTiles
          label={t('period.title')}
          columns={4}
          selected={kind.shown}
          onSelect={(next) => {
            if (next !== kind.shown) kind.save({ key: 'periodKind', value: next }, next);
          }}
          tiles={PERIOD_KINDS.map((value) => ({
            value,
            title: t(`period.kind_${value}`),
            note: t(`period.kindBody_${value}`),
          }))}
        />
      </SettingsCardBody>
      {kind.shown === 'cycle' ? (
        <SettingsRow title={<span id={dayLabel}>{t('period.cycleStartDay')}</span>}>
          <DayStepper
            value={shownDay}
            onChange={stepDay}
            min={1}
            max={CYCLE_START_DAY_MAX}
            decreaseLabel={t('accounts.dayDecrease')}
            increaseLabel={t('accounts.dayIncrease')}
            labelledBy={dayLabel}
          />
        </SettingsRow>
      ) : null}
      <div className={styles.preview}>
        <span className={styles.previewLabel}>{t('profile.periodPreview')}</span>
        <span className={styles.previewRange}>{formatCycleRange(preview, locale, today)}</span>
      </div>
      <p className={styles.footnote}>{t('settings.cycleFootnote')}</p>
    </SettingsCard>
  );
}

function AppearanceCard({
  settings,
  languages,
  t,
}: {
  settings: Shown;
  languages: readonly ChoiceOption<Settings['language']>[];
  t: Translate;
}) {
  const language = useSaveSetting(settings.language);
  const theme = useSaveSetting(settings.theme);
  const error = language.error ?? theme.error;
  const themes = (['system', 'light', 'dark'] as const).map((value) => ({
    value,
    label: t(`profile.${value}`),
  }));
  return (
    <SettingsCard title={t('web.preferences.appearanceSection')}>
      {error === null ? null : <Alert body={error} />}
      <SettingsRow title={t('profile.theme')} hint={t('web.preferences.systemFollows')}>
        <Segmented
          label={t('profile.theme')}
          value={theme.shown}
          options={themes}
          onChange={(value) => {
            if (value !== theme.shown) theme.save({ key: 'theme', value }, value);
          }}
        />
      </SettingsRow>
      <SettingsRow title={t('profile.language')}>
        <div className={styles.language}>
          <Select
            label={t('profile.language')}
            value={language.shown}
            placeholder={t('profile.system')}
            options={languages}
            onChange={(next) => {
              const value = languages.find((option) => option.value === next)?.value;
              if (value !== undefined && value !== language.shown) {
                language.save({ key: 'language', value }, value);
              }
            }}
          />
        </div>
      </SettingsRow>
    </SettingsCard>
  );
}

/** «Uguale a questo dispositivo», or the zone of this device: the line under «Fuso orario». */
function ZoneHint({ zone, t }: { zone: string | null; t: Translate }) {
  // The device's zone is known only in the browser, after the first render.
  const [device, setDevice] = useState<string | null>(null);
  useEffect(() => {
    setDevice(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);
  if (device === null || zone === null) return null;
  return (
    <>
      {device === zone
        ? t('profile.zoneSameAsDevice')
        : t('profile.zoneOtherThanDevice', { zone: device })}
    </>
  );
}
