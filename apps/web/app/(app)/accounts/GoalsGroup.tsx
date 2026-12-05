'use client';

import type { IconName } from '@saldo/ui';
import type { QueryClient } from '@tanstack/react-query';
import { useCallback, useId } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type { GoalRowView, OverviewSection } from '../../../src/features/accounts/accountsSections';
import { NEW_GOAL_HREF } from '../../../src/features/accounts/goalLinks';
import { AppLink as Link } from '../../../src/ui/AppLink';
import { Icon } from '../../../src/ui/Icon';
import { MoreRow, MoreRowLabel, moreRowLinkClassName } from '../../../src/ui/MoreRow';
import { PickTileBody, pickTileClassName } from '../../../src/ui/PickTile';
import { TargetRing } from '../../../src/ui/TargetRing';
import { useIntentPrefetch } from '../../../src/ui/useIntentPrefetch';
import { VisuallyHidden } from '../../../src/ui/VisuallyHidden';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/** H9, W9: the ring of a goal row. */
const GOAL_ROW_RING = 40;

/** «Obiettivi» (mockup `goalsBox`, `goalRow`): the open goals, or the presets of a first goal. */
export function GoalsGroup({ overview }: { overview: OverviewSection }) {
  const { t, plural, url } = useAccounts();
  const titleId = useId();
  const { behind, reached } = overview.goalStatus;
  const selected = url.selection?.kind === 'goal' ? url.selection.id : null;
  return (
    <section className={styles.group} aria-labelledby={titleId}>
      <div className={styles.groupHead}>
        <h2 className={styles.groupTitle} id={titleId}>
          {t('goals.title')}
        </h2>
        {overview.goals.length === 0 ? null : (
          <span className={styles.meta}>
            {behind > 0 ? (
              <span className={styles.over}>{plural('goals.behind', behind)}</span>
            ) : null}
            {behind > 0 && reached > 0 ? ' · ' : null}
            {reached > 0 ? plural('goals.reached', reached) : null}
          </span>
        )}
        {overview.goals.length === 0 || !overview.canAddGoal ? null : (
          <Link className={styles.headLink} href={NEW_GOAL_HREF}>
            <Icon name="plus" size={14} />
            {t('goals.newGoal')}
          </Link>
        )}
      </div>
      {overview.goals.length === 0 ? (
        <div className={styles.goalsEmpty}>
          <p className={styles.lead}>{t('goals.emptyBody')}</p>
          {overview.canAddGoal ? (
            <>
              <div className={styles.tilesOne}>
                {overview.presets.map((preset) => (
                  <Link key={preset.key} className={pickTileClassName} href={preset.href}>
                    <PickTileBody
                      icon={preset.icon}
                      colorIndex={preset.colorIndex}
                      round
                      title={preset.name}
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
            </>
          ) : null}
        </div>
      ) : (
        <ul className={styles.rows}>
          {overview.goals.map((goal) => (
            <li key={goal.id}>
              <GoalRow goal={goal} pressed={goal.id === selected} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function GoalRow({ goal, pressed }: { goal: GoalRowView; pressed: boolean }) {
  const { t, url, narrow, focus } = useAccounts();
  const trpc = useTRPC();
  const prefetch = useCallback(
    (client: QueryClient) => {
      void client.prefetchQuery(trpc.accounts.goal.queryOptions({ id: goal.id }));
    },
    [trpc, goal.id],
  );
  const intent = useIntentPrefetch(prefetch);
  return (
    <button
      type="button"
      className={styles.row}
      aria-pressed={pressed}
      data-row={`g:${goal.id}`}
      onClick={() => {
        if (narrow) focus.requestDetail();
        url.select({ kind: 'goal', id: goal.id, view: 'detail' });
      }}
      {...intent}
    >
      <VisuallyHidden>{goal.label}</VisuallyHidden>
      <TargetRing
        size={GOAL_ROW_RING}
        ratio={goal.ratio}
        pace={goal.pace}
        tone={goal.tone}
        icon={goal.icon as IconName}
        colorIndex={goal.colorIndex}
      />
      <span className={styles.rowText} aria-hidden="true">
        <span className={styles.rowName}>{goal.name}</span>
        <span className={styles.rowSub}>{goal.subtitle}</span>
      </span>
      <span className={styles.rowAmount} aria-hidden="true">
        <b>{t('targets.percent', { value: Math.round(goal.ratio * 100) })}</b>
        <span
          className={`${styles.rowSubAmount} ${goal.tone === 'over' ? styles.over : goal.tone === 'done' ? styles.pos : ''}`}
        >
          {goal.status}
        </span>
      </span>
    </button>
  );
}
