import type { AccountType } from './entities';
import type { CurrencyCode } from './money';
import type { PeriodKind } from './period';
import { PICKABLE_SEED_CATEGORIES } from './seed';

/**
 * The four type tiles of «Il tuo primo conto» (redesign 3.7, E10), in the order of the mockup. A credit card needs
 * its close and charge days and a payment account (redesign 3.5), and an investment is not spendable: both come
 * later, from «Nuovo conto». The server's schema of the first run takes only these four.
 */
export const FIRST_RUN_ACCOUNT_TYPES = [
  'checking',
  'debit_card',
  'cash',
  'savings',
] as const satisfies readonly AccountType[];

export type FirstRunAccountType = (typeof FIRST_RUN_ACCOUNT_TYPES)[number];

export interface FirstRunDefaults {
  periodKind: PeriodKind;
  /** Read only when the user picks the pay cycle. Inside `CYCLE_START_DAY_CHOICES`. */
  cycleStartDay: number;
  currency: CurrencyCode;
  accountType: FirstRunAccountType;
  /** Every tile of §4.2 (E11). */
  selectedCategoryKeys: readonly string[];
}

/**
 * What a first run starts with, on both apps: the calendar month (§5.2, E8), day 27 for a pay cycle, euro, a
 * checking account and the 12 categories of §4.2, all selected (E11). The account name is not here: it is the
 * translated default of the type (`accountNameForType`).
 */
export const FIRST_RUN_DEFAULTS: FirstRunDefaults = {
  periodKind: 'month',
  cycleStartDay: 27,
  currency: 'EUR',
  accountType: 'checking',
  selectedCategoryKeys: PICKABLE_SEED_CATEGORIES.map((category) => category.nameKey),
};

/** The default name of a type. Each app resolves `accounts.namePlaceholder.<type>` (A3). */
export type DefaultAccountName = (type: AccountType) => string;

/**
 * The name field after a tap on a type tile (E10): it follows the type until the user types a name. A field that
 * is empty, or that still holds the default of the old type, takes the default of the new one. A typed name stays
 * exactly as typed.
 */
export function accountNameForType(input: {
  name: string;
  from: AccountType;
  to: AccountType;
  defaultName: DefaultAccountName;
}): string {
  const typed = input.name.trim();
  if (typed.length === 0 || typed === input.defaultName(input.from).trim()) {
    return input.defaultName(input.to);
  }
  return input.name;
}

/** The name that the write stores: the typed name trimmed, or the default of the type when it is empty (A3). */
export function firstRunAccountName(
  name: string,
  type: AccountType,
  defaultName: DefaultAccountName,
): string {
  const typed = name.trim();
  return typed.length > 0 ? typed : defaultName(type);
}
