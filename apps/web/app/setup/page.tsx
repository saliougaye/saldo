import { catalogs } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import {
  emailStatusKey,
  FIRST_INVITE_TTL_DAYS,
  isSetupMode,
  lockedNoteKey,
  SMTP_SETTINGS_PATH,
  setupModeChoices,
} from '../../src/features/setup/setupView';
import { authMessages } from '../../src/i18n/authMessages';
import { publicI18n } from '../../src/i18n/server';
import { getDb } from '../../src/server/db/client';
import { describeInstance } from '../../src/server/instance';
import { setupState } from '../../src/server/setup/state';
import { SetupFlow } from './SetupFlow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 0.3h, redesign 3.7c: the first-run wizard. It renders only while the instance has no account (`setupState`);
 * afterwards `/` decides, as it always did. The island reads `authMessages`; the page resolves only what needs a
 * server module: the mode rows, the locked note, the email status key.
 */
export default async function SetupPage() {
  const state = await setupState(getDb());
  if (!state.needed) redirect('/');
  const { t, locale } = await publicI18n();
  const instance = describeInstance(state.instanceName.value);
  const lockedKey = lockedNoteKey(state.lockedVariables);
  const { registration } = state;
  return (
    <SetupFlow
      instance={instance}
      messages={authMessages(catalogs[locale])}
      initialName={state.instanceName.source === 'default' ? '' : state.instanceName.value}
      nameLocked={state.instanceName.locked}
      // A value the list does not offer (`first-user`, unless the environment locks it) starts the list on the
      // recommended row rather than on none.
      initialMode={
        registration.locked || isSetupMode(registration.value) ? registration.value : 'invite'
      }
      modeLocked={registration.locked}
      modeChoices={setupModeChoices(registration.value, registration.locked).map((choice) => ({
        value: choice.value,
        label: t(choice.labelKey),
        subtitle: t(choice.noteKey),
        detail: choice.recommended ? t('setup.recommended') : undefined,
      }))}
      lockedNote={
        lockedKey === null ? null : t(lockedKey, { variables: state.lockedVariables.join(', ') })
      }
      mail={state.mail}
      emailStatusKey={emailStatusKey(state.mail)}
      smtpSettingsHref={SMTP_SETTINGS_PATH}
      firstInviteTtlDays={FIRST_INVITE_TTL_DAYS}
    />
  );
}
