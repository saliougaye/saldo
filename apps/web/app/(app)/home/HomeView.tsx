// apps/web/app/(app)/home/HomeView.tsx
'use client';

import {
  addDays,
  type CurrencyCode,
  type LocalDate,
  type MinorDigits,
  type PeriodDef,
} from '@saldo/core';
import {
  type AppLocale,
  formatDayMonth,
  formatMoney,
  formatPeriodRange,
  formatWeekday,
  upperFirst,
} from '@saldo/i18n/format';
import { makeTranslator } from '@saldo/i18n/translate';
import { type QueryClient, useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { periodHref } from '../../../src/features/period/periodParams';
import type { HomeMessages } from '../../../src/i18n/homeMessages';
import { AppLink } from '../../../src/ui/AppLink';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { Icon } from '../../../src/ui/Icon';
import { NEW_TRANSACTION_HREF } from '../../../src/ui/NewTransactionLink';
import { PageTitleBar } from '../../../src/ui/PageTitleBar';
import { PeriodPill } from '../../../src/ui/PeriodPill';
import { Rich } from '../../../src/ui/Rich';
import { SaveStatus } from '../../../src/ui/SaveStatus';
import { SplitLayout } from '../../../src/ui/SplitLayout';
import { useIntentPrefetch } from '../../../src/ui/useIntentPrefetch';
import { HomeBudgets } from './HomeBudgets';
import { HomeCalendar } from './HomeCalendar';
import { HomeList } from './HomeList';
import { HomeRemaining } from './HomeRemaining';
import styles from './home.module.css';
import { HomeContext, type HomeEnv, type HomePeriod, useHome } from './homeContext';

/** «Nascondi» of «Per iniziare» is a choice of this browser (docs/redesign.md 3.1). */
const START_HIDDEN_KEY = 'saldo.home.startHidden';

/** The phone layout of the shell (`--layout-shell-breakpoint`): the add sheet takes the composer's place. */
const PHONE_QUERY = '(max-width: 759px)';

type Trpc = ReturnType<typeof useTRPC>;

/** The period queries of Home, for the period a ‹ › would show (tRPC spec §04). */
export function prefetchPeriod(trpc: Trpc, client: QueryClient, start: LocalDate | null): void {
  if (start === null) return;
  const input = { period: start };
  void client.prefetchQuery(trpc.home.remaining.queryOptions(input));
  void client.prefetchQuery(trpc.home.calendar.queryOptions(input));
  void client.prefetchQuery(trpc.home.budgets.queryOptions(input));
  void client.prefetchQuery(trpc.home.upcoming.queryOptions(input));
  void client.prefetchQuery(trpc.transactions.byPeriod.queryOptions(input));
}

export interface HomeViewProps {
  period: HomePeriod;
  /** «27 ott – 26 nov». */
  periodLabel: string;
  steps: { previous: string; next: string | null };
  /** The start dates of the periods around this one, for the hover prefetch of ‹ ›. */
  neighbours: { previous: LocalDate; next: LocalDate | null };
  today: LocalDate;
  def: PeriodDef;
  currency: CurrencyCode;
  locale: AppLocale;
  minorDigits: MinorDigits;
  messages: HomeMessages;
}

/**
 * Home, redesign v2 «Agenda» (docs/redesign.md 3.1, mockup `home-registro.html`): the frame, the chosen day of
 * the calendar, and the sections. Each section reads its own query and loads alone (tRPC spec §04).
 */
export function HomeView(props: HomeViewProps) {
  const { period, today, def, currency, locale, minorDigits, messages, neighbours } = props;
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const trpc = useTRPC();
  const router = useRouter();
  const [selectedDay, setSelectedDay] = useState<LocalDate | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [startHidden, setStartHidden] = useState(false);

  // The server has no `localStorage`: the flag is read after the first render.
  useEffect(() => {
    try {
      setStartHidden(window.localStorage.getItem(START_HIDDEN_KEY) === '1');
    } catch {
      // Blocked storage: the card shows.
    }
  }, []);

  const hideStart = useCallback(() => {
    setStartHidden(true);
    try {
      window.localStorage.setItem(START_HIDDEN_KEY, '1');
    } catch {
      // Blocked storage: hidden for this visit only.
    }
  }, []);

  const openAdd = useCallback(() => {
    // A closed period has no composer: the full form adds the row.
    if (!period.isCurrent) {
      router.push(NEW_TRANSACTION_HREF);
      return;
    }
    if (window.matchMedia(PHONE_QUERY).matches) setSheetOpen(true);
    else setComposerOpen(true);
  }, [period.isCurrent, router]);

  const prefetchPrevious = useCallback(
    (client: QueryClient) => prefetchPeriod(trpc, client, neighbours.previous),
    [trpc, neighbours.previous],
  );
  const prefetchNext = useCallback(
    (client: QueryClient) => prefetchPeriod(trpc, client, neighbours.next),
    [trpc, neighbours.next],
  );
  const previousIntent = useIntentPrefetch(prefetchPrevious);
  const nextIntent = useIntentPrefetch(prefetchNext);

  const env = useMemo((): HomeEnv => {
    const dayTitle = (date: LocalDate) => {
      if (period.isCurrent && date === today) return t('txForm.today');
      if (period.isCurrent && date === addDays(today, -1)) return t('txForm.yesterday');
      return upperFirst(formatWeekday(date, locale), locale);
    };
    return {
      t,
      locale,
      currency,
      minorDigits,
      today,
      def,
      period,
      input: { period: period.start },
      money: (minor, sign = 'negative') => formatMoney(minor, currency, locale, sign),
      rangeLabel: (start, end) => formatPeriodRange({ start, end }, locale, today),
      dayTitle,
      dayName: (date) =>
        `${dayTitle(date).toLocaleLowerCase(locale)} ${formatDayMonth(date, locale)}`,
      selectedDay,
      selectDay: setSelectedDay,
      openAdd,
      composerOpen,
      setComposerOpen,
      sheetOpen,
      setSheetOpen,
      startHidden,
      hideStart,
    };
  }, [
    t,
    locale,
    currency,
    minorDigits,
    today,
    def,
    period,
    selectedDay,
    openAdd,
    composerOpen,
    sheetOpen,
    startHidden,
    hideStart,
  ]);

  const sectionStrings = { sectionError: t('web.status.sectionError'), retry: t('common.retry') };

  return (
    <HomeContext.Provider value={env}>
      <div className={styles.page}>
        <PageTitleBar
          title={t('tabs.home')}
          period={
            <PeriodPill
              label={props.periodLabel}
              previousHref={props.steps.previous}
              nextHref={props.steps.next}
              previousLabel={t('web.shell.previousPeriod')}
              nextLabel={t('web.shell.nextPeriod')}
              previousIntent={previousIntent}
              nextIntent={nextIntent}
              picker={{
                range: { start: period.start, end: period.end },
                def,
                today,
                locale,
                currency,
                hrefFor: (range) => periodHref('/home', range, def, today),
                strings: messages.web.periodPicker,
              }}
            />
          }
          meta={
            period.isCurrent
              ? t('home.dayOf', { elapsed: period.elapsed, length: period.length })
              : t('home.closedCycle')
          }
          trailing={
            <SaveStatus
              strings={{
                saving: t('web.status.saving'),
                saved: t('web.status.saved'),
                notSaved: t('web.status.notSaved'),
                retry: t('common.retry'),
              }}
            />
          }
        />
        <PreviousClose />
        <SplitLayout
          kind="agenda"
          first={
            <aside className={styles.left}>
              <section className={`${styles.sec} ${styles.slotRemaining}`}>
                <AsyncSection skeleton={<RemainingSkeleton />} strings={sectionStrings}>
                  <HomeRemaining />
                </AsyncSection>
              </section>
              <section className={`${styles.sec} ${styles.slotChips}`}>
                <AsyncSection skeleton={<BudgetsSkeleton />} strings={sectionStrings}>
                  <HomeBudgets layout="chips" />
                </AsyncSection>
              </section>
              <section className={`${styles.sec} ${styles.slotCalendar}`}>
                <AsyncSection skeleton={<CalendarSkeleton />} strings={sectionStrings}>
                  <HomeCalendar />
                </AsyncSection>
              </section>
              <section className={`${styles.sec} ${styles.secBudgets} ${styles.slotBudgets}`}>
                <AsyncSection skeleton={<BudgetsSkeleton />} strings={sectionStrings}>
                  <HomeBudgets layout="rows" />
                </AsyncSection>
              </section>
            </aside>
          }
          second={
            <section className={styles.box}>
              <HomeList sectionStrings={sectionStrings} />
            </section>
          }
        />
      </div>
    </HomeContext.Provider>
  );
}

/**
 * The first days of a period (mockup `prevNote`): how the period before closed, with a link to it. It reads
 * the cache of «Rimasto» without suspending: the line is extra, and it waits for the section.
 */
function PreviousClose() {
  const { t, input, money, rangeLabel, def, today } = useHome();
  const trpc = useTRPC();
  const { data } = useQuery(trpc.home.remaining.queryOptions(input));
  const close = data?.previousClose ?? null;
  if (close === null) return null;
  const over = close.remaining < 0;
  const vars = {
    range: rangeLabel(close.start, close.end),
    amount: money(Math.abs(close.remaining)),
  };
  return (
    <p className={styles.prev}>
      <Icon name="check" size={16} />
      <span>
        <Rich
          text={t(over ? 'home.previousClosedOver' : 'home.previousClosedLeft', vars)}
          strongClassName={over ? styles.over : undefined}
        />
      </span>
      <AppLink
        className={styles.prevLink}
        href={periodHref('/home', { start: close.start, end: close.end }, def, today)}
      >
        {t('home.review')}
        <Icon name="chevR" size={14} />
      </AppLink>
    </p>
  );
}

function RemainingSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <span className={styles.sk} style={{ height: 13, width: '40%' }} />
      <span className={styles.sk} style={{ height: 44, width: '70%' }} />
      <span className={styles.sk} style={{ height: 8 }} />
    </div>
  );
}

const CALENDAR_SLOTS = Array.from({ length: 35 }, (_, index) => `slot-${index}`);

function CalendarSkeleton() {
  return (
    <div className={styles.grid} aria-hidden="true">
      {CALENDAR_SLOTS.map((slot) => (
        <span key={slot} className={styles.sk} style={{ height: 46 }} />
      ))}
    </div>
  );
}

function BudgetsSkeleton() {
  return (
    <div className={styles.budRows} aria-hidden="true">
      <span className={styles.sk} style={{ height: 34 }} />
      <span className={styles.sk} style={{ height: 34 }} />
    </div>
  );
}
