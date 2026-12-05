'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { authClient } from '../../../../src/client/authClient';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { lastPasskeyId, rememberPasskey } from '../../../../src/features/auth/lastPasskey';
import { canDeletePasskey, passkeyRows } from '../../../../src/features/passkeys/list';
import { passkeyProvider } from '../../../../src/features/passkeys/provider';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { ProfileMessages } from '../../../../src/i18n/profileMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { Icon } from '../../../../src/ui/Icon';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { TextField } from '../../../../src/ui/TextField';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from './passkeys.module.css';

/** The longest label Saldo keeps (the server cuts there too). */
const MAX_NAME_LENGTH = 60;

/**
 * Profilo → Passkey (§17.1.4, §17.1.7, redesign 3.6, B10): one card with the passkeys. Each row renames in place
 * and deletes after a question; the last one cannot go. «Aggiungi passkey» runs the WebAuthn ceremony here.
 */
export function PasskeysView({
  messages,
  recoveredEmail,
}: {
  messages: ProfileMessages;
  /** The address of an account that came in with a recovery link (`?recovered`), or null. */
  recoveredEmail: string | null;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <>
      <h1 className={profileCss.pageTitle}>{t('web.passkeys.title')}</h1>
      <p className={profileCss.pageLead}>{t('web.passkeys.body')}</p>
      {recoveredEmail === null ? null : (
        <Alert
          title={t('web.passkeys.recoveredTitle', { email: recoveredEmail })}
          body={t('web.passkeys.recoveredBody')}
        />
      )}
      <AsyncSection
        skeleton={<div className={profileCss.pageSkeleton} aria-hidden="true" />}
        strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
      >
        <List t={t} />
      </AsyncSection>
    </>
  );
}

