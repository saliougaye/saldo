'use client';

import type {
  CurrencyCode,
  DateRange,
  LocalDate,
  MinorDigits,
  PeriodDef,
  TransactionFilters,
} from '@saldo/core';
import type { AppLocale, SignDisplay } from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';
import type { FacetOptions } from '../../../src/features/transactions/facetOptions';
import type { ListModel } from '../../../src/features/transactions/listModel';
import type { DayView, ListRowView } from '../../../src/features/transactions/listView';
import type { FormDraft, SaveInput } from '../../../src/features/transactions/useTransactionForm';

export interface TxPeriod extends DateRange {
  isCurrent: boolean;
  elapsed: number;
  length: number;
}

/** What every island of Transactions reads besides its query: the frame, the filters and the open row. */
export interface TransactionsEnv {
  t: Translate;
  locale: AppLocale;
  currency: CurrencyCode;
  minorDigits: MinorDigits;
  today: LocalDate;
  def: PeriodDef;
  period: TxPeriod;
  /** «27 ott – 26 nov». */
  periodLabel: string;
  /** The input of every query of the period: its start date (tRPC spec §04). */
  input: { period: LocalDate };
  /** «12,40 €», or «+12,40 €» with `always`. */
  money: (minor: number, sign?: SignDisplay) => string;
  /** «27 ott – 26 nov»: the period that holds a date. */
  rangeLabel: (start: LocalDate, end: LocalDate) => string;
  /** «Oggi», «Ieri», or the weekday with a capital letter. */
  dayTitle: (date: LocalDate) => string;
  filters: TransactionFilters;
  setFilters: (patch: Partial<TransactionFilters>) => void;
  resetFilters: () => void;
  /** The row with its edit form open, or null. */
  openId: string | null;
  open: (id: string | null) => void;
  /** The row that a save has just changed: it shows the highlight of a new row for a moment. */
  flashId: string | null;
  flash: (id: string) => void;
  /** Opens the composer on the desktop, the add sheet on the phone, the full form in a closed period. */
  openAdd: () => void;
  composerOpen: boolean;
  setComposerOpen: (open: boolean) => void;
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;
}

/** The rows on screen, once `transactions.byPeriod` and `transactions.facets` have answered. */
export interface TransactionsList {
  model: ListModel;
  options: FacetOptions;
  /** The rows of the period as the server gave them: the source of the optimistic writes. */
  source: { days: DayView[]; upcomingDays: DayView[] };
  /** The optimistic edit and delete (`useRowWrites`). */
  writes: {
    applyEdit: (row: ListRowView, next: SaveInput) => () => void;
    saved: (id: string) => void;
    remove: (row: ListRowView, updatedAt: string | null) => void;
  };
  /** The form of a row whose save the server refused: the editor opens again on it. */
  drafts: {
    get: (id: string) => FormDraft | undefined;
    keep: (id: string, draft: FormDraft) => void;
    drop: (id: string) => void;
  };
}

export const TransactionsContext = createContext<TransactionsEnv | null>(null);
export const TransactionsListContext = createContext<TransactionsList | null>(null);

export function useTransactions(): TransactionsEnv {
  const env = useContext(TransactionsContext);
  if (env === null) throw new Error('useTransactions needs a TransactionsView above it');
  return env;
}

export function useTransactionsList(): TransactionsList {
  const list = useContext(TransactionsListContext);
  if (list === null) throw new Error('useTransactionsList needs the list section above it');
  return list;
}
