// apps/web/app/(app)/transactions/TransactionsView.tsx
'use client';

import { Dialog } from '@base-ui/react';
import {
  addDays,
  type CurrencyCode,
  type DateRange,
  type LocalDate,
  type MinorDigits,
  type PeriodDef,
  type TransactionFilters,
} from '@saldo/core';
import {
  type AppLocale,
  formatMoney,
  formatPeriodRange,
  formatWeekday,
  upperFirst,
} from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import { iconDefaults } from '@saldo/ui';
import { type QueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { periodHref } from '../../../src/features/period/periodParams';
import type { FormPrefill } from '../../../src/features/transactions/formView';
import { listModel } from '../../../src/features/transactions/listModel';
import { searchFromFilters } from '../../../src/features/transactions/listParams';
import { useListFilters } from '../../../src/features/transactions/useListFilters';
import { useRowWrites } from '../../../src/features/transactions/useRowWrites';
import type { FormDraft } from '../../../src/features/transactions/useTransactionForm';
import { writeFailed } from '../../../src/features/transactions/writeErrors';
import type { TransactionsMessages } from '../../../src/i18n/transactionsMessages';
import { AsyncSection } from '../../../src/ui/AsyncSection';
import { Icon } from '../../../src/ui/Icon';
import { ignoresShortcut } from '../../../src/ui/isEditable';
import { NEW_TRANSACTION_EVENT, wantsInstant } from '../../../src/ui/NewTransactionLink';
import { PageTitleBar } from '../../../src/ui/PageTitleBar';
import { PeriodPill } from '../../../src/ui/PeriodPill';
import { SaveStatus } from '../../../src/ui/SaveStatus';
import { useIntentPrefetch } from '../../../src/ui/useIntentPrefetch';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import { EmptyList } from './EmptyList';
import { Facets } from './Facets';
import { NewTransactionDialog } from './NewTransactionDialog';
import { NoResults } from './NoResults';
import { RowLayer } from './RowEditor';
import { TransactionsAdd } from './TransactionsAdd';
import { FilterTokens, SummaryLine, TxList, useActiveCount } from './TxList';
import styles from './transactions.module.css';
import {
  TransactionsContext,
  type TransactionsEnv,
  type TransactionsList,
  TransactionsListContext,
  type TxPeriod,
  useTransactions,
  useTransactionsList,
} from './transactionsContext';
import { PHONE_QUERY, usePhone } from './usePhone';

const PATH = '/transactions';

/** A row that a save has just changed keeps its highlight this long (mockup `rowHi`). */
const FLASH_MS = 1600;

/** The rows that ↑ ↓ J K walk: every row button of the list, in the order of the page. */
const ROWS = '[data-tx-list] [data-select-id]';

/** The places of the rows in the list, in the order of the page: a row, or its open edit form. */
const SLOTS = '[data-tx-list] [data-row-slot]';

/** A row button of the list by its id. */
function rowButton(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tx-list] [data-select-id="${CSS.escape(id)}"]`);
}

/** The search field on screen: the column's on a wide screen, the toolbar's below 1024 px. */
const SEARCH = '[data-tx-search]';

export interface TransactionsViewProps {
  period: TxPeriod;
  /** «27 ott – 26 nov». */
  periodLabel: string;
  /** The periods around this one: the ‹ › of the pill (null: the current period has no next). */
  neighbours: { previous: DateRange; next: DateRange | null };
  today: LocalDate;
  def: PeriodDef;
  currency: CurrencyCode;
  locale: AppLocale;
  minorDigits: MinorDigits;
  messages: TransactionsMessages;
  initialFilters: TransactionFilters;
  /** `?t=`: the row whose edit form is open. */
  initialOpenId: string | null;
  /** `?new` and what its link fills in the full form; null without `?new`. */
  newPrefill: FormPrefill | null;
}

/** The rows on screen that can take the focus, in the order of the page. */
function visibleRows(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(ROWS)].filter(
    (row) => row.getClientRects().length > 0,
  );
}

function visibleSearch(): HTMLInputElement | undefined {
  return [...document.querySelectorAll<HTMLInputElement>(SEARCH)].find(
    (input) => input.getClientRects().length > 0,
  );
}

/**
 * Transactions, redesign v2 «Facette» (docs/redesign.md 3.2, mockup `transazioni.html`): the page head, the
 * facet column, and the list by day with the edit form inside the row. The filters live here and in the URL;
 * the list reads one period from `transactions.byPeriod` and filters it in the browser (tRPC spec §04).
 */
export function TransactionsView(props: TransactionsViewProps) {
  const { period, today, def, currency, locale, minorDigits, messages, neighbours } = props;
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const trpc = useTRPC();
  const phone = usePhone();
  const list = useListFilters({ filters: props.initialFilters, openId: props.initialOpenId });
  const [composerOpen, setComposerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newPrefill, setNewPrefill] = useState(props.newPrefill);
  const [flashId, setFlashId] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flash = useCallback((id: string) => {
    clearTimeout(flashTimer.current);
    setFlashId(id);
    flashTimer.current = setTimeout(() => setFlashId(null), FLASH_MS);
  }, []);
  useEffect(() => () => clearTimeout(flashTimer.current), []);

  /** The full form of `?new`: its URL follows, so a reload keeps it open. */
  const openNew = useCallback(() => {
    setNewPrefill({});
    const url = new URL(window.location.href);
    url.searchParams.set('new', '');
    window.history.replaceState(null, '', `${url.pathname}?${url.searchParams.toString()}`);
  }, []);

  const openAdd = useCallback(() => {
    // A closed period has no composer: the full form adds the row.
    if (!period.isCurrent) openNew();
    else if (window.matchMedia(PHONE_QUERY).matches) setSheetOpen(true);
    else setComposerOpen(true);
  }, [period.isCurrent, openNew]);

  // The top bar's button, the palette and the `N` of the shell: on this page they open the form here. `N` on
  // the phone opens the add sheet, as the composer's bar does on a wide screen (it takes `N` before this).
  useEffect(() => {
    const onNew = (event: Event) => {
      event.preventDefault();
      if (wantsInstant(event) && period.isCurrent && window.matchMedia(PHONE_QUERY).matches) {
        setSheetOpen(true);
        return;
      }
      openNew();
    };
    window.addEventListener(NEW_TRANSACTION_EVENT, onNew);
    return () => window.removeEventListener(NEW_TRANSACTION_EVENT, onNew);
  }, [period.isCurrent, openNew]);

  // ↓ ↑ J K walk the rows; `/` goes to the search (docs/redesign.md 3.2, the keyboard).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (ignoresShortcut(event)) return;
      const { key } = event;
      if (key === '/') {
        const search = visibleSearch();
        if (search === undefined) return;
        event.preventDefault();
        search.focus();
        return;
      }
      const down = key === 'ArrowDown' || key === 'j' || key === 'J';
      const up = key === 'ArrowUp' || key === 'k' || key === 'K';
      if ((!down && !up) || event.shiftKey) return;
      const rows = visibleRows();
      if (rows.length === 0) return;
      const active = document.activeElement;
      const index = active instanceof HTMLElement ? rows.indexOf(active) : -1;
      const next =
        index === -1 ? (down ? rows[0] : rows.at(-1)) : rows[down ? index + 1 : index - 1];
      if (next === undefined) return;
      event.preventDefault();
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest' });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // A closed edit form gives the focus back to its row. A row that a delete or an edit took out of the
  // list gives it to the next row, else the one before, else the search.
  const { openId } = list;
  const lastOpen = useRef(openId);
  const slots = useRef<string[]>([]);
  useEffect(() => {
    const closed = lastOpen.current;
    lastOpen.current = openId;
    // Wait for the row to take the place of the form, or for the form to show.
    const frame = requestAnimationFrame(() => {
      if (openId !== null) {
        slots.current = [...document.querySelectorAll<HTMLElement>(SLOTS)].map(
          (slot) => slot.dataset.rowSlot ?? '',
        );
        return;
      }
      if (closed === null) return;
      const at = slots.current.indexOf(closed);
      const after = at === -1 ? [] : slots.current.slice(at + 1);
      const before = at === -1 ? [] : slots.current.slice(0, at).reverse();
      const target = [closed, ...after, ...before]
        .map(rowButton)
        .find((row): row is HTMLElement => row !== null);
      (target ?? visibleSearch())?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [openId]);

  const prefetch = useCallback(
    (client: QueryClient, range: DateRange | null) => {
      if (range === null) return;
      void client.prefetchQuery(trpc.transactions.byPeriod.queryOptions({ period: range.start }));
    },
    [trpc],
  );
  const previousIntent = useIntentPrefetch(
    useCallback(
      (client: QueryClient) => prefetch(client, neighbours.previous),
      [prefetch, neighbours],
    ),
  );
  const nextIntent = useIntentPrefetch(
    useCallback((client: QueryClient) => prefetch(client, neighbours.next), [prefetch, neighbours]),
  );
  // The ‹ › keep the filters: the next period opens with the same list.
  const keep = searchFromFilters({ ...list.filters, query: list.filters.query.trim() });
  const stepHref = (range: DateRange | null) =>
    range === null ? null : periodHref(PATH, range, def, today, keep);

  const env = useMemo((): TransactionsEnv => {
    const dayTitle = (date: LocalDate) => {
      if (date === today) return t('txForm.today');
      if (date === addDays(today, -1)) return t('txForm.yesterday');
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
      periodLabel: props.periodLabel,
      input: { period: period.start },
      money: (minor, sign = 'negative') => formatMoney(minor, currency, locale, sign),
      rangeLabel: (start, end) => formatPeriodRange({ start, end }, locale, today),
      dayTitle,
      filters: list.filters,
      setFilters: list.set,
      resetFilters: list.reset,
      openId: list.openId,
      open: list.open,
      flashId,
      flash,
      openAdd,
      composerOpen,
      setComposerOpen,
      sheetOpen,
      setSheetOpen,
    };
  }, [
    t,
    locale,
    currency,
    minorDigits,
    today,
    def,
    period,
    props.periodLabel,
    list.filters,
    list.set,
    list.reset,
    list.openId,
    list.open,
    flashId,
    flash,
    openAdd,
    composerOpen,
    sheetOpen,
  ]);

  const sectionStrings = { sectionError: t('web.status.sectionError'), retry: t('common.retry') };

  return (
    <TransactionsContext.Provider value={env}>
      <div className={styles.page}>
        <PageTitleBar
          title={t('transactions.title')}
          period={
            <PeriodPill
              label={props.periodLabel}
              previousHref={stepHref(neighbours.previous)}
              nextHref={stepHref(neighbours.next)}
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
                hrefFor: (range) => periodHref(PATH, range, def, today, keep),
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
        <AsyncSection skeleton={<BodySkeleton />} strings={sectionStrings}>
          <TransactionsBody phone={phone} />
        </AsyncSection>
        {newPrefill === null ? null : (
          <NewTransactionDialog prefill={newPrefill} onClose={() => setNewPrefill(null)} />
        )}
      </div>
    </TransactionsContext.Provider>
  );
}

/** The drafts of refused saves, by row: the editor opens again on what the user typed. */
function useDrafts(): TransactionsList['drafts'] {
  const drafts = useRef(new Map<string, FormDraft>());
  return useMemo(
    () => ({
      get: (id) => drafts.current.get(id),
      keep: (id, draft) => {
        drafts.current.set(id, draft);
      },
      drop: (id) => {
        drafts.current.delete(id);
      },
    }),
    [],
  );
}

/** The facets and the list: both read `byPeriod` and `facets`, so they load as one section. */
function TransactionsBody({ phone }: { phone: boolean }) {
  const { t, today, period, filters, openId, open, flash, input, minorDigits } = useTransactions();
  const trpc = useTRPC();
  const { data: rows } = useSuspenseQuery(trpc.transactions.byPeriod.queryOptions(input));
  const { data: options } = useSuspenseQuery(trpc.transactions.facets.queryOptions());
  const model = useMemo(
    () => listModel({ days: rows.days, upcomingDays: rows.upcomingDays, filters, options, today }),
    [rows, filters, options, today],
  );
  const close = useCallback(() => open(null), [open]);
  const writes = useRowWrites({
    range: period,
    today,
    minorDigits,
    options,
    kindLabel: (kind) => t(`kinds.${kind}`),
    strings: {
      saved: t('transactions.changesSaved'),
      deleted: (name) => t('transactions.deleted', { name }),
      deletedOccurrence: t('transactions.deletedOccurrence'),
      undo: t('common.undo'),
      failed: (reason) => writeFailed(t, reason),
    },
    close,
    flash,
  });
  const drafts = useDrafts();
  const value = useMemo(
    (): TransactionsList => ({
      model,
      options,
      source: { days: rows.days, upcomingDays: rows.upcomingDays },
      writes,
      drafts,
    }),
    [model, options, rows, writes, drafts],
  );

  const noRows = model.days.length === 0 && model.upcomingDays.length === 0;
  // A wide screen opens the form in its row; a row that the list does not draw opens it in a dialog.
  const drawn =
    openId !== null &&
    [...model.days, ...model.upcomingDays].some((day) => day.rows.some((row) => row.id === openId));
  return (
    <TransactionsListContext.Provider value={value}>
      {model.empty ? (
        <section className={`${styles.box} ${styles.emptyBox}`} data-tx-list="">
          {period.isCurrent ? <AddSlot /> : null}
          <EmptyList />
        </section>
      ) : (
        <div className={styles.grid}>
          <aside className={styles.column}>
            <SearchBox />
            <Facets />
          </aside>
          <div className={styles.main}>
            <Toolbar />
            <div className={styles.phoneTokens}>
              <FilterTokens withReset={false} />
            </div>
            <section className={styles.box} data-tx-list="">
              {period.isCurrent ? <AddSlot /> : null}
              {noRows ? (
                <>
                  {/* The mockup keeps «0 voci · 0,00 € di uscite» and «Azzera» over the message. */}
                  <SummaryLine />
                  <NoResults />
                </>
              ) : (
                <TxList />
              )}
            </section>
            <p className={styles.keys} aria-hidden="true">
              <span>
                <kbd>↑</kbd>
                <kbd>↓</kbd> {t('transactions.keysMove')}
              </span>
              <span>
                <kbd>↵</kbd> {t('transactions.keysOpen')}
              </span>
              {period.isCurrent ? (
                <span>
                  <kbd>N</kbd> {t('transactions.keysNew')}
                </span>
              ) : null}
              <span>
                <kbd>/</kbd> {t('transactions.keysSearch')}
              </span>
            </p>
          </div>
        </div>
      )}
      <RowLayer open={openId !== null && (phone || !drawn)} dialog={!phone} />
    </TransactionsListContext.Provider>
  );
}

/** The composer over the list, in its own section: it reads `transactions.composer`. */
function AddSlot() {
  const { t } = useTransactions();
  return (
    <AsyncSection
      skeleton={<div className={styles.addSkeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <TransactionsAdd />
    </AsyncSection>
  );
}

/** The search of the list (mockup `searchBox`). ↵ goes to the first row, Esc leaves the field. */
function SearchBox() {
  const { t, filters, setFilters } = useTransactions();
  const id = useId();
  return (
    <search className={styles.search}>
      <div className={styles.searchBox}>
        {/* The label is the icon: the key and the clear button stay out of the name of the field. */}
        <label htmlFor={id} className={styles.searchLabel}>
          <Icon name="search" size={15} />
          <VisuallyHidden>{t('common.search')}</VisuallyHidden>
        </label>
        <input
          id={id}
          type="search"
          className={styles.searchInput}
          value={filters.query}
          placeholder={t('transactions.searchPlaceholder')}
          autoComplete="off"
          aria-keyshortcuts="/"
          maxLength={120}
          data-tx-search=""
          onChange={(event) => setFilters({ query: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.currentTarget.blur();
              return;
            }
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
              visibleRows()[0]?.focus();
            }
          }}
        />
        {filters.query === '' ? (
          <kbd className={styles.searchKey}>/</kbd>
        ) : (
          <button
            type="button"
            className={styles.searchClear}
            aria-label={t('common.reset')}
            onClick={() => setFilters({ query: '' })}
          >
            <Icon name="x" size={14} />
          </button>
        )}
      </div>
    </search>
  );
}

/** The funnel of «Filtri» (mockup `IC.filter`): drawn with the stroke of the icon set. */
function FilterIcon() {
  return (
    <svg
      width={16}
      height={16}
      viewBox={iconDefaults.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={iconDefaults.strokeWidth}
      strokeLinecap={iconDefaults.strokeLinecap}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 5.5h18M6.5 12h11M10 18.5h4" />
    </svg>
  );
}

/**
 * Below 1024 px the facets leave the column: the search and «Filtri» stand over the list. «Filtri» opens a
 * popover from 760 px, and a sheet on the phone with «Mostra N voci» at its foot.
 */
function Toolbar() {
  const { t, locale } = useTransactions();
  const count = useActiveCount();
  const [open, setOpen] = useState<'popover' | 'sheet' | null>(null);
  const popover = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  useEffect(() => {
    if (open !== 'popover') return;
    // The focus goes in, on the chosen kind: Tab and the arrows start from there.
    const box = popover.current;
    (
      box?.querySelector<HTMLElement>('input:checked') ??
      box?.querySelector<HTMLElement>('input, button')
    )?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (popover.current?.contains(event.target) || button.current?.contains(event.target)) return;
      setOpen(null);
    };
    // Esc closes it from inside and from «Filtri», and the focus goes back to «Filtri».
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const target = event.target;
      const inside =
        target instanceof Node &&
        (popover.current?.contains(target) || button.current?.contains(target));
      if (!inside) return;
      event.preventDefault();
      setOpen(null);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={styles.toolbar}>
      <SearchBox />
      <button
        ref={button}
        type="button"
        className={styles.filtersButton}
        aria-expanded={open !== null}
        aria-controls={open === 'popover' ? popoverId : undefined}
        aria-label={
          count === 0
            ? t('transactions.filters')
            : plural(t, locale, 'transactions.filtersCount', count)
        }
        onClick={() =>
          setOpen((current) =>
            current !== null ? null : window.matchMedia(PHONE_QUERY).matches ? 'sheet' : 'popover',
          )
        }
      >
        <FilterIcon />
        {t('transactions.filters')}
        {count === 0 ? null : <span className={styles.badge}>{count}</span>}
      </button>
      {open === 'popover' ? (
        <section
          ref={popover}
          id={popoverId}
          className={styles.popover}
          aria-label={t('transactions.filters')}
        >
          <Facets />
        </section>
      ) : null}
      <FacetSheet open={open === 'sheet'} onClose={() => setOpen(null)} />
    </div>
  );
}

/** The facets in a bottom sheet (mockup `facetSheet`): «Azzera» in the head, «Mostra N voci» at the foot. */
function FacetSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale, resetFilters } = useTransactions();
  const { model } = useTransactionsList();
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup className={`${styles.sheet} ${styles.facetSheet}`}>
          <span className={styles.handle} aria-hidden="true" />
          <div className={styles.sheetHead}>
            <Dialog.Title className={styles.sheetTitle}>{t('transactions.filters')}</Dialog.Title>
            <button type="button" className={styles.link} onClick={resetFilters}>
              {t('common.reset')}
            </button>
          </div>
          <div className={styles.sheetBody}>
            <Facets />
          </div>
          <div className={styles.sheetFoot}>
            <button
              type="button"
              className={`${styles.button} ${styles.buttonInk} ${styles.buttonWide}`}
              onClick={onClose}
            >
              {plural(t, locale, 'transactions.showItems', model.count)}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const SKELETON_ROWS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const SKELETON_FACETS = ['a', 'b', 'c', 'd', 'e', 'f'];

/** The first load (mockup `skDesk`, `Confirmed`): the facet column and the rows, in their real shape. */
function BodySkeleton() {
  return (
    <div className={styles.grid} aria-hidden="true">
      <div className={`${styles.column} ${styles.skColumn}`}>
        <span className={styles.sk} style={{ height: 36 }} />
        {SKELETON_FACETS.map((key) => (
          <span key={key} className={styles.sk} style={{ height: 28 }} />
        ))}
      </div>
      <div className={styles.main}>
        <div className={styles.box}>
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
      </div>
    </div>
  );
}
