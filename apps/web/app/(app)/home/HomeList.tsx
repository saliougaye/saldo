// apps/web/app/(app)/home/HomeList.tsx
'use client';

import { type LocalDate, NEUTRAL_COLOR_INDEX } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { type CSSProperties, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { periodHref } from '../../../src/features/period/periodParams';
import { rowHref } from '../../../src/features/transactions/listParams';
import type { DayView, ListRowView } from '../../../src/features/transactions/listView';
import { PENDING_PREFIX } from '../../../src/features/transactions/useAddTransaction';
import { AmountText } from '../../../src/ui/AmountText';
import { AppLink } from '../../../src/ui/AppLink';
import { AsyncSection, type AsyncSectionStrings } from '../../../src/ui/AsyncSection';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import { Rich } from '../../../src/ui/Rich';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import { HomeAdd } from './HomeAdd';
import { HomeStart, useStartShows } from './HomeStart';
import styles from './home.module.css';
import { useHome } from './homeContext';

/** The day groups of the list without a chosen day (mockup `agenda2`: seven). */
const DAYS_SHOWN = 7;

const SKELETON_ROWS = ['a', 'b', 'c', 'd', 'e', 'f'];

/**
 * The right box of Home (mockup `.a2-box`): the composer, the filter of the chosen day, «Per iniziare», the
 * list by day, «In arrivo» and the link to every transaction. Each part that reads a query loads alone.
 */
export function HomeList({ sectionStrings }: { sectionStrings: AsyncSectionStrings }) {
  const { selectedDay, period } = useHome();
  return (
    <>
      {period.isCurrent ? (
        <div className={styles.slotAdd}>
          <AsyncSection skeleton={<AddSkeleton />} strings={sectionStrings}>
            <HomeAdd />
          </AsyncSection>
        </div>
      ) : null}
      {selectedDay === null ? null : <FilterBar day={selectedDay} />}
      <div className={styles.slotStart}>
        <AsyncSection skeleton={null} strings={sectionStrings}>
          <HomeStart />
        </AsyncSection>
      </div>
      <div className={styles.slotFeed}>
        <AsyncSection skeleton={<FeedSkeleton />} strings={sectionStrings}>
          <Feed />
        </AsyncSection>
      </div>
      {selectedDay === null && period.isCurrent ? (
        <div className={styles.slotUpcoming}>
          <AsyncSection skeleton={null} strings={sectionStrings}>
            <UpcomingFold />
          </AsyncSection>
        </div>
      ) : null}
      {selectedDay === null ? (
        <div className={styles.slotFoot}>
          <AsyncSection skeleton={null} strings={sectionStrings}>
            <Foot />
          </AsyncSection>
        </div>
      ) : null}
    </>
  );
}

function FilterBar({ day }: { day: LocalDate }) {
  const { t, dayName, selectDay } = useHome();
  return (
    <div className={`${styles.filter} ${styles.slotFilter}`}>
      <span>
        <Rich text={t('home.onlyDay', { day: dayName(day) })} />
      </span>
      <button type="button" className={styles.clear} onClick={() => selectDay(null)}>
        {t('home.allDays')}
        <Icon name="x" size={12} />
      </button>
    </div>
  );
}

/** The list by day (mockup `feed`, line 963). */
function Feed() {
  const { t, input, today, period, selectedDay, dayName, openAdd } = useHome();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.transactions.byPeriod.queryOptions(input));
  const startShows = useStartShows();

  if (selectedDay !== null) {
    const future = selectedDay > today;
    const day = (future ? data.upcomingDays : data.days).find((item) => item.date === selectedDay);
    if (day !== undefined && day.rows.length > 0) {
      return (
        <div className={styles.feed}>
          <DayGroup day={day} />
        </div>
      );
    }
    return (
      <div className={styles.empty}>
        <span>
          <Rich
            text={t(future ? 'home.emptyFutureDay' : 'home.emptyDay', {
              day: dayName(selectedDay),
            })}
          />
        </span>
        {!future && period.isCurrent ? (
          <button
            type="button"
            className={`${styles.button} ${styles.buttonGhost} ${styles.buttonLarge}`}
            onClick={openAdd}
          >
            <Icon name="plus" size={14} />
            {t('home.addForDay')}
          </button>
        ) : null}
      </div>
    );
  }

  const days = data.days.slice(0, DAYS_SHOWN);
  if (days.length === 0) {
    // The first run: «Per iniziare» says what to do, and the list has nothing to add.
    if (startShows || data.upcomingDays.length > 0) return null;
    return (
      <div className={styles.empty}>
        <b>{t('transactions.empty')}</b>
        <span>{t('transactions.emptyBody')}</span>
      </div>
    );
  }
  return (
    <div className={styles.feed}>
      {days.map((day) => (
        <DayGroup key={day.date} day={day} />
      ))}
    </div>
  );
}

