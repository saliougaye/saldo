'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { type FormEvent, useMemo, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { reasonOf, settingsErrorText } from '../../../../src/features/admin/adminErrors';
import { SETTINGS_PATH, settingsCodec } from '../../../../src/features/admin/adminUrl';
import {
  DEFAULT_SMTP_PORT,
  MAX_INSTANCE_NAME_LENGTH,
} from '../../../../src/features/admin/settingsView';
import { useUrlState } from '../../../../src/features/admin/useUrlState';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { ChoiceTiles } from '../../../../src/ui/form/ChoiceTiles';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { Icon } from '../../../../src/ui/Icon';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard, SettingsCardBody } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from '../admin.module.css';
import { InPlaceCrumb } from '../InPlaceCrumb';

/** Admin → Impostazioni, redesign 3.6d (mockup `aSet`): «Nome del server», «Registrazioni», «Email (SMTP)». */
export function SettingsView({ messages }: { messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <AsyncSection
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <SettingsCards t={t} />
    </AsyncSection>
  );
}

function SettingsCards({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.admin.settings.get.queryOptions());
  const [state, select] = useUrlState(settingsCodec);
  // Each card starts again from what the server stored after a save: the key changes with it.
  if (state.kind === 'smtp') {
    return (
      <div className={styles.stack}>
        <InPlaceCrumb
          href={SETTINGS_PATH}
          label={t('admin.nav.settings')}
          onBack={() => select({ kind: 'all' })}
        />
        <SmtpCard key={JSON.stringify(data.smtp.value)} t={t} smtp={data.smtp} />
      </div>
    );
  }
  return (
    <div className={styles.stack}>
      <NameCard key={data.name.value} t={t} name={data.name} />
      <RegistrationCard key={data.registration.value} t={t} registration={data.registration} />
      <SmtpCard key={JSON.stringify(data.smtp.value)} t={t} smtp={data.smtp} />
    </div>
  );
}

function LockNote({ t, text }: { t: Translate; text: string | null }) {
  return text === null ? null : (
    <Alert quiet title={t('admin.settings.locked.title')} body={text} />
  );
}

function NameCard({ t, name }: { t: Translate; name: { value: string; locked: string | null } }) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const save = useMutation(trpc.admin.settings.saveName.mutationOptions());
  const [value, setValue] = useState(name.value);
  const [error, setError] = useState<string | null>(null);
  const locked = name.locked !== null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (locked || save.isPending) return;
    setError(null);
    try {
      await save.mutateAsync({ name: value });
    } catch (failure) {
      setError(settingsErrorText(t, failure));
      return;
    }
    toast.show({ message: t('admin.settings.saved') });
    // The menu group shows the name: `admin()` refreshes `profile.menu` too.
    await invalidate.admin();
  };

  return (
    <SettingsCard
      title={t('admin.settings.name.title')}
      lead={t('admin.settings.name.hint')}
      headingId="admin-settings-name"
    >
      <SettingsCardBody>
        <LockNote t={t} text={name.locked} />
        <form className={styles.inlineForm} onSubmit={(event) => void submit(event)} noValidate>
          <Field label={t('admin.settings.name.field')}>
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={value}
                maxLength={MAX_INSTANCE_NAME_LENGTH}
                autoComplete="off"
                disabled={locked}
                onChange={(event) => {
                  setValue(event.target.value);
                  setError(null);
                }}
              />
            )}
          </Field>
          {locked ? null : (
            // A ghost «Salva» beside the field (mockup `.btn-ghost`).
            <button
              type="submit"
              className={`${profileCss.action} ${styles.inlineSave}`}
              disabled={save.isPending}
              aria-busy={save.isPending}
            >
              {save.isPending ? t('common.loading') : t('common.save')}
            </button>
          )}
        </form>
        {error === null ? null : <Alert body={error} />}
      </SettingsCardBody>
    </SettingsCard>
  );
}

type Mode = 'open' | 'first-user' | 'invite' | 'closed';

