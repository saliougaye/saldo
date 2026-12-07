// apps/web/src/ui/PeriodPicker.tsx
'use client';

import { Popover } from '@base-ui/react';
import {
  addDays,
  type CurrencyCode,
  canPickPeriod,
  type DateRange,
  type LocalDate,
  makeLocalDate,
  type PeriodDef,
  type PickerPage,
  parseLocalDate,
  periodContaining,
  pickerMonths,
  pickerPageOf,
  pickerWeeks,
  shiftPickerPage,
} from '@saldo/core';
import {
  type AppLocale,
  formatMoneyWhole,
  formatMonthYear,
  formatPeriodRange,
  formatPeriodTick,
  upperFirst,
  weekdayLabels,
} from '@saldo/i18n/format';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { isPlainClick, pushUrl } from '../client/pushUrl';
import { useTRPC } from '../client/trpc';
import type { PeriodPickerStrings } from '../i18n/periodPickerMessages';
import { Icon } from './Icon';
import styles from './PeriodPicker.module.css';

/** What a page passes to make the name of its period a picker. */
export interface PeriodPickerConfig {
  /** The period on screen. */
  range: DateRange;
  def: PeriodDef;
  today: LocalDate;
  locale: AppLocale;
  currency: CurrencyCode;
  /** The link to a period, with the other parameters the page keeps (a filter, a category). */
  hrefFor: (range: DateRange) => string;
  strings: PeriodPickerStrings;
}

interface Props extends PeriodPickerConfig {
  /** «27 nov – 26 dic»: the trigger's text. */
  label: string;
}

/** An order for pages of one kind: a year of months by its year, a month of weeks by its month. */
function pageIndex(page: PickerPage): number {
  if (page.kind === 'weeks') return page.year * 12 + page.month - 1;
  return page.kind === 'months' ? page.year : 0;
}

/** The cells the arrow keys move between: links and buttons that can be chosen. */
const CELLS = '[data-r]:not([aria-disabled]):not(:disabled)';

/**
 * The name between ‹ and › opens a popover to jump to any period (mockup `docs/design/period-selector`): the
 * twelve months or cycles of a year, the weeks of a month as calendar rows, or the years. Each period is a
 * link, as ‹ › are, so the period stays in the URL. A period after the current one, or before the first
 * transaction, is not offered. On the phone the popover is a sheet from below.
 */
