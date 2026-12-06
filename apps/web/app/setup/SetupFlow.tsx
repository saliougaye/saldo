'use client';

import { makeTranslator } from '@saldo/i18n/translate';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../src/client/authClient';
import { log } from '../../src/client/log';
import { useTRPC } from '../../src/client/trpc';
import {
  CANCELLED_MESSAGE,
  describeAuthError,
  fieldForErrorCode,
} from '../../src/features/auth/authErrors';
import { rememberPasskey } from '../../src/features/auth/lastPasskey';
import { registrationContextJson } from '../../src/features/auth/registrationBody';
import { reasonOf } from '../../src/features/transactions/useTransactionForm';
import type { AuthMessages } from '../../src/i18n/authMessages';
import type { RegistrationMode } from '../../src/server/env';
import type { InstanceInfo } from '../../src/server/instance';
import type { SetupMailStatus } from '../../src/server/setup/state';
import type { SetupMode } from '../../src/server/setup/write';
import { AuthArt } from '../../src/ui/auth/AuthArt';
import { BackButton, InlineError, StepDots } from '../../src/ui/auth/AuthKit';
import { AuthSplit } from '../../src/ui/auth/AuthSplit';
import kit from '../../src/ui/auth/authUi.module.css';
import { Button } from '../../src/ui/Button';
import { Icon } from '../../src/ui/Icon';
import { type ListOption, OptionList } from '../../src/ui/OptionList';
import { TextField } from '../../src/ui/TextField';
import styles from './setup.module.css';

/** Benvenuto, Il tuo server, Il tuo account, Pronto. The dots count only the middle two. */
type Step = 0 | 1 | 2 | 3;

const DOTTED_STEPS = 2;
/** `instanceNameRowSchema`'s limit, checked here so the person is told before the round trip. */
const MAX_NAME_LENGTH = 60;
const COPIED_MS = 2000;

interface Props {
  instance: InstanceInfo;
  messages: AuthMessages;
  initialName: string;
  nameLocked: boolean;
  initialMode: RegistrationMode;
  modeLocked: boolean;
  modeChoices: readonly ListOption<RegistrationMode>[];
  /** «Impostati da REGISTRATION, INSTANCE_NAME», or null when nothing is locked. */
  lockedNote: string | null;
  mail: SetupMailStatus;
  /** The `setup.*` key of the email row, from `emailStatusKey` (a server module). */
  emailStatusKey: string;
  smtpSettingsHref: string;
  /** `FIRST_INVITE_TTL_DAYS`, from a server module (C13). */
  firstInviteTtlDays: number;
}

/** An error, the step it belongs to, and the field it is about. */
interface Refusal {
  step: Step;
  field: 'name' | 'email' | 'displayName' | null;
  title?: string;
  body: string;
}

interface Minted {
  code: string;
  link: string;
  expiresOn: string;
}

/**
 * 0.3h, redesign 3.7c (E14): the first-run wizard in the split frame, with the art column. Its four steps and its
 * strings stay. Step 2 only checks the name. The passkey ceremony of step 3 signs this browser in as the admin;
 * then the wizard saves the server step through `setup.saveServer` (admin only, review 3.7 finding 4), and step 4
 * mints the first invite through `admin.invites.mint`.
 */
