import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

/** The screens that open Ricorrenti and say so with the `back` param (redesign 3.6, G1). */
export type RecurrencesBack = 'profile' | 'transactions';

/** The route params for `router.push({ pathname: '/recurrences', params: recurrencesBack('transactions') })`. */
export function recurrencesBack(screen: RecurrencesBack): { back: RecurrencesBack } {
  return { back: screen };
}

/** «‹ Profilo» or «‹ Transazioni»; the plain disc for any other way in (lenient). */
export function useRecurrencesBackLabel(): string | undefined {
  const { t } = useTranslation();
  const { back } = useLocalSearchParams<{ back?: string }>();
  if (back === 'profile') return t('profile.title');
  if (back === 'transactions') return t('tabs.transactions');
  return undefined;
}