function DayGroup({ day }: { day: DayView }) {
  const { t, today, dayTitle, locale, money } = useHome();
  return (
    <section className={styles.group} aria-label={dayTitle(day.date)}>
      <div className={styles.groupHead}>
        <b>{dayTitle(day.date)}</b>
        <span>
          {formatDayMonth(day.date, locale)}
          {day.date > today ? ` · ${t('home.upcomingTag')}` : ''}
        </span>
        <span className={styles.net}>{money(day.net, 'always')}</span>
      </div>
      <ul className={styles.rows}>
        {day.rows.map((row) => (
          <li key={row.id}>
            <Row row={row} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Row({ row, subtitle }: { row: ListRowView; subtitle?: string }) {
  const { t, currency, locale, def, today } = useHome();
  const pending = row.id.startsWith(PENDING_PREFIX);
  const tint = {
    '--tint-colour': `var(--category-${paletteIndex(row.colorIndex ?? NEUTRAL_COLOR_INDEX)})`,
  } as CSSProperties;
  const body = (
    <>
      <span className={styles.dot} style={tint}>
        <Icon name={row.icon as IconName} size={16} />
      </span>
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>
          {row.title}
          {row.recurring ? (
            <span className={styles.recurring}>
              <Icon name="repeat" size={12} />
              <VisuallyHidden>{t('recurrence.recurringRow')}</VisuallyHidden>
            </span>
          ) : null}
        </span>
        <span className={styles.rowSub}>{subtitle ?? row.subtitle}</span>
      </span>
      <span className={styles.amount}>
        <AmountText
          minor={row.amount.minor}
          currency={currency}
          locale={locale}
          sign={row.amount.signDisplay}
          muted={row.amount.muted}
          size="footnote"
        />
      </span>
    </>
  );
  if (pending) return <div className={`${styles.row} ${styles.pending}`}>{body}</div>;
  return (
    <AppLink className={styles.row} href={rowHref(row, def, today)}>
      {body}
    </AppLink>
  );
}

/** «In arrivo», folded (mockup `.a2-up`): what is dated after today in the period. */
function UpcomingFold() {
  const { t, input, locale, money, period } = useHome();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.home.upcoming.queryOptions(input));
  const [open, setOpen] = useState(false);
  if (data.count === 0) return null;
  return (
    <div className={styles.upcoming}>
      <button
        type="button"
        className={styles.upcomingToggle}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name="chevD" size={14} className={styles.chevron} />
        <b>{t('home.upcoming')}</b>
        <span>
          {plural(t, locale, 'home.upcomingFold', data.count, {
            date: formatDayMonth(period.end, locale),
          })}
        </span>
        <span className={styles.net}>{money(-data.expense)}</span>
      </button>
      {open ? (
        <ul className={`${styles.rows} ${styles.upcomingRows}`}>
          {data.rows.map((row) => (
            <li key={row.id}>
              <Row row={row} subtitle={`${formatDayMonth(row.date, locale)} · ${row.subtitle}`} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** «Tutte le transazioni», on the period on screen. */
function Foot() {
  const { t, input, def, today, period } = useHome();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.transactions.byPeriod.queryOptions(input));
  if (data.days.length === 0 && data.upcomingDays.length === 0) return null;
  return (
    <div className={styles.foot}>
      <AppLink
        className={`${styles.button} ${styles.buttonGhost} ${styles.buttonLarge}`}
        href={periodHref('/transactions', { start: period.start, end: period.end }, def, today)}
      >
        {t('home.allTransactions')}
      </AppLink>
    </div>
  );
}

function AddSkeleton() {
  return (
    <div className={styles.skRow} aria-hidden="true">
      <span className={styles.sk} style={{ height: 28, width: '50%' }} />
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className={styles.feed} aria-hidden="true">
      {SKELETON_ROWS.map((key) => (
        <div key={key} className={styles.skRow}>
          <span className={`${styles.sk} ${styles.dot}`} />
          <span className={styles.skRowText}>
            <span className={styles.sk} style={{ height: 12, width: '45%' }} />
            <span className={styles.sk} style={{ height: 10, width: '25%' }} />
          </span>
          <span className={styles.sk} style={{ height: 12, width: 60 }} />
        </div>
      ))}
    </div>
  );
}
