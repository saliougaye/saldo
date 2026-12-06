import type { Messages } from '@saldo/i18n';

/**
 * What the auth islands read (redesign 3.7, 3.7a A11): `/login`, `/recover`, `/register` and `/auth/mobile`. The
 * whole `web.auth`, because the four pages share it. `common.retry` is the «Riprova» of a failed handoff on
 * `/auth/mobile` (B14). `setup` and `common.start` are for `/setup` (plan 3.7c).
 */
export interface AuthMessages {
  web: { auth: Messages['web']['auth'] };
  sync: Pick<Messages['sync'], 'signIn' | 'cancelled'>;
  onboarding: Pick<Messages['onboarding'], 'step'>;
  common: Pick<Messages['common'], 'back' | 'continue' | 'loading' | 'retry' | 'start'>;
  /** `/setup` (redesign 3.7c, E14): its four steps keep their strings. */
  setup: Messages['setup'];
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
      start: catalog.common.start,
    },
    setup: catalog.setup,
  };
}
