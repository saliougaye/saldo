import type { DateRange } from '../cycle';
import type { LocalDate } from '../dates';
import type { AccountType } from '../entities';
import { type DefaultAccountName, firstRunAccountName } from '../firstRunDraft';
import type { MinorUnits } from '../money';
import { currentPeriod, type PeriodKind } from '../period';
import { PICKABLE_SEED_CATEGORIES } from '../seed';

/** How many category icons the preview shows before «+N» (`preview()` in the mockup). */
export const FIRST_RUN_PREVIEW_ICONS = 8;

export interface FirstRunCategoryIcon {
  key: string;
  /** An `IconName` of `@saldo/ui`; each app checks it, as for `SEED_CATEGORIES`. */
  icon: string;
  colorIndex: number;
}

export interface FirstRunSummaryInput {
  periodKind: PeriodKind;
  cycleStartDay: number;
  today: LocalDate;
  /** The name field as it is: empty means the default of the type. */
  accountName: string;
  accountType: AccountType;
  /** The balance step's amount in minor units (`amountBufferToMinor`). */
  openingBalance: MinorUnits;
  selectedCategoryKeys: readonly string[];
  defaultName: DefaultAccountName;
}

export interface FirstRunSummary {
  /** The period that the answers give, today. */
  range: DateRange;
  /** «giorno {{elapsed}} di {{length}}» (`home.dayOf`, A5). */
  elapsed: number;
  length: number;
  /** The account row of the preview, and «{{account}} con {{amount}}» of «Tutto pronto». */
  account: { name: string; type: AccountType; balance: MinorUnits };
  /** The selected tiles in seed order, at most `FIRST_RUN_PREVIEW_ICONS`. */
  categories: FirstRunCategoryIcon[];
  /** «+N» after the icons: 0 when every selected tile has an icon. */
  moreCategories: number;
  /** «{{count}} categorie» of «Tutto pronto». */
  categoryCount: number;
}

/**
 * What the web preview and «Tutto pronto» show (redesign 3.7, E6, A5). Only the 12 tiles of §4.2 count as a
 * choice: the hidden seed rows are always created and are not counted.
 */
export function firstRunSummary(input: FirstRunSummaryInput): FirstRunSummary {
  const period = currentPeriod(
    { kind: input.periodKind, startDay: input.cycleStartDay },
    input.today,
  );
  const selected = new Set(input.selectedCategoryKeys);
  const picked = PICKABLE_SEED_CATEGORIES.filter((category) => selected.has(category.nameKey)).map(
    (category) => ({ key: category.nameKey, icon: category.icon, colorIndex: category.colorIndex }),
  );
  return {
    range: period.range,
    elapsed: period.elapsed,
    length: period.length,
    account: {
      name: firstRunAccountName(input.accountName, input.accountType, input.defaultName),
      type: input.accountType,
      balance: input.openingBalance,
    },
    categories: picked.slice(0, FIRST_RUN_PREVIEW_ICONS),
    moreCategories: Math.max(picked.length - FIRST_RUN_PREVIEW_ICONS, 0),
    categoryCount: picked.length,
  };
}
