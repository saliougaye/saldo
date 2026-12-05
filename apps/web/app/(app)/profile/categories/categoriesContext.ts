'use client';

import type { AppLocale } from '@saldo/i18n/format';
import type { Translate, TranslationVars } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';
import type { CategoriesState } from '../../../../src/features/categories/categoriesUrl';
import type { CategoryMessages } from '../../../../src/i18n/categoryMessages';
import type { AsyncSectionStrings } from '../../../../src/ui/AsyncSection';

/** What every part of Profilo → Categorie reads besides its query. */
export interface CategoriesEnv {
  t: Translate;
  plural: (key: string, count: number, vars?: TranslationVars) => string;
  locale: AppLocale;
  /** Opens a form or the archived list: its heading takes the focus as it mounts. */
  open: (next: Exclude<CategoriesState, { kind: 'list' }>) => void;
  /** Back to the list: the element with `data-row={rowKey}` takes the focus, or «+ Nuova» of Uscite. */
  close: (rowKey: string | null) => void;
  /** A heading calls it as it mounts: true when an open asked for the focus. */
  takeFocus: () => boolean;
  sectionStrings: AsyncSectionStrings;
  messages: CategoryMessages;
}

export const CategoriesContext = createContext<CategoriesEnv | null>(null);

export function useCategories(): CategoriesEnv {
  const env = useContext(CategoriesContext);
  if (env === null) throw new Error('useCategories needs a CategoriesView above it');
  return env;
}
