'use client';

import type { CurrencyCode, LocalDate, MinorDigits, PeriodDef } from '@saldo/core';
import type { AppLocale, SignDisplay } from '@saldo/i18n/format';
import type { Translate } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';

export interface HomePeriod {
  start: LocalDate;
  end: LocalDate;
  isCurrent: boolean;
  elapsed: number;
  length: number;
}

/** What every island of Home reads besides its query: the frame, the translator, and the shared choices. */
export interface HomeEnv {
  t: Translate;
  locale: AppLocale;
  currency: CurrencyCode;
  minorDigits: MinorDigits;
  today: LocalDate;
  def: PeriodDef;
  period: HomePeriod;
  /** The input of every query of a period: its start date (tRPC spec §04). */
  input: { period: LocalDate };
  /** «12,40 €», or «+12,40 €» with `always`. */
  money: (minor: number, sign?: SignDisplay) => string;
  /** «27 ott – 26 nov»: the period that holds a date. */
  rangeLabel: (start: LocalDate, end: LocalDate) => string;
  /** «Oggi», «Ieri», or the weekday with a capital letter. */
  dayTitle: (date: LocalDate) => string;
  /** «ieri 22 nov»: the chosen day inside a sentence. */
  dayName: (date: LocalDate) => string;
  /** The day of the calendar that filters the list, or null for all days. */
  selectedDay: LocalDate | null;
  selectDay: (date: LocalDate | null) => void;
  /** Opens the composer on the desktop, the add sheet on the phone. */
  openAdd: () => void;
  composerOpen: boolean;
  setComposerOpen: (open: boolean) => void;
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;
  /** «Nascondi» of «Per iniziare», kept in this browser. */
  startHidden: boolean;
  hideStart: () => void;
}

export const HomeContext = createContext<HomeEnv | null>(null);

export function useHome(): HomeEnv {
  const env = useContext(HomeContext);
  if (env === null) throw new Error('useHome needs a HomeView above it');
  return env;
}
