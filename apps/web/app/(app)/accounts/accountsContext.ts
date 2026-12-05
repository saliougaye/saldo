'use client';

import type { CurrencyCode, LocalDate, MinorDigits } from '@saldo/core';
import type { AppLocale, SignDisplay } from '@saldo/i18n/format';
import type { Translate, TranslationVars } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';
import type { AccountMessages } from '../../../src/i18n/accountMessages';
import type { AsyncSectionStrings } from '../../../src/ui/AsyncSection';
import type { AccountsUrl } from './useAccountsUrl';
import type { AccountWrites } from './useAccountWrites';

/** What every island of Conti reads besides its query: the frame, the translator, the URL and the writes. */
export interface AccountsEnv {
  t: Translate;
  /** `plural` of `@saldo/i18n` with the page's translator and locale. */
  plural: (key: string, count: number, vars?: TranslationVars) => string;
  locale: AppLocale;
  currency: CurrencyCode;
  minorDigits: MinorDigits;
  today: LocalDate;
  /** «12,40 €», or «+12,40 €» with `always`. */
  money: (minor: number, sign?: SignDisplay) => string;
  /** «+1.617»: whole units with no symbol, for an axis and «{±x} in 7 mesi». */
  major: (minor: number, sign?: SignDisplay) => string;
  url: AccountsUrl;
  writes: AccountWrites;
  sectionStrings: AsyncSectionStrings;
  /** The namespaces of the page, for the account form that builds its own translator. */
  messages: AccountMessages;
}

export const AccountsContext = createContext<AccountsEnv | null>(null);

export function useAccounts(): AccountsEnv {
  const env = useContext(AccountsContext);
  if (env === null) throw new Error('useAccounts needs an AccountsView above it');
  return env;
}
