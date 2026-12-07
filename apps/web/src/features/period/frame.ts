import {
  type CurrencyCode,
  getCurrency,
  type MinorDigits,
  type PeriodDef,
  readSettings,
  type Settings,
} from '@saldo/core';
import type { AppLocale } from '@saldo/i18n';
import { resolveTimeZone } from './today';

/**
 * What the browser needs to draw a page frame (spec 2026-12-07 §03): the user's settings, read one time by the
 * app layout. The period comes from the URL and «today» from the clock, so neither is in here.
 */
export interface FrameSeed {
  def: PeriodDef;
  currency: CurrencyCode;
  minorDigits: MinorDigits;
  /** Already resolved: the user's zone, or the instance's fallback. */
  timeZone: string;
  locale: AppLocale;
}

/** The seed of an account. One without settings (an admin who never onboarded) gets the defaults. */
export function frameSeedOf(
  settings: Settings | null,
  fallbackTimeZone: string,
  locale: AppLocale,
): FrameSeed {
  const read = readSettings(settings);
  return {
    def: { kind: read.periodKind, startDay: read.cycleStartDay },
    currency: read.currency,
    minorDigits: getCurrency(read.currency).minorDigits,
    timeZone: resolveTimeZone(read.timeZone, fallbackTimeZone),
    locale,
  };
}
