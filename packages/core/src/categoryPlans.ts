import { singleCategoryBudget } from './assistant/write/categories';
import { childCategories, rollUpCategoryUsage, topLevelCategories } from './categories';
import type { Budget, Category, Recurrence, Transaction } from './entities';
import type { MinorUnits } from './money';
import { withinUndoWindow } from './undo';
import { movableTargets } from './views/categoryForm';

/** What «Archivia» takes with it (§5.11, 3.6i U5): the rows that name the category or one of its live children. */
export interface CategoryArchiveUses {
  /** Live transactions of any date. */
  transactions: number;
  /** Live recurrences whose template names one of the categories, ended ones too. */
  recurrences: number;
  /** Live budgets that hold one of the categories. */
  budgets: number;
}

/** One row of Categorie (redesign 3.6, §6.19): a top-level category with its children under it. */
export interface CategoryListRow {
  category: Category;
  /** Live transactions of any date, children folded into their parent («{n} movimenti»). */
  uses: number;
  /** «Budget {x}/mese»: the amount of the budget that covers only this category, or null. */
  budget: MinorUnits | null;
  /** What the confirm of «Archivia» counts and moves: the category and its live children (3.6i). */
  archive: CategoryArchiveUses;
  children: CategoryListRow[];
}

export interface CategoryListView {
  expense: CategoryListRow[];
  income: CategoryListRow[];
  /** «Archiviate ({n})». */
  archivedCount: number;
}

/** The categories that «Archivia» archives: the live children first, then the category (§5.11). */
function archiveSetOf(categories: readonly Category[], category: Category): string[] {
  const children = categories.filter(
    (row) => row.parentId === category.id && row.archivedAt === null && row.deletedAt === null,
  );
  return [...children.map((row) => row.id), category.id];
}

interface UsageIndex {
  transactions: ReadonlyMap<string, number>;
  recurrences: ReadonlyMap<string, number>;
  budgets: readonly Budget[];
}