export function PeriodPicker(props: Props) {
  const { range, label, def, today, locale, currency, hrefFor, strings } = props;
  const trpc = useTRPC();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<PickerPage>(() => pickerPageOf(def, range));
  /** For weeks only: the twelve months of `page.year`, to jump to a month far away. */
  const [zoom, setZoom] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  /** The cell to focus after a page change: the same row and column, or the page's first cell. */
  const pendingFocus = useRef<{ r: number; c: number } | 'first' | null>(null);

  const current = periodContaining(def, today);
  const shownPage = pickerPageOf(def, range);
  const input =
    page.kind === 'weeks'
      ? { year: page.year, month: page.month }
      : { year: page.kind === 'months' ? page.year : parseLocalDate(today).year, month: 1 };
  const { data } = useQuery({
    ...trpc.period.picker.queryOptions(input),
    enabled: open,
    placeholderData: keepPreviousData,
  });
  const known = data !== undefined;
  const earliest = data?.earliest ?? null;
  const byStart = new Map((data?.periods ?? []).map((period) => [period.start, period]));
  const first = pickerPageOf(def, periodContaining(def, earliest ?? today));
  const last = pickerPageOf(def, current);

  const pickable = (target: DateRange) =>
    known ? canPickPeriod(target, current, earliest) : target.start <= current.start;
  const name = (target: DateRange) =>
    def.kind === 'year' ? target.start.slice(0, 4) : formatPeriodRange(target, locale, today);
  const value = (target: DateRange): string => {
    if (!pickable(target)) return '—';
    if (target.start === current.start) return strings.running;
    const spent = byStart.get(target.start)?.spent;
    return spent == null ? '' : formatMoneyWhole(spent, currency, locale);
  };
  const cellLabel = (target: DateRange) =>
    strings.cellLabel
      .replace('{{period}}', name(target))
      .replace('{{value}}', pickable(target) ? value(target) || '…' : strings.noData);

  useEffect(() => {
    const wanted = pendingFocus.current;
    if (wanted === null || body.current === null) return;
    pendingFocus.current = null;
    const cells = [...body.current.querySelectorAll<HTMLElement>(CELLS)];
    const target =
      (wanted !== 'first' &&
        cells.find(
          (cell) => cell.dataset.r === String(wanted.r) && cell.dataset.c === String(wanted.c),
        )) ||
      body.current.querySelector<HTMLElement>('[data-r][tabindex="0"]') ||
      cells[0];
    target?.focus();
  });

  const onOpenChange = (next: boolean) => {
    if (next) {
      setPage(shownPage);
      setZoom(false);
    }
    setOpen(next);
  };
  const close = () => setOpen(false);
  /** Spec 2026-12-07 §05: a picked period changes the URL in the browser, as ‹ › do. The page draws it. */
  const pick = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    close();
    if (!isPlainClick(event)) return;
    event.preventDefault();
    pushUrl(href);
  };

  const canStep = (delta: number) => {
    if (zoom && page.kind === 'weeks') {
      const year = page.year + delta;
      return delta < 0
        ? !known || first.kind !== 'weeks' || year >= first.year
        : last.kind === 'weeks' && year <= last.year;
    }
    const target = pageIndex(shiftPickerPage(page, delta));
    return delta < 0 ? !known || target >= pageIndex(first) : target <= pageIndex(last);
  };
  const step = (delta: number) => {
    if (!canStep(delta)) return false;
    setPage(
      zoom && page.kind === 'weeks'
        ? { ...page, year: page.year + delta }
        : shiftPickerPage(page, delta),
    );
    return true;
  };

  // The roving tab stop: the period on screen when this page has it, or the page's first choice.
  let focusKey: string | null = null;
  const tabStop = (items: { key: string; chosen: boolean; enabled: boolean }[]) => {
    focusKey =
      items.find((item) => item.chosen && item.enabled)?.key ??
      items.find((item) => item.enabled)?.key ??
      null;
  };
  const periodItems = (periods: DateRange[]) =>
    periods.map((period) => ({
      key: period.start,
      chosen: period.start === range.start,
      enabled: pickable(period),
    }));

  const cell = (
    target: DateRange,
    position: [number, number],
    className: string | undefined,
    children: ReactNode,
  ) => {
    const classes = [className, target.start === current.start ? styles.now : ''].join(' ');
    const shared = {
      'data-r': position[0],
      'data-c': position[1],
      'aria-label': cellLabel(target),
    };
    if (!pickable(target)) {
      return (
        <span key={target.start} className={classes} aria-disabled="true" {...shared}>
          {children}
        </span>
      );
    }
    return (
      <a
        key={target.start}
        className={classes}
        href={hrefFor(target)}
        aria-current={target.start === range.start ? 'true' : undefined}
        tabIndex={target.start === focusKey ? 0 : -1}
        onClick={pick(hrefFor(target))}
        {...shared}
      >
        {children}
      </a>
    );
  };

  let title: ReactNode;
  let stepLabels: [string, string] | null = [strings.previousYear, strings.nextYear];
  let content: ReactNode;
  let note: ReactNode = null;

  if (zoom && page.kind === 'weeks') {
    title = <span className={styles.title}>{page.year}</span>;
    const months = Array.from({ length: 12 }, (_, index) => {
      const idx = page.year * 12 + index;
      const enabled = (!known || idx >= pageIndex(first)) && idx <= pageIndex(last);
      const chosen = shownPage.kind === 'weeks' && pageIndex(shownPage) === idx;
      return { month: index + 1, enabled, chosen };
    });
    tabStop(months.map((month) => ({ ...month, key: String(month.month) })));
    content = (
      <div className={styles.grid}>
        {months.map(({ month, enabled, chosen }, index) => (
          <button
            key={month}
            type="button"
            className={`${styles.cell} ${styles.cellCompact}`}
            data-r={Math.floor(index / 3)}
            data-c={index % 3}
            disabled={!enabled}
            aria-current={chosen ? 'true' : undefined}
            tabIndex={String(month) === focusKey ? 0 : -1}
            onClick={() => {
              pendingFocus.current = 'first';
              setPage({ kind: 'weeks', year: page.year, month });
              setZoom(false);
            }}
          >
            <span className={styles.cellName}>
              {formatPeriodTick(makeLocalDate(page.year, month, 1), 'month', locale)}
            </span>
          </button>
        ))}
      </div>
    );
  } else if (page.kind === 'months') {
    title = <span className={styles.title}>{page.year}</span>;
    const periods = pickerMonths(def, page.year);
    tabStop(periodItems(periods));
    content = (
      <div className={styles.grid}>
        {periods.map((period, index) =>
          cell(
            period,
            [Math.floor(index / 3), index % 3],
            styles.cell,
            <>
              <span className={styles.cellName}>
                {formatPeriodTick(
                  def.kind === 'cycle' ? period.end : period.start,
                  'month',
                  locale,
                )}
              </span>
              <span className={styles.cellValue}>{value(period)}</span>
            </>,
          ),
        )}
      </div>
    );
    if (def.kind === 'cycle') note = <p className={styles.note}>{strings.cycleNote}</p>;
  } else if (page.kind === 'weeks') {
    stepLabels = [strings.previousMonth, strings.nextMonth];
    title = (
      <button
        type="button"
        className={styles.zoom}
        onClick={() => {
          pendingFocus.current = 'first';
          setZoom(true);
        }}
        aria-label={`${upperFirst(formatMonthYear(page, locale), locale)}, ${strings.showMonths}`}
      >
        {upperFirst(formatMonthYear(page, locale), locale)}
        <Icon name="chevD" size={12} className={styles.caret} />
      </button>
    );
    const weeks = pickerWeeks(page);
    tabStop(periodItems(weeks));
    content = (
      <>
        <div className={styles.weekHead} aria-hidden="true">
          {weekdayLabels(locale, 'monday').map((day, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: two weekdays share an initial (M, M)
            <span key={index}>{day}</span>
          ))}
          <span>{strings.spent}</span>
        </div>
        <div className={styles.weeks}>
          {weeks.map((week, index) =>
            cell(
              week,
              [index, 0],
              styles.week,
              <>
                {Array.from({ length: 7 }, (_, offset) => {
                  const date = addDays(week.start, offset);
                  const day = parseLocalDate(date);
                  const classes = [
                    styles.day,
                    day.month !== page.month ? styles.dayOut : '',
                    date > today ? styles.dayFuture : '',
                    date === today ? styles.dayToday : '',
                  ].join(' ');
                  return (
                    <span key={date} className={classes}>
                      {day.day}
                    </span>
                  );
                })}
                <span className={styles.weekValue}>{value(week)}</span>
              </>,
            ),
          )}
        </div>
      </>
    );
  } else {
    stepLabels = null;
    title = <span className={`${styles.title} ${styles.titlePlain}`}>{strings.years}</span>;
    const years = data?.periods ?? [];
    const peak = Math.max(1, ...years.flatMap((year) => year.months ?? []));
    tabStop(periodItems(years));
    content =
      data === undefined ? (
        <div className={styles.years}>
          <span className={styles.skeleton} />
        </div>
      ) : (
        <div className={styles.years}>
          {years.map((year, index) =>
            cell(
              year,
              [Math.floor(index / 3), index % 3],
              styles.year,
              <>
                <span className={styles.yearName}>{year.start.slice(0, 4)}</span>
                <span className={styles.cellValue}>{value(year)}</span>
                <span className={styles.bars} aria-hidden="true">
                  {(year.months ?? []).map((spent, month) => (
                    <i
                      // biome-ignore lint/suspicious/noArrayIndexKey: the twelve months, always in order
                      key={month}
                      style={{ height: `${Math.max(8, Math.round((spent / peak) * 100))}%` }}
                      className={spent === 0 ? styles.barEmpty : undefined}
                    />
                  ))}
                </span>
              </>,
            ),
          )}
        </div>
      );
  }

  const onCurrentPage = !zoom && pageIndex(page) === pageIndex(last);
  const todayLink =
    range.start === current.start && onCurrentPage ? (
      <span className={`${styles.today} ${styles.todayOff}`} aria-disabled="true">
        {strings.today}
      </span>
    ) : (
      <a className={styles.today} href={hrefFor(current)} onClick={pick(hrefFor(current))}>
        {strings.today}
      </a>
    );

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-r]');
    if (target === null || body.current === null) return;
    const cells = [...body.current.querySelectorAll<HTMLElement>(CELLS)];
    const index = cells.indexOf(target);
    const r = Number(target.dataset.r);
    const c = Number(target.dataset.c);
    let next: HTMLElement | undefined;
    if (event.key === 'ArrowLeft') next = cells[index - 1];
    else if (event.key === 'ArrowRight') next = cells[index + 1];
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const delta = event.key === 'ArrowUp' ? -1 : 1;
      for (let row = r + delta; row >= 0 && row <= 12 && next === undefined; row += delta) {
        const inRow = cells.filter((cell) => Number(cell.dataset.r) === row);
        next = inRow.reduce<HTMLElement | undefined>(
          (best, cell) =>
            best === undefined ||
            Math.abs(Number(cell.dataset.c) - c) < Math.abs(Number(best.dataset.c) - c)
              ? cell
              : best,
          undefined,
        );
      }
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      pendingFocus.current = { r, c };
      if (!step(event.key === 'PageUp' ? -1 : 1)) pendingFocus.current = null;
      return;
    } else return;
    event.preventDefault();
    if (next === undefined) return;
    for (const cell of cells) cell.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  };

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger className={styles.trigger} aria-label={`${label}, ${strings.open}`}>
        {label}
        <Icon name="chevD" size={12} className={styles.caret} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Backdrop className={styles.backdrop} />
        <Popover.Positioner
          className={styles.positioner}
          sideOffset={8}
          align="start"
          collisionPadding={16}
        >
          <Popover.Popup
            className={`${styles.popup} ${page.kind === 'weeks' && !zoom ? styles.popupWeeks : ''} ${page.kind === 'years' ? styles.popupYears : ''}`}
            aria-label={strings.open}
            initialFocus={() =>
              body.current?.querySelector<HTMLElement>('[data-r][tabindex="0"]') ?? true
            }
          >
            <div className={styles.head}>
              {stepLabels === null ? null : (
                <button
                  type="button"
                  className={styles.step}
                  onClick={() => step(-1)}
                  disabled={!canStep(-1)}
                  aria-label={stepLabels[0]}
                >
                  <Icon name="chevL" size={16} />
                </button>
              )}
              {title}
              {stepLabels === null ? null : (
                <button
                  type="button"
                  className={styles.step}
                  onClick={() => step(1)}
                  disabled={!canStep(1)}
                  aria-label={stepLabels[1]}
                >
                  <Icon name="chevR" size={16} />
                </button>
              )}
              {todayLink}
            </div>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: the arrow keys move between the links inside */}
            <div ref={body} onKeyDown={onKeyDown}>
              {content}
            </div>
            {note}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
