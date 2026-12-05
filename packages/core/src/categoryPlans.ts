import { singleCategoryBudget } from './assistant/write/categories';
import { childCategories, rollUpCategoryUsage, topLevelCategories } from './categories';
import type { Budget, Category, Recurrence, Transaction } from './entities';
import type { MinorUnits } from './money';
import { withinUndoWindow } from './undo';
import { movableTargets } from './views/categoryForm';

/** One row of Categorie (redesign 3.6, §6.19): a top-level category with its children under it. */
export interface CategoryListRow {
  category: Category;
  /** Live transactions of any date, children folded into their parent («{n} movimenti»). */
  uses: number;
  /** «Budget {x}/mese»: the amount of the budget that covers only this category, or null. */
  budget: MinorUnits | null;
  children: CategoryListRow[];
}

export interface CategoryListView {
  expense: CategoryListRow[];
  income: CategoryListRow[];
  /** «Archiviate ({n})». */
  archivedCount: number;
}

/**
 * Categorie (redesign 3.6): one list for each direction, each top-level category with its live children, in display
 * order. The count covers every date: the list answers «what happens if I archive this», not «what did I spend».
 */
export function categoryListView(input: {
  categories: readonly Category[];
  transactions: readonly Transaction[];
  budgets: readonly Budget[];
}): CategoryListView {
  const direct = new Map<string, number>();
  for (const row of input.transactions) {
    if (row.deletedAt !== null || row.categoryId === null) continue;
    direct.set(row.categoryId, (direct.get(row.categoryId) ?? 0) + 1);
  }
  const uses = rollUpCategoryUsage(input.categories, direct);
  const liveBudgets = input.budgets.filter((budget) => budget.deletedAt === null);
  const row = (category: Category, children: CategoryListRow[]): CategoryListRow => ({
    category,
    uses: uses.get(category.id) ?? 0,
    budget: singleCategoryBudget(liveBudgets, category.id)?.amount ?? null,
    children,
  });
  const rows = (direction: Category['direction']) =>
    topLevelCategories(input.categories, direction).map((parent) =>
      row(
        parent,
        childCategories(input.categories, parent.id).map((child) => row(child, [])),
      ),
    );
  return {
    expense: rows('expense'),
    income: rows('income'),
    archivedCount: input.categories.filter(
      (category) => category.deletedAt === null && category.archivedAt !== null,
    ).length,
  };
}

/**
 * The icon and colour that a category shows (redesign 3.6, D5): a subcategory takes its parent's look, so the form
 * hides both pickers for it. A top-level category keeps its own. An unknown parent keeps the given look.
 */
export function categoryLook(
  category: Pick<Category, 'parentId' | 'icon' | 'colorIndex'>,
  categories: readonly Category[],
): Pick<Category, 'icon' | 'colorIndex'> {
  const parent =
    category.parentId === null
      ? undefined
      : categories.find((candidate) => candidate.id === category.parentId);
  return parent === undefined
    ? { icon: category.icon, colorIndex: category.colorIndex }
    : { icon: parent.icon, colorIndex: parent.colorIndex };
}

/** What «Budget (facoltativo)» writes when the category form saves. */
export type CategoryBudgetPlan =
  | { kind: 'none' }
  | { kind: 'create'; budget: Omit<Budget, 'createdAt' | 'updatedAt' | 'deletedAt'> }
  | { kind: 'update'; id: string; amount: MinorUnits }
  | { kind: 'delete'; id: string };

/**
 * «Budget (facoltativo)» of the category form (§6.19, redesign 3.6). Only a top-level expense category has the
 * field: income has nothing to cap, and a subcategory counts in its parent's budget. For those the plan is `none`
 * and the app keeps any budget the row already has. An amount of null or 0 removes the category's own budget.
 */
