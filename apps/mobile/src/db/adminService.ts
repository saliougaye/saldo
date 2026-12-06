import {
  type ArchiveCategoryUndo,
  archiveCategoryUndo,
  type Category,
  type CategoryBudgetPlan,
  canArchiveAccount,
  canRestoreCategory,
  canUndoArchiveCategory,
  canUndoDeleteTag,
  canUndoMergeTags,
  categoryBudgetPlan,
  categoryLook,
  categoryParentCandidates,
  childCategories,
  type DeleteTagUndo,
  deleteTagUndo,
  type MergeTagsUndo,
  type MinorUnits,
  mergeTagsUndo,
  newId,
  planArchiveCategory,
  planDeleteTag,
  planMergeTags,
  type RetagPlan,
  type RetagUndoRow,
  type RetagUndoState,
  reorderSiblings,
  type Tag,
  tagNameTaken,
  topLevelCategories,
} from '@saldo/core';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';

/**
 * Category and tag maintenance (§5.10, §5.11, redesign 3.6). Each operation rewrites several tables,
 * so it runs inside one transaction: a half-applied merge would leave transactions pointing at a
 * tombstoned row. The category archive, the tag merge and the tag delete return an undo token for
 * «Annulla» (D4). Each undo reads the stored rows again and asks the core `canUndo…` rule before it
 * writes: it never trusts the token alone.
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
      for (const move of plan.moves) {
        for (const id of move.transactionIds) {
          repos.transactions.update(id, { categoryId: moveToId });
        }
        for (const row of move.recurrenceIds.map((id) => repos.recurrences.byId(id))) {
          if (row === null) continue;
          repos.recurrences.update(row.id, { template: { ...row.template, categoryId: moveToId } });
        }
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
    const transactionIds = undo.moves.flatMap((move) => move.transactionIds);
    const recurrences = undo.moves
      .flatMap((move) => move.recurrenceIds)
      .map((id) => repos.recurrences.byId(id))
      .filter(present);
    const state = {
      categories: repos.categories.list(),
      transactions: transactionIds.map((id) => repos.transactions.byId(id)).filter(present),
      recurrences,
      budgets: undo.budgets.map((edit) => repos.budgets.byId(edit.id)).filter(present),
    };
    if (!canUndoArchiveCategory(undo, state, nowMs)) return false;
    for (const id of undo.archivedCategoryIds) {
      repos.categories.update(id, { archivedAt: null });
    }
    // Each row goes back to the category it left: a child's row to the child (3.6i, I8).
    for (const move of undo.moves) {
      for (const id of move.transactionIds) {
        repos.transactions.update(id, { categoryId: move.fromId });
      }
      for (const id of move.recurrenceIds) {
        const row = repos.recurrences.byId(id);
        if (row === null) continue;
        repos.recurrences.update(id, { template: { ...row.template, categoryId: move.fromId } });
      }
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

/** «Crea» of the tag sheet (§5.10): the name as typed (F10), unique among live tags ignoring case. */
export function createTag(repos: Repositories, name: string): Tag {
  const trimmed = name.trim();
  if (trimmed === '') throw new Error('A tag needs a name');
  if (tagNameTaken(repos.tags.list(), trimmed, null)) {
    throw new Error(`Tag "${trimmed}" already exists`);
  }
  return repos.tags.create({ name: trimmed });
}

/** «Salva» of the tag sheet: every row that carries the tag shows the new name. */
export function renameTag(repos: Repositories, tagId: string, name: string): Tag {
  const trimmed = name.trim();
  if (trimmed === '') throw new Error('A tag needs a name');
  if (tagNameTaken(repos.tags.list(), trimmed, tagId)) {
    throw new Error(`Tag "${trimmed}" already exists`);
  }
  return repos.tags.rename(tagId, trimmed);
}

function applyRetag(repos: Repositories, plan: RetagPlan): void {
  for (const edit of plan.transactions) {
    repos.transactions.update(edit.id, { tagIds: edit.tagIds });
  }
  for (const edit of plan.recurrences) {
    const row = repos.recurrences.byId(edit.id);
    if (row === null) continue;
    repos.recurrences.update(edit.id, { template: { ...row.template, tagIds: edit.tagIds } });
  }
}

