import type { LocalDate } from '../dates';
import { ACCOUNT_NAME_MAX, type Account } from '../entities';
import {
  MAX_AMOUNT_SIGNIFICANT_DIGITS,
  type MinorDigits,
  type MinorUnits,
  minorToAmountBuffer,
  parseMinorUnits,
} from '../money';
import { goalDeadlineDate } from './goalDraft';
import type { GoalFormValues } from './goalForm';

export const GOAL_PRESET_KEYS = ['emergency', 'trip', 'purchase', 'other'] as const;
export type GoalPresetKey = (typeof GOAL_PRESET_KEYS)[number];

/** A preset of «Per cosa» and of the empty «Obiettivi» (redesign 3.5, mockup `forms.js` 39–42). */
export interface GoalPreset {
  key: GoalPresetKey;
  /** The chip and the tile: «Fondo emergenza», «Un viaggio», «Un acquisto», «Altro». */
  label: string;
  /** What the preset writes in «Nome». Empty: the field keeps what the user typed. */
  name: string;
  /** Minor units; null for a preset with no figure of its own. */
  amount: MinorUnits | null;
  /** An `IconName` of `@saldo/ui`, and the palette index of its colour, as the mockup draws them. */
  icon: 'shield' | 'plane' | 'bag' | 'target';
  colorIndex: number;
  /** The «Entro» chip the preset picks; null keeps the current one. */
  deadline: 'none' | '6m' | '1y' | null;
  /** `savings`: the first savings account becomes «In quale conto». Null keeps the current one. */
  parent: 'savings' | null;
}

/**
 * The four presets (D5): the emergency fund has a target (`emergencyFundTarget`) and lives in a savings account;
 * trip, purchase and other have no figure of their own.
 */
export function goalPresets(input: {
  text: { emergency: string; trip: string; tripName: string; purchase: string; other: string };
  emergency: MinorUnits | null;
}): GoalPreset[] {
  const { text } = input;
  return [
    {
      key: 'emergency',
      label: text.emergency,
      name: text.emergency,
      amount: input.emergency,
      icon: 'shield',
      colorIndex: 22,
      deadline: '1y',
      parent: 'savings',
    },
    {
      key: 'trip',
      label: text.trip,
      name: text.tripName,
      amount: null,
      icon: 'plane',
      colorIndex: 10,
      deadline: '6m',
      parent: null,
    },
    {
      key: 'purchase',
      label: text.purchase,
      name: '',
      amount: null,
      icon: 'bag',
      colorIndex: 7,
      deadline: 'none',
      parent: null,
    },
    {
      key: 'other',
      label: text.other,
      name: '',
      amount: null,
      icon: 'target',
      colorIndex: 17,
      deadline: null,
      parent: null,
    },
  ];
}

/**
 * The params of a preset's link (web query, phone route). `goalPresetOf` reads the preset back; `goalPrefill`
 * still reads the name and the target, for a link written before 3.5.
 */
export function goalPresetParams(preset: GoalPreset): Record<string, string> {
  return {
    preset: preset.key,
    ...(preset.name === '' ? {} : { name: preset.name }),
    ...(preset.amount === null || preset.amount <= 0 ? {} : { target: String(preset.amount) }),
  };
}

/** The preset of a link, or null. The params are user input: anything but one known key is ignored. */
export function goalPresetOf(
  params: Partial<Record<string, string | readonly string[] | undefined>>,
): GoalPresetKey | null {
  const value = params.preset;
  return typeof value === 'string' && (GOAL_PRESET_KEYS as readonly string[]).includes(value)
    ? (value as GoalPresetKey)
    : null;
}

/** The form after a tap on a preset chip (D5). A preset never clears what it has no value for. */
export function applyGoalPreset(
  values: GoalFormValues,
  preset: GoalPreset,
  context: {
    today: LocalDate;
    minorDigits: MinorDigits;
    /** `pocketParentCandidates`: where a goal may live. */
    candidates: readonly Pick<Account, 'id' | 'type'>[];
  },
): GoalFormValues {
  const savings = context.candidates.find((account) => account.type === 'savings');
  return {
    ...values,
    name: preset.name === '' ? values.name : preset.name,
    icon: preset.icon,
    colorIndex: preset.colorIndex,
    buffer:
      preset.amount === null || preset.amount <= 0
        ? values.buffer
        : minorToAmountBuffer(preset.amount, context.minorDigits),
    deadline:
      preset.deadline === null
        ? values.deadline
        : preset.deadline === 'none'
          ? null
          : goalDeadlineDate(preset.deadline, context.today),
    parentAccountId:
      preset.parent === 'savings' && savings !== undefined ? savings.id : values.parentAccountId,
  };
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