export function SetupFlow({
  instance,
  messages,
  initialName,
  nameLocked,
  initialMode,
  modeLocked,
  modeChoices,
  lockedNote,
  mail,
  emailStatusKey,
  smtpSettingsHref,
  firstInviteTtlDays,
}: Props) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const router = useRouter();
  const trpc = useTRPC();
  const saveServer = useMutation(trpc.setup.saveServer.mutationOptions());
  const mintInvite = useMutation(trpc.admin.invites.mint.mutationOptions());
  const [step, setStep] = useState<Step>(0);
  const [name, setName] = useState(initialName);
  const [mode, setMode] = useState<RegistrationMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  /** The ceremony worked: a second press of «Crea account» only saves the server step again. */
  const [accountMade, setAccountMade] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [inviteLabel, setInviteLabel] = useState('');
  const [minted, setMinted] = useState<Minted | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pending = saveServer.isPending || mintInvite.isPending;

  useEffect(() => () => clearTimeout(timer.current), []);

  // The instance name the person is typing, or the resolved one when it is locked or empty.
  const shownInstanceName = nameLocked || name.trim() === '' ? instance.name : name.trim();
  const modeLabel = modeChoices.find((choice) => choice.value === mode)?.label ?? mode;

  // A new step swaps the heading and its fields: the focus goes to the new heading, not to the document.
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const moved = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the step is the trigger, not a read.
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  const shown = refusal !== null && refusal.step === step ? refusal : null;
  // An error takes the focus when it shows (E18).
  useEffect(() => {
    if (shown !== null) errorRef.current?.focus();
  }, [shown]);

  const go = (next: Step) => {
    setRefusal(null);
    setStep(next);
  };

  /** Step 2 → 3: a check only. The admin saves the step after the ceremony (review 3.7, finding 4). */
  const submitServer = () => {
    if (!nameLocked && name.trim().length > MAX_NAME_LENGTH) {
      setRefusal({
        step: 1,
        field: 'name',
        title: t('setup.errors.invalid'),
        body: t('setup.nameTooLong'),
      });
      return;
    }
    go(2);
  };

  /** After the ceremony: save the server step as the admin, then show «Pronto». A locked value is skipped. */
  const saveServerStep = () => {
    // C12: the server skips a mode that the environment locks; `invite` only passes its input check.
    const sent: SetupMode = modeLocked || mode === 'first-user' ? 'invite' : mode;
    saveServer.mutate(
      { name: name.trim(), mode: sent },
      {
        onSuccess: () => go(3),
        onError: (caught) =>
          setRefusal({
            step: 2,
            field: null,
            body: t(
              reasonOf(caught) === 'invalid' ? 'setup.errors.invalid' : 'setup.errors.unexpected',
            ),
          }),
      },
    );
  };

  const refuseCeremony = (code: string | undefined) => {
    const message = describeAuthError(code);
    const field = fieldForErrorCode(code);
    const closed = message.titleKey === CANCELLED_MESSAGE.titleKey;
    setRefusal({
      step: 2,
      field: field === 'name' ? 'displayName' : field === 'email' ? 'email' : null,
      // A closed prompt is one sentence (3.7b B4), in the words of this wizard (C15).
      title: closed ? undefined : t(message.titleKey),
      body: closed ? t('setup.cancelledBody') : t(message.bodyKey),
    });
  };

  /** Step 3: the ceremony — the same call as `/register`, with no invite: the first account needs none. */
  const createAccount = async () => {
    setRefusal(null);
    if (accountMade) {
      // The account exists and this browser is its admin: only the save of the server step failed.
      saveServerStep();
      return;
    }
    if (displayName.trim().length === 0) {
      refuseCeremony('display_name_required');
      return;
    }
    if (!email.includes('@')) {
      refuseCeremony('email_required');
      return;
    }
    setBusy(true);
    const result = await authClient.passkey.addPasskey({
      context: registrationContextJson({
        name: displayName.trim(),
        email: email.trim(),
        invite: null,
      }),
      createSession: true,
      returnWebAuthnResponse: true,
    });
    setBusy(false);
    if (result.error !== null || result.data === null) {
      const failure = result.error;
      const code = failure === null ? undefined : 'code' in failure ? failure.code : undefined;
      log('auth', 'the server refused the first registration', { status: failure?.status, code });
      refuseCeremony(typeof code === 'string' ? code : undefined);
      return;
    }
    const credentialId = 'webauthn' in result ? result.webauthn?.response.id : undefined;
    if (credentialId !== undefined) rememberPasskey(credentialId);
    setAccountMade(true);
    saveServerStep();
  };

  /** Step 4 (decision 6, C13): the admin's first invite; the server formats its expiry. */
  const mint = () => {
    if (pending) return;
    mintInvite.mutate(
      { label: inviteLabel.trim(), ttlDays: firstInviteTtlDays },
      {
        onSuccess: (result) => {
          setRefusal(null);
          setMinted(result);
        },
        onError: (caught) =>
          setRefusal({
            step: 3,
            field: null,
            body: t(
              reasonOf(caught) === 'invalid' ? 'setup.errors.invalid' : 'setup.errors.unexpected',
            ),
          }),
      },
    );
  };

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };

  const errorLine =
    shown === null ? null : <InlineError ref={errorRef} title={shown.title} body={shown.body} />;
  const back =
    step === 1 || step === 2 ? (
      <BackButton
        label={t('common.back')}
        // Not while the server step is saving: its reply would move a person who went back.
        onClick={() => {
          if (!pending && !busy) go(step === 1 ? 0 : 1);
        }}
      />
    ) : undefined;

  return (
    <AuthSplit instance={instance} back={back} aside={<AuthArt t={t} />}>
      {step === 1 || step === 2 ? (
        <StepDots
          position={{ current: step, total: DOTTED_STEPS }}
          label={t('onboarding.step', { current: step, total: DOTTED_STEPS })}
        />
      ) : null}

      {step === 0 ? (
        <>
          <span className={styles.mark}>
            <Icon name="server" size={32} />
          </span>
          <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
            {t('setup.welcomeTitle')}
          </h1>
          <p className={kit.lede}>{t('setup.welcomeBody', { host: instance.host })}</p>
          <dl className={styles.summary}>
            <div className={styles.summaryRow}>
              <dt>{t('setup.version')}</dt>
              <dd>{instance.version}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>{t('setup.database')}</dt>
              <dd>
                <span className={styles.dot} aria-hidden="true" />
                {t('setup.databaseOk')}
              </dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>{t('setup.accounts')}</dt>
              <dd>{t('setup.accountsNone')}</dd>
            </div>
          </dl>
          <Button onClick={() => go(1)}>{t('common.start')}</Button>
          <p className={`${kit.hint} ${kit.centred}`}>{t('setup.welcomeHint')}</p>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
            {t('setup.serverTitle')}
          </h1>
          <p className={kit.lede}>{t('setup.serverBody')}</p>
          <form
            className={kit.form}
            onSubmit={(event) => {
              event.preventDefault();
              submitServer();
            }}
          >
            <div className={kit.fields}>
              <TextField
                label={t('setup.nameLabel')}
                placeholder={t('setup.namePlaceholder')}
                value={nameLocked ? instance.name : name}
                onChange={(event) => setName(event.target.value)}
                disabled={nameLocked}
                maxLength={MAX_NAME_LENGTH}
                autoComplete="organization"
                invalid={shown?.field === 'name'}
              />
              {/* `OptionList` names the group for assistive tech only; this is the visible label. */}
              <div className={styles.group}>
                <span className={styles.groupLabel}>{t('setup.registrationLabel')}</span>
                <OptionList
                  label={t('setup.registrationLabel')}
                  groups={[{ options: modeChoices }]}
                  selected={mode}
                  onSelect={setMode}
                  disabled={modeLocked}
                />
              </div>
              {lockedNote === null ? null : (
                <p className={styles.lockNote}>
                  <Icon name="shield" size={13} />
                  <span>{lockedNote}</span>
                </p>
              )}
            </div>
            {errorLine}
            <Button type="submit">{t('common.continue')}</Button>
          </form>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <span className={styles.mark}>
            <Icon name="key" size={32} />
          </span>
          <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
            {t('setup.accountTitle')}
          </h1>
          <p className={kit.lede}>{t('setup.accountBody', { instance: shownInstanceName })}</p>
          <form
            className={kit.form}
            onSubmit={(event) => {
              event.preventDefault();
              void createAccount();
            }}
          >
            <div className={kit.fields}>
              <TextField
                label={t('setup.yourNameLabel')}
                placeholder={t('setup.yourNamePlaceholder')}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="given-name"
                maxLength={80}
                invalid={shown?.field === 'displayName'}
              />
              <TextField
                label={t('web.auth.emailLabel')}
                placeholder={t('web.auth.emailPlaceholder')}
                hint={t('web.auth.emailHint')}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                invalid={shown?.field === 'email'}
              />
            </div>
            {errorLine}
            <Button
              type="submit"
              icon="key"
              busy={busy || saveServer.isPending}
              busyLabel={t('setup.waiting')}
            >
              {t('setup.createButton')}
            </Button>
          </form>
          <p className={`${kit.hint} ${kit.centred}`}>{t('setup.passkeyHint')}</p>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <div className={kit.done}>
            <span className={kit.check}>
              <Icon name="check" size={26} />
            </span>
            <h1 className={kit.title} ref={headingRef} tabIndex={-1}>
              {t('setup.doneTitle')}
            </h1>
            <p className={kit.lede}>
              {t('setup.doneBody', { name: displayName.trim(), instance: shownInstanceName })}
            </p>
          </div>
          <dl className={styles.summary}>
            <div className={styles.summaryRow}>
              <dt>{t('setup.summaryInstance')}</dt>
              <dd>{shownInstanceName}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>{t('setup.summaryRegistration')}</dt>
              <dd>{modeLabel}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>{t('setup.summaryEmail')}</dt>
              <dd>
                {mail === 'none' ? (
                  <>
                    {t(emailStatusKey)} · <a href={smtpSettingsHref}>{t('setup.emailConfigure')}</a>
                  </>
                ) : (
                  <>
                    <span className={styles.dot} aria-hidden="true" />
                    {t(emailStatusKey)}
                  </>
                )}
              </dd>
            </div>
          </dl>
          {mode === 'invite' && minted === null ? (
            <form
              className={styles.invite}
              onSubmit={(event) => {
                event.preventDefault();
                mint();
              }}
            >
              <h2 className={styles.inviteTitle}>
                {t('setup.inviteTitle')} <small>· {t('setup.optional')}</small>
              </h2>
              <TextField
                label={t('setup.inviteFor')}
                placeholder={t('setup.inviteForPlaceholder')}
                value={inviteLabel}
                onChange={(event) => setInviteLabel(event.target.value)}
                maxLength={80}
                autoComplete="off"
              />
              {errorLine}
              <Button
                type="submit"
                variant="secondary"
                busy={mintInvite.isPending}
                busyLabel={t('common.loading')}
              >
                {t('setup.inviteCreate')}
              </Button>
            </form>
          ) : null}
          {mode === 'invite' && minted !== null ? (
            <div className={styles.invite}>
              <h2 className={styles.inviteTitle}>{t('setup.inviteCreated')}</h2>
              <p className={styles.code}>{minted.code}</p>
              <div className={styles.group}>
                <span className={styles.groupLabel}>{t('setup.inviteLink')}</span>
                <div className={styles.linkBox}>{minted.link}</div>
              </div>
              <Button variant="secondary" onClick={() => void copyLink(minted.link)}>
                {copied ? t('setup.copied') : t('setup.copyLink')}
              </Button>
              <p className={kit.hint}>{t('setup.inviteOnce', { date: minted.expiresOn })}</p>
            </div>
          ) : null}
          <Button
            onClick={() => {
              router.replace('/home');
              router.refresh();
            }}
          >
            {t('setup.go')}
          </Button>
        </>
      ) : null}
    </AuthSplit>
  );
}