/** The instant of the tombstone that this change wrote: the undo compares it (A1). */
function tombstoneOf(repos: Repositories, tagId: string): string {
  const deletedAt = repos.tags.byId(tagId)?.deletedAt ?? null;
  if (deletedAt === null) throw new Error(`Tag ${tagId} was not removed`);
  return deletedAt;
}

interface RetagUndo {
  transactions: readonly RetagUndoRow[];
  recurrences: readonly RetagUndoRow[];
}

/** The rows that the undo reads: the live tags, the tombstone of `tagId`, the rows of the token by id. */
function retagState(repos: Repositories, tagId: string, undo: RetagUndo): RetagUndoState {
  const tombstone = repos.tags.byId(tagId);
  const live = repos.tags.list();
  return {
    tags: tombstone === null || tombstone.deletedAt === null ? live : [...live, tombstone],
    transactions: undo.transactions.map((row) => repos.transactions.byId(row.id)).filter(present),
    recurrences: undo.recurrences.map((row) => repos.recurrences.byId(row.id)).filter(present),
  };
}

function revertRetag(repos: Repositories, tagId: string, undo: RetagUndo): void {
  repos.tags.restore(tagId);
  for (const row of undo.transactions) {
    repos.transactions.update(row.id, { tagIds: row.tagIdsBefore });
  }
  for (const row of undo.recurrences) {
    const current = repos.recurrences.byId(row.id);
    if (current === null) continue;
    repos.recurrences.update(row.id, {
      template: { ...current.template, tagIds: row.tagIdsBefore },
    });
  }
}

/**
 * «Unisci» (§5.10): core `planMergeTags` on the transactions and the recurrence templates (F11), then the source
 * becomes a tombstone. Returns the undo token (D4). Throws when the plan is refused.
 */
export function mergeTags(
  db: RepositoryDatabase,
  repos: Repositories,
  sourceId: string,
  targetId: string,
): MergeTagsUndo {
  return db.transaction(() => {
    const result = planMergeTags({
      sourceId,
      targetId,
      tags: repos.tags.list(),
      transactions: repos.transactions.list(),
      recurrences: repos.recurrences.list(),
    });
    if (!result.ok) throw new Error(`Cannot merge ${sourceId} into ${targetId}: ${result.reason}`);
    applyRetag(repos, result.plan);
    repos.tags.remove(sourceId);
    return mergeTagsUndo({
      sourceId,
      targetId,
      plan: result.plan,
      mergedAt: tombstoneOf(repos, sourceId),
    });
  });
}

/** «Annulla» after «Unisci» (D4): core `canUndoMergeTags` on the stored rows, then a full revert. */
export function undoMergeTags(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: MergeTagsUndo,
  nowMs: number,
): boolean {
  return db.transaction(() => {
    if (!canUndoMergeTags(undo, retagState(repos, undo.sourceId, undo), nowMs)) return false;
    revertRetag(repos, undo.sourceId, undo);
    return true;
  });
}

/** «Elimina» (§5.10): the tag leaves every row, then it becomes a tombstone. Returns the undo token (D4). */
export function deleteTag(
  db: RepositoryDatabase,
  repos: Repositories,
  tagId: string,
): DeleteTagUndo {
  return db.transaction(() => {
    const result = planDeleteTag({
      tagId,
      tags: repos.tags.list(),
      transactions: repos.transactions.list(),
      recurrences: repos.recurrences.list(),
    });
    if (!result.ok) throw new Error(`Cannot delete ${tagId}: ${result.reason}`);
    applyRetag(repos, result.plan);
    repos.tags.remove(tagId);
    return deleteTagUndo({ tagId, plan: result.plan, deletedAt: tombstoneOf(repos, tagId) });
  });
}

/** «Annulla» after «Elimina» (D4). */
export function undoDeleteTag(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: DeleteTagUndo,
  nowMs: number,
): boolean {
  return db.transaction(() => {
    if (!canUndoDeleteTag(undo, retagState(repos, undo.tagId, undo), nowMs)) return false;
    revertRetag(repos, undo.tagId, undo);
    return true;
  });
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
