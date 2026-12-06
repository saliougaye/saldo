import { catalogs } from '@saldo/i18n';
import { redirect } from 'next/navigation';
import { returnPathParam, withReturnPath } from '../../../src/features/auth/returnPath';
import { authMessages } from '../../../src/i18n/authMessages';
import { publicI18n } from '../../../src/i18n/server';
import { currentUser } from '../../../src/server/auth/currentUser';
import { registrationAllowed, registrationRequiresInvite } from '../../../src/server/auth/policy';
import { getDb } from '../../../src/server/db/client';
import {
  pageInstanceInfo,
  pageRegistrationMode,
  pageSetupNeeded,
} from '../../../src/server/page/instanceSettings';
import { AuthArt } from '../../../src/ui/auth/AuthArt';
import { RegisterFlow } from './RegisterFlow';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * `/register` (redesign 3.7, E1, E2): the invite code first, where the server asks for one. `/register?invite=CODE`
 * fills step 1 and checks it at once: that is what the link in an invite message opens. `?next=` (E5) is followed
 * after the ceremony only when `safeReturnPath` accepts it.
 */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await pageSetupNeeded()) redirect('/setup');
  const params = await searchParams;
  const next = returnPathParam(params.next);
  if ((await currentUser()) !== null) redirect(next ?? '/home');
  const mode = await pageRegistrationMode();
  if (!(await registrationAllowed(getDb(), mode))) redirect(withReturnPath('/login', next));
  const requiresInvite = await registrationRequiresInvite(getDb(), mode);
  const { t, locale } = await publicI18n();
  const instance = await pageInstanceInfo();
  const invite = Array.isArray(params.invite) ? params.invite[0] : params.invite;
  return (
    <RegisterFlow
      requiresInvite={requiresInvite}
      initialInvite={invite ?? ''}
      next={next}
      instance={instance}
      messages={authMessages(catalogs[locale])}
      aside={<AuthArt t={t} />}
    />
  );
}
