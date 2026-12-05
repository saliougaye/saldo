import {
  emptyForm,
  type GoalFormValues,
  type LocalDate,
  type MinorDigits,
  minorToAmountBuffer,
  type TransactionFormValues,
} from '@saldo/core';
import type { IconName } from '@saldo/ui';

/**
 * «Accantona» / «Preleva» (§5.14): the ordinary transfer sheet, filled like «Salda carta»
 * (`settlementForm` reads these keys), with the amount left to the user.
 */
export function goalTransferParams(
  fromAccountId: string,
  toAccountId: string,
  description: string,
): Record<string, string> {
  return { settleTo: toAccountId, from: fromAccountId, description };
}

/** «Registra la spesa»: an expense from the goal for its whole balance; saving it closes the goal. */
export function goalExpenseParams(
  goalId: string,
  amount: number,
  description: string,
): Record<string, string> {
  return { closeGoal: goalId, amount: String(amount), description };
}

export function goalExpenseForm(
  params: Partial<Record<string, string | string[]>>,
  today: LocalDate,
  minorDigits: MinorDigits,
): { values: TransactionFormValues; closeGoalId: string } | null {
  const read = (key: string) => {
    const value = params[key];
    return typeof value === 'string' ? value : undefined;
  };
  const goalId = read('closeGoal');
  if (goalId === undefined || goalId.length === 0) return null;
  const amount = Number(read('amount'));
  return {
    closeGoalId: goalId,
    values: {
      ...emptyForm(today, goalId),
      kind: 'expense',
      buffer:
        Number.isInteger(amount) && amount > 0 ? minorToAmountBuffer(amount, minorDigits) : '',
      description: read('description') ?? '',
    },
  };
}

/** A goal preset of the empty «Obiettivi» card (redesign 3.4): the new goal form with a name, and a target. */
export interface GoalPreset {
  key: 'emergency' | 'holiday' | 'car';
  name: string;
  /** Minor units; null for a preset with no figure of its own. */
  amount: number | null;
  /** The tile's glyph and the palette index of its colour, as the web draws them. */
  icon: IconName;
  colorIndex: number;
}

/** The three presets: the emergency fund has a target (`emergencyFundTarget`), holiday and car have none. */
export function goalPresets(input: {
  /** The names of emergency fund, holiday and car, in that order. */
  names: readonly [string, string, string];
  emergency: number | null;
}): GoalPreset[] {
  const [emergency, holiday, car] = input.names;
  return [
    { key: 'emergency', name: emergency, amount: input.emergency, icon: 'shield', colorIndex: 14 },
    { key: 'holiday', name: holiday, amount: null, icon: 'plane', colorIndex: 11 },
    { key: 'car', name: car, amount: null, icon: 'car', colorIndex: 2 },
  ];
}

/** The route params of a preset: `goal/new` reads them back with `goalPrefill`. */
export function goalPresetParams(preset: GoalPreset): Record<string, string> {
  return preset.amount === null || preset.amount <= 0
    ? { name: preset.name }
    : { name: preset.name, target: String(preset.amount) };
}

/** The longest account or goal name (`entities.ts`). */
const NAME_MAX = 60;

/**
 * What a preset puts in the new goal form. A route param is user input: the name is cut to its limit, and the
 * target must be a whole number of minor units above zero, else it is dropped.
 */
export function goalPrefill(
  params: Partial<Record<string, string | string[]>>,
  minorDigits: MinorDigits,
): Partial<GoalFormValues> {
  const name = typeof params.name === 'string' ? params.name.trim().slice(0, NAME_MAX) : '';
  const target =
    typeof params.target === 'string' && /^[1-9]\d{0,14}$/.test(params.target)
      ? minorToAmountBuffer(Number(params.target), minorDigits)
      : '';
  return { ...(name === '' ? {} : { name }), ...(target === '' ? {} : { buffer: target }) };
}
