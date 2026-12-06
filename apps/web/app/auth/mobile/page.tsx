import { catalogs } from '@saldo/i18n';
import { authMessages } from '../../../src/i18n/authMessages';
import { publicI18n } from '../../../src/i18n/server';
import { registrationAllowed, registrationRequiresInvite } from '../../../src/server/auth/policy';
import { validateRedirectUri } from '../../../src/server/auth/redirect';
import { getDb } from '../../../src/server/db/client';
import { env } from '../../../src/server/env';
import { ApiError } from '../../../src/server/http/errors';
import { log } from '../../../src/server/log';
import {
  pageInstanceInfo,
  pageMailEnabled,
  pageRegistrationMode,
} from '../../../src/server/page/instanceSettings';
import { Alert } from '../../../src/ui/Alert';
import { AuthArt } from '../../../src/ui/auth/AuthArt';
import { Brand } from '../../../src/ui/Brand';
import authStyles from '../../(auth)/auth.module.css';
import { MobileAuth } from './MobileAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SearchParams {
  redirect_uri?: string;
  state?: string;
  mode?: string;
}

/**
 * §9.3 step 4. The parameters are validated **here**, server-side, before any ceremony can start: an
 * unvalidated `redirect_uri` is the one thing in this flow that could hand the handoff token to
 * somebody else. Redesign 3.7 (E16, B8): the split frame at phone width, and the register order of `/register`.
 */
export default async function MobileAuthPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { t, locale } = await publicI18n();
  const instance = await pageInstanceInfo();
  const params = await searchParams;
  const redirectUri = params.redirect_uri ?? '';
  const state = params.state ?? '';

  const problem = (message: string) => (
    <main className={authStyles.page}>
      <div className={authStyles.column}>
        <Brand instanceName={instance.name} />
        <Alert title={t('web.auth.linkUnusableTitle')} body={message} />
      </div>
    </main>
  );

  if (redirectUri === '' || state === '') {
    log('auth', 'a sign-in link arrived without a redirect or a state');
    return problem(t('web.auth.linkMissing'));
  }
  try {
    validateRedirectUri(redirectUri, env().appRedirectSchemes);
  } catch (error) {
    // The one rejection a self-hoster hits by configuration rather than by mistake: a build whose
    // scheme is not in APP_REDIRECT_SCHEMES gets here and the phone only sees a dead page.
    log(
      'auth',
      `a sign-in link was refused: ${redirectUri.split(':')[0]} is not an allowed scheme`,
      {
        allowed: env().appRedirectSchemes,
      },
    );
    return problem(error instanceof ApiError ? error.message : t('web.auth.genericError'));
  }

  const mode = await pageRegistrationMode();
  const canRegister = await registrationAllowed(getDb(), mode);
  const requiresInvite = await registrationRequiresInvite(getDb(), mode);
  log('auth', 'serving the sign-in page', {
    registration: mode,
    canRegister,
    requiresInvite,
  });
  return (
    <main className={authStyles.page}>
      <MobileAuth
        redirectUri={redirectUri}
        state={state}
        canRegister={canRegister}
        requiresInvite={requiresInvite}
        canRecover={await pageMailEnabled()}
        initialMode={params.mode === 'register' && canRegister ? 'register' : 'login'}
        instance={instance}
        messages={authMessages(catalogs[locale])}
        aside={<AuthArt t={t} />}
      />
    </main>
  );
}
