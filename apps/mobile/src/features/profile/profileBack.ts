import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

/** The route param the Profilo menu pushes with: `router.push({ pathname, params: PROFILE_BACK })`. */
export const PROFILE_BACK = { back: 'profile' } as const;

/**
 * «‹ Profilo» on every page the Profilo menu opens (redesign v2, mockup `nback`; round 2 R6): the menu passes `back`.
 * Any other way in (a deep link, the first-run «Ripristina») gets the plain round back button, because the page
 * cannot know what is behind it.
 */
export function useProfileBackLabel(): string | undefined {
  const { t } = useTranslation();
  const { back } = useLocalSearchParams<{ back?: string }>();
  return back === 'profile' ? t('profile.title') : undefined;
}
