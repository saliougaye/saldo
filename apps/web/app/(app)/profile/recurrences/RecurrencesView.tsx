'use client';

import {
  parseLocalDate,
  type RecurrenceCadence,
  recurrencePresetOf,
  recurrenceTitle,
} from '@saldo/core';
import { type AppLocale, formatDayMonth, formatMoney, formatWeekday } from '@saldo/i18n/format';
import { makeTranslator, plural, type Translate } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { type ReactNode, useEffect, useId, useMemo, useRef } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import { useInPlaceUrl } from '../../../../src/features/categories/useInPlaceUrl';
import { recurrencesUrl } from '../../../../src/features/recurrences/recurrencesUrl';
import type { RecurrenceMessages } from '../../../../src/i18n/recurrenceMessages';
import type { AppRouter } from '../../../../src/server/trpc/router';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { Icon } from '../../../../src/ui/Icon';
import { ListRow } from '../../../../src/ui/ListRow';
import { ProgressBar } from '../../../../src/ui/ProgressBar';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { RecurrenceFormCard } from './RecurrenceFormCard';
import styles from './recurrences.module.css';
import { RecurrencesContext, type RecurrencesEnv, useRecurrences } from './recurrencesContext';

type ListData = inferRouterOutputs<AppRouter>['profile']['recurrences']['list'];
type SeriesRow = ListData['groups'][number]['rows'][number];

/** «Ogni mese», «Ogni 2 mesi», «Ogni settimana», «Ogni anno», else «Ogni N giorni/settimane/mesi/anni». */
export function cadenceTitle(t: Translate, locale: AppLocale, cadence: RecurrenceCadence): string {
  switch (recurrencePresetOf(cadence)) {
    case 'monthly':
      return t('recurrence.everyMonth');
    case 'bimonthly':
      return t('recurrence.everyTwoMonths');
    case 'weekly':
      return t('recurrence.everyWeek');
    case 'yearly':
      return t('recurrence.everyYear');
    default:
      return plural(t, locale, `recurrence.every_${cadence.frequency}`, cadence.interval);
  }
}

/** «il 27», «il venerdì», «il 12 marzo»: what the start date anchors the cadence to (§5.9). */
function onLabel(t: Translate, locale: AppLocale, row: Pick<SeriesRow, 'frequency' | 'startDate'>) {
  switch (row.frequency) {
    case 'monthly':
      return t('recurrence.onDayOfMonth', { day: parseLocalDate(row.startDate).day });
    case 'weekly':
      return t('recurrence.onWeekday', { weekday: formatWeekday(row.startDate, locale) });
    case 'yearly':
      return t('recurrence.onDate', { date: formatDayMonth(row.startDate, locale) });
    case 'daily':
      return '';
  }
}

/** A signed amount: an expense with «−», an income with «+», a transfer plain. */
export function signedMoney(
  row: Pick<SeriesRow, 'kind' | 'amount'>,
  currency: ListData['currency'],
  locale: AppLocale,
) {
  if (row.kind === 'expense') return formatMoney(-row.amount, currency, locale);
  if (row.kind === 'income') return formatMoney(row.amount, currency, locale, 'always');
  return formatMoney(row.amount, currency, locale);
}

