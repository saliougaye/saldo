'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { MCP_ADMIN_PATH } from '../../../../src/features/admin/mcpView';
import type { ProfileMessages } from '../../../../src/i18n/profileMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { useToast } from '../../../../src/ui/ToastProvider';
import { ConnectPanel } from './ConnectPanel';
import styles from './connectors.module.css';

const OFF_BODY = {
  off: 'web.connectors.offBody',
  offAdmin: 'web.connectors.offAdminBody',
  offAdminEnv: 'web.connectors.offAdminEnvBody',
} as const;

/**
 * Profilo → Connettori (§17.4.3, redesign 3.6, B11): «Collega» on top — or, while MCP is off, the notice that
 * replaces it — then «Autorizzati», one row for each consent with its facts and «Revoca». The rows stay while MCP
 * is off, so revoking still works. The side panel and `?connector=` went.
 */
export function ConnectorsView({ messages }: { messages: ProfileMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <>
      <h1 className={profileCss.pageTitle}>{t('web.connectors.title')}</h1>
      <AsyncSection
        skeleton={<div className={profileCss.pageSkeleton} aria-hidden="true" />}
        strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
      >
        <Body t={t} />
      </AsyncSection>
    </>
  );
}

function Body({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const invalidate = useProfileInvalidation();
  const toast = useToast();
  const { data } = useSuspenseQuery(trpc.profile.connectors.list.queryOptions());
  const revoke = useMutation(trpc.profile.connectors.revoke.mutationOptions());
  const [revoking, setRevoking] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const target = data.rows.find((row) => row.clientId === revoking) ?? null;

  return (
    <>
      <SettingsCard title={t('web.connectors.connectTitle')}>
        <div className={styles.stack}>
          {data.notice === null ? (
            <ConnectPanel
              endpoint={data.endpoint}
              claudeCode={data.claudeCode}
              mcpRemote={data.mcpRemote}
              discoveryUrl={data.discoveryUrl}
              strings={{
                body: t('web.connectors.connectBody'),
                copy: t('web.connectors.copy'),
                copied: t('web.connectors.copied'),
                clients: t('web.connectors.clientsLabel'),
                tabClaudeCode: t('web.connectors.tabClaudeCode'),
                tabClaude: t('web.connectors.tabClaude'),
                tabOther: t('web.connectors.tabOther'),
                claudeCodeHint: t('web.connectors.claudeCodeHint'),
                claudeStep1: t('web.connectors.claudeStep1'),
                claudeStep2: t('web.connectors.claudeStep2'),
                otherBody: t('web.connectors.otherBody'),
                otherTerminal: t('web.connectors.otherTerminal'),
              }}
            />
          ) : (
            <Alert quiet title={t('web.connectors.offTitle')} body={t(OFF_BODY[data.notice])}>
              {data.notice === 'off' ? undefined : (
                <Link className={styles.link} href={MCP_ADMIN_PATH}>
                  {t('web.connectors.offAdminLink')}
                </Link>
              )}
            </Alert>
          )}
        </div>
      </SettingsCard>

      <SettingsCard
        title={t('web.connectors.authorizedTitle')}
        action={
          data.rows.length === 0 ? undefined : (
            <span className={styles.count}>{data.rows.length}</span>
          )
        }
      >
        <div className={styles.stack}>
          {failed ? <Alert body={t('web.connectors.revokeFailed')} /> : null}
          {data.rows.length === 0 ? (
            <EmptyState
              title={t('web.connectors.emptyTitle')}
              body={t('web.connectors.emptyBody')}
            />
          ) : (
            <ul className={styles.rows}>
              {data.rows.map((row) => (
                <li key={row.clientId} className={styles.row}>
                  <span className={styles.tile} aria-hidden="true">
                    {row.initial}
                  </span>
                  <span className={styles.text}>
                    <span className={styles.name}>
                      {row.name}
                      <span className={styles.chip}>{row.scopes}</span>
                    </span>
                    <span className={styles.meta}>
                      {row.host === '' ? row.facts : `${row.host} · ${row.facts}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={profileCss.action}
                    aria-label={t('web.connectors.revokeRow', { name: row.name })}
                    onClick={() => {
                      setFailed(false);
                      setRevoking(row.clientId);
                    }}
                  >
                    {t('web.connectors.revokeConfirm')}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className={styles.hint}>{t('web.connectors.revokeNote')}</p>
        </div>
      </SettingsCard>

      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open && !revoke.isPending) setRevoking(null);
        }}
        title={target === null ? '' : t('web.connectors.revokeTitle', { name: target.name })}
        body={t('web.connectors.revokeBody')}
        confirmLabel={t('web.connectors.revokeConfirm')}
        cancelLabel={t('common.cancel')}
        busy={revoke.isPending}
        busyLabel={t('common.loading')}
        onConfirm={() => {
          if (target === null) return;
          revoke.mutate(
            { clientId: target.clientId },
            {
              onSuccess: async () => {
                setRevoking(null);
                await invalidate.profile();
                toast.show({ message: t('transactions.changesSaved') });
              },
              onError: () => {
                setRevoking(null);
                setFailed(true);
              },
            },
          );
        }}
      />
    </>
  );
}
