import { ACCOUNT_NAME_MAX } from '../entities';
import {
  MAX_AMOUNT_SIGNIFICANT_DIGITS,
  type MinorDigits,
  type MinorUnits,
  minorToAmountBuffer,
  parseMinorUnits,
} from '../money';
import type { GoalFormValues } from './goalForm';

export type GoalPresetKey = 'emergency' | 'holiday' | 'car';

/** A goal preset of the empty «Obiettivi» (redesign 3.4): the new goal form with a name, and a target. */
export interface GoalPreset {
  key: GoalPresetKey;
  name: string;
  /** Minor units; null for a preset with no figure of its own. */
  amount: MinorUnits | null;
  /** The tile's glyph (an `IconName` of `@saldo/ui`) and the palette index of its colour, as the design draws them. */
  icon: 'shield' | 'plane' | 'car';
  colorIndex: number;
}

/** The three presets: the emergency fund has a target (`emergencyFundTarget`), holiday and car have none. */
export function goalPresets(input: {
  /** The names of emergency fund, holiday and car, in that order. */
  names: readonly [string, string, string];
  emergency: MinorUnits | null;
}): GoalPreset[] {
  const [emergency, holiday, car] = input.names;
  return [
    { key: 'emergency', name: emergency, amount: input.emergency, icon: 'shield', colorIndex: 14 },
    { key: 'holiday', name: holiday, amount: null, icon: 'plane', colorIndex: 11 },
    { key: 'car', name: car, amount: null, icon: 'car', colorIndex: 2 },
  ];
}

/** The params of a preset's link (web query, phone route): `goalPrefill` reads them back. */
export function goalPresetParams(preset: GoalPreset): Record<string, string> {
  return preset.amount === null || preset.amount <= 0
    ? { name: preset.name }
    : { name: preset.name, target: String(preset.amount) };
}

/** Cuts a name to the limit of the schema, in UTF-16 units, without leaving half of a surrogate pair. */
function cutName(name: string): string {
  const cut = name.slice(0, ACCOUNT_NAME_MAX);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

/**
 * What a preset's link puts in the new goal form. The params are user input: a name is trimmed and cut to
 * `ACCOUNT_NAME_MAX`; a target must be a whole number of minor units above zero that the keypad can hold
 * (`MAX_AMOUNT_SIGNIFICANT_DIGITS`), else it is dropped. A repeated param and any other key are ignored.
 * Undefined when nothing is left.
 */
export function goalPrefill(
  params: Partial<Record<string, string | readonly string[] | undefined>>,
  minorDigits: MinorDigits,
): Partial<GoalFormValues> | undefined {
  const name = typeof params.name === 'string' ? cutName(params.name.trim()).trim() : '';
  const minor = typeof params.target === 'string' ? parseMinorUnits(params.target) : null;
  const target =
    minor !== null && minor > 0 && minor < 10 ** MAX_AMOUNT_SIGNIFICANT_DIGITS
      ? minorToAmountBuffer(minor, minorDigits)
      : '';
  if (name === '' && target === '') return undefined;
  return { ...(name === '' ? {} : { name }), ...(target === '' ? {} : { buffer: target }) };
}
