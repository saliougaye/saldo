import { catalogs } from '@saldo/i18n';
import { recoverState } from '../../../src/features/auth/recoverView';
import { authMessages } from '../../../src/i18n/authMessages';
import { publicI18n } from '../../../src/i18n/server';
import { pageInstanceInfo, pageMailEnabled } from '../../../src/server/page/instanceSettings';
import { Alert } from '../../../src/ui/Alert';
import { AuthArt } from '../../../src/ui/auth/AuthArt';
import { BackLink } from '../../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../../src/ui/auth/AuthSplit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { RecoverForm } from './RecoverForm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * §17.1.4 (0.3f-3): the way back for somebody who lost their passkey, on an instance whose admin
 * configured SMTP. `?error=<code>` is where Better Auth sends a link that expired or was used.
 * Redesign 3.7 (E4, E6): the split frame and the copy of the mockup; the flow does not change.
 */
export default async function RecoverPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { t, locale } = await publicI18n();
  const instance = await pageInstanceInfo();
  const { error } = await searchParams;
  const state = recoverState({ mailEnabled: await pageMailEnabled(), error });
  return (
    <AuthSplit instance={instance} aside={<AuthArt t={t} />}>
      {state === 'unavailable' ? (
        <>
          <h1 className={kit.title}>{t('web.auth.recoverTitle')}</h1>
          <Alert title={t('web.auth.recoverOffTitle')} body={t('web.auth.recoverOffBody')} />
          <BackLink href="/login" label={t('web.auth.backToSignIn')} />
        </>
      ) : (
        <RecoverForm messages={authMessages(catalogs[locale])} expired={state === 'expiredLink'} />
      )}
    </AuthSplit>
  );
}
