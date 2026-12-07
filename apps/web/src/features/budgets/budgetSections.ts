import {
  type BudgetLimitChoices,
  type BudgetView,
  budgetDraftSpent,
  budgetRange,
  budgetSuggestions,
  budgetUsualChoices,
  categorySpendHistory,
  type DateRange,
  getCurrency,
  HISTORY_WINDOW,
  type LocalDate,
  type MinorDigits,
  minorToAmountBuffer,
  periodHistory,
  takenCategoryIds,
} from '@saldo/core';
import { formatMoneyParts } from '@saldo/i18n/format';
import type { FinanceScope } from '../../server/trpc/scope';
import { budgetsView } from './budgetsView';

/** Profilo → Budget, the list (§5.8): the rows, and the suggestions when there is no budget (W11). */
export interface BudgetsListSection {
  items: BudgetView[];
  categories: { id: string; name: string; icon: string; colorIndex: number }[];
  suggestions: { categoryId: string; amount: number; txCount: number }[];
  periodKind: FinanceScope['def']['kind'];
}

export function budgetsListSection(scope: FinanceScope): BudgetsListSection {
  const { data, today, def, period } = scope;
  return {
    items: budgetsView({ data, today, def, period }).items,
    categories: data.categories.map((row) => ({
      id: row.id,
      name: row.name,
      icon: row.icon,
      colorIndex: row.colorIndex,
    })),
    suggestions: budgetSuggestions({
      txs: data.transactions,
      categories: data.categories,
      budgets: data.budgets,
      def,
      period: period.range,
      today,
    }).map((row) => ({ categoryId: row.categoryId, amount: row.amount, txCount: row.txCount })),
    periodKind: def.kind,
  };
}

/** A tile of «Categoria»: taken by another budget, its spend so far, and the chips of «Limite per periodo». */
export interface BudgetTileView {
  id: string;
  name: string;
  icon: string;
  colorIndex: number;
  taken: boolean;
  spent: number;
  limits: BudgetLimitChoices | null;
}

/** «Nuovo budget» and «Modifica budget» (§6.18 v2). */
export interface BudgetFormSection {
  mode: 'new' | 'edit';
  id: string | null;
  updatedAt: string | null;
  name: string;
  /** The stored categories; an edit of a budget with several keeps them until a tile is chosen. */
  categoryIds: string[];
  buffer: string;
  tiles: BudgetTileView[];
  /** What the stored categories spent together, for an edit that keeps several. */
  heldSpent: number;
  /** «Il solito» and «Un po' meno» of the stored categories together, for an edit that keeps several. */
  heldLimits: BudgetLimitChoices | null;
  range: DateRange;
  today: LocalDate;
  minorDigits: MinorDigits;
  decimalSeparator: string;
  symbol: string;
  symbolPosition: 'prefix' | 'suffix';
}

/**
 * `prefill` comes from the URL (`?new&category=&amount=`): a category that is not a free live top-level expense
 * category, or an amount that is not a positive whole number of minor units, is ignored.
 */
export function budgetFormSection(
  scope: FinanceScope,
  id: string | null,
  prefill: { category?: string; amount?: string },
): BudgetFormSection | null {
  const { data, today, def, period, currency, locale } = scope;
  const { minorDigits } = getCurrency(currency);
  const editing = id === null ? undefined : data.budgets.find((row) => row.id === id);
  if (id !== null && editing === undefined) return null;
  const range = budgetRange(editing?.period ?? 'period', period.range, today);
  const taken = takenCategoryIds(data.budgets, data.categories, editing?.id ?? null);
  const history = categorySpendHistory(
    periodHistory(data.transactions, def, period.range, HISTORY_WINDOW),
    data.categories,
    today,
  );
  const spentOf = (ids: readonly string[]) =>
    budgetDraftSpent({
      categoryIds: ids,
      categories: data.categories,
      transactions: data.transactions,
      range,
      today,
    });
  const tiles = data.categories
    .filter(
      (row) =>
        row.direction === 'expense' &&
        row.parentId === null &&
        (row.archivedAt === null || editing?.categoryIds.includes(row.id) === true),
    )
    // The user's order of the categories (§5.11), as every other list of them.
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((row) => ({
      id: row.id,
      name: row.name,
      icon: row.icon,
      colorIndex: row.colorIndex,
      taken: taken.has(row.id),
      spent: spentOf([row.id]),
      limits: budgetUsualChoices({
        history,
        categoryIds: [row.id],
        categories: data.categories,
        minorDigits,
      }),
    }));
  const free = tiles.find((tile) => tile.id === prefill.category && !tile.taken);
  const amount =
    prefill.amount !== undefined && /^[1-9]\d{0,14}$/.test(prefill.amount)
      ? minorToAmountBuffer(Number(prefill.amount), minorDigits)
      : '';
  const parts = formatMoneyParts(0, currency, locale, 'never');
  return {
    mode: editing === undefined ? 'new' : 'edit',
    id: editing?.id ?? null,
    updatedAt: editing?.updatedAt ?? null,
    name: editing?.name ?? '',
    categoryIds: editing?.categoryIds ?? (free === undefined ? [] : [free.id]),
    buffer: editing === undefined ? amount : minorToAmountBuffer(editing.amount, minorDigits),
    tiles,
    heldSpent: editing === undefined ? 0 : spentOf(editing.categoryIds),
    heldLimits:
      editing === undefined
        ? null
        : budgetUsualChoices({
            history,
            categoryIds: editing.categoryIds,
            categories: data.categories,
            minorDigits,
          }),
    range,
    today,
    minorDigits,
    decimalSeparator: parts.decimalSeparator,
    symbol: parts.symbol,
    symbolPosition: parts.symbolPosition,
  };
}
