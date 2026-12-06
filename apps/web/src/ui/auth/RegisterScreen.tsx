'use client';

import { registerStepPosition } from '@saldo/core';
import type { Translate } from '@saldo/i18n/translate';
import type { ReactNode } from 'react';
import type { Registration } from '../../features/auth/useRegistration';
import { Button } from '../Button';
import { TextField } from '../TextField';
import { AccountLine, AuthErrorLine, PasskeyWait, StepDots } from './AuthKit';
import kit from './authUi.module.css';

interface Props {
  flow: Registration;
  t: Translate;
  /** «Accedi» after «Hai già un account?»: a link on `/register`, a button that changes mode on `/auth/mobile`. */
  signIn: ReactNode;
  /** `/auth/mobile` once the ceremony left a session: «Riprova» asks for the handoff token again (§9.3). */
  retry?: { label: string; onClick: () => void };
}

function PasskeyControl({ flow, t, retry }: Pick<Props, 'flow' | 't' | 'retry'>) {
  if (retry !== undefined) {
    return (
      <Button icon="key" busy={flow.busy} busyLabel={t('common.loading')} onClick={retry.onClick}>
        {retry.label}
      </Button>
    );
  }
  if (flow.busy) {
    return (
      <PasskeyWait
        title={t('web.auth.passkeyWaitingTitle')}
        body={t('web.auth.passkeyWaitingBody')}
      />
    );
  }
  return (
    <Button icon="key" onClick={() => void flow.createPasskey()}>
      {t('web.auth.passkeyButton')}
    </Button>
  );
}

/**
 * The three screens of «Registrati» (redesign 3.7, E1, B7): the invite code (only where the server asks for one),
 * the name and the email, the passkey. `/register` and `/auth/mobile` draw the same screens. A refusal shows on its
 * step, and `useRegistration` moves the focus to it (E18, B4).
 */
export function RegisterScreen({ flow, t, signIn, retry }: Props) {
  const position = registerStepPosition(flow.steps, flow.step);
  const dots =
    position === null ? null : (
      <StepDots
        position={position}
        label={t('onboarding.step', { current: position.current, total: position.total })}
      />
    );
  const error =
    flow.shown === null ? null : (
      <AuthErrorLine ref={flow.errorRef} message={flow.shown.message} t={t} />
    );
  const switchLine = (
    <p className={kit.switchLine}>
      {t('web.auth.haveAccount')} {signIn}
    </p>
  );

  if (flow.step === 'invite') {
    return (
      <>
        {dots}
        <h1 className={kit.title} ref={flow.headingRef} tabIndex={-1}>
          {t('web.auth.inviteTitle')}
        </h1>
        <p className={kit.lede}>{t('web.auth.inviteBody')}</p>
        <form
          className={kit.form}
          onSubmit={(event) => {
            event.preventDefault();
            void flow.submitInvite();
          }}
        >
          <TextField
            label={t('web.auth.inviteLabel')}
            placeholder={t('web.auth.invitePlaceholder')}
            hint={t('web.auth.inviteHint')}
            value={flow.invite}
            onChange={(event) => flow.setInvite(event.target.value)}
            mono
            invalid={flow.shown?.field === 'invite'}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={32}
          />
          {error}
          <Button type="submit" busy={flow.busy} busyLabel={t('common.loading')}>
            {t('common.continue')}
          </Button>
        </form>
        {switchLine}
      </>
    );
  }

  if (flow.step === 'identity') {
    return (
      <>
        {dots}
        <h1 className={kit.title} ref={flow.headingRef} tabIndex={-1}>
          {t('web.auth.registerTitle')}
        </h1>
        <p className={kit.lede}>{t('web.auth.registerBody')}</p>
        {/* A form, so Enter in either field is «Continua»: the browser's own behaviour. */}
        <form
          className={kit.form}
          onSubmit={(event) => {
            event.preventDefault();
            flow.submitIdentity();
          }}
        >
          <div className={kit.fields}>
            <TextField
              label={t('web.auth.nameLabel')}
              placeholder={t('web.auth.namePlaceholder')}
              value={flow.name}
              onChange={(event) => flow.setName(event.target.value)}
              autoComplete="name"
              maxLength={80}
              invalid={flow.shown?.field === 'name'}
            />
            <TextField
              label={t('web.auth.emailLabel')}
              placeholder={t('web.auth.emailPlaceholder')}
              hint={t('web.auth.emailHint')}
              value={flow.email}
              onChange={(event) => flow.setEmail(event.target.value)}
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              invalid={flow.shown?.field === 'email'}
            />
          </div>
          {error}
          <Button type="submit">{t('common.continue')}</Button>
        </form>
        {switchLine}
      </>
    );
  }

  return (
    <>
      {dots}
      <h1 className={kit.title} ref={flow.headingRef} tabIndex={-1}>
        {t('web.auth.passkeyTitle')}
      </h1>
      <p className={kit.lede}>{t('web.auth.passkeyBody')}</p>
      <AccountLine
        text={t('web.auth.passkeyAccount', { name: flow.name.trim(), email: flow.email.trim() })}
      />
      <PasskeyControl flow={flow} t={t} retry={retry} />
      {error}
      {retry === undefined ? (
        <p className={`${kit.hint} ${kit.centred}`}>{t('web.auth.passkeyPhoneHint')}</p>
      ) : null}
    </>
  );
}