function RegistrationCard({
  t,
  registration,
}: {
  t: Translate;
  registration: {
    value: Mode;
    locked: string | null;
    choices: { value: Mode; label: string; note: string }[];
  };
}) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const save = useMutation(trpc.admin.settings.saveRegistration.mutationOptions());
  const [selected, setSelected] = useState<Mode>(registration.value);
  const [error, setError] = useState<string | null>(null);
  const current = registration.choices.find((choice) => choice.value === registration.value);

  // D12: a tap saves. The tile shows the choice at once and goes back if the server refuses it.
  const choose = async (mode: Mode) => {
    if (mode === selected || save.isPending) return;
    const before = selected;
    setSelected(mode);
    setError(null);
    try {
      await save.mutateAsync({ mode });
    } catch (failure) {
      setSelected(before);
      setError(settingsErrorText(t, failure));
      return;
    }
    toast.show({ message: t('admin.settings.saved') });
    await invalidate.admin();
  };

  return (
    <SettingsCard
      title={t('admin.settings.registration.title')}
      lead={t('admin.settings.registration.subtitle')}
      headingId="admin-settings-registration"
    >
      <SettingsCardBody>
        {registration.locked !== null ? (
          // M8: the environment decides; the page shows the value, with no tiles to tap.
          <>
            <LockNote t={t} text={registration.locked} />
            <SettingsRow title={current?.label ?? registration.value} hint={current?.note} />
          </>
        ) : (
          <ChoiceTiles
            label={t('admin.settings.registration.title')}
            tiles={registration.choices.map((choice) => ({
              value: choice.value,
              title: choice.label,
              note: choice.note,
            }))}
            selected={selected}
            onSelect={(mode) => void choose(mode)}
            columns={4}
          />
        )}
        {error === null ? null : <Alert body={error} />}
      </SettingsCardBody>
    </SettingsCard>
  );
}

interface SmtpValue {
  host: string;
  port: number;
  user: string | null;
  from: string;
  passwordSet: boolean;
  passwordReadable: boolean;
}

/**
 * «Email (SMTP)». The stored password never reaches this card: it learns only whether there is one (`passwordSet`)
 * and whether the current key still opens it. «Sostituisci» shows an empty field; left empty, the password is kept,
 * which the server allows only while the host and the user do not change.
 */
