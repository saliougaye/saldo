import type { StepPosition } from './firstRun';

/** One screen of «Registrati» (§17.1.7). `identity` is «Crea il tuo account»: the name and the email. */
export type RegisterStep = 'invite' | 'identity' | 'passkey';

/**
 * The steps of «Registrati» (redesign 3.7, E1): the invite code first, only where the server asks for one, then the
 * name and the email, then the passkey. The server still checks the invite before the email, so «email già usata»
 * shows only behind a usable code.
 */
export function registerSteps(requiresInvite: boolean): RegisterStep[] {
  return requiresInvite ? ['invite', 'identity', 'passkey'] : ['identity', 'passkey'];
}

export function registerStepAfter(
  steps: readonly RegisterStep[],
  current: RegisterStep,
): RegisterStep | null {
  const index = steps.indexOf(current);
  return index < 0 ? null : (steps[index + 1] ?? null);
}

export function registerStepBefore(
  steps: readonly RegisterStep[],
  current: RegisterStep,
): RegisterStep | null {
  const index = steps.indexOf(current);
  return index <= 0 ? null : (steps[index - 1] ?? null);
}

/** «Passo {{current}} di {{total}}» of the dots. Null for a step that the server does not have. */
export function registerStepPosition(
  steps: readonly RegisterStep[],
  step: RegisterStep,
): StepPosition | null {
  const index = steps.indexOf(step);
  return index < 0 ? null : { current: index + 1, total: steps.length };
}

/** The step that a refusal belongs to, by the code that the server sends (A9: a `Map`, so `toString` has none). */
const ERROR_OWNER: ReadonlyMap<string, RegisterStep> = new Map<string, RegisterStep>([
  ['email_taken', 'identity'],
  ['email_required', 'identity'],
  ['display_name_required', 'identity'],
  ['invalid_invite', 'invite'],
]);

/**
 * «Ogni errore sta nel passo dove nasce» (§17.1.7). An owner that the steps no longer have (the server stopped
 * asking for an invite) goes to the first step. Anything that the steps did not cause (a closed server, a cancelled
 * ceremony, a rate limit) stays where the ceremony runs: the last step.
 */
export function registerStepForError(
  code: string | undefined,
  steps: readonly RegisterStep[],
): RegisterStep {
  const owner = code === undefined ? undefined : ERROR_OWNER.get(code);
  if (owner === undefined) return steps[steps.length - 1] ?? 'passkey';
  return steps.includes(owner) ? owner : (steps[0] ?? 'identity');
}
