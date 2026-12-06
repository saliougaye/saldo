import { catalogs } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import { returnPathParam } from '../../../src/features/auth/returnPath';
import { authMessages } from '../../../src/i18n/authMessages';
import { publicI18n } from '../../../src/i18n/server';
import { currentUser } from '../../../src/server/auth/currentUser';
import { registrationAllowed } from '../../../src/server/auth/policy';
import { getDb } from '../../../src/server/db/client';
import { consentSearchParams } from '../../../src/server/mcp/consent';
import { oauthResumePath } from '../../../src/server/mcp/resume';
import {
  pageInstanceInfo,
  pageMailEnabled,
  pageRegistrationMode,
  pageSetupNeeded,
} from '../../../src/server/page/instanceSettings';
import { AuthArt } from '../../../src/ui/auth/AuthArt';
import { AuthSplit } from '../../../src/ui/auth/AuthSplit';
import { LoginForm } from './LoginForm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * §17.1.1: `/login` for a browser with no session. One already signed in has nothing to do here: it goes back to
 * an MCP authorization (§17.4.1), or to its return path (E5), or to `/home`. Redesign 3.7 (E3, E6): the split
 * frame, no Rocky, no email field; the version and the host are the line under the form.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await pageSetupNeeded()) redirect('/setup');
  const params = await searchParams;
  const resume = await oauthResumePath(consentSearchParams(params));
  const next = returnPathParam(params.next);
  if ((await currentUser()) !== null) redirect(resume ?? next ?? '/home');
  const { t, locale } = await publicI18n();
  const instance = await pageInstanceInfo();
  const canRegister = await registrationAllowed(getDb(), await pageRegistrationMode());
  const canRecover = await pageMailEnabled();
  return (
    <AuthSplit instance={instance} aside={<AuthArt t={t} />}>
      <LoginForm
        messages={authMessages(catalogs[locale])}
        resume={resume}
        next={next}
        canRegister={canRegister}
        canRecover={canRecover}
      />
    </AuthSplit>
  );
}