function countIds(ids: readonly (string | null)[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of ids) {
    if (id === null) continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** The live uses of each category id, read once for many rows. */
function usageIndex(
  transactions: readonly Pick<Transaction, 'categoryId' | 'deletedAt'>[],
  recurrences: readonly Pick<Recurrence, 'template' | 'deletedAt'>[],
  budgets: readonly Budget[],
): UsageIndex {
  return {
    transactions: countIds(
      transactions.filter((row) => row.deletedAt === null).map((row) => row.categoryId),
    ),
    recurrences: countIds(
      recurrences.filter((row) => row.deletedAt === null).map((row) => row.template.categoryId),
    ),
    budgets: budgets.filter((row) => row.deletedAt === null),
  };
}

function usesOf(index: UsageIndex, ids: readonly string[]): CategoryArchiveUses {
  const set = new Set(ids);
  let transactions = 0;
  let recurrences = 0;
  for (const id of set) {
    transactions += index.transactions.get(id) ?? 0;
    recurrences += index.recurrences.get(id) ?? 0;
  }
  const budgets = index.budgets.filter((row) => row.categoryIds.some((id) => set.has(id))).length;
  return { transactions, recurrences, budgets };
}

/**
 * Categorie (redesign 3.6): one list for each direction, each top-level category with its live children, in display
 * order. The count covers every date: the list answers «what happens if I archive this», not «what did I spend».
 */
export function categoryListView(input: {
  categories: readonly Category[];
  transactions: readonly Transaction[];
  recurrences: readonly Recurrence[];
  budgets: readonly Budget[];
}): CategoryListView {
  const direct = new Map<string, number>();
  for (const row of input.transactions) {
    if (row.deletedAt !== null || row.categoryId === null) continue;
    direct.set(row.categoryId, (direct.get(row.categoryId) ?? 0) + 1);
  }
  const uses = rollUpCategoryUsage(input.categories, direct);
  const index = usageIndex(input.transactions, input.recurrences, input.budgets);
  const liveBudgets = index.budgets;
  const row = (category: Category, children: CategoryListRow[]): CategoryListRow => ({
    category,
    uses: uses.get(category.id) ?? 0,
    budget: singleCategoryBudget(liveBudgets, category.id)?.amount ?? null,
    archive: usesOf(index, archiveSetOf(input.categories, category)),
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

/**
 * The children that take the new look of their main category (D5, F7, review 3.6 R3), archived ones too: they come
 * back with the look of their parent. A subcategory has no children: no update. Both apps write these updates in the
 * same batch as the parent.
 */
export function childLookUpdates(
  categories: readonly Category[],
  saved: Pick<Category, 'id' | 'parentId' | 'icon' | 'colorIndex'>,
): { id: string; icon: string; colorIndex: number }[] {
  if (saved.parentId !== null) return [];
  return categories
    .filter(
      (row) =>
        row.parentId === saved.id &&
        row.deletedAt === null &&
        (row.icon !== saved.icon || row.colorIndex !== saved.colorIndex),
    )
    .map((row) => ({ id: row.id, icon: saved.icon, colorIndex: saved.colorIndex }));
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

/** The rows that leave one archived category for `moveToId`. */
export interface ArchiveCategoryMove {
  /** The archived category that the rows leave: «Annulla» puts them back on it. */
  fromId: string;
  transactionIds: string[];
  recurrenceIds: string[];
}

export interface ArchiveCategoryPlan {
  /** The live children first, then the category. */
  archiveCategoryIds: string[];
  /** With `moveToId`: for each archived category that has rows, its live transactions and recurrences. */
  moves: ArchiveCategoryMove[];
  /** Live budgets that hold an archived category: it is replaced by `moveToId`, without duplicates. */
  budgetEdits: BudgetCategoriesEdit[];
}

export type ArchiveCategoryResult =
  | { ok: true; plan: ArchiveCategoryPlan | null }
  | { ok: false; reason: 'notFound' | 'moveInvalid' | 'moveRequired' };

/** How many transactions a plan or an undo moves: «{n} transazioni spostate». */
export function archiveMovedCount(moves: readonly ArchiveCategoryMove[]): number {
  return moves.reduce((sum, move) => sum + move.transactionIds.length, 0);
}

/**
 * «Archivia» of a category (§5.11, redesign 3.6, 3.6i U5). The live children follow their parent. With `moveToId`, the
 * transactions, recurrence templates and budgets of the category and of its children move to it. Without it, a
 * category that a template or a budget uses is refused (`moveRequired`): a template would make new rows on an archived
 * category. Transactions alone keep the archived category. The plan is null for a category that is archived already:
 * the app writes nothing.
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
  const archiveCategoryIds = archiveSetOf(input.categories, category);
  const plan: ArchiveCategoryPlan = { archiveCategoryIds, moves: [], budgetEdits: [] };
  if (moveToId === null) {
    const uses = usesOf(
      usageIndex(input.transactions, input.recurrences, input.budgets),
      archiveCategoryIds,
    );
    if (uses.recurrences > 0 || uses.budgets > 0) return { ok: false, reason: 'moveRequired' };
    return { ok: true, plan };
  }
  const archived = new Set(archiveCategoryIds);
  plan.moves = archiveCategoryIds
    .map((fromId) => ({
      fromId,
      transactionIds: input.transactions
        .filter((row) => row.deletedAt === null && row.categoryId === fromId)
        .map((row) => row.id),
      recurrenceIds: input.recurrences
        .filter((row) => row.deletedAt === null && row.template.categoryId === fromId)
        .map((row) => row.id),
    }))
    .filter((move) => move.transactionIds.length + move.recurrenceIds.length > 0);
  plan.budgetEdits = input.budgets
    .filter((row) => row.deletedAt === null && row.categoryIds.some((id) => archived.has(id)))
    .map((row) => ({
      id: row.id,
      categoryIds: replaceCategories(row.categoryIds, archived, moveToId),
      previousCategoryIds: [...row.categoryIds],
    }));
  return { ok: true, plan };
}

function replaceCategories(
  ids: readonly string[],
  from: ReadonlySet<string>,
  to: string,
): string[] {
  return [...new Set(ids.map((each) => (from.has(each) ? to : each)))];
}

/** What «Archivia» returns for «Annulla» (redesign 3.6, D4): a full revert of the plan. */
export interface ArchiveCategoryUndo {
  categoryId: string;
  moveToId: string | null;
  /** The instant the plan wrote into `archivedAt` of every archived row. */
  archivedAt: string;
  archivedCategoryIds: string[];
  /** The rows that moved, grouped by the archived category that each one left. */
  moves: ArchiveCategoryMove[];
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
    moves: input.plan.moves.map((move) => ({
      fromId: move.fromId,
      transactionIds: [...move.transactionIds],
      recurrenceIds: [...move.recurrenceIds],
    })),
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
 * moved row left an archived category and points at `moveToId`, and each budget change is the replacement of the
 * archived categories by `moveToId`.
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
  if (undo.moveToId === null) return undo.moves.length === 0 && undo.budgets.length === 0;
  const { moveToId } = undo;
  const archived = new Set(undo.archivedCategoryIds);
  if (archived.has(moveToId)) return false;
  const transactions = new Map(state.transactions.map((row) => [row.id, row]));
  const recurrences = new Map(state.recurrences.map((row) => [row.id, row]));
  for (const move of undo.moves) {
    if (!archived.has(move.fromId)) return false;
    for (const id of move.transactionIds) {
      const row = transactions.get(id);
      if (row === undefined || row.deletedAt !== null || row.categoryId !== moveToId) return false;
    }
    for (const id of move.recurrenceIds) {
      const row = recurrences.get(id);
      if (row === undefined || row.deletedAt !== null || row.template.categoryId !== moveToId) {
        return false;
      }
    }
  }
  const budgets = new Map(state.budgets.map((row) => [row.id, row]));
  for (const edit of undo.budgets) {
    const row = budgets.get(edit.id);
    if (row === undefined || row.deletedAt !== null) return false;
    if (!sameIds(row.categoryIds, edit.categoryIdsAfter)) return false;
    if (!edit.categoryIdsBefore.some((id) => archived.has(id))) return false;
    const derived = replaceCategories(edit.categoryIdsBefore, archived, moveToId);
    if (!sameIds(derived, edit.categoryIdsAfter)) return false;
  }
  return true;
}
