'use client';

import type { CurrencyCode, DateRange, LocalDate, MinorDigits, PeriodDef } from '@saldo/core';
import type { AppLocale, SignDisplay } from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';

export interface StatsPeriod {
  start: LocalDate;
  end: LocalDate;
  isCurrent: boolean;
  elapsed: number;
  length: number;
  /** 0 for the current period and a closed one; 1..3 for a forecast period. */
  ahead: number;
}

/** The list under a chart: the expenses of a day, or of a category. */
export type OpenList = { kind: 'day'; date: LocalDate } | { kind: 'category'; id: string };

export type PeriodsMode = 'spent' | 'left';

/** What every island of Statistics reads besides its query: the frame, the translator and the shared choices. */
export interface StatsEnv {
  t: Translate;
  locale: AppLocale;
  currency: CurrencyCode;
  minorDigits: MinorDigits;
  today: LocalDate;
  def: PeriodDef;
  period: StatsPeriod;
  /** The input of every query of the period: its start date (tRPC spec §04). */
  input: { period: LocalDate };
  /** «12,40 €», or «+12,40 €» with `always`. */
  money: (minor: number, sign?: SignDisplay) => string;
  /** «1617 €»: whole units, for a chart and a short line. */
  short: (minor: number, sign?: SignDisplay) => string;
  /** «27 ott – 26 nov». */
  rangeLabel: (range: DateRange) => string;
  /** `/stats` of another period, with the filter of the page. */
  statsHref: (range: DateRange) => string;
  /** `/transactions` of this period, with its filters. */
  transactionsHref: (query: Record<string, string>) => string;
  /** Moves the page to another period (a column of «Periodi»). */
  goTo: (range: DateRange) => void;
  /** Starts the queries of a period on hover or focus (tRPC spec §04). */
  prefetchPeriod: (start: LocalDate) => void;
  /** The parent category that filters the charts, or null. */
  category: string | null;
  /** Sets the filter, or clears it when the same category comes again. */
  toggleCategory: (id: string) => void;
  setCategory: (id: string | null) => void;
  list: OpenList | null;
  /** Opens a list, or closes it when it is the open one. `opener` gets the focus back on Esc. */
  toggleList: (list: OpenList, opener: HTMLElement | null) => void;
  closeList: () => void;
  mode: PeriodsMode;
  setMode: (mode: PeriodsMode) => void;
}

export const StatsContext = createContext<StatsEnv | null>(null);

export function useStats(): StatsEnv {
  const env = useContext(StatsContext);
  if (env === null) throw new Error('useStats needs a StatsView above it');
  return env;
}

/** Two lists are the same list. */
export function sameList(a: OpenList | null, b: OpenList | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind === 'day' && b.kind === 'day') return a.date === b.date;
  if (a.kind === 'category' && b.kind === 'category') return a.id === b.id;
  return false;
}
