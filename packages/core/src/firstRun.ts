import type { PeriodKind } from './period';

/**
 * One screen of the first run (redesign 3.7, E7). The phone's own screens before the chooser (welcome, server) are
 * not steps: they decide where the data lives, not what it is.
 */
export type FirstRunStep =
  | 'start'
  | 'period'
  | 'cycleDay'
  | 'account'
  | 'balance'
  | 'categories'
  | 'importCurrency'
  | 'importFile'
  | 'importBalances'
  | 'permissions'
  | 'done';

export type FirstRunPlatform = 'web' | 'phone';

/** «Da zero» or «Importa un export». «Ripristina un backup» leaves the first run, so it has no path. */
export type FirstRunPath = 'fresh' | 'import';

export interface FirstRunStepsInput {
  platform: FirstRunPlatform;
  path: FirstRunPath;
  periodKind: PeriodKind;
}

/** «Passo {{current}} di {{total}}» of the dots. */
export interface StepPosition {
  current: number;
  total: number;
}

/** What the big button of a step does. */
export type FirstRunAction = 'next' | 'finish' | 'home';

/**
 * The steps of the first run, in order (redesign 3.7, E7). The cycle day is a step of its own, only for the pay
 * cycle. The import path has the currency, the file (its own wizard: File, Colonne, Anteprima) and the balances in
 * place of the account, the balance and the categories. Only the phone asks for permissions.
 */
export function firstRunSteps({ platform, path, periodKind }: FirstRunStepsInput): FirstRunStep[] {
  const steps: FirstRunStep[] = ['start', 'period'];
  if (periodKind === 'cycle') steps.push('cycleDay');
  if (path === 'fresh') steps.push('account', 'balance', 'categories');
  else steps.push('importCurrency', 'importFile', 'importBalances');
  if (platform === 'phone') steps.push('permissions');
  steps.push('done');
  return steps;
}

/**
 * The dot of a step (A1): the chooser is dot 1, «Tutto pronto» has none. Null also for a step that the path does
 * not have.
 */
export function firstRunStepPosition(
  steps: readonly FirstRunStep[],
  step: FirstRunStep,
): StepPosition | null {
  if (step === 'done') return null;
  const index = steps.indexOf(step);
  if (index < 0) return null;
  return { current: index + 1, total: steps.filter((entry) => entry !== 'done').length };
}

/**
 * A2: the step before «Tutto pronto» writes, and its button reads «Inizia». «Tutto pronto» goes to Home. Every
 * other step goes on.
 */
export function firstRunStepAction(
  steps: readonly FirstRunStep[],
  step: FirstRunStep,
): FirstRunAction {
  if (step === 'done') return 'home';
  const index = steps.indexOf(step);
  return index >= 0 && steps[index + 1] === 'done' ? 'finish' : 'next';
}

export function nextFirstRunStep(
  steps: readonly FirstRunStep[],
  step: FirstRunStep,
): FirstRunStep | null {
  const index = steps.indexOf(step);
  return index < 0 ? null : (steps[index + 1] ?? null);
}

/**
 * «Indietro». The chooser has no step before it (the phone's way back to the welcome is the app's own), and
 * «Tutto pronto» has none: the write is done (A2).
 */
export function previousFirstRunStep(
  steps: readonly FirstRunStep[],
  step: FirstRunStep,
): FirstRunStep | null {
  if (step === 'done') return null;
  const index = steps.indexOf(step);
  return index <= 0 ? null : (steps[index - 1] ?? null);
}
