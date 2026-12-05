import { autoBudgetName, budgetProgress, suggestBudgetAmount } from '../budgets';
import { cycleLength, type DateRange, elapsedDays } from '../cycle';
import type { LocalDate } from '../dates';
import type { Budget, Category } from '../entities';
import { type CategoryRef, type LedgerTx, spendingByCategory } from '../ledger';
import type { MinorDigits, MinorUnits } from '../money';
import { emptyBudgetForm } from './budgetForm';

/** The longest budget name (`budgetSchema`). */
const BUDGET_NAME_MAX = 40;

/**
 * What the categories of a draft budget spent in `range` up to today (§5.8): the category and its children, counted
 * expenses only. `range` is `budgetRange(period, current, today)`; a new budget follows the app period.
 */
export function budgetDraftSpent(input: {
  categoryIds: readonly string[];
  categories: readonly CategoryRef[];
  transactions: readonly LedgerTx[];
  range: DateRange;
  today: LocalDate;
}): MinorUnits {
  const spending = spendingByCategory(input.transactions, input.range, input.today);
  return budgetProgress(
    { categoryIds: [...input.categoryIds], amount: 1, alertThreshold: null },
    spending,
    input.categories,
    0,
  ).spent;
}

/** What the live box and the pace bar of the budget form say (redesign 3.5, mockup `liveBud`, `budBar`). */
export type BudgetDraftState = 'noCategory' | 'noLimit' | 'overLimit' | 'overPace' | 'inLine';

export interface BudgetDraftView {
  state: BudgetDraftState;
  spent: MinorUnits;
  limit: MinorUnits;
  /** spent / limit; 0 without a limit. The bar clamps it. */
  ratio: number;
  /** day / days: where the mark of «oggi» sits. */
  pace: number;
  /** «giorno {day} di {days}». */
  day: number;
  days: number;
}

const DRAFT = '__draft__';

/**
 * The draft against the limit, with the rules of a saved budget (§5.8): over the limit above it, over the pace above
 * the share of the period gone (`budgetProgress.overPace`, D19). `spent` is null while no category is chosen.
 */
export function budgetDraftView(input: {
  spent: MinorUnits | null;
  limit: MinorUnits;
  range: DateRange;
  today: LocalDate;
}): BudgetDraftView {
  const days = cycleLength(input.range);
  const day = elapsedDays(input.range, input.today);
  const pace = days === 0 ? 0 : day / days;
  const spent = input.spent ?? 0;
  const progress = budgetProgress(
    { categoryIds: [DRAFT], amount: input.limit, alertThreshold: null },
    new Map([[DRAFT, spent]]),
    [],
    pace,
  );
  const state: BudgetDraftState =
    input.spent === null
      ? 'noCategory'
      : input.limit <= 0
        ? 'noLimit'
        : progress.overLimit
          ? 'overLimit'
          : progress.overPace
            ? 'overPace'
            : 'inLine';
  return { state, spent, limit: input.limit, ratio: progress.ratio, pace, day, days };
}

/** The chips under «Limite per periodo» (redesign 3.5, D20). */
export interface BudgetLimitChoices {
  /** «Il solito»: `suggestBudgetAmount`, rounded to whole units. */
  usual: MinorUnits;
  /** «Un po’ meno»: 90 % of it, rounded to tens of units. Null when that is not less, or is zero. */
  less: MinorUnits | null;
}

/** Null without a usual amount, or when it rounds to zero. */
export function budgetLimitChoices(
  usual: MinorUnits | null,
  minorDigits: MinorDigits,
): BudgetLimitChoices | null {
  if (usual === null) return null;
  const unit = 10 ** minorDigits;
  const whole = Math.round(usual / unit) * unit;
  if (whole <= 0) return null;
  const ten = 10 * unit;
  const less = Math.round((usual * 0.9) / ten) * ten;
  return { usual: whole, less: less > 0 && less < whole ? less : null };
}

/**
 * «Il solito» and «Un po’ meno» for the categories that the form holds (review of redesign 3.5): the median of what
 * the whole set spent in each past period, children included (`suggestBudgetAmount`), then `budgetLimitChoices`.
 * `history` is `spendingByCategory` of each past period. Null with no category, no history or no usual spend.
 */
export function budgetUsualChoices(input: {
  history: readonly ReadonlyMap<string, MinorUnits>[];
  categoryIds: readonly string[];
  categories: readonly CategoryRef[];
  minorDigits: MinorDigits;
}): BudgetLimitChoices | null {
  return budgetLimitChoices(
    suggestBudgetAmount(input.history, input.categoryIds, input.categories),
    input.minorDigits,
  );
}

type SavedFields = Pick<
  Budget,
  'name' | 'categoryIds' | 'amount' | 'period' | 'alertThreshold' | 'rollover' | 'icon'
>;

/**
 * The stored fields of a budget saved by the redesign v2 form (D1), which shows only the category and the limit. A
 * new budget takes its name and icon from the category, and period, alert and rollover from `emptyBudgetForm`. An
 * edit keeps them; a name or an icon that came from the old categories follows the new ones.
 */
export function budgetSaveFields(input: {
  existing: Omit<SavedFields, 'amount'> | null;
  categoryIds: readonly string[];
  limit: MinorUnits;
  categories: readonly Pick<Category, 'id' | 'name' | 'icon'>[];
  /** «e» of «Spesa e Svago» (`common.and`). */
  conjunction: string;
}): SavedFields {
  const { existing, categories, conjunction } = input;
  const namesOf = (ids: readonly string[]) =>
    ids.flatMap((id) => categories.find((category) => category.id === id)?.name ?? []);
  const iconOf = (ids: readonly string[]) =>
    categories.find((category) => category.id === ids[0])?.icon ?? 'target';
  const name = autoBudgetName(namesOf(input.categoryIds), conjunction).slice(0, BUDGET_NAME_MAX);
  const icon = iconOf(input.categoryIds);
  if (existing === null) {
    const defaults = emptyBudgetForm();
    return {
      name,
      categoryIds: [...input.categoryIds],
      amount: input.limit,
      period: defaults.period,
      alertThreshold: defaults.alertThreshold,
      rollover: defaults.rollover,
      icon,
    };
  }
  const oldName = autoBudgetName(namesOf(existing.categoryIds), conjunction).slice(
    0,
    BUDGET_NAME_MAX,
  );
  // Only the saved fields: a caller may pass a whole `Budget`, and its id and stamps must not leak into a patch.
  return {
    name: existing.name === oldName ? name : existing.name,
    categoryIds: [...input.categoryIds],
    amount: input.limit,
    period: existing.period,
    alertThreshold: existing.alertThreshold,
    rollover: existing.rollover,
    icon: existing.icon === iconOf(existing.categoryIds) ? icon : existing.icon,
  };
}
