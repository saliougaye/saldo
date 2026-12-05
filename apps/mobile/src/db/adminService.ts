import {
  type ArchiveCategoryUndo,
  archiveCategoryUndo,
  type Category,
  type CategoryBudgetPlan,
  canArchiveAccount,
  canRestoreCategory,
  canUndoArchiveCategory,
  categoryBudgetPlan,
  categoryLook,
  categoryParentCandidates,
  childCategories,
  type MinorUnits,
  newId,
  planArchiveCategory,
  reorderSiblings,
  type Tag,
  topLevelCategories,
} from '@saldo/core';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';

/**
 * Category and tag maintenance (§5.10, §5.11). Each operation rewrites several tables, so it runs
 * inside one transaction: a half-applied merge would leave transactions pointing at a tombstoned
 * row.
 */

function present<T>(row: T | null): row is T {
  return row !== null;
}

export interface CategoryFormInput {
  /** Null creates a category. */
  id: string | null;
  name: string;
  /** Read on a create only: a category keeps its direction (§6.19). */
  direction: Category['direction'];
  icon: string;
  colorIndex: number;
  parentId: string | null;
  /** «Budget (facoltativo)» (D6): null or 0 removes the category's own budget. */
  budget: MinorUnits | null;
}

function applyBudgetPlan(repos: Repositories, plan: CategoryBudgetPlan): void {
  if (plan.kind === 'create') repos.budgets.create(plan.budget);
  else if (plan.kind === 'update') repos.budgets.update(plan.id, { amount: plan.amount });
  else if (plan.kind === 'delete') repos.budgets.remove(plan.id);
}

/**
 * «Crea» / «Salva» of the category sheet (§6.19, redesign 3.6). The parent must be a core candidate. A subcategory
 * stores its parent's look, and a parent gives a new look to its children (D5, F7). The budget follows core
 * `categoryBudgetPlan` (D6, A4). Throws on a value that the sheet cannot send: a race or a bug.
 */
export function saveCategoryForm(
  db: RepositoryDatabase,
  repos: Repositories,
  input: CategoryFormInput,
): Category {
  const name = input.name.trim();
  if (name === '') throw new Error('A category needs a name');
  return db.transaction(() => {
    const categories = repos.categories.list();
    const existing =
      input.id === null ? null : (categories.find((row) => row.id === input.id) ?? null);
    if (input.id !== null && (existing === null || existing.archivedAt !== null)) {
      throw new Error(`No live category ${input.id}`);
    }
    const direction = existing?.direction ?? input.direction;
    const { parentId } = input;
    if (
      parentId !== null &&
      !categoryParentCandidates(categories, direction, existing?.id ?? null).some(
        (row) => row.id === parentId,
      )
    ) {
      throw new Error(`Category ${parentId} cannot be the parent here`);
    }
    const look = categoryLook(
      { parentId, icon: input.icon, colorIndex: input.colorIndex },
      categories,
    );
    const siblings =
      parentId === null
        ? topLevelCategories(categories, direction)
        : childCategories(categories, parentId);
    const saved =
      existing === null
        ? repos.categories.create({
            name,
            direction,
            parentId,
            icon: look.icon,
            colorIndex: look.colorIndex,
            archivedAt: null,
            sortOrder: siblings.length,
          })
        : repos.categories.update(existing.id, {
            name,
            parentId,
            icon: look.icon,
            colorIndex: look.colorIndex,
          });
    if (existing !== null && saved.parentId === null) {
      for (const child of categories) {
        if (child.parentId !== saved.id) continue;
        if (child.icon === saved.icon && child.colorIndex === saved.colorIndex) continue;
        repos.categories.update(child.id, { icon: saved.icon, colorIndex: saved.colorIndex });
      }
    }
    applyBudgetPlan(
      repos,
      categoryBudgetPlan({
        categoryId: saved.id,
        parentId: saved.parentId,
        direction,
        name,
        icon: saved.icon,
        amount: input.budget,
        budgets: repos.budgets.list(),
        newId: newId(),
      }),
    );
    return saved;
  });
}

export interface ArchiveCategoryInput {
  categoryId: string;
  /** Where the transactions, the recurrence templates and the budgets of the category go (§5.11). */
  moveToId: string | null;
  /**
   * Written into `archivedAt` of every archived row, the category and each child alike. The undo compares each
   * row with this one instant (A1, core `canUndoArchiveCategory`), so the rows must never get their own stamps.
   */
  nowIso: string;
}

/**
 * «Archivia» (§5.11, redesign 3.6): applies core `planArchiveCategory` in one transaction and returns the undo
 * token (D4). Null when the category is archived already. Throws when the plan is refused: the sheet offers only
 * valid targets, so this is a race.
 */