function List({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const invalidate = useProfileInvalidation();
  const toast = useToast();
  const { data } = useSuspenseQuery(trpc.profile.passkeys.list.queryOptions());
  const rename = useMutation(trpc.profile.passkeys.rename.mutationOptions());
  const remove = useMutation(trpc.profile.passkeys.delete.mutationOptions());
  // `localStorage` is a browser fact: read after the mount, so the server's HTML matches.
  const [lastCredential, setLastCredential] = useState<string | null>(null);
  useEffect(() => setLastCredential(lastPasskeyId()), []);
  const [draft, setDraft] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const renameTrigger = useRef<HTMLButtonElement | null>(null);

  const rows = passkeyRows(data, lastCredential);
  const deletable = canDeletePasskey(rows.length);
  const providerOf = (aaguid: string | null) =>
    passkeyProvider(aaguid) ?? t('web.passkeys.unknownProvider');
  const nameOf = (row: (typeof rows)[number]) => row.name ?? providerOf(row.aaguid);

  const saved = async () => {
    await invalidate.profile();
    toast.show({ message: t('transactions.changesSaved') });
  };

  const submitRename = (event: FormEvent) => {
    event.preventDefault();
    if (draft === null || draft.name.trim() === '' || rename.isPending) return;
    setFailure(null);
    rename.mutate(
      { id: draft.id, name: draft.name },
      {
        onSuccess: async () => {
          setDraft(null);
          await saved();
          renameTrigger.current?.focus();
        },
        onError: () => setFailure(t('web.auth.genericError')),
      },
    );
  };

  const addPasskey = async () => {
    // A second click would start a second ceremony, which aborts the first.
    if (adding) return;
    setFailure(null);
    setAdding(true);
    const result = await authClient.passkey.addPasskey({ returnWebAuthnResponse: true });
    setAdding(false);
    if (result.error !== null || result.data === null) {
      setFailure(t('web.auth.genericError'));
      return;
    }
    // `webauthn` is a sibling of `data`, not nested under it — same shape as `LoginForm`'s ceremony.
    const credentialId = 'webauthn' in result ? result.webauthn?.response.id : undefined;
    if (credentialId !== undefined) rememberPasskey(credentialId);
    await saved();
  };

  const target = rows.find((row) => row.id === deleting) ?? null;

  return (
    <SettingsCard
      title={t('web.passkeys.title')}
      lead={t('web.passkeys.lead')}
      action={
        <Button
          icon="plus"
          variant="secondary"
          busy={adding}
          busyLabel={t('common.loading')}
          onClick={() => void addPasskey()}
        >
          {t('web.passkeys.add')}
        </Button>
      }
    >
      {failure === null ? null : <Alert body={failure} />}
      {rows.length === 0 ? <p className={styles.note}>{t('web.passkeys.empty')}</p> : null}
      <ul className={styles.rows}>
        {rows.map((row) => {
          const name = nameOf(row);
          const facts = [
            row.name === null ? null : providerOf(row.aaguid),
            row.addedOn,
            row.inUse ? t('web.passkeys.inUse') : null,
          ]
            .filter((part) => part !== null)
            .join(' · ');
          if (draft?.id === row.id) {
            return (
              <li key={row.id} className={styles.row}>
                <form className={styles.renameForm} onSubmit={submitRename} noValidate>
                  <TextField
                    label={t('web.passkeys.nameLabel')}
                    hint={t('web.passkeys.renameHint')}
                    value={draft.name}
                    maxLength={MAX_NAME_LENGTH}
                    autoFocus
                    onChange={(event) => setDraft({ id: row.id, name: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') setDraft(null);
                    }}
                  />
                  <div className={styles.renameButtons}>
                    <Button variant="secondary" onClick={() => setDraft(null)}>
                      {t('common.cancel')}
                    </Button>
                    <Button
                      type="submit"
                      busy={rename.isPending}
                      busyLabel={t('common.loading')}
                      disabled={draft.name.trim() === '' || draft.name.trim() === name}
                    >
                      {t('common.save')}
                    </Button>
                  </div>
                </form>
              </li>
            );
          }
          return (
            <li key={row.id} className={styles.row}>
              <span className={styles.tile}>
                <Icon name="key" size={15} />
              </span>
              <span className={styles.text}>
                <span className={styles.name}>
                  {name}
                  {row.backedUp ? (
                    <span className={styles.chip}>{t('web.passkeys.syncedLabel')}</span>
                  ) : null}
                </span>
                <span className={styles.meta}>{facts}</span>
              </span>
              <button
                type="button"
                className={styles.iconButton}
                aria-label={t('web.passkeys.renameRow', { name })}
                onClick={(event) => {
                  renameTrigger.current = event.currentTarget;
                  setFailure(null);
                  setDraft({ id: row.id, name: row.name ?? '' });
                }}
              >
                <Icon name="pencil" size={15} />
              </button>
              <button
                type="button"
                className={styles.iconButton}
                aria-label={t('web.passkeys.deleteRow', { name })}
                title={deletable ? undefined : t('web.passkeys.lastOneNote')}
                disabled={!deletable}
                onClick={() => {
                  setFailure(null);
                  setDeleting(row.id);
                }}
              >
                <Icon name="trash" size={15} />
              </button>
            </li>
          );
        })}
      </ul>
      {deletable || rows.length === 0 ? null : (
        <p className={styles.note}>{t('web.passkeys.lastOneNote')}</p>
      )}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setDeleting(null);
        }}
        title={t('web.passkeys.deleteTitle')}
        body={t('web.passkeys.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        busy={remove.isPending}
        busyLabel={t('common.loading')}
        onConfirm={() => {
          if (target === null) return;
          remove.mutate(
            { id: target.id },
            {
              onSuccess: async () => {
                setDeleting(null);
                await saved();
              },
              onError: (error) => {
                setDeleting(null);
                // The server's own reason: the last one and a failure are refused for different causes.
                setFailure(
                  reasonOf(error) === 'last_one'
                    ? t('web.passkeys.lastOneNote')
                    : t('web.auth.genericError'),
                );
              },
            },
          );
        }}
      />
    </SettingsCard>
  );
}
