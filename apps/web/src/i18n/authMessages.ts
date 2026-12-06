import type { Messages } from '@saldo/i18n';

/**
 * What the auth islands read (redesign 3.7, 3.7a A11): `/login`, `/recover`, `/register` and `/auth/mobile`. The
 * whole `web.auth`, because the four pages share it. `common.retry` is the «Riprova» of a failed handoff on
 * `/auth/mobile` (B14). Plan 3.7c adds `setup` for `/setup`.
 */
export interface AuthMessages {
  web: { auth: Messages['web']['auth'] };
  sync: Pick<Messages['sync'], 'signIn' | 'cancelled'>;
  onboarding: Pick<Messages['onboarding'], 'step'>;
  common: Pick<Messages['common'], 'back' | 'continue' | 'loading' | 'retry'>;
}

export function authMessages(catalog: Messages): AuthMessages {
  return {
    web: { auth: catalog.web.auth },
    sync: { signIn: catalog.sync.signIn, cancelled: catalog.sync.cancelled },
    onboarding: { step: catalog.onboarding.step },
    common: {
      back: catalog.common.back,
      continue: catalog.common.continue,
      loading: catalog.common.loading,
      retry: catalog.common.retry,
    },
  };
}
