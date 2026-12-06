'use client';

import { makeTranslator } from '@saldo/i18n/translate';
import { useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../../src/client/authClient';
import { log } from '../../../src/client/log';
import {
  RECOVERED_PATH,
  RECOVERY_ERROR_PATH,
  type RecoverAnswer,
  recoverAnswer,
} from '../../../src/features/auth/recoverView';
import type { AuthMessages } from '../../../src/i18n/authMessages';
import { Alert } from '../../../src/ui/Alert';
import { BackLink, InlineError } from '../../../src/ui/auth/AuthKit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { Button } from '../../../src/ui/Button';
import { TextField } from '../../../src/ui/TextField';

/**
 * Asks Better Auth for a magic link. The answer is the **same** whatever the address is and whatever the
 * endpoint said (`recoverAnswer`): the page must not tell which addresses have an account, nor which are
 * verified. Only a rate limit differs. The sent state names the typed address (E4, B10): that tells the person
 * nothing they did not type. The mailed link opens `/recover/confirm`; a dead link comes back to `/recover?error=…`.
 */
export function RecoverForm({ messages, expired }: { messages: AuthMessages; expired: boolean }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<RecoverAnswer | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (answer === 'sent') headingRef.current?.focus();
    if (answer === 'rateLimited') errorRef.current?.focus();
  }, [answer]);

  const submit = async () => {
    const address = email.trim();
    if (address === '') return;
    setAnswer(null);
    setBusy(true);
    const result = await authClient.signIn
      .magicLink({
        email: address,
        callbackURL: RECOVERED_PATH,
        errorCallbackURL: RECOVERY_ERROR_PATH,
      })
      .catch((): { error: { status?: number } } => ({ error: {} }));
    // Only the status reaches the log: never the address, never the body.
    if (result.error !== null)
      log('auth', 'the recovery request was not accepted', { status: result.error.status });
    setSentTo(address);
    setAnswer(recoverAnswer(result.error));
    setBusy(false);
  };

  if (answer === 'sent') {
    return (
      <>
        <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
          {t('web.auth.recoverSentTitle')}
        </h1>
        <p className={kit.lede}>{t('web.auth.recoverSentBody', { email: sentTo })}</p>
        <BackLink href="/login" label={t('web.auth.backToSignIn')} />
      </>
    );
  }

  return (
    <>
      <h1 className={kit.title}>{t('web.auth.recoverTitle')}</h1>
      {expired ? (
        <Alert title={t('web.auth.recoverExpiredTitle')} body={t('web.auth.recoverExpiredBody')} />
      ) : (
        <p className={kit.lede}>{t('web.auth.recoverBody')}</p>
      )}
      <form
        className={kit.form}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label={t('web.auth.emailLabel')}
          placeholder={t('web.auth.emailPlaceholder')}
          type="email"
          name="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {answer === 'rateLimited' ? (
          <InlineError ref={errorRef} body={t('web.auth.recoverRateLimited')} />
        ) : null}
        <Button type="submit" busy={busy} busyLabel={t('common.loading')}>
          {t('web.auth.recoverSubmit')}
        </Button>
      </form>
      <BackLink href="/login" label={t('web.auth.backToSignIn')} />
    </>
  );
}
