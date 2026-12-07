'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useMemo, useRef } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import type { ProfileMessages } from '../../../../src/i18n/profileMessages';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Icon } from '../../../../src/ui/Icon';
import { initials } from '../../../../src/ui/initials';
import { Crumb } from '../../../../src/ui/profile/Crumb';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';
import { SignOutButton } from '../../../../src/ui/SignOutButton';
import styles from './account.module.css';
import { ChangeEmailForm } from './ChangeEmailForm';
import { NameForm } from './NameForm';
import { VerifyEmailButton } from './VerifyEmailButton';

const ACCOUNT_HREF = '/profile/account';

/** `?edit=` of an editor that opens in place (B9). Any other value shows the page. */
type Editor = 'name' | 'email';
const editorOf = (value: string | null): Editor | null =>
  value === 'name' || value === 'email' ? value : null;

/**
 * Profilo → Account (§17.1.4, redesign 3.6): the card «Profilo» with the who head, the name and the address, each
 * with its editor in place, then the one-row card «Esci da questo browser». The role row went (B9): the who card of
 * the menu shows «Admin».
 */
export function AccountView({ messages }: { messages: ProfileMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <AsyncSection
      skeleton={<div className={profileCss.pageSkeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <Body t={t} />
    </AsyncSection>
  );
}

function Body({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.account.get.queryOptions());
  const asked = editorOf(useSearchParams().get('edit'));
  // The address has an editor only where a change can be proved.
  const editor = asked === 'email' && !data.canChangeEmail ? null : asked;
  const heading = useRef<HTMLHeadingElement>(null);
  const cardHeading = useId();
  const opened = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the editor is the trigger, not a read.
  useEffect(() => {
    if (!opened.current) {
      opened.current = true;
      return;
    }
    heading.current?.focus();
  }, [editor]);

  const pendingLine =
    data.pendingEmail === null
      ? null
      : t('web.account.changePending', { email: data.pendingEmail });

  if (editor === 'name') {
    return (
      <>
        <Crumb href={ACCOUNT_HREF} label={t('profile.title')} />
        <h2 ref={heading} tabIndex={-1} className={profileCss.pageTitle}>
          {t('web.account.nameTitle')}
        </h2>
        <NameForm
          value={data.name}
          maxLength={data.maxNameLength}
          closeHref={ACCOUNT_HREF}
          strings={{
            field: t('web.auth.nameLabel'),
            hint: t('web.account.nameHint'),
            cancel: t('common.cancel'),
            save: t('common.save'),
            busy: t('common.loading'),
            empty: t('web.account.nameEmpty'),
            tooLong: t('web.account.nameTooLong', { max: data.maxNameLength }),
            failed: t('web.auth.genericError'),
          }}
        />
      </>
    );
  }
  if (editor === 'email') {
    return (
      <>
        <Crumb href={ACCOUNT_HREF} label={t('profile.title')} />
        <h2 ref={heading} tabIndex={-1} className={profileCss.pageTitle}>
          {t('web.account.changeEmail')}
        </h2>
        <p className={profileCss.pageLead}>{t('profile.emailChangeNote')}</p>
        <ChangeEmailForm
          strings={{
            label: t('web.account.changeLabel'),
            send: t('web.account.changeSend'),
            working: t('common.loading'),
            pending: pendingLine,
            sent:
              data.pendingEmail === null
                ? null
                : t('web.account.changeSent', { email: data.pendingEmail }),
            cancel: t('web.account.changeCancel'),
            invalid: t('web.account.changeInvalid'),
            same: t('web.account.changeSame'),
            later: t('web.account.changeLater'),
            reauth: t('web.account.changeReauth'),
            reauthButton: t('web.account.changeReauthButton'),
            reauthFailed: t('web.account.changeReauthFailed'),
            failed: t('web.auth.genericError'),
          }}
        />
      </>
    );
  }

  const { emailState } = data;
  const stateLines = [
    emailState === 'synthetic' || emailState === 'verified' ? null : t('web.account.unverified'),
    pendingLine,
    emailState === 'mailOff' ? t('web.account.mailOff') : null,
  ].filter((line) => line !== null);
  return (
    <>
      <SettingsCard title={t('profile.title')} headingId={cardHeading} headingRef={heading}>
        <div className={styles.who}>
          <span className={styles.avatar} aria-hidden="true">
            {initials(data.name)}
          </span>
          <div className={styles.whoText}>
            <span className={styles.whoName}>{data.name}</span>
            {data.email === null ? null : <span className={styles.whoEmail}>{data.email}</span>}
          </div>
        </div>
        <SettingsRow title={t('web.auth.nameLabel')} value={data.name}>
          <Link className={profileCss.action} href={`${ACCOUNT_HREF}?edit=name`}>
            {t('web.account.nameEdit')}
          </Link>
        </SettingsRow>
        <SettingsRow
          title={t('web.auth.emailLabel')}
          hint={
            stateLines.length === 0 ? undefined : (
              <span className={styles.value}>
                {stateLines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </span>
            )
          }
          value={
            <span className={styles.email}>
              <span>{data.email ?? t('admin.noEmail')}</span>
              {emailState === 'verified' ? (
                <span className={styles.verified}>
                  <Icon name="check" size={12} />
                  {t('web.account.verified')}
                </span>
              ) : null}
            </span>
          }
        >
          {data.canChangeEmail ? (
            <Link className={profileCss.action} href={`${ACCOUNT_HREF}?edit=email`}>
              {t('web.account.changeEmail')}
            </Link>
          ) : null}
        </SettingsRow>
        {emailState === 'canVerify' && data.email !== null ? (
          <div className={styles.verify}>
            <VerifyEmailButton
              email={data.email}
              strings={{
                send: t('web.account.verify'),
                working: t('common.loading'),
                sent: t('web.account.verifySent', { email: data.email }),
                failed: t('web.auth.genericError'),
              }}
            />
          </div>
        ) : null}
        {data.canChangeEmail ? (
          <p className={profileCss.cardNote}>{t('profile.emailChangeNote')}</p>
        ) : null}
      </SettingsCard>
      <section className={styles.signOutCard} aria-label={t('profile.signOutBrowser')}>
        <SignOutButton
          variant="row"
          icon="arrowUR"
          className={styles.signOut}
          label={t('profile.signOutBrowser')}
          working={t('common.loading')}
        />
      </section>
    </>
  );
}
