'use client';

import type { AppLocale } from '@saldo/i18n/format';
import type { Translate, TranslationVars } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';
import type { RecurrencesState } from '../../../../src/features/recurrences/recurrencesUrl';
import type { RecurrenceMessages } from '../../../../src/i18n/recurrenceMessages';
import type { AsyncSectionStrings } from '../../../../src/ui/AsyncSection';

/** What every part of Profilo → Ricorrenti reads besides its query. */
export interface RecurrencesEnv {
  t: Translate;
  plural: (key: string, count: number, vars?: TranslationVars) => string;
  locale: AppLocale;
  /** Opens «Modifica ricorrenza»: its heading takes the focus as it mounts. */
  open: (next: Extract<RecurrencesState, { kind: 'edit' }>) => void;
  /** Back to the list: the row with `data-row={rowKey}` takes the focus, or the summary heading. */
  close: (rowKey: string | null) => void;
  /** A heading calls it as it mounts: true when an open asked for the focus. */
  takeFocus: () => boolean;
  sectionStrings: AsyncSectionStrings;
  messages: RecurrenceMessages;
}

export const RecurrencesContext = createContext<RecurrencesEnv | null>(null);

export function useRecurrences(): RecurrencesEnv {
  const env = useContext(RecurrencesContext);
  if (env === null) throw new Error('useRecurrences needs a RecurrencesView above it');
  return env;
}
