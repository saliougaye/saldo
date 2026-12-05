'use client';

import type { AppLocale } from '@saldo/i18n/format';
import type { Translate, TranslationVars } from '@saldo/i18n/translate';
import { createContext, useContext } from 'react';
import type { TagsState } from '../../../../src/features/tags/tagsUrl';
import type { TagMessages } from '../../../../src/i18n/tagMessages';
import type { AsyncSectionStrings } from '../../../../src/ui/AsyncSection';

/** What every part of Profilo → Tag reads besides its query. */
export interface TagsEnv {
  t: Translate;
  plural: (key: string, count: number, vars?: TranslationVars) => string;
  locale: AppLocale;
  /** Opens a form: its heading takes the focus as it mounts. */
  open: (next: Exclude<TagsState, { kind: 'list' }>) => void;
  /** Back to the list: the element with `data-row={rowKey}` takes the focus, or «Nuovo tag». */
  close: (rowKey: string | null) => void;
  /** A heading calls it as it mounts: true when an open asked for the focus. */
  takeFocus: () => boolean;
  sectionStrings: AsyncSectionStrings;
  messages: TagMessages;
}

export const TagsContext = createContext<TagsEnv | null>(null);

export function useTags(): TagsEnv {
  const env = useContext(TagsContext);
  if (env === null) throw new Error('useTags needs a TagsView above it');
  return env;
}
