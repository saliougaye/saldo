'use client';

import { registerStepBefore } from '@saldo/core';
import { makeTranslator } from '@saldo/i18n/translate';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../../src/client/authClient';
import { log } from '../../../src/client/log';
import { type AuthMessage, describeAuthError } from '../../../src/features/auth/authErrors';
import { useRegistration } from '../../../src/features/auth/useRegistration';
import type { AuthMessages } from '../../../src/i18n/authMessages';
import type { InstanceInfo } from '../../../src/server/instance';
import { AuthErrorLine, BackButton, PasskeyWait } from '../../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../../src/ui/auth/AuthSplit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { RegisterScreen } from '../../../src/ui/auth/RegisterScreen';
import { Button } from '../../../src/ui/Button';
import { Icon } from '../../../src/ui/Icon';

interface Props {
  redirectUri: string;
  state: string;
  canRegister: boolean;
  requiresInvite: boolean;
  canRecover: boolean;
  initialMode: 'login' | 'register';
  instance: InstanceInfo;
  messages: AuthMessages;
  /** `AuthArt`, drawn by the server page. It hides at phone width (E6). */
  aside: ReactNode;
}

/**
 * §9.3 steps 4–5. The ceremony runs here because the app has no `navigator.credentials`; on success a
 * one-time token is minted and travels back in the deep link, single use, one minute, stored hashed.
 * The app cannot read this browser's cookie, which is the whole reason the token exists.
 * Redesign 3.7 (E16, B7, B8): the frame and the register flow of `/register`.
 */
