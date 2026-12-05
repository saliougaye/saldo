import { catalogs } from '@saldo/i18n';
import {
  currencyOptions,
  languageOptions,
} from '../../../../src/features/profile/preferenceOptions';
import { profileMessages } from '../../../../src/i18n/profileMessages';
import { readFrame } from '../../../../src/server/page/frame';
import { HydrateClient, prefetch, trpc } from '../../../../src/server/trpc/server';
import { PreferencesView } from './PreferencesView';
import { editorOf } from './preferencesEditor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Profilo → Preferenze (§6.8, redesign 3.6): a tRPC island. `?edit=currency|timeZone` opens an editor in place.
 * The lists that need the catalogs are made here; the currencies only while their editor is open.
 */
export default async function ProfilePreferencesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, t, params } = await readFrame(searchParams);
  prefetch(trpc.profile.preferences.get.queryOptions());
  return (
    <HydrateClient>
      <PreferencesView
        locale={locale}
        messages={profileMessages(catalogs[locale])}
        languages={languageOptions(t('profile.system'))}
        currencies={editorOf(params.edit) === 'currency' ? currencyOptions(locale) : null}
      />
    </HydrateClient>
  );
}
