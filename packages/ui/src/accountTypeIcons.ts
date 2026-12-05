import type { AccountType } from '@saldo/core';
import type { IconName } from './icons';

/**
 * The glyph an account type is drawn with where no account exists yet to carry its own icon: the
 * onboarding tiles, and the first account that onboarding creates — on the phone and on the web.
 * Both cards share `card`; the type's label is what tells them apart.
 */
export const accountTypeIcons = {
  cash: 'coins',
  checking: 'landmark',
  debit_card: 'card',
  credit_card: 'card',
  savings: 'piggy',
  investment: 'trend',
  pocket: 'target',
} as const satisfies Record<AccountType, IconName>;

/** The palette index of each type's colour on «Che conto vuoi aggiungere?» (redesign 3.5, mockup `f-type`). */
export const accountTypeColorIndex = {
  cash: 12,
  checking: 5,
  debit_card: 4,
  credit_card: 7,
  savings: 3,
  investment: 17,
  pocket: 17,
} as const satisfies Record<AccountType, number>;

/** «Colore e icona» of the account and goal forms (D14): eight indices of `categoryColors`. */
export const FORM_SWATCH_INDEXES = [5, 7, 12, 3, 17, 10, 4, 0] as const;

/** The six icons of the account form (D14). */
export const ACCOUNT_FORM_ICONS = [
  'landmark',
  'card',
  'coins',
  'piggy',
  'trend',
  'wallet',
] as const satisfies readonly IconName[];

/** The icons of the goal form: the four of the presets, then two more. */
export const GOAL_FORM_ICONS = [
  'target',
  'shield',
  'plane',
  'bag',
  'car',
  'house',
] as const satisfies readonly IconName[];

/** A choice list with the stored value at the end when it is not in it: a picker never hides what is saved. */
export function withCurrent<T>(options: readonly T[], current: T): T[] {
  return options.includes(current) ? [...options] : [...options, current];
}