export function archiveCategory(
  db: RepositoryDatabase,
  repos: Repositories,
  input: ArchiveCategoryInput,
): ArchiveCategoryUndo | null {
  return db.transaction(() => {
    const result = planArchiveCategory({
      categoryId: input.categoryId,
      moveToId: input.moveToId,
      categories: repos.categories.list(),
      transactions: repos.transactions.list(),
      recurrences: repos.recurrences.list(),
      budgets: repos.budgets.list(),
    });
    if (!result.ok) throw new Error(`Cannot archive ${input.categoryId}: ${result.reason}`);
    const { plan } = result;
    if (plan === null) return null;
    const { moveToId } = input;
    if (moveToId !== null) {
      for (const id of plan.moveTransactionIds) {
        repos.transactions.update(id, { categoryId: moveToId });
      }
      for (const row of plan.moveRecurrenceIds.map((id) => repos.recurrences.byId(id))) {
        if (row === null) continue;
        repos.recurrences.update(row.id, { template: { ...row.template, categoryId: moveToId } });
      }
    }
    for (const edit of plan.budgetEdits) {
      repos.budgets.update(edit.id, { categoryIds: edit.categoryIds });
    }
    for (const id of plan.archiveCategoryIds) {
      repos.categories.update(id, { archivedAt: input.nowIso });
    }
    return archiveCategoryUndo({
      categoryId: input.categoryId,
      moveToId,
      plan,
      archivedAt: input.nowIso,
    });
  });
}

/**
 * «Annulla» after «Archivia» (D4). Reads the rows of the token and asks core `canUndoArchiveCategory`. Writes back
 * only the values of the token, and only when every row is as the archive left it. Returns false when refused.
 */
export function undoArchiveCategory(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: ArchiveCategoryUndo,
  nowMs: number,
): boolean {
  return db.transaction(() => {
    const recurrences = undo.movedRecurrenceIds
      .map((id) => repos.recurrences.byId(id))
      .filter(present);
    const state = {
      categories: repos.categories.list(),
      transactions: undo.movedTransactionIds
        .map((id) => repos.transactions.byId(id))
        .filter(present),
      recurrences,
      budgets: undo.budgets.map((edit) => repos.budgets.byId(edit.id)).filter(present),
    };
    if (!canUndoArchiveCategory(undo, state, nowMs)) return false;
    for (const id of undo.archivedCategoryIds) {
      repos.categories.update(id, { archivedAt: null });
    }
    for (const id of undo.movedTransactionIds) {
      repos.transactions.update(id, { categoryId: undo.categoryId });
    }
    for (const row of recurrences) {
      repos.recurrences.update(row.id, {
        template: { ...row.template, categoryId: undo.categoryId },
      });
    }
    for (const edit of undo.budgets) {
      repos.budgets.update(edit.id, { categoryIds: edit.categoryIdsBefore });
    }
    return true;
  });
}

/** «Ripristina» (§5.11): a subcategory comes back only under a live parent (core `canRestoreCategory`). */
export function restoreCategory(repos: Repositories, categoryId: string): boolean {
  const category = repos.categories.byId(categoryId);
  if (category === null || category.deletedAt !== null) return false;
  if (!canRestoreCategory(category, repos.categories.list())) return false;
  repos.categories.update(categoryId, { archivedAt: null });
  return true;
}

/** «Sposta su» / «Sposta giù» (F8): one category among its siblings, in one transaction. */
export function reorderCategory(
  db: RepositoryDatabase,
  repos: Repositories,
  categoryId: string,
  step: -1 | 1,
): void {
  db.transaction(() => {
    const categories = repos.categories.list();
    const category = categories.find((row) => row.id === categoryId);
    if (category === undefined || category.archivedAt !== null) return;
    const siblings =
      category.parentId === null
        ? topLevelCategories(categories, category.direction)
        : childCategories(categories, category.parentId);
    for (const change of reorderSiblings(siblings, categoryId, step)) {
      if (siblings.find((row) => row.id === change.id)?.sortOrder === change.sortOrder) continue;
      repos.categories.update(change.id, { sortOrder: change.sortOrder });
    }
  });
}

/**
 * Merges `sourceId` into `targetId` (§5.10): every transaction carrying the source gets the target
 * instead, de-duplicated, and the source is tombstoned.
 */
export function mergeTags(
  db: RepositoryDatabase,
  repos: Repositories,
  sourceId: string,
  targetId: string,
): void {
  if (sourceId === targetId) return;
  db.transaction(() => {
    for (const tx of repos.transactions.list()) {
      if (!tx.tagIds.includes(sourceId)) continue;
      const next = [...new Set(tx.tagIds.map((id) => (id === sourceId ? targetId : id)))];
      repos.transactions.update(tx.id, { tagIds: next });
    }
    repos.tags.remove(sourceId);
  });
}

/** Deletes a tag (§5.10): the id leaves every transaction, then the tag is tombstoned. */
export function deleteTag(db: RepositoryDatabase, repos: Repositories, tagId: string): void {
  db.transaction(() => {
    for (const tx of repos.transactions.list()) {
      if (!tx.tagIds.includes(tagId)) continue;
      repos.transactions.update(tx.id, { tagIds: tx.tagIds.filter((id) => id !== tagId) });
    }
    repos.tags.remove(tagId);
  });
}

export function renameTag(repos: Repositories, tagId: string, name: string): Tag {
  return repos.tags.rename(tagId, name);
}

/**
 * Archives an account; its transactions stay, as they still describe money that moved. An account
 * that still holds open goals is refused (§5.14): their pockets' money would vanish from the totals.
 */
export function archiveAccount(repos: Repositories, accountId: string, nowIso: string): void {
  if (!canArchiveAccount(repos.accounts.list(), accountId)) {
    throw new Error(`Account ${accountId} still holds open goals`);
  }
  repos.accounts.update(accountId, { archivedAt: nowIso });
}

export function restoreAccount(repos: Repositories, accountId: string): void {
  repos.accounts.update(accountId, { archivedAt: null });
}
