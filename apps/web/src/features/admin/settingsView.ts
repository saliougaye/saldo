import type { RegistrationMode } from '../../server/env';
import type { Resolved } from '../../server/settings/resolve';
import type { SmtpView } from '../../server/settings/serverSettings';

/** As `instanceNameRowSchema` accepts it. */
export const MAX_INSTANCE_NAME_LENGTH = 60;

/** The form's port when nothing is stored yet: STARTTLS submission. */
export const DEFAULT_SMTP_PORT = 587;

export type SettingsPanelId = 'name' | 'registration' | 'smtp';

/**
 * What the page hands over: the three resolved settings. The SMTP one is `smtpView`'s — the
 * configuration without its password — never `readServerSettings`'s raw value.
 */
export interface SettingsInput {
  instanceName: Resolved<string>;
  registration: Resolved<RegistrationMode>;
  smtp: Resolved<SmtpView | null>;
}

const MODE_KEYS: Record<RegistrationMode, string> = {
  open: 'open',
  'first-user': 'firstUser',
  invite: 'invite',
  closed: 'closed',
};

const modeKey = (mode: RegistrationMode) => `admin.settings.registration.${MODE_KEYS[mode]}`;

export interface RegistrationChoice {
  value: RegistrationMode;
  labelKey: string;
  noteKey: string;
}

/** The four modes as the mockup lists them, each with its line. */
export function registrationChoices(): RegistrationChoice[] {
  return (['open', 'first-user', 'invite', 'closed'] as const).map((value) => ({
    value,
    labelKey: modeKey(value),
    noteKey: `${modeKey(value)}Note`,
  }));
}

export interface LockedVariable {
  name: string;
  /** Shown for `REGISTRATION` and `INSTANCE_NAME`; `null` for the SMTP group — the password is one of them. */
  value: string | null;
}

const SMTP_VARIABLES = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM'];

/** The variables a locked panel names; empty when the environment does not set the setting. */
export function lockedVariables(id: SettingsPanelId, input: SettingsInput): LockedVariable[] {
  switch (id) {
    case 'name':
      return input.instanceName.source === 'env'
        ? [{ name: input.instanceName.envVar ?? 'INSTANCE_NAME', value: input.instanceName.value }]
        : [];
    case 'registration':
      return input.registration.source === 'env'
        ? [{ name: input.registration.envVar ?? 'REGISTRATION', value: input.registration.value }]
        : [];
    case 'smtp':
      // The whole group comes from the environment: name it all, show none of it.
      return input.smtp.source === 'env'
        ? SMTP_VARIABLES.map((name) => ({ name, value: null }))
        : [];
  }
}
