'use client';

import type { IconName } from '@saldo/ui';
import { useId, useState, useTransition } from 'react';
import type { ClosedGoalView } from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { Button } from '../../../src/ui/Button';
import { Rich } from '../../../src/ui/Rich';
import { TargetRing } from '../../../src/ui/TargetRing';
import { DetailHead } from './AccountDetail';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/** The ring of a closed goal. */
const CLOSED_RING = 88;

/**
 * The read-only detail of a closed goal (mockup `archDetail` `xg:`): how it ended, «Ripristina obiettivo» (disabled
 * while its account is archived) and the note that a restore keeps the recorded expense.
 */
export function ClosedGoalDetail({ goal }: { goal: ClosedGoalView }) {
  const { t, currency, locale, money, writes } = useAccounts();
  const headingId = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Core reads how it ended (`closedGoalSummary`): mixed names both figures, an empty goal moved nothing.
  const sentence =
    goal.outcome === 'mixed'
      ? t('goals.closedMixedSentence', { spent: money(goal.spent), returned: money(goal.returned) })
      : goal.outcome === 'spent'
        ? t('goals.closedSpentSentence', { amount: money(goal.spent) })
        : goal.outcome === 'returned'
          ? t('goals.closedReturnedSentence', { amount: money(goal.returned) })
          : t('goals.closedEmptySentence');
  const restore = () => {
    if (pending || !goal.canRestore) return;
    setError(null);
    startTransition(async () => {
      setError(await writes.restoreGoal(goal.id, goal.name));
    });
  };
  return (
    <section className={styles.detail} aria-labelledby={headingId}>
      <DetailHead
        headingId={headingId}
        icon={goal.icon}
        colorIndex={goal.colorIndex}
        title={goal.name}
        subtitle={t('goals.inAccount', { name: goal.parentName })}
        trailing={<span className={styles.chip}>{t('goals.closedBadge')}</span>}
      />
      <div className={styles.goalTop}>
        <span className={styles.faded}>
          <TargetRing
            size={CLOSED_RING}
            ratio={goal.ratio}
            icon={goal.icon as IconName}
            colorIndex={goal.colorIndex}
          />
        </span>
        <div className={styles.goalFigures}>
          <AmountText
            minor={goal.saved}
            currency={currency}
            locale={locale}
            size="large"
            faintCents
          />
          <span className={styles.label}>
            {t('goals.ofTarget', { amount: money(goal.target) })} ·{' '}
            {t('goals.closedOn', { date: goal.closedOn })}
          </span>
          <p className={styles.sentence}>
            <Rich text={sentence} />
          </p>
        </div>
      </div>
      <div className={styles.actions}>
        <Button
          busy={pending}
          busyLabel={t('common.loading')}
          disabled={!goal.canRestore}
          onClick={restore}
        >
          {t('goals.restore')}
        </Button>
      </div>
      {goal.canRestore ? null : <p className={styles.small}>{t('goals.parentArchived')}</p>}
      {error === null ? null : (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {goal.spent > 0 ? <p className={styles.small}>{t('goals.restoreSpentNote')}</p> : null}
    </section>
  );
}
