'use client';

import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type { GoalSection } from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { AppLink as Link } from '../../../src/ui/AppLink';
import { EmptyState } from '../../../src/ui/EmptyState';
import { Icon } from '../../../src/ui/Icon';
import { Rich } from '../../../src/ui/Rich';
import { TargetRing } from '../../../src/ui/TargetRing';
import { DetailHead } from './AccountDetail';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';
import { ClosedGoalDetail } from './ClosedGoalDetail';
import { CloseGoal } from './CloseGoal';
import { RecentRows } from './RecentRows';

/** The ring of the goal card. */
const GOAL_RING = 96;

/** `?g=`: the card of an open goal, or the read-only detail of a closed one (it reads «Archivio»). */
export function GoalCard({ id }: { id: string }) {
  const { t } = useAccounts();
  const trpc = useTRPC();
  const { data: goal } = useSuspenseQuery(trpc.accounts.goal.queryOptions({ id }));
  if (goal !== null) return <GoalDetail goal={goal} />;
  return <ClosedOrMissing id={id} missing={t('web.accounts.error_notFound')} />;
}

function ClosedOrMissing({ id, missing }: { id: string; missing: string }) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.accounts.archive.queryOptions());
  const closed = data.goals.find((goal) => goal.id === id);
  if (closed === undefined) return <EmptyState title={missing} />;
  return <ClosedGoalDetail goal={closed} />;
}

/**
 * The card of an open goal (mockup `detailOf` `g:`): the ring and the saved amount, the sentence of the goal,
 * «Accantona» and «Preleva» while its account is live, «Chiudi obiettivo», «Modifica» and its movements.
 */
function GoalDetail({ goal }: { goal: GoalSection }) {
  const { t, currency, locale } = useAccounts();
  const headingId = useId();
  return (
    <section className={styles.detail} aria-labelledby={headingId}>
      <DetailHead
        headingId={headingId}
        icon={goal.icon}
        colorIndex={goal.colorIndex}
        title={goal.name}
        subtitle={t('goals.inAccount', { name: goal.parentName })}
      />
      <div className={styles.goalTop}>
        <TargetRing
          size={GOAL_RING}
          ratio={goal.ratio}
          pace={goal.pace}
          tone={goal.tone}
          icon={goal.icon as IconName}
          colorIndex={goal.colorIndex}
        />
        <div className={styles.goalFigures}>
          <AmountText minor={goal.saved} currency={currency} locale={locale} size="large" />
          <span className={styles.label}>{goal.ofLine}</span>
          <p className={styles.sentence}>
            <Rich text={goal.sentence.action} />
            {goal.sentence.state === null ? null : (
              <span className={goal.tone === 'over' ? styles.over : undefined}>
                {' '}
                {goal.sentence.state}
              </span>
            )}
          </p>
        </div>
      </div>
      <div className={styles.actions}>
        {goal.links.setAside === null ? null : (
          <Link className={styles.ghostButton} href={goal.links.setAside}>
            <Icon name="plus" size={15} />
            {t('goals.setAside')}
          </Link>
        )}
        {goal.links.withdraw === null ? null : (
          <Link className={styles.ghostButton} href={goal.links.withdraw}>
            <Icon name="minus" size={15} />
            {t('goals.withdraw')}
          </Link>
        )}
        <Link className={styles.ghostButton} href={goal.links.edit}>
          <Icon name="pencil" size={15} />
          {t('common.edit')}
        </Link>
      </div>
      <RecentRows title={t('goals.movements')} rows={goal.recent} empty={t('goals.noMovements')} />
      <div className={styles.foot}>
        <CloseGoal
          id={goal.id}
          updatedAt={goal.updatedAt}
          expenseHref={goal.close.expenseHref}
          body={goal.close.body}
          returnTo={goal.close.returnTo}
        />
      </div>
    </section>
  );
}
