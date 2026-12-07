// apps/web/app/(app)/stats/StatsView.tsx
'use client';

import type { CurrencyCode, DateRange, LocalDate, MinorDigits, PeriodDef } from '@saldo/core';
import {
  type AppLocale,
  formatMoney,
  formatMoneyParts,
  formatPeriodRange,
  type SignDisplay,
} from '@saldo/i18n/format';
import { makeTranslator } from '@saldo/i18n/translate';
import { type QueryClient, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { periodHref } from '../../../src/features/period/periodParams';
import type { StatsMessages } from '../../../src/i18n/statsMessages';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { useNavTransition } from '../../../src/ui/NavPending';
import { PageTitleBar } from '../../../src/ui/PageTitleBar';
import { PeriodKeys } from '../../../src/ui/PeriodKeys';
import { PeriodPill } from '../../../src/ui/PeriodPill';
import { SaveStatus } from '../../../src/ui/SaveStatus';
import { SplitLayout } from '../../../src/ui/SplitLayout';
import { useIntentPrefetch } from '../../../src/ui/useIntentPrefetch';
import { CategoryBar, CategoryBarSkeleton } from './CategoryBar';
import { CATEGORY_PARAM } from './categoryParam';
import { DailyCard } from './DailyCard';
import { EmptyStats } from './EmptyStats';
import { ExpenseList, ExpenseListSkeleton } from './ExpenseList';
import { FigureCards, FigureCardsSkeleton } from './FigureCards';
import { FlowCard } from './FlowCard';
import { ForecastCard } from './ForecastCard';
import { GapCard } from './GapCard';
import { PeriodsCard } from './PeriodsCard';
import { CardSkeleton } from './StatsCard';
import styles from './stats.module.css';
import {
  type OpenList,
  type PeriodsMode,
  StatsContext,
  type StatsEnv,
  type StatsPeriod,
  sameList,
  useStats,
} from './statsContext';
import { TagCard } from './TagCard';
import { useCategoryFilter } from './useCategoryFilter';
import { WhereCard } from './WhereCard';

type Trpc = ReturnType<typeof useTRPC>;

/**
 * The queries of a period, for a ‹ › or a column of «Periodi» under the pointer (tRPC spec §04). A period
 * that starts after today is a forecast period: it reads `forecast` instead of the charts of real rows.
 */
function prefetchStats(
  trpc: Trpc,
  client: QueryClient,
  start: LocalDate,
  today: LocalDate,
  category: string | null,
): void {
  const input = { period: start };
  void client.prefetchQuery(trpc.stats.figures.queryOptions(input));
  void client.prefetchQuery(trpc.stats.periods.queryOptions({ ...input, categoryId: category }));
  if (start > today) {
    void client.prefetchQuery(trpc.stats.forecast.queryOptions(input));
    return;
  }
  void client.prefetchQuery(trpc.stats.daily.queryOptions(input));
  void client.prefetchQuery(trpc.stats.flow.queryOptions(input));
  void client.prefetchQuery(trpc.stats.where.queryOptions(input));
  void client.prefetchQuery(trpc.stats.tags.queryOptions(input));
}

export interface StatsViewProps {
  period: StatsPeriod;
  /** «27 ott – 26 nov». */
  periodLabel: string;
  /** The periods of ‹ ›: null at the last forecast period. */
  neighbours: { previous: DateRange; next: DateRange | null };
  /** `?cat=` of the URL (or `?c=` of an old link). */
  initialCategory: string | null;
  today: LocalDate;
  def: PeriodDef;
  currency: CurrencyCode;
  locale: AppLocale;
  minorDigits: MinorDigits;
  messages: StatsMessages;
}

/**
 * Statistics, redesign v2 (docs/redesign.md 3.3, mockup `statistiche.html`): the figure cards in a sticky
 * column, the charts beside them. The island holds what the sections share: the category filter, the open
 * expense list and the mode of «Periodi». Each section reads its own query (tRPC spec §04).
 */
export function StatsView(props: StatsViewProps) {
  const { period, today, def, currency, locale, minorDigits, messages, neighbours } = props;
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const trpc = useTRPC();
  const router = useRouter();
  const startNav = useNavTransition();
  const [category, setCategory] = useCategoryFilter(props.initialCategory);
  const [list, setList] = useState<OpenList | null>(null);
  const [mode, setMode] = useState<PeriodsMode>('spent');
  const opener = useRef<HTMLElement | null>(null);

  const statsHref = useCallback(
    (range: DateRange) =>
      periodHref(
        '/stats',
        range,
        def,
        today,
        category === null ? {} : { [CATEGORY_PARAM]: category },
      ),
    [def, today, category],
  );

  const toggleCategory = useCallback(
    (id: string) => setCategory(category === id ? null : id),
    [category, setCategory],
  );

  const toggleList = useCallback((next: OpenList, from: HTMLElement | null) => {
    opener.current = from;
    setList((open) => (sameList(open, next) ? null : next));
  }, []);

  // A closed list gives the focus back to the control that opened it, if that control is still there.
  const closeList = useCallback(() => {
    setList(null);
    const from = opener.current;
    if (from?.isConnected === true) from.focus();
  }, []);

  // Esc closes the open list.
  useEffect(() => {
    if (list === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]') !== null) return;
      event.preventDefault();
      closeList();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [list, closeList]);

  const queryClient = useQueryClient();
  // The hover of a column runs often: `prefetchQuery` reads the cache first.
  const prefetchPeriod = useCallback(
    (start: LocalDate) => prefetchStats(trpc, queryClient, start, today, category),
    [trpc, queryClient, today, category],
  );

  const goTo = useCallback(
    (range: DateRange) => {
      const href = statsHref(range);
      startNav(() => router.push(href, { scroll: false }));
    },
    [statsHref, startNav, router],
  );

  const prefetchPrevious = useCallback(
    (client: QueryClient) =>
      prefetchStats(trpc, client, neighbours.previous.start, today, category),
    [trpc, neighbours.previous.start, today, category],
  );
  const nextStart = neighbours.next?.start ?? null;
  const prefetchNext = useCallback(
    (client: QueryClient) => {
      if (nextStart !== null) prefetchStats(trpc, client, nextStart, today, category);
    },
    [trpc, nextStart, today, category],
  );
  const previousIntent = useIntentPrefetch(prefetchPrevious);
  const nextIntent = useIntentPrefetch(prefetchNext);

  const env = useMemo((): StatsEnv => {
    const scale = 10 ** minorDigits;
    return {
      t,
      locale,
      currency,
      minorDigits,
      today,
      def,
      period,
      input: { period: period.start },
      money: (minor, sign: SignDisplay = 'negative') => formatMoney(minor, currency, locale, sign),
      short: (minor, sign: SignDisplay = 'negative') => {
        const parts = formatMoneyParts(Math.round(minor / scale) * scale, currency, locale, sign);
        if (parts.symbolPosition === 'suffix')
          return `${parts.sign}${parts.integer} ${parts.symbol}`;
        const gap = parts.symbol.length > 1 ? ' ' : '';
        return `${parts.sign}${parts.symbol}${gap}${parts.integer}`;
      },
      rangeLabel: (range) => formatPeriodRange(range, locale, today),
      statsHref,
      transactionsHref: (query) => periodHref('/transactions', period, def, today, query),
      goTo,
      prefetchPeriod,
      category,
      toggleCategory,
      setCategory,
      list,
      toggleList,
      closeList,
      mode,
      setMode,
    };
  }, [
    t,
    locale,
    currency,
    minorDigits,
    today,
    def,
    period,
    statsHref,
    goTo,
    prefetchPeriod,
    category,
    toggleCategory,
    setCategory,
    list,
    toggleList,
    closeList,
    mode,
  ]);

  const previousHref = statsHref(neighbours.previous);
  const nextHref = neighbours.next === null ? null : statsHref(neighbours.next);
  const sectionStrings = { sectionError: t('web.status.sectionError'), retry: t('common.retry') };
  const forecast = period.ahead > 0;

  return (
    <StatsContext.Provider value={env}>
      <div className={styles.page}>
        <PeriodKeys previousHref={previousHref} nextHref={nextHref} />
        <PageTitleBar
          title={t('tabs.stats')}
          period={
            <PeriodPill
              label={props.periodLabel}
              previousHref={previousHref}
              nextHref={nextHref}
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
                hrefFor: statsHref,
                strings: messages.web.periodPicker,
              }}
            />
          }
          meta={
            forecast
              ? t('period.forecast')
              : period.isCurrent
                ? t('period.dayOf', { elapsed: period.elapsed, length: period.length })
                : t('period.closed')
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
        <AsyncSection skeleton={<StatsSkeleton forecast={forecast} />} strings={sectionStrings}>
          <EmptySwitch label={props.periodLabel}>
            <SplitLayout
              kind="figures"
              first={
                <div className={styles.figures}>
                  <AsyncSection skeleton={<FigureCardsSkeleton />} strings={sectionStrings}>
                    <FigureCards />
                  </AsyncSection>
                </div>
              }
              second={
                <div className={styles.charts}>
                  {!forecast && category !== null ? (
                    <AsyncSection skeleton={<CategoryBarSkeleton />} strings={sectionStrings}>
                      <CategoryBar />
                    </AsyncSection>
                  ) : null}
                  {!forecast && list?.kind === 'category' ? (
                    <section className={`${styles.card} ${styles.drillCard}`}>
                      <AsyncSection skeleton={<ExpenseListSkeleton />} strings={sectionStrings}>
                        <ExpenseList list={list} />
                      </AsyncSection>
                    </section>
                  ) : null}
                  <AsyncSection skeleton={<CardSkeleton height={170} />} strings={sectionStrings}>
                    <PeriodsCard />
                  </AsyncSection>
                  {forecast ? (
                    <AsyncSection skeleton={<CardSkeleton height={250} />} strings={sectionStrings}>
                      <ForecastCard />
                    </AsyncSection>
                  ) : (
                    <>
                      <AsyncSection
                        skeleton={<CardSkeleton height={200} />}
                        strings={sectionStrings}
                      >
                        <DailyCard sectionStrings={sectionStrings} />
                      </AsyncSection>
                      <AsyncSection
                        skeleton={<CardSkeleton height={320} />}
                        strings={sectionStrings}
                      >
                        <FlowCard />
                      </AsyncSection>
                      <div className={styles.pair}>
                        <AsyncSection
                          skeleton={<CardSkeleton height={240} />}
                          strings={sectionStrings}
                        >
                          <WhereCard />
                        </AsyncSection>
                        <AsyncSection
                          skeleton={<CardSkeleton height={240} />}
                          strings={sectionStrings}
                        >
                          <GapCard />
                        </AsyncSection>
                      </div>
                      <AsyncSection
                        skeleton={<CardSkeleton height={120} />}
                        strings={sectionStrings}
                      >
                        <TagCard />
                      </AsyncSection>
                    </>
                  )}
                </div>
              }
            />
          </EmptySwitch>
        </AsyncSection>
      </div>
    </StatsContext.Provider>
  );
}

/**
 * The empty card in place of the whole layout (mockup `emptyCard`). It waits for the figures, so the server
 * and the browser draw the same first screen; the other sections load at the same time (one prefetch each).
 */
function EmptySwitch({ label, children }: { label: string; children: ReactNode }) {
  const { input } = useStats();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.stats.figures.queryOptions(input));
  const empty = data.kind === 'forecast' ? null : data.empty;
  if (empty !== null) return <EmptyStats label={label} nearest={empty.nearest} />;
  return <>{children}</>;
}

/** The layout of the page while its figures load (mockup «Caricamento»). */
function StatsSkeleton({ forecast }: { forecast: boolean }) {
  return (
    <SplitLayout
      kind="figures"
      first={
        <div className={styles.figures}>
          <FigureCardsSkeleton />
        </div>
      }
      second={
        <div className={styles.charts}>
          <CardSkeleton height={170} />
          <CardSkeleton height={forecast ? 250 : 200} />
        </div>
      }
    />
  );
}
