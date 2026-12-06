'use client';

import { makeTranslator } from '@saldo/i18n/translate';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../../src/client/authClient';
import { log } from '../../../src/client/log';
import { type AuthMessage, describeAuthError } from '../../../src/features/auth/authErrors';
import { rememberPasskey } from '../../../src/features/auth/lastPasskey';
import { withReturnPath } from '../../../src/features/auth/returnPath';
import type { AuthMessages } from '../../../src/i18n/authMessages';
import { Alert } from '../../../src/ui/Alert';
import { AuthErrorLine, PasskeyWait } from '../../../src/ui/auth/AuthKit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { Button } from '../../../src/ui/Button';

interface Props {
  messages: AuthMessages;
  /** §17.4.1: the authorize URL of an MCP client that sent this browser here, or null. */
  resume: string | null;
  /** E5: a return path that `safeReturnPath` accepted on the server, or null for `/home`. */
  next: string | null;
  canRegister: boolean;
  canRecover: boolean;
}

/**
 * `/login` (redesign 3.7, E3, B5): no email field and no autofill. The button opens the browser's passkey prompt;
 * the credentials are discoverable, so the page asks for no identifier. While the prompt is open the button
 * becomes a box. A closed prompt or a refusal is one line under it, and the focus goes there (E18).
 */
export function LoginForm({ messages, resume, next, canRegister, canRecover }: Props) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const router = useRouter();
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<AuthMessage | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (error !== null) errorRef.current?.focus();
  }, [error]);

  const signIn = async () => {
    setError(null);
    setWaiting(true);
    const result = await authClient.signIn.passkey({ returnWebAuthnResponse: true });
    if (result.error !== null || result.data === null) {
      const failure = result.error;
      const code = failure === null ? undefined : 'code' in failure ? failure.code : undefined;
      log('auth', 'the passkey ceremony failed', { status: failure?.status, code });
      setError(describeAuthError(typeof code === 'string' ? code : undefined));
      setWaiting(false);
      return;
    }
    const credentialId = 'webauthn' in result ? result.webauthn?.response.id : undefined;
    if (credentialId !== undefined) rememberPasskey(credentialId);
    // §17.4.1: an MCP authorization in progress. A full navigation, because the next stop is an API
    // route that redirects (to the consent page, or straight back to the client).
    if (resume !== null) {
      window.location.assign(resume);
      return;
    }
    // `replace`: the sign-in page must not come back on a hardware back from inside the app.
    router.replace(next ?? '/home');
  };

  return (
    <>
      <h1 className={kit.title}>{t('web.auth.signInTitle')}</h1>
      <p className={kit.lede}>{t('web.auth.signInBody')}</p>
      {waiting ? (
        <PasskeyWait
          title={t('web.auth.passkeyWaitingTitle')}
          body={t('web.auth.passkeyWaitingBody')}
        />
      ) : (
        <Button icon="key" onClick={() => void signIn()}>
          {t('sync.signIn')}
        </Button>
      )}
      {error === null ? null : <AuthErrorLine ref={errorRef} message={error} t={t} />}
      <p className={`${kit.hint} ${kit.centred}`}>{t('web.auth.crossDeviceHint')}</p>
      <div className={kit.or}>{t('web.auth.or')}</div>
      <div className={kit.links}>
        {canRecover ? (
          <a className={kit.link} href="/recover">
            {t('web.auth.recoverLink')}
          </a>
        ) : null}
        {canRecover && canRegister ? <span aria-hidden="true">·</span> : null}
        {canRegister ? (
          <span>
            {t('web.auth.noAccount')}{' '}
            <a className={`${kit.link} ${kit.strong}`} href={withReturnPath('/register', next)}>
              {t('web.auth.registerLink')}
            </a>
          </span>
        ) : null}
      </div>
      {/* B9: the mockup draws an open server. A closed one says so where the register link would be. */}
      {canRegister ? null : (
        <Alert quiet title={t('web.auth.closedTitle')} body={t('web.auth.closedBody')} />
      )}
    </>
  );
}
