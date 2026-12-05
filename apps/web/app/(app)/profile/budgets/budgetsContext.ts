'use client';

import type { CurrencyCode } from '@saldo/core';
import type { AppLocale } from '@saldo/i18n/format';
import type { Translate, TranslationVars } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';
import type { BudgetMessages } from '../../../../src/i18n/budgetMessages';
import type { AsyncSectionStrings } from '../../../../src/ui/AsyncSection';
import type { BudgetsState, BudgetsUrl } from './useBudgetsUrl';

/** What every part of Profilo → Budget reads besides its query: the translator, the formats and the URL. */
export interface BudgetsEnv {
  t: Translate;
  plural: (key: string, count: number, vars?: TranslationVars) => string;
  locale: AppLocale;
  currency: CurrencyCode;
  money: (minor: number) => string;
  url: BudgetsUrl;
  /** Opens a form: its heading takes the focus as it mounts. */
  openForm: (next: Exclude<BudgetsState, { kind: 'list' }>) => void;
  /** Back to the list: the row of `budgetId` takes the focus, or «Nuovo budget» with null. */
  closeForm: (budgetId: string | null) => void;
  /** A form heading calls it as it mounts: true when an open asked for the focus. */
  takeFocus: () => boolean;
  sectionStrings: AsyncSectionStrings;
  messages: BudgetMessages;
}

export const BudgetsContext = createContext<BudgetsEnv | null>(null);

export function useBudgets(): BudgetsEnv {
  const env = useContext(BudgetsContext);
  if (env === null) throw new Error('useBudgets needs a BudgetsView above it');
  return env;
}
