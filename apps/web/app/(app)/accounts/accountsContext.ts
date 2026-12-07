'use client';

import type { CurrencyCode, LocalDate, MinorDigits } from '@saldo/core';
import type { AppLocale, SignDisplay } from '@saldo/i18n/format';
import type { Translate, TranslationVars } from '@saldo/i18n/translate';
import { createContext, type RefObject, useContext, useLayoutEffect, useRef } from 'react';
import type { AccountMessages } from '../../../src/i18n/accountMessages';
import type { AsyncSectionStrings } from '../../../src/ui/AsyncSection';
import type { AccountsUrl } from './useAccountsUrl';
import type { AccountWrites } from './useAccountWrites';

/**
 * Where the focus goes after a change of card (WCAG 2.4.3): a write or a row opened at 959 px and less asks for
 * the heading of the next detail; the heading takes it as it mounts.
 */
export interface AccountsFocus {
  requestDetail: () => void;
  /** A detail heading calls it as it mounts: it takes the focus when a request waits. */
  claimDetail: (element: HTMLElement | null) => void;
  /** Ends a waiting request: true when there was one. */
  takeRequest: () => boolean;
}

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
  /** «+1.743 €»: whole units with the symbol, for «{±x} in 7 mesi» and the row sub-line (mockup `conti.html`). */
  whole: (minor: number, sign?: SignDisplay) => string;
  url: AccountsUrl;
  writes: AccountWrites;
  focus: AccountsFocus;
  /** 959 px and less: the list and the detail are two pages (`useNarrow`). */
  narrow: boolean;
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

/**
 * The ref of a detail's `h2` (it has `tabIndex={-1}`): it takes the focus that a write or a row asked for. When a
 * newer detail replaces a focused heading (archived → live after «Annulla»), the next heading keeps the focus. The
 * cleanup is a layout effect: it runs while the heading is still in the document.
 */
export function useDetailHeading(): RefObject<HTMLHeadingElement | null> {
  const { focus } = useAccounts();
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const element = heading.current;
    focus.claimDetail(element);
    return () => {
      if (element !== null && element === document.activeElement) focus.requestDetail();
    };
  }, [focus]);
  return heading;
}
