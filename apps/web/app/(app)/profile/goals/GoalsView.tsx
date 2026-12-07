'use client';

import { makeTranslator, type Translate } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useId, useMemo, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { NEW_GOAL_HREF } from '../../../../src/features/accounts/goalLinks';
import { accountWriteErrors } from '../../../../src/features/accounts/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { ProfileMessages } from '../../../../src/i18n/profileMessages';
import { AppLink as Link } from '../../../../src/ui/AppLink';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { Button } from '../../../../src/ui/Button';
import { Icon } from '../../../../src/ui/Icon';
import { IconBox } from '../../../../src/ui/IconBox';
import { ListRow } from '../../../../src/ui/ListRow';
import { MoreRow, MoreRowLabel, moreRowLinkClassName } from '../../../../src/ui/MoreRow';
import { PickTileBody, pickTileClassName, pickTilesClassName } from '../../../../src/ui/PickTile';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { TargetRing } from '../../../../src/ui/TargetRing';
import { useToast } from '../../../../src/ui/ToastProvider';
import styles from './goals.module.css';

/** The ring beside a row (mockup `gring(g, 36, 4)`). */
const ROW_RING = 36;

/**
 * Profilo → Obiettivi (§5.14, redesign 3.6, B13): the open goals with a ring each, the closed ones with
 * «Ripristina» and its «Annulla». The goal forms live in Conti's right card (3.5): a row and a preset open there.
 */
export function GoalsView({ messages }: { messages: ProfileMessages }) {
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
  const { data } = useSuspenseQuery(trpc.profile.goals.list.queryOptions());
  const finance = useFinanceInvalidation();
  const profile = useProfileInvalidation();
  const toast = useToast();
  const restore = useMutation(trpc.accounts.restoreGoal.mutationOptions());
  const undoRestore = useMutation(trpc.accounts.undoGoalRestore.mutationOptions());
  const [restoring, setRestoring] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const headingId = useId();
  const errors = useMemo(
    () =>
      accountWriteErrors({
        error_invalid: t('web.accounts.error_invalid'),
        error_notFound: t('web.accounts.error_notFound'),
        error_conflict: t('web.accounts.error_conflict'),
        error_holdsGoals: t('web.accounts.error_holdsGoals'),
        error_parentArchived: t('web.accounts.error_parentArchived'),
        error_unexpected: t('web.accounts.error_unexpected'),
      }),
    [t],
  );
  const failed = (failure: unknown): string => {
    const reason = reasonOf(failure);
    return reason !== null && reason in errors
      ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
      : errors.unexpected;
  };
  const refresh = async () => {
    await Promise.all([finance(), profile.profile()]);
  };

  const restoreGoal = async (id: string, name: string) => {
    setError(null);
    setRestoring(id);
    let undo: Awaited<ReturnType<typeof restore.mutateAsync>>['undo'];
    try {
      ({ undo } = await restore.mutateAsync({ id }));
    } catch (failure) {
      setRestoring(null);
      setError({ id, text: failed(failure) });
      return;
    }
    await refresh();
    setRestoring(null);
    toast.show({
      message: t('accounts.restored', { name }),
      undo:
        undo === null
          ? undefined
          : {
              label: t('common.undo'),
              onUndo: () => {
                undoRestore
                  .mutateAsync({ id, ...undo })
                  .then(refresh, (failure: unknown) => toast.show({ message: failed(failure) }))
                  .catch(() => undefined);
              },
            },
    });
  };

  return (
    <>
      <SettingsCard
        title={t('goals.title')}
        headingId={headingId}
        action={
          <Link className={profileCss.link} href="/accounts">
            {t('goals.openInAccounts')}
            <Icon name="chevR" size={14} />
          </Link>
        }
      >
        <div className={styles.stack}>
          {data.open.length === 0 ? <p className={styles.note}>{t('goals.emptyBody')}</p> : null}
          {data.open.length === 0 && data.canCreate ? (
            <div className={styles.presets}>
              <div className={pickTilesClassName}>
                {data.presets.map((preset) => (
                  <Link key={preset.key} className={pickTileClassName} href={preset.href}>
                    <PickTileBody
                      icon={preset.icon}
                      colorIndex={preset.colorIndex}
                      round
                      title={preset.label}
                      hint={preset.hint}
                    />
                  </Link>
                ))}
              </div>
              <MoreRow prompt={t('goals.somethingElse')}>
                <Link className={moreRowLinkClassName} href={NEW_GOAL_HREF}>
                  <MoreRowLabel label={t('goals.create')} />
                </Link>
              </MoreRow>
            </div>
          ) : null}
          {data.canCreate ? null : (
            <p className={styles.note}>{t('web.accounts.goalNeedsAccount')}</p>
          )}
          {data.open.length === 0 ? null : (
            <div className={styles.rows}>
              {data.open.map((goal) => (
                <ListRow
                  key={goal.id}
                  href={goal.href}
                  label={goal.label}
                  leading={
                    <TargetRing
                      size={ROW_RING}
                      ratio={goal.ratio}
                      pace={null}
                      tone={goal.tone}
                      icon={goal.icon as IconName}
                      colorIndex={goal.colorIndex}
                    />
                  }
                  title={goal.name}
                  wrapTitle
                  subtitle={goal.line}
                  trailing={
                    <>
                      <span
                        className={`${styles.rowState} ${
                          goal.state === 'behind' || goal.state === 'expired'
                            ? styles.rowBehind
                            : goal.state === 'reached'
                              ? styles.rowReached
                              : ''
                        }`}
                      >
                        {goal.status}
                      </span>
                      <Icon name="chevR" size={15} className={styles.chevron} />
                    </>
                  }
                />
              ))}
            </div>
          )}
          <p className={profileCss.cardNote}>{t('goals.livesInAccounts')}</p>
        </div>
      </SettingsCard>

      {data.closed.length === 0 ? null : (
        <SettingsCard title={t('web.accounts.closedGoals')}>
          <div className={styles.rows}>
            {data.closed.map((row) => (
              <ListRow
                key={row.id}
                leading={
                  <span className={styles.faded}>
                    <IconBox name={row.icon as IconName} colorIndex={row.colorIndex} />
                  </span>
                }
                title={row.name}
                subtitle={row.parentName}
                trailing={
                  <span className={styles.restore}>
                    <Button
                      variant="secondary"
                      busy={restoring === row.id}
                      busyLabel={t('common.loading')}
                      disabled={!row.canRestore || (restoring !== null && restoring !== row.id)}
                      onClick={() => void restoreGoal(row.id, row.name)}
                    >
                      {t('accounts.restore')}
                    </Button>
                    {error?.id === row.id ? (
                      <span className={styles.error} role="alert">
                        {error.text}
                      </span>
                    ) : null}
                    {row.canRestore ? null : (
                      <span className={styles.note}>{t('goals.parentArchived')}</span>
                    )}
                  </span>
                }
              />
            ))}
          </div>
        </SettingsCard>
      )}
    </>
  );
}