export function categoryBudgetPlan(input: {
  categoryId: string;
  parentId: string | null;
  direction: Category['direction'];
  name: string;
  icon: string;
  amount: MinorUnits | null;
  budgets: readonly Budget[];
  newId: string;
}): CategoryBudgetPlan {
  if (input.direction !== 'expense' || input.parentId !== null) return { kind: 'none' };
  const live = input.budgets.filter((budget) => budget.deletedAt === null);
  const own = singleCategoryBudget(live, input.categoryId);
  if (input.amount === null || input.amount <= 0) {
    return own === null ? { kind: 'none' } : { kind: 'delete', id: own.id };
  }
  if (own !== null) {
    return own.amount === input.amount
      ? { kind: 'none' }
      : { kind: 'update', id: own.id, amount: input.amount };
  }
  return {
    kind: 'create',
    budget: {
      id: input.newId,
      name: input.name,
      categoryIds: [input.categoryId],
      amount: input.amount,
      period: 'period',
      alertThreshold: 90,
      rollover: false,
      icon: input.icon,
      sortOrder: live.length,
    },
  };
}

/** «Ripristina» (§5.11): a subcategory comes back only under a live parent. */
export function canRestoreCategory(category: Category, categories: readonly Category[]): boolean {
  if (category.parentId === null) return true;
  const parent = categories.find((candidate) => candidate.id === category.parentId);
  return parent !== undefined && parent.deletedAt === null && parent.archivedAt === null;
}

export interface BudgetCategoriesEdit {
  id: string;
  categoryIds: string[];
  previousCategoryIds: string[];
}

export interface ArchiveCategoryPlan {
  /** The live children first, then the category. */
  archiveCategoryIds: string[];
  /** Live transactions of the category that move to `moveToId`. */
  moveTransactionIds: string[];
  /** Live recurrences whose template moves to `moveToId`. */
  moveRecurrenceIds: string[];
  /** Live budgets that cover the category: it is replaced by `moveToId`, without duplicates. */
  budgetEdits: BudgetCategoriesEdit[];
}

export type ArchiveCategoryResult =
  | { ok: true; plan: ArchiveCategoryPlan | null }
  | { ok: false; reason: 'notFound' | 'moveInvalid' };

/**
 * «Archivia» of a category (§5.11, redesign 3.6). The children follow their parent. With `moveToId`, the category's
 * own transactions, recurrence templates and budgets move to it; without it, they keep the archived category. The
 * plan is null for a category that is archived already: the app writes nothing.
 */
export function planArchiveCategory(input: {
  categoryId: string;
  moveToId: string | null;
  categories: readonly Category[];
  transactions: readonly Transaction[];
  recurrences: readonly Recurrence[];
  budgets: readonly Budget[];
}): ArchiveCategoryResult {
  const category = input.categories.find(
    (row) => row.id === input.categoryId && row.deletedAt === null,
  );
  if (category === undefined) return { ok: false, reason: 'notFound' };
  if (category.archivedAt !== null) return { ok: true, plan: null };
  const { moveToId } = input;
  if (
    moveToId !== null &&
    !movableTargets(input.categories, category).some(
      (target) => target.id === moveToId && target.deletedAt === null,
    )
  ) {
    return { ok: false, reason: 'moveInvalid' };
  }
  const children = input.categories.filter(
    (row) => row.parentId === category.id && row.archivedAt === null && row.deletedAt === null,
  );
  const plan: ArchiveCategoryPlan = {
    archiveCategoryIds: [...children.map((row) => row.id), category.id],
    moveTransactionIds: [],
    moveRecurrenceIds: [],
    budgetEdits: [],
  };
  if (moveToId === null) return { ok: true, plan };
  plan.moveTransactionIds = input.transactions
    .filter((row) => row.deletedAt === null && row.categoryId === category.id)
    .map((row) => row.id);
  plan.moveRecurrenceIds = input.recurrences
    .filter((row) => row.deletedAt === null && row.template.categoryId === category.id)
    .map((row) => row.id);
  plan.budgetEdits = input.budgets
    .filter((row) => row.deletedAt === null && row.categoryIds.includes(category.id))
    .map((row) => ({
      id: row.id,
      categoryIds: replaceCategory(row.categoryIds, category.id, moveToId),
      previousCategoryIds: [...row.categoryIds],
    }));
  return { ok: true, plan };
}

function replaceCategory(ids: readonly string[], from: string, to: string): string[] {
  return [...new Set(ids.map((each) => (each === from ? to : each)))];
}

