'use client';

import { registerStepBefore } from '@saldo/core';
import { makeTranslator } from '@saldo/i18n/translate';
import { useRouter } from 'next/navigation';
import { type ReactNode, useMemo } from 'react';
import { rememberPasskey } from '../../../src/features/auth/lastPasskey';
import { withReturnPath } from '../../../src/features/auth/returnPath';
import { useRegistration } from '../../../src/features/auth/useRegistration';
import type { AuthMessages } from '../../../src/i18n/authMessages';
import type { InstanceInfo } from '../../../src/server/instance';
import { BackButton } from '../../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../../src/ui/auth/AuthSplit';
import kit from '../../../src/ui/auth/authUi.module.css';
import { RegisterScreen } from '../../../src/ui/auth/RegisterScreen';

interface Props {
  requiresInvite: boolean;
  initialInvite: string;
  /** E5: a return path that `safeReturnPath` accepted on the server, or null for `/home`. */
  next: string | null;
  instance: InstanceInfo;
  messages: AuthMessages;
  /** `AuthArt`, drawn by the server page. */
  aside: ReactNode;
}

/** The island of `/register`: the register flow in the split frame, with «Indietro» from step 2. */
export function RegisterFlow({
  requiresInvite,
  initialInvite,
  next,
  instance,
  messages,
  aside,
}: Props) {
  const router = useRouter();
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const flow = useRegistration({
    requiresInvite,
    initialInvite,
    onCreated: (credentialId) => {
      if (credentialId !== undefined) rememberPasskey(credentialId);
      // `replace`: the register page must not come back on «back». A new account has no settings yet,
      // so the frame sends `/home` (or the return path) on to `/onboarding`.
      router.replace(next ?? '/home');
    },
  });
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
          <a className={`${kit.link} ${kit.strong}`} href={withReturnPath('/login', next)}>
            {t('web.auth.signInLink')}
          </a>
        }
      />
    </AuthSplit>
  );
}
