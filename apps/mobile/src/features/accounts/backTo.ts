import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

/**
 * The screen behind a detail of Conti or «Archivio» (redesign 3.4): the caller that knows it passes `back` with the
 * push. The back button then names that screen, «‹ Conti» or «‹ Archivio».
 */
export type BackTo = 'accounts' | 'archive';

/** The route param for `router.push({ pathname, params: { id, ...backTo('archive') } })`. */
export function backTo(screen: BackTo): { back: BackTo } {
  return { back: screen };
}

/**
 * The label of the back button: the name of the screen behind, when the caller passed it. Any other way in (Profilo,
 * a transaction, the goals list, a notification) passes nothing and gets the plain «Indietro» disc, because the
 * screen cannot know what is behind it.
 */
export function useBackLabel(): string | undefined {
  const { t } = useTranslation();
  const { back } = useLocalSearchParams<{ back?: string }>();
  if (back === 'accounts') return t('accounts.title');
  if (back === 'archive') return t('accounts.archiveTitle');
  // The Profilo menu opens «Conti archiviati» too (round 2 R6).
  if (back === 'profile') return t('profile.title');
  return undefined;
}