export function MobileAuth({
  redirectUri,
  state,
  canRegister,
  requiresInvite,
  canRecover,
  initialMode,
  instance,
  messages,
  aside,
}: Props) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState<AuthMessage | null>(null);
  /** Set once the ceremony has left a session here: from then on the only thing left is the handoff. */
  const [signedIn, setSignedIn] = useState(false);
  const [handedOff, setHandedOff] = useState(false);
  const loginHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const loginErrorRef = useRef<HTMLDivElement | null>(null);

  /**
   * The two lines that explain most failed ceremonies before anything is clicked: WebAuthn needs a
   * secure context, and a browser without a platform authenticator cannot run it at all. Both look
   * like "the button does nothing" from the phone.
   */
  useEffect(() => {
    log('auth', 'the sign-in page is ready', {
      mode: initialMode,
      canRegister,
      requiresInvite,
      redirectScheme: redirectUri.split(':')[0],
      secureContext: window.isSecureContext,
      webauthn: typeof window.PublicKeyCredential !== 'undefined',
      origin: window.location.origin,
    });
  }, [initialMode, canRegister, requiresInvite, redirectUri]);

  useEffect(() => {
    if (loginError !== null) loginErrorRef.current?.focus();
  }, [loginError]);

  /** The ceremony left this browser holding a session; the app gets a one-time token instead. */
  const handOff = async (fail: (code: string) => void) => {
    log('auth', 'the ceremony left a session here, minting the handoff token');
    setSignedIn(true);
    const { data, error } = await authClient.oneTimeToken.generate();
    if (error !== null || data === null) {
      log('auth', 'the server would not mint a handoff token', {
        status: error?.status,
        message: error?.message,
      });
      // The ceremony succeeded: the account exists and this browser is signed in. Sending the person
      // back to «Crea la passkey» would be a dead end, because that button can only answer `email_taken`
      // from here. The only thing missing is the token, so the only thing offered is minting it again.
      fail('handoff_failed');
      return;
    }
    const url = new URL(redirectUri);
    url.searchParams.set('ott', data.token);
    url.searchParams.set('state', state);
    // The scheme only. The whole point of the token is that nothing but the app ever reads it, and a
    // console is somewhere it would be readable.
    log('auth', `handing back to ${url.protocol}//${url.host}${url.pathname}`);
    setHandedOff(true);
    window.location.href = url.toString();
  };

  const flow = useRegistration({
    requiresInvite,
    initialInvite: '',
    onCreated: () => handOff((code) => flow.refuse(code)),
  });

  // A change of mode swaps the whole screen: the focus goes to the new heading.
  const shownMode = useRef(mode);
  useEffect(() => {
    if (shownMode.current === mode) return;
    shownMode.current = mode;
    (mode === 'register' ? flow.headingRef : loginHeadingRef).current?.focus();
  }, [mode, flow.headingRef]);

  const failLogin = (code: string | undefined) => {
    setLoginError(describeAuthError(code));
    setSigningIn(false);
  };

  const signIn = async () => {
    setLoginError(null);
    setSigningIn(true);
    log('auth', 'asking the browser for a passkey');
    const { error } = await authClient.signIn.passkey();
    if (error !== null) {
      const code = 'code' in error ? error.code : undefined;
      log('auth', 'the passkey ceremony failed', { status: error.status, code });
      failLogin(typeof code === 'string' ? code : undefined);
      return;
    }
    await handOff(failLogin);
  };

  const retryLogin = async () => {
    setLoginError(null);
    setSigningIn(true);
    await handOff(failLogin);
  };

  if (handedOff) {
    return (
      <AuthSplit instance={instance} aside={aside}>
        <div className={kit.done}>
          <span className={kit.check}>
            <Icon name="check" size={26} />
          </span>
          <h1 className={kit.title}>{t('web.auth.mobileDoneTitle')}</h1>
          <p className={kit.lede}>{t('web.auth.mobileDoneBody')}</p>
        </div>
      </AuthSplit>
    );
  }

  if (mode === 'login') {
    const control = () => {
      if (signedIn) {
        return (
          <Button
            icon="key"
            busy={signingIn}
            busyLabel={t('common.loading')}
            onClick={() => void retryLogin()}
          >
            {t('common.retry')}
          </Button>
        );
      }
      if (signingIn) {
        return (
          <PasskeyWait
            title={t('web.auth.passkeyWaitingTitle')}
            body={t('web.auth.passkeyWaitingBody')}
          />
        );
      }
      return (
        <Button icon="key" onClick={() => void signIn()}>
          {t('sync.signIn')}
        </Button>
      );
    };
    return (
      <AuthSplit instance={instance} aside={aside}>
        <h1 className={kit.title} ref={loginHeadingRef} tabIndex={-1}>
          {t('web.auth.mobileSignInTitle')}
        </h1>
        <p className={kit.lede}>{t('web.auth.mobileSignInBody')}</p>
        {control()}
        {loginError === null ? null : (
          <AuthErrorLine ref={loginErrorRef} message={loginError} t={t} />
        )}
        {/* Only where the server can mail; the ceremony this page waits for cannot be finished by a link
            opened in another browser, so the way back is a line of text, not a link. */}
        {canRecover ? (
          <p className={`${kit.hint} ${kit.centred}`}>
            {t('web.auth.recoverMobileHint', { host: instance.host })}
          </p>
        ) : null}
        {canRegister ? (
          <>
            <div className={kit.or}>{t('web.auth.or')}</div>
            <p className={kit.links}>
              <span>
                {t('web.auth.noAccount')}{' '}
                <button
                  type="button"
                  className={`${kit.link} ${kit.strong}`}
                  disabled={signingIn}
                  onClick={() => {
                    setLoginError(null);
                    flow.clear();
                    setMode('register');
                  }}
                >
                  {t('web.auth.registerLink')}
                </button>
              </span>
            </p>
          </>
        ) : null}
      </AuthSplit>
    );
  }

  const back =
    registerStepBefore(flow.steps, flow.step) === null ? null : (
      <BackButton label={t('common.back')} onClick={flow.back} />
    );
  return (
    <AuthSplit instance={instance} back={back} aside={aside}>
      <RegisterScreen
        flow={flow}
        t={t}
        signIn={
          <button
            type="button"
            className={`${kit.link} ${kit.strong}`}
            onClick={() => {
              flow.clear();
              setMode('login');
            }}
          >
            {t('web.auth.signInLink')}
          </button>
        }
        retry={
          signedIn
            ? {
                label: t('common.retry'),
                onClick: () => {
                  flow.clear();
                  flow.setBusy(true);
                  void handOff((code) => flow.refuse(code));
                },
              }
            : undefined
        }
      />
    </AuthSplit>
  );
}
