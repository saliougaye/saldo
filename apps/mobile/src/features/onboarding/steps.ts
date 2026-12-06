import {
  type DefaultAccountName,
  type FirstRunAction,
  type FirstRunStep,
  firstRunStepAction,
  firstRunStepPosition,
  firstRunSteps,
  nextFirstRunStep,
  type PeriodKind,
  type StepPosition,
} from '@saldo/core';
import { type Href, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useOnboarding } from './state';

/**
 * The phone route of each first-run step (plan 3.7a, «Interfaces»). The order of the steps is core's
 * (`firstRunSteps`); this map only says where each one lives.
 */
export const FIRST_RUN_ROUTES: Record<FirstRunStep, Href> = {
  start: '/start',
  period: '/period',
  cycleDay: '/cycle-day',
  account: '/account-details',
  balance: '/balance',
  categories: '/categories',
  importCurrency: '/import-currency',
  importFile: '/import-file',
  importBalances: '/import-balances',
  permissions: '/permissions',
  done: '/done',
};

export interface FirstRunStepView {
  /** The dots. Null on «Tutto pronto» (A1). */
  position: StepPosition | null;
  action: FirstRunAction;
  /** «Inizia» on the step that writes (A2), «Vai alla Home» on «Tutto pronto», «Continua» elsewhere. */
  actionLabel: string;
  /** Pushes the route of the next step. Does nothing on «Tutto pronto». */
  goNext: () => void;
}

/**
 * What a step needs from the order of the first run (redesign 3.7, E7). `periodKind` is for the period step, whose
 * answer is not in the draft yet: the pay cycle adds the cycle-day step, so the dots and the next step follow the
 * tile the user taps.
 */
export function useFirstRunStep(step: FirstRunStep, periodKind?: PeriodKind): FirstRunStepView {
  const router = useRouter();
  const { t } = useTranslation();
  const { draft } = useOnboarding();
  const steps = firstRunSteps({
    platform: 'phone',
    path: draft.path,
    periodKind: periodKind ?? draft.periodKind,
  });
  const action = firstRunStepAction(steps, step);
  const next = nextFirstRunStep(steps, step);
  return {
    position: firstRunStepPosition(steps, step),
    action,
    actionLabel:
      action === 'finish'
        ? t('common.start')
        : action === 'home'
          ? t('onboarding.goHome')
          : t('common.continue'),
    goNext: () => {
      if (next !== null) router.push(FIRST_RUN_ROUTES[next]);
    },
  };
}

/** The «Nome» placeholder of «Nuovo conto» for a type: the name that follows the type (A3). */
export function useDefaultAccountName(): DefaultAccountName {
  const { t } = useTranslation();
  return useCallback((type) => t(`accounts.namePlaceholder.${type}`), [t]);
}
