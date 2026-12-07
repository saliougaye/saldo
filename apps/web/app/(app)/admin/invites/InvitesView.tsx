'use client';

import type { AppLocale } from '@saldo/i18n/format';
import { makeTranslator, plural, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import {
  type FormEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { adminErrorText } from '../../../../src/features/admin/adminErrors';
import { INVITES_PATH, invitesCodec } from '../../../../src/features/admin/adminUrl';
import { useUrlState } from '../../../../src/features/admin/useUrlState';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import { Icon } from '../../../../src/ui/Icon';
import { SettingsCard, SettingsCardBody } from '../../../../src/ui/profile/SettingsCard';
import { useToast } from '../../../../src/ui/ToastProvider';
import { VisuallyHidden } from '../../../../src/ui/VisuallyHidden';
import styles from '../admin.module.css';
import { InPlaceCrumb } from '../InPlaceCrumb';

/** The value of `data-row` for «Nuovo invito»: it takes the focus when the list comes back. */
const NEW_ROW = 'new';
const MINTED_HEADING = 'admin-invite-minted';
const QUIET_ZONE = 4;
const COPIED_MS = 2000;

interface MintInput {
  label: string;
  ttlDays: number;
}

/**
 * Admin → Inviti, redesign 3.6d: the list, «Nuovo invito» in place of it (`?new`), and the minted card. The card
 * reads the mutation's answer and nothing else (D18, M3): `gcTime: 0` drops it from the mutation cache as soon as
 * it is unused, and «Fatto» resets it. It renders above the list's `AsyncSection`, so the refetch that brings the
 * new row never unmounts it (`02-first-invite.spec.ts`).
 */
export function InvitesView({ locale, messages }: { locale: AppLocale; messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const trpc = useTRPC();
  const invalidate = useProfileInvalidation();
  const [state, select] = useUrlState(invitesCodec);
  const mint = useMutation(trpc.admin.invites.mint.mutationOptions({ gcTime: 0 }));
  const [mintedLabel, setMintedLabel] = useState('');
  const [mintError, setMintError] = useState<string | null>(null);
  const returnTo = useRef<string | null>(null);
  const pendingFocus = useRef(false);

  const create = async (input: MintInput) => {
    setMintError(null);
    try {
      await mint.mutateAsync({ label: input.label, ttlDays: input.ttlDays });
    } catch (failure) {
      setMintError(adminErrorText(t, failure));
      return;
    }
    setMintedLabel(input.label.trim());
    select({ kind: 'list' });
    // The list and the menu count get the new invite; the code stays in `mint.data` only.
    await invalidate.admin();
  };

  const takeFocus = () => {
    const waiting = pendingFocus.current;
    pendingFocus.current = false;
    return waiting;
  };

  if (mint.data !== undefined) {
    return (
      <MintedCard
        t={t}
        minted={mint.data}
        label={mintedLabel}
        onDone={() => {
          mint.reset();
          returnTo.current = NEW_ROW;
        }}
      />
    );
  }

  return (
    <AsyncSection
      key={state.kind}
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      {state.kind === 'new' ? (
        <NewInvite
          t={t}
          locale={locale}
          busy={mint.isPending}
          error={mintError}
          onCreate={create}
          onCancel={() => {
            setMintError(null);
            returnTo.current = NEW_ROW;
            select({ kind: 'list' });
          }}
          takeFocus={takeFocus}
        />
      ) : (
        <InvitesList
          t={t}
          locale={locale}
          busy={mint.isPending}
          mintError={mintError}
          onCreate={create}
          onNew={() => {
            setMintError(null);
            pendingFocus.current = true;
            select({ kind: 'new' });
          }}
          returnTo={returnTo}
        />
      )}
    </AsyncSection>
  );
}

/** The label and the expiry (D11), in «Nuovo invito» and in the first-invite card (M9). */
function MintFields({
  t,
  locale,
  label,
  onLabel,
  ttl,
  onTtl,
  form,
}: {
  t: Translate;
  locale: AppLocale;
  label: string;
  onLabel: (value: string) => void;
  ttl: number;
  onTtl: (value: number) => void;
  form: { maxLabelLength: number; ttlDays: number[] };
}) {
  return (
    <>
      <Field label={t('admin.invites.label')}>
        {(fieldId) => (
          <TextInput
            id={fieldId}
            value={label}
            maxLength={form.maxLabelLength}
            autoComplete="off"
            onChange={(event) => onLabel(event.target.value)}
          />
        )}
      </Field>
      <p className={styles.note}>{t('admin.invites.labelHint')}</p>
      <Field label={t('admin.invites.ttl')}>
        {() => (
          <ChipGroup
            label={t('admin.invites.ttl')}
            options={form.ttlDays.map((days) => ({
              value: String(days),
              label: plural(t, locale, 'admin.invites.ttlDays', days),
            }))}
            selected={[String(ttl)]}
            onToggle={(value) => onTtl(Number(value))}
          />
        )}
      </Field>
    </>
  );
}

function NewInvite({
  t,
  locale,
  busy,
  error,
  onCreate,
  onCancel,
  takeFocus,
}: {
  t: Translate;
  locale: AppLocale;
  busy: boolean;
  error: string | null;
  onCreate: (input: MintInput) => Promise<void>;
  onCancel: () => void;
  takeFocus: () => boolean;
}) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.admin.invites.list.queryOptions());
  const [label, setLabel] = useState('');
  const [ttl, setTtl] = useState(data.form.defaultTtlDays);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  return (
    <div className={styles.stack}>
      <InPlaceCrumb href={INVITES_PATH} label={t('admin.nav.invites')} onBack={onCancel} />
      <div className={styles.formCard}>
        <FormFrame
          title={t('admin.invites.new')}
          submitLabel={t('admin.invites.create')}
          onSubmit={() => void onCreate({ label, ttlDays: ttl })}
          onCancel={onCancel}
          busy={busy}
          headingRef={heading}
          strings={{
            close: t('common.close'),
            back: t('common.back'),
            cancel: t('common.cancel'),
            escHint: t('web.form.escHint'),
          }}
        >
          <MintFields
            t={t}
            locale={locale}
            label={label}
            onLabel={setLabel}
            ttl={ttl}
            onTtl={setTtl}
            form={data.form}
          />
          {error === null ? null : <Alert body={error} />}
        </FormFrame>
      </div>
    </div>
  );
}

function InvitesList({
  t,
  locale,
  busy,
  mintError,
  onCreate,
  onNew,
  returnTo,
}: {
  t: Translate;
  locale: AppLocale;
  busy: boolean;
  mintError: string | null;
  onCreate: (input: MintInput) => Promise<void>;
  onNew: () => void;
  returnTo: RefObject<string | null>;
}) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const { data } = useSuspenseQuery(trpc.admin.invites.list.queryOptions());
  const revoke = useMutation(trpc.admin.invites.revoke.mutationOptions());
  const [asking, setAsking] = useState<{ id: string; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [ttl, setTtl] = useState(data.form.defaultTtlDays);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (returnTo.current === null) return;
    returnTo.current = null;
    root.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
  }, [returnTo]);

  const confirmRevoke = async () => {
    if (asking === null) return;
    setError(null);
    try {
      await revoke.mutateAsync({ id: asking.id });
    } catch (failure) {
      setError(adminErrorText(t, failure));
      return;
    }
    setAsking(null);
    toast.show({ message: t('admin.invites.revokedToast') });
    await invalidate.admin();
    // The «×» of that row is gone: the focus goes to «Nuovo invito».
    root.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
  };

  // M9 (W11): with no invite, the form is in the page, under «Crea il primo invito».
  if (data.rows.length === 0) {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      if (!busy) void onCreate({ label, ttlDays: ttl });
    };
    return (
      <div ref={root}>
        <SettingsCard title={t('admin.invites.createFirst')} lead={t('admin.invites.note')}>
          <SettingsCardBody>
            <form className={styles.stack} onSubmit={submit} noValidate>
              <MintFields
                t={t}
                locale={locale}
                label={label}
                onLabel={setLabel}
                ttl={ttl}
                onTtl={setTtl}
                form={data.form}
              />
              {mintError === null ? null : <Alert body={mintError} />}
              <div className={styles.foot}>
                <Button type="submit" busy={busy} busyLabel={t('common.loading')}>
                  {t('admin.invites.create')}
                </Button>
              </div>
            </form>
          </SettingsCardBody>
        </SettingsCard>
      </div>
    );
  }

  return (
    <div ref={root}>
      <SettingsCard
        title={t('admin.nav.invites')}
        lead={t('admin.invites.note')}
        action={
          <span className={styles.action}>
            <Button icon="plus" data-row={NEW_ROW} onClick={onNew}>
              {t('admin.invites.new')}
            </Button>
          </span>
        }
      >
        <ul className={styles.list}>
          {data.rows.map((row) => (
            <li key={row.id} className={styles.listRow} data-muted={row.muted ? '' : undefined}>
              <span className={styles.iconBox} aria-hidden="true">
                <Icon name="mail" size={14} />
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{row.label}</span>
                <span className={styles.rowSub}>{row.subtitle}</span>
              </span>
              <span className={row.status === 'active' ? styles.chipActive : styles.chipMuted}>
                {row.statusLabel}
              </span>
              {row.status === 'active' ? (
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={t('admin.invites.revokeRow', { label: row.label })}
                  onClick={() => {
                    setError(null);
                    setAsking({ id: row.id, label: row.label });
                  }}
                >
                  <Icon name="x" size={15} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </SettingsCard>
      <ConfirmDialog
        open={asking !== null}
        title={t('admin.invites.revokeTitle', { label: asking?.label ?? '' })}
        body={t('admin.invites.revokeBody')}
        error={error ?? undefined}
        confirmLabel={t('admin.invites.revoke')}
        cancelLabel={t('common.cancel')}
        busy={revoke.isPending}
        busyLabel={t('common.loading')}
        onConfirm={() => void confirmRevoke()}
        onOpenChange={(next) => {
          if (next || revoke.isPending) return;
          setAsking(null);
          setError(null);
        }}
      />
    </div>
  );
}

function MintedCard({
  t,
  minted,
  label,
  onDone,
}: {
  t: Translate;
  minted: { code: string; link: string; qr: { size: number; path: string }; expiresOn: string };
  label: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The card replaces the page: its title takes the focus (WCAG 2.4.3).
  useLayoutEffect(() => {
    document.getElementById(MINTED_HEADING)?.focus();
  }, []);

  const copy = async (which: 'code' | 'link', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // A clipboard that the browser refuses changes nothing: the code is there to select.
      return;
    }
    setCopied(which);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), COPIED_MS);
  };

  const box = minted.qr.size + QUIET_ZONE * 2;
  return (
    <SettingsCard
      title={label === '' ? t('admin.invites.new') : t('admin.invites.mintedTitle', { label })}
      headingId={MINTED_HEADING}
    >
      <SettingsCardBody>
        <div className={styles.minted}>
          <div className={styles.mintedText}>
            <Alert title={t('admin.invites.copyNow')} body={t('admin.invites.copyNowBody')} />
            <p className={styles.code}>{minted.code}</p>
            <div className={styles.buttons}>
              <Button
                variant="secondary"
                icon="copy"
                onClick={() => void copy('code', minted.code)}
              >
                {copied === 'code' ? t('admin.invites.copied') : t('admin.invites.copyCode')}
              </Button>
              <Button
                variant="secondary"
                icon="copy"
                onClick={() => void copy('link', minted.link)}
              >
                {copied === 'link' ? t('admin.invites.copied') : t('admin.invites.copyLink')}
              </Button>
            </div>
            <p className={styles.note}>
              {t('admin.invites.expiresOn', { date: minted.expiresOn })}
            </p>
          </div>
          <figure className={styles.qrBox}>
            <svg
              className={styles.qr}
              viewBox={`0 0 ${box} ${box}`}
              role="img"
              aria-label={t('admin.invites.qrLabel')}
              shapeRendering="crispEdges"
            >
              <rect className={styles.qrLight} width={box} height={box} />
              <path
                className={styles.qrDark}
                transform={`translate(${QUIET_ZONE} ${QUIET_ZONE})`}
                d={minted.qr.path}
              />
            </svg>
            <figcaption className={styles.note}>{t('admin.invites.qrCaption')}</figcaption>
          </figure>
        </div>
        <VisuallyHidden>
          <span role="status">{copied === null ? '' : t('admin.invites.copied')}</span>
        </VisuallyHidden>
        <div className={styles.foot}>
          <Button onClick={onDone}>{t('admin.invites.done')}</Button>
        </div>
      </SettingsCardBody>
    </SettingsCard>
  );
}
