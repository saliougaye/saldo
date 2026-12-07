'use client';

import type { AppLocale } from '@saldo/i18n/format';
import { makeTranslator, plural, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { adminErrorText } from '../../../../src/features/admin/adminErrors';
import { ACCOUNTS_PATH, accountsCodec } from '../../../../src/features/admin/adminUrl';
import { confirmationMatches } from '../../../../src/features/admin/confirmation';
import { isPlainClick, useUrlState } from '../../../../src/features/admin/useUrlState';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { Icon } from '../../../../src/ui/Icon';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard, SettingsCardBody } from '../../../../src/ui/profile/SettingsCard';
import { SettingsRow } from '../../../../src/ui/profile/SettingsRow';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from '../admin.module.css';
import { InPlaceCrumb } from '../InPlaceCrumb';

const LIST_HEADING = 'admin-accounts-heading';
const DETAIL_HEADING = 'admin-account-heading';

type Ask = 'promote' | 'revoke' | 'delete' | null;

/**
 * Admin → Account, redesign 3.6d: the list, and one account's detail in place of it (`?u=`). The island holds the
 * open account (in the URL); the list and the detail read their own queries (tRPC spec §04).
 */
export function AccountsView({ locale, messages }: { locale: AppLocale; messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const [state, select] = useUrlState(accountsCodec);
  // The row that takes the focus when the list comes back (WCAG 2.4.3).
  const returnTo = useRef<string | null>(null);
  const pendingFocus = useRef(false);

  const open = (id: string) => {
    pendingFocus.current = true;
    select({ kind: 'detail', id });
  };
  const close = (id: string | null) => {
    returnTo.current = id;
    select({ kind: 'list' });
  };
  const takeFocus = () => {
    const waiting = pendingFocus.current;
    pendingFocus.current = false;
    return waiting;
  };

  return (
    <AsyncSection
      key={state.kind === 'list' ? 'list' : state.id}
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      {state.kind === 'list' ? (
        <AccountsList t={t} locale={locale} onOpen={open} returnTo={returnTo} />
      ) : (
        <AccountDetail t={t} locale={locale} id={state.id} onClose={close} takeFocus={takeFocus} />
      )}
    </AsyncSection>
  );
}

function AccountsList({
  t,
  locale,
  onOpen,
  returnTo,
}: {
  t: Translate;
  locale: AppLocale;
  onOpen: (id: string) => void;
  returnTo: RefObject<string | null>;
}) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.admin.accounts.list.queryOptions());
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const id = returnTo.current;
    if (id === null) return;
    returnTo.current = null;
    list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`)?.focus();
  }, [returnTo]);

  const meta = [
    plural(t, locale, 'admin.accounts.count', data.total),
    ...(data.revoked === 0 ? [] : [plural(t, locale, 'admin.accounts.revokedCount', data.revoked)]),
  ].join(' · ');

  return (
    <SettingsCard
      title={t('admin.nav.accounts')}
      headingId={LIST_HEADING}
      action={<span className={styles.meta}>{meta}</span>}
    >
      <ul className={styles.list} ref={list}>
        {data.rows.map((row) => (
          <li key={row.id}>
            {/* M16: a link, so a middle click and the security e2e test still have the address. */}
            <a
              className={styles.listRow}
              href={`${ACCOUNTS_PATH}?u=${encodeURIComponent(row.id)}`}
              data-row={row.id}
              onClick={(event) => {
                if (!isPlainClick(event)) return;
                event.preventDefault();
                onOpen(row.id);
              }}
            >
              <span className={styles.avatar} aria-hidden="true">
                {row.initials}
              </span>
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>
                  {row.name}
                  {row.self ? <span className={styles.chip}>{t('admin.accounts.you')}</span> : null}
                  {row.admin ? <span className={styles.chip}>{t('admin.title')}</span> : null}
                </span>
                <span className={styles.rowSub}>{row.subtitle}</span>
              </span>
              {row.revoked ? (
                <span className={styles.chipMuted}>{t('admin.accounts.revoked')}</span>
              ) : null}
              <Icon name="chevR" size={16} />
            </a>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
}

function AccountDetail({
  t,
  locale,
  id,
  onClose,
  takeFocus,
}: {
  t: Translate;
  locale: AppLocale;
  id: string;
  onClose: (id: string | null) => void;
  takeFocus: () => boolean;
}) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const { data } = useSuspenseQuery(trpc.admin.accounts.detail.queryOptions({ id }));
  const promote = useMutation(trpc.admin.accounts.promote.mutationOptions());
  const revoke = useMutation(trpc.admin.accounts.revoke.mutationOptions());
  const restore = useMutation(trpc.admin.accounts.restore.mutationOptions());
  const remove = useMutation(trpc.admin.accounts.delete.mutationOptions());
  const [ask, setAsk] = useState<Ask>(null);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const busy = promote.isPending || revoke.isPending || remove.isPending;

  // The detail opens in place of the list: its title takes the focus that the click asked for (WCAG 2.4.3).
  useLayoutEffect(() => {
    if (takeFocus()) document.getElementById(DETAIL_HEADING)?.focus();
  }, [takeFocus]);

  const crumb = (
    <InPlaceCrumb href={ACCOUNTS_PATH} label={t('admin.nav.accounts')} onBack={() => onClose(id)} />
  );

  if (data === null) {
    return (
      <div className={styles.stack}>
        {crumb}
        <SettingsCard title={t('admin.nav.accounts')} headingId={DETAIL_HEADING}>
          <SettingsCardBody>
            <Alert quiet body={t('admin.errors.notFound')} />
          </SettingsCardBody>
        </SettingsCard>
      </div>
    );
  }

  const name = data.name;
  const openAsk = (next: Exclude<Ask, null>) => {
    setError(null);
    setTyped('');
    setAsk(next);
  };

  const confirm = async () => {
    if (ask === null) return;
    const done = ask;
    setError(null);
    try {
      if (done === 'promote') await promote.mutateAsync({ id });
      else if (done === 'revoke') await revoke.mutateAsync({ id });
      else await remove.mutateAsync({ id, confirmation: typed });
    } catch (failure) {
      setError(adminErrorText(t, failure));
      return;
    }
    setAsk(null);
    setTyped('');
    const toastKey =
      done === 'promote'
        ? 'admin.accounts.promotedToast'
        : done === 'revoke'
          ? 'admin.accounts.revokedToast'
          : 'admin.accounts.deletedToast';
    toast.show({ message: t(toastKey, { name }) });
    // A deleted account has no detail: go back first, so the refetch does not show «not found».
    if (done === 'delete') onClose(null);
    await invalidate.admin();
  };

  const doRestore = async () => {
    setError(null);
    try {
      await restore.mutateAsync({ id });
    } catch (failure) {
      setError(adminErrorText(t, failure));
      return;
    }
    toast.show({ message: t('admin.accounts.restoredToast', { name }) });
    await invalidate.admin();
  };

  const dialog =
    ask === 'promote'
      ? {
          title: t('admin.accounts.promoteTitle', { name }),
          body: t('admin.accounts.promoteNote'),
          confirm: t('admin.accounts.promoteConfirm'),
        }
      : ask === 'revoke'
        ? {
            title: t('admin.accounts.revokeTitle', { name }),
            body: t('admin.accounts.revokeNote'),
            confirm: t('admin.accounts.revokeConfirm'),
          }
        : {
            title: t('admin.accounts.deleteTitle', { name }),
            body: plural(t, locale, 'admin.accounts.deleteBody', data.syncedRows),
            confirm: t('admin.accounts.deleteConfirm'),
          };

  return (
    <div className={styles.stack}>
      {crumb}
      <section className={profileCss.card} aria-labelledby={DETAIL_HEADING}>
        {/* The head (mockup): the large initials, the name and the address, then the facts in two columns. */}
        <div className={styles.detailHead}>
          <span className={styles.avatarLarge} aria-hidden="true">
            {data.initials}
          </span>
          <div className={styles.whoText}>
            <h2 className={styles.detailName} id={DETAIL_HEADING} tabIndex={-1}>
              {name}
              {data.admin ? <span className={styles.chip}>{t('admin.title')}</span> : null}
              {data.revoked ? (
                <span className={styles.chipMuted}>{t('admin.accounts.revoked')}</span>
              ) : null}
            </h2>
            {data.email === null ? null : <span className={styles.rowSub}>{data.email}</span>}
          </div>
        </div>
        <SettingsCardBody>
          <dl className={styles.facts}>
            {data.facts.map((fact) => (
              <div key={fact.id}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </SettingsCardBody>
      </section>

      {data.actions.self ? (
        <p className={styles.note}>
          <Icon name="info" size={14} />
          {t('admin.accounts.selfNote')}
        </p>
      ) : (
        <>
          <div className={styles.plainCard}>
            {data.actions.promote ? (
              <SettingsRow
                title={t('admin.accounts.promote')}
                hint={t('admin.accounts.promoteNote')}
              >
                <button
                  type="button"
                  className={profileCss.action}
                  onClick={() => openAsk('promote')}
                >
                  {t('admin.accounts.promote')}
                </button>
              </SettingsRow>
            ) : null}
            {data.actions.revoke ? (
              <SettingsRow title={t('admin.accounts.revoke')} hint={t('admin.accounts.revokeNote')}>
                <button
                  type="button"
                  className={profileCss.action}
                  onClick={() => openAsk('revoke')}
                >
                  {t('admin.accounts.revokeConfirm')}
                </button>
              </SettingsRow>
            ) : null}
            {data.actions.restore ? (
              <SettingsRow title={t('admin.accounts.restore')}>
                <Button
                  variant="secondary"
                  busy={restore.isPending}
                  busyLabel={t('common.loading')}
                  onClick={() => void doRestore()}
                >
                  {t('common.restore')}
                </Button>
              </SettingsRow>
            ) : null}
          </div>
          {data.actions.delete ? (
            <div className={styles.danger}>
              <SettingsCard title={t('admin.accounts.dangerZone')}>
                <SettingsRow
                  title={t('admin.accounts.delete')}
                  hint={t('admin.accounts.deleteNote')}
                >
                  <button
                    type="button"
                    className={`${profileCss.action} ${styles.dangerAction}`}
                    onClick={() => openAsk('delete')}
                  >
                    {t('common.delete')}
                  </button>
                </SettingsRow>
              </SettingsCard>
            </div>
          ) : null}
        </>
      )}

      {error !== null && ask === null ? <Alert body={error} /> : null}

      <ConfirmDialog
        open={ask !== null}
        title={dialog.title}
        body={dialog.body}
        error={error ?? undefined}
        confirmLabel={dialog.confirm}
        cancelLabel={t('common.cancel')}
        busy={busy}
        busyLabel={t('common.loading')}
        confirmDisabled={
          ask === 'delete' && !confirmationMatches(typed, data.deleteConfirmation.expected)
        }
        onConfirm={() => void confirm()}
        onOpenChange={(next) => {
          if (busy || next) return;
          setAsk(null);
          setTyped('');
          setError(null);
        }}
      >
        {ask === 'delete' ? (
          <Field label={data.deleteConfirmation.label}>
            {(fieldId) => (
              <TextInput
                id={fieldId}
                value={typed}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={data.deleteConfirmation.expected}
                onChange={(event) => {
                  setTyped(event.target.value);
                  setError(null);
                }}
              />
            )}
          </Field>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