/** What «Archivia» returns for «Annulla» (redesign 3.6, D4): a full revert of the plan. */
export interface ArchiveCategoryUndo {
  categoryId: string;
  moveToId: string | null;
  /** The instant the plan wrote into `archivedAt` of every archived row. */
  archivedAt: string;
  archivedCategoryIds: string[];
  movedTransactionIds: string[];
  movedRecurrenceIds: string[];
  budgets: { id: string; categoryIdsBefore: string[]; categoryIdsAfter: string[] }[];
}

export function archiveCategoryUndo(input: {
  categoryId: string;
  moveToId: string | null;
  plan: ArchiveCategoryPlan;
  archivedAt: string;
}): ArchiveCategoryUndo {
  return {
    categoryId: input.categoryId,
    moveToId: input.moveToId,
    archivedAt: input.archivedAt,
    archivedCategoryIds: [...input.plan.archiveCategoryIds],
    movedTransactionIds: [...input.plan.moveTransactionIds],
    movedRecurrenceIds: [...input.plan.moveRecurrenceIds],
    budgets: input.plan.budgetEdits.map((edit) => ({
      id: edit.id,
      categoryIdsBefore: [...edit.previousCategoryIds],
      categoryIdsAfter: [...edit.categoryIds],
    })),
  };
}

/** The rows that «Annulla» reads, by the ids of the token. */
export interface ArchiveCategoryUndoState {
  categories: readonly Category[];
  transactions: readonly Pick<Transaction, 'id' | 'categoryId' | 'deletedAt'>[];
  recurrences: readonly Pick<Recurrence, 'id' | 'template' | 'deletedAt'>[];
  budgets: readonly Pick<Budget, 'id' | 'categoryIds' | 'deletedAt'>[];
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((each, index) => each === b[index]);

/**
 * «Annulla» after «Archivia» (D4). True only inside `UNDO_WINDOW_MS`, while every row of the token is as the archive
 * left it. A crafted token can only undo an archive: each archived row is the category or one of its children, each
 * moved row points at `moveToId`, and each budget change is the replacement of the category by `moveToId`.
 */
export function canUndoArchiveCategory(
  undo: ArchiveCategoryUndo,
  state: ArchiveCategoryUndoState,
  nowMs: number,
): boolean {
  if (!withinUndoWindow(undo.archivedAt, nowMs)) return false;
  if (!undo.archivedCategoryIds.includes(undo.categoryId)) return false;
  const categories = new Map(state.categories.map((row) => [row.id, row]));
  for (const id of undo.archivedCategoryIds) {
    const row = categories.get(id);
    if (row === undefined || row.deletedAt !== null || row.archivedAt !== undo.archivedAt) {
      return false;
    }
    if (id !== undo.categoryId && row.parentId !== undo.categoryId) return false;
  }
  const moves =
    undo.movedTransactionIds.length + undo.movedRecurrenceIds.length + undo.budgets.length;
  if (undo.moveToId === null) return moves === 0;
  const { moveToId } = undo;
  const transactions = new Map(state.transactions.map((row) => [row.id, row]));
  for (const id of undo.movedTransactionIds) {
    const row = transactions.get(id);
    if (row === undefined || row.deletedAt !== null || row.categoryId !== moveToId) return false;
  }
  const recurrences = new Map(state.recurrences.map((row) => [row.id, row]));
  for (const id of undo.movedRecurrenceIds) {
    const row = recurrences.get(id);
    if (row === undefined || row.deletedAt !== null || row.template.categoryId !== moveToId) {
      return false;
    }
  }
  const budgets = new Map(state.budgets.map((row) => [row.id, row]));
  for (const edit of undo.budgets) {
    const row = budgets.get(edit.id);
    if (row === undefined || row.deletedAt !== null) return false;
    if (!sameIds(row.categoryIds, edit.categoryIdsAfter)) return false;
    if (!edit.categoryIdsBefore.includes(undo.categoryId)) return false;
    const derived = replaceCategory(edit.categoryIdsBefore, undo.categoryId, moveToId);
    if (!sameIds(derived, edit.categoryIdsAfter)) return false;
  }
  return true;
}