/** Profilo → Ricorrenti (redesign 3.6): the summary, the cadence cards, «Finite», or the form in place. */
export function RecurrencesView({
  locale,
  messages,
}: {
  locale: AppLocale;
  messages: RecurrenceMessages;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const { state, select } = useInPlaceUrl(recurrencesUrl);
  const pendingFocus = useRef(false);
  const returnTo = useRef<string | null>(null);

  const env = useMemo(
    (): RecurrencesEnv => ({
      t,
      plural: (key, count, vars) => plural(t, locale, key, count, vars),
      locale,
      open: (next) => {
        pendingFocus.current = true;
        select(next);
      },
      close: (rowKey) => {
        // '' matches no row: the summary heading takes the focus.
        returnTo.current = rowKey ?? '';
        select({ kind: 'list' });
      },
      takeFocus: () => {
        const waiting = pendingFocus.current;
        pendingFocus.current = false;
        return waiting;
      },
      sectionStrings: { sectionError: t('web.status.sectionError'), retry: t('common.retry') },
      messages,
    }),
    [t, locale, select, messages],
  );

  return (
    <RecurrencesContext.Provider value={env}>
      <AsyncSection
        key={state.kind === 'edit' ? `edit:${state.id}` : 'list'}
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={env.sectionStrings}
      >
        {state.kind === 'list' ? (
          <RecurrencesList returnTo={returnTo} />
        ) : (
          <RecurrenceFormCard id={state.id} />
        )}
      </AsyncSection>
    </RecurrencesContext.Provider>
  );
}

function RecurrencesList({ returnTo }: { returnTo: { current: string | null } }) {
  const { t, plural: count, locale, open } = useRecurrences();
  const trpc = useTRPC();
  const { data, isFetching } = useSuspenseQuery(trpc.profile.recurrences.list.queryOptions());
  const list = useRef<HTMLDivElement>(null);
  const summaryId = useId();
  const money = (minor: number) => formatMoney(minor, data.currency, locale);

  // A closed form gives the focus back to its row. A series that a split replaced has a new id: wait for the
  // refetch, then give the focus to the summary heading.
  useEffect(() => {
    const key = returnTo.current;
    if (key === null) return;
    const row = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"] button`);
    if (row === null || row === undefined) {
      if (isFetching) return;
      document.getElementById(summaryId)?.focus();
    } else {
      row.focus();
    }
    returnTo.current = null;
  }, [returnTo, isFetching, summaryId]);

  const line = (row: SeriesRow, ended: boolean) => {
    // «il 27 · prossima 27 nov · Conto principale» (mockup `rRow`): the day first, the category is the icon.
    const parts = [
      ended
        ? row.endDate === null
          ? null
          : t('recurrence.ended', { date: formatDayMonth(row.endDate, locale) })
        : `${onLabel(t, locale, row)}${
            row.next === null
              ? ''
              : ` · ${t('recurrence.next', { date: formatDayMonth(row.next, locale) })}`
          }`,
      row.accountName,
    ].filter((part): part is string => part !== null && part !== '');
    const monthly = row.frequency === 'monthly' && row.interval === 1;
    const title = recurrenceTitle(row, row.categoryName, t('kinds.transfer'));
    return (
      <div key={row.id} data-row={row.id} data-name={title}>
        <ListRow
          icon={(row.icon ?? 'repeat') as IconName}
          {...(row.colorIndex === null ? {} : { colorIndex: row.colorIndex })}
          title={title === '' ? t('common.missing') : title}
          subtitle={parts.join(' · ')}
          trailing={
            <>
              <span className={styles.amounts}>
                <span className={`${styles.amount} ${row.kind === 'income' ? styles.income : ''}`}>
                  {signedMoney(row, data.currency, locale)}
                </span>
                {monthly || ended ? null : (
                  <span className={styles.perMonth}>
                    {t('recurrence.perMonth', { amount: money(row.perMonth) })}
                  </span>
                )}
              </span>
              <Icon name="chevR" size={15} className={styles.chevron} />
            </>
          }
          onPress={() => open({ kind: 'edit', id: row.id })}
        />
      </div>
    );
  };

  if (data.groups.length === 0 && data.ended.length === 0) {
    return (
      <div className={styles.page}>
        <SettingsCard title={t('recurrence.title')} headingId={summaryId}>
          <EmptyState title={t('recurrence.empty')} body={t('recurrence.emptyBody')} />
        </SettingsCard>
      </div>
    );
  }

  const { summary } = data;
  return (
    <div ref={list} className={styles.page}>
      <section className={styles.summary} aria-labelledby={summaryId}>
        <div className={styles.summaryFigures}>
          <h2 id={summaryId} tabIndex={-1} className={styles.summaryLabel}>
            {t('recurrence.monthlyAverage')}
          </h2>
          <div className={styles.figures}>
            <span className={styles.figure}>
              <span className={styles.figureValue}>{money(-summary.expense)}</span>
              <span className={styles.figureLabel}>{t('recurrence.fixedExpenses')}</span>
            </span>
            <span className={styles.figure}>
              <span className={`${styles.figureValue} ${styles.income}`}>
                {formatMoney(summary.income, data.currency, locale, 'always')}
              </span>
              <span className={styles.figureLabel}>{t('recurrence.fixedIncome')}</span>
            </span>
          </div>
        </div>
        {summary.sharePercent === null ? null : (
          <div className={styles.summaryShare}>
            <ProgressBar ratio={summary.sharePercent / 100} />
            <p className={styles.note}>
              {t('recurrence.shareOfIncome', { percent: Math.round(summary.sharePercent) })}
            </p>
          </div>
        )}
      </section>
      {data.groups.map((group) => (
        <GroupCard
          key={`${group.frequency}:${group.interval}`}
          title={cadenceTitle(t, locale, group)}
          meta={`${count('recurrence.count', group.rows.length)} · ${t('recurrence.groupMeta', {
            amount: money(group.expensePerMonth),
          })}`}
        >
          {group.rows.map((row) => line(row, false))}
        </GroupCard>
      ))}
      {data.ended.length === 0 ? null : (
        <details className={styles.ended}>
          <summary className={styles.endedSummary}>
            {`${t('recurrence.endedSection')} · ${data.ended.length}`}
          </summary>
          {data.ended.map((row) => line(row, true))}
        </details>
      )}
      <p className={styles.footNote}>{t('recurrence.createHint')}</p>
    </div>
  );
}

function GroupCard({
  title,
  meta,
  children,
}: {
  title: string;
  meta: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <SettingsCard
      title={title}
      headingId={headingId}
      action={<span className={styles.groupMeta}>{meta}</span>}
    >
      {children}
    </SettingsCard>
  );
}
