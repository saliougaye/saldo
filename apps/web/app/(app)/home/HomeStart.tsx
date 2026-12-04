// apps/web/app/(app)/home/HomeStart.tsx
'use client';

import type { StartStep, StartStepKey } from '@saldo/core';
import type { Translate } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { NEW_GOAL_HREF } from '../../../src/features/accounts/goalLinks';
import { AppLink } from '../../../src/ui/AppLink';
import { Icon } from '../../../src/ui/Icon';
import styles from './home.module.css';
import { useHome } from './homeContext';

/** Where a step that is not done goes. The transaction step opens the composer in place. */
const STEP_HREF: Record<Exclude<StartStepKey, 'transaction'>, string> = {
  account: '/accounts?new',
  budget: '/profile/budgets?new',
  goal: NEW_GOAL_HREF,
};

const TITLE_KEY: Record<StartStepKey, string> = {
  account: 'home.stepAccount',
  transaction: 'home.stepTransaction',
  budget: 'home.stepBudget',
  goal: 'home.stepGoal',
};

/** Whether «Per iniziare» shows: the server's rule, then the «Nascondi» of this browser. */
export function useStartShows(): boolean {
  const { startHidden } = useHome();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.home.gettingStarted.queryOptions());
  return data.show && !(startHidden && data.canHide);
}

/**
 * «Per iniziare» (mockup `checklist`, line 1110): the four first steps, with their progress. The first step
 * that is not done has the filled button. «Nascondi» shows once two steps are done.
 */
export function HomeStart() {
  const { t, hideStart } = useHome();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.home.gettingStarted.queryOptions());
  const shows = useStartShows();
  if (!shows) return null;
  const next = data.steps.findIndex((step) => !step.done);
  const count = data.steps.length;

  return (
    <section className={styles.start} aria-labelledby="home-start-title">
      <div className={styles.startHead}>
        <h2 id="home-start-title">{t('home.startTitle')}</h2>
        <span className={styles.calMeta}>
          {t('home.startProgress', { done: data.done, count })}
        </span>
        {data.canHide ? (
          <button type="button" className={styles.startHide} onClick={hideStart}>
            {t('home.startHide')}
          </button>
        ) : null}
      </div>
      <div className={styles.progress} aria-hidden="true">
        <i style={{ width: `${count === 0 ? 0 : (data.done / count) * 100}%` }} />
      </div>
      <ol className={styles.steps}>
        {data.steps.map((step, index) => (
          <Step
            key={step.key}
            step={step}
            index={index}
            next={index === next}
            accountName={data.firstAccount?.name ?? null}
          />
        ))}
      </ol>
    </section>
  );
}

function Step({
  step,
  index,
  next,
  accountName,
}: {
  step: StartStep;
  index: number;
  next: boolean;
  accountName: string | null;
}) {
  const { t, openAdd } = useHome();
  const body = stepBody(step, accountName, t);
  const buttonClass = `${styles.button} ${styles.buttonLarge} ${next ? styles.buttonInk : styles.buttonGhost}`;
  const classes = [styles.step, step.done ? styles.stepDone : '', next ? styles.stepNext : ''].join(
    ' ',
  );
  return (
    <li className={classes}>
      <span className={styles.check} aria-hidden="true">
        {step.done ? <Icon name="check" size={13} /> : index + 1}
      </span>
      <div>
        <div className={styles.stepTitle}>{t(TITLE_KEY[step.key])}</div>
        {body === null ? null : <div className={styles.stepBody}>{body}</div>}
      </div>
      {step.done ? null : step.key === 'transaction' ? (
        <button type="button" className={buttonClass} onClick={openAdd}>
          {t('home.stepTransactionAction')}
        </button>
      ) : (
        <AppLink className={buttonClass} href={STEP_HREF[step.key]}>
          {step.key === 'account'
            ? t('accounts.newAccount')
            : step.key === 'budget'
              ? t('home.stepBudgetAction')
              : t('home.stepGoalAction')}
        </AppLink>
      )}
    </li>
  );
}

function stepBody(step: StartStep, accountName: string | null, t: Translate): string | null {
  if (step.key === 'account') {
    return step.done && accountName !== null
      ? t('home.stepAccountDone', { name: accountName })
      : null;
  }
  if (step.key === 'transaction') return t('home.stepTransactionBody');
  if (step.key === 'budget') return t('home.stepBudgetBody');
  return t('home.stepGoalBody');
}
