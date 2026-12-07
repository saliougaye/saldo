'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { settingsErrorText } from '../../../../src/features/admin/adminErrors';
import type { AdminMessages } from '../../../../src/i18n/adminMessages';
import { Alert } from '../../../../src/ui/Alert';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { CopyField } from '../../../../src/ui/CopyField';
import { Icon } from '../../../../src/ui/Icon';
import { SettingsCard, SettingsCardBody } from '../../../../src/ui/profile/SettingsCard';
import { Switch } from '../../../../src/ui/Switch';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from '../admin.module.css';

/** Admin → MCP, redesign 3.6d (mockup `aMcp`). */
export function McpView({ messages }: { messages: AdminMessages }) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  return (
    <AsyncSection
      skeleton={<div className={styles.skeleton} aria-hidden="true" />}
      strings={{ sectionError: t('web.status.sectionError'), retry: t('common.retry') }}
    >
      <McpCards t={t} />
    </AsyncSection>
  );
}

/**
 * «Permetti i connettori». On saves at once; off asks first, inline, naming what stops (M14). After a save the
 * profile queries refresh too: Connettori says when MCP is off.
 */
function McpCards({ t }: { t: Translate }) {
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const { data } = useSuspenseQuery(trpc.admin.mcp.get.queryOptions());
  const save = useMutation(trpc.admin.mcp.save.mutationOptions());
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const write = async (enabled: boolean) => {
    if (save.isPending || data.locked !== null) return;
    setError(null);
    try {
      await save.mutateAsync({ enabled });
    } catch (failure) {
      setError(settingsErrorText(t, failure));
      return;
    }
    setConfirming(false);
    toast.show({ message: t('admin.settings.saved') });
    await Promise.all([invalidate.admin(), invalidate.profile()]);
  };

  return (
    <div className={styles.stack}>
      <SettingsCard title={t('admin.mcp.title')} headingId="admin-mcp-switch">
        <SettingsCardBody>
          {data.locked === null ? null : (
            <p className={styles.note}>
              <Icon name="lock" size={14} />
              {data.locked}
            </p>
          )}
          <div className={styles.switchBox}>
            <Switch
              label={t('admin.mcp.switchLabel')}
              note={t('admin.mcp.switchNote')}
              checked={data.enabled}
              disabled={data.locked !== null || save.isPending}
              onChange={(next) => {
                if (next) void write(true);
                else setConfirming(true);
              }}
            />
          </div>
          {confirming ? (
            <>
              <Alert title={t('admin.mcp.offTitle')} body={data.offBody} />
              <div className={styles.foot}>
                <Button
                  variant="secondary"
                  disabled={save.isPending}
                  onClick={() => setConfirming(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  busy={save.isPending}
                  busyLabel={t('common.loading')}
                  onClick={() => void write(false)}
                >
                  {t('admin.mcp.turnOff')}
                </Button>
              </div>
            </>
          ) : null}
          {error === null ? null : <Alert body={error} />}
          <dl className={styles.numbers}>
            <div>
              <dt>{t('admin.mcp.usersWithConnectors')}</dt>
              <dd>
                {data.stats.usersWithConnectors}
                <small>{t('admin.mcp.outOf', { total: data.stats.totalUsers })}</small>
              </dd>
            </div>
            <div>
              <dt>{t('admin.mcp.connectorsAuthorized')}</dt>
              <dd>{data.stats.connectorsAuthorized}</dd>
            </div>
            <div>
              <dt>{t('admin.mcp.connectorsUsed')}</dt>
              <dd>{data.stats.connectorsUsedLast7Days}</dd>
            </div>
          </dl>
        </SettingsCardBody>
      </SettingsCard>
      <SettingsCard
        title={t('admin.mcp.clientTitle')}
        lead={t('admin.mcp.discovery')}
        headingId="admin-mcp-client"
      >
        <SettingsCardBody>
          <CopyField
            value={data.endpoint}
            copyLabel={t('web.connectors.copy')}
            copiedLabel={t('web.connectors.copied')}
          />
          <ul className={styles.paths}>
            {data.paths.map((path) => (
              <li key={path}>
                <code>{path}</code>
              </li>
            ))}
          </ul>
          <p className={styles.note}>
            <Icon name="shield" size={14} />
            {t('admin.mcp.httpsNote')}
          </p>
          {data.insecure === null ? null : (
            <Alert quiet title={t('admin.mcp.httpTitle')} body={data.insecure} />
          )}
        </SettingsCardBody>
      </SettingsCard>
    </div>
  );
}