function SmtpCard({
  t,
  smtp,
}: {
  t: Translate;
  smtp: { value: SmtpValue | null; locked: string | null; hasRow: boolean };
}) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const save = useMutation(trpc.admin.settings.saveSmtp.mutationOptions());
  const remove = useMutation(trpc.admin.settings.removeSmtp.mutationOptions());
  const test = useMutation(trpc.admin.settings.sendTest.mutationOptions());
  const initial = {
    host: smtp.value?.host ?? '',
    port: String(smtp.value?.port ?? DEFAULT_SMTP_PORT),
    user: smtp.value?.user ?? '',
    from: smtp.value?.from ?? '',
  };
  const [host, setHost] = useState(initial.host);
  const [port, setPort] = useState(initial.port);
  const [user, setUser] = useState(initial.user);
  const [from, setFrom] = useState(initial.from);
  const [secret, setSecret] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const locked = smtp.locked !== null;
  const password =
    smtp.value === null || !smtp.value.passwordSet
      ? 'none'
      : smtp.value.passwordReadable
        ? 'set'
        : 'unreadable';
  const showField = !locked && (password !== 'set' || replacing);
  const dirty =
    host !== initial.host ||
    port !== initial.port ||
    user !== initial.user ||
    from !== initial.from ||
    secret !== '';
  const canTest = smtp.value !== null && !dirty;

  const edit = (set: (value: string) => void) => (event: { target: { value: string } }) => {
    set(event.target.value);
    setProblem(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (locked || save.isPending) return;
    setProblem(null);
    // Typed: replace. Empty: keep, except with no user, when the password goes too (the server refuses one
    // without the other).
    const passwordInput = secret !== '' ? secret : user.trim() === '' ? null : undefined;
    try {
      await save.mutateAsync({
        host,
        port,
        user,
        from,
        ...(passwordInput === undefined ? {} : { password: passwordInput }),
      });
    } catch (failure) {
      setProblem(settingsErrorText(t, failure));
      // A new host or user needs the password again: show the field.
      if (reasonOf(failure) === 'passwordRequired') setReplacing(true);
      return;
    }
    toast.show({ message: t('admin.settings.saved') });
    // The card starts again from the stored values (its key changes), with the field empty.
    await invalidate.admin();
  };

  const sendTest = async () => {
    if (!canTest || test.isPending) return;
    setProblem(null);
    let result: Awaited<ReturnType<typeof test.mutateAsync>>;
    try {
      result = await test.mutateAsync();
    } catch (failure) {
      setProblem(settingsErrorText(t, failure));
      return;
    }
    if (result.ok) {
      toast.show({ message: t('admin.settings.test.sent', { email: result.to }) });
      return;
    }
    // M15: what went wrong stays in the card. The transport's detail reaches an admin only (D17).
    setProblem(
      result.error === 'failed'
        ? result.detail === ''
          ? t('admin.settings.test.failedNoDetail')
          : t('admin.settings.test.failed', { detail: result.detail })
        : result.error === 'syntheticEmail'
          ? t('admin.settings.test.syntheticEmail')
          : t('admin.settings.test.notConfigured'),
    );
  };

  const confirmRemove = async () => {
    setRemoveError(null);
    try {
      await remove.mutateAsync();
    } catch (failure) {
      setRemoveError(settingsErrorText(t, failure));
      return;
    }
    setRemoving(false);
    toast.show({ message: t('admin.settings.smtp.removedToast') });
    await invalidate.admin();
  };

  return (
    <SettingsCard
      title={t('admin.settings.smtp.title')}
      lead={t('admin.settings.smtp.note')}
      headingId="admin-settings-smtp"
      action={
        <span className={styles.meta}>
          {t(
            smtp.value === null
              ? 'admin.settings.smtp.notConfigured'
              : 'admin.settings.smtp.configured',
          )}
        </span>
      }
    >
      <SettingsCardBody>
        <LockNote t={t} text={smtp.locked} />
        <form className={styles.stack} onSubmit={(event) => void submit(event)} noValidate>
          <div className={styles.grid}>
            <Field label={t('admin.settings.smtp.host')}>
              {(fieldId) => (
                <TextInput
                  id={fieldId}
                  value={host}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  disabled={locked}
                  onChange={edit(setHost)}
                />
              )}
            </Field>
            <Field label={t('admin.settings.smtp.port')}>
              {(fieldId) => (
                <TextInput
                  id={fieldId}
                  value={port}
                  inputMode="numeric"
                  autoComplete="off"
                  disabled={locked}
                  onChange={edit(setPort)}
                />
              )}
            </Field>
            <Field label={t('admin.settings.smtp.user')}>
              {(fieldId) => (
                <TextInput
                  id={fieldId}
                  value={user}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  disabled={locked}
                  onChange={edit(setUser)}
                />
              )}
            </Field>
            {showField || (locked && password === 'none') ? (
              <Field label={t('admin.settings.smtp.password')}>
                {(fieldId) => (
                  <TextInput
                    id={fieldId}
                    type="password"
                    value={secret}
                    autoComplete="new-password"
                    autoCapitalize="off"
                    spellCheck={false}
                    disabled={locked}
                    placeholder="••••••••"
                    onChange={edit(setSecret)}
                  />
                )}
              </Field>
            ) : (
              <div>
                <span className={styles.meta}>{t('admin.settings.smtp.password')}</span>
                <div className={styles.passwordSet}>
                  <Icon name="check" size={14} />
                  {t('admin.settings.smtp.passwordSet')}
                  {locked ? null : (
                    <Button variant="link" onClick={() => setReplacing(true)}>
                      {t('admin.settings.smtp.replace')}
                    </Button>
                  )}
                </div>
              </div>
            )}
            <div className={styles.full}>
              <Field label={t('admin.settings.smtp.from')}>
                {(fieldId) => (
                  <TextInput
                    id={fieldId}
                    value={from}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    disabled={locked}
                    onChange={edit(setFrom)}
                  />
                )}
              </Field>
            </div>
          </div>
          {locked ? null : (
            <p className={styles.note}>
              {password === 'unreadable'
                ? t('admin.settings.smtp.passwordUnreadable')
                : t('admin.settings.smtp.passwordHint')}
            </p>
          )}
          {problem === null ? null : <Alert body={problem} />}
          <div className={styles.foot}>
            {smtp.hasRow && !locked ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setRemoveError(null);
                  setRemoving(true);
                }}
              >
                {t('admin.settings.smtp.remove')}
              </Button>
            ) : null}
            <span className={styles.footSpacer} />
            <Button
              variant="secondary"
              disabled={!canTest}
              busy={test.isPending}
              busyLabel={t('common.loading')}
              onClick={() => void sendTest()}
            >
              {canTest ? t('admin.settings.smtp.test') : t('admin.settings.smtp.testSaveFirst')}
            </Button>
            {locked ? null : (
              <Button type="submit" busy={save.isPending} busyLabel={t('common.loading')}>
                {t('common.save')}
              </Button>
            )}
          </div>
        </form>
      </SettingsCardBody>
      <ConfirmDialog
        open={removing}
        title={t('admin.settings.smtp.removeTitle')}
        body={t('admin.settings.smtp.removeBody')}
        error={removeError ?? undefined}
        confirmLabel={t('admin.settings.smtp.removeConfirm')}
        cancelLabel={t('common.cancel')}
        busy={remove.isPending}
        busyLabel={t('common.loading')}
        onConfirm={() => void confirmRemove()}
        onOpenChange={(next) => {
          if (next || remove.isPending) return;
          setRemoving(false);
        }}
      />
    </SettingsCard>
  );
}
