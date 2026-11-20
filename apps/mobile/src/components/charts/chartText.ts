import type { CurrencyCode } from '@saldo/core';
import { type AppLocale, formatMajor, formatMoneyParts } from '@saldo/i18n';
import { MASK } from '../../features/hidden/mask';

/** The families `Text` loads: SVG text takes the family name, not a component. */
export const CHART_FONT = 'Geist_400Regular';
export const CHART_FONT_MEDIUM = 'Geist_500Medium';

/** Whole units with the currency symbol where the locale puts it: «2058 €». Hidden: the mask. */
export function chartMoney(
  minor: number,
  currency: CurrencyCode,
  locale: AppLocale,
  hidden: boolean,
): string {
  if (hidden) return MASK;
  const digits = formatMajor(minor, currency, locale, 'negative');
  const { symbol, symbolPosition } = formatMoneyParts(0, currency, locale, 'never');
  return symbolPosition === 'prefix' ? `${symbol}${digits}` : `${digits} ${symbol}`;
}
