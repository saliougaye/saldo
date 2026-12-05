import {
  type Budget,
  budgetSaveFields,
  canRestoreBudget,
  expandCategoryIds,
  type MinorUnits,
  takenCategoryIds,
} from '@saldo/core';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';

/**
 * «Crea» / «Salva» of the redesign v2 budget sheet (D1): the category and the limit. The other fields come from
 * core `budgetSaveFields`. Throws when another budget holds one of the categories (§5.8): the sheet disables
 * those tiles, so this is a race.
 */
export function saveBudgetForm(
  db: RepositoryDatabase,
  repos: Repositories,
  input: { id: string | null; categoryIds: string[]; limit: MinorUnits; conjunction: string },
): Budget {
  return db.transaction(() => {
    // `list` keeps the archived categories: an edit keeps an archived one that the budget holds.
    const categories = repos.categories.list();
    const budgets = repos.budgets.list();
    const existing = input.id === null ? null : repos.budgets.byId(input.id);
    if (input.id !== null && (existing === null || existing.deletedAt !== null)) {
      throw new Error(`No budget ${input.id}`);
    }
    const taken = takenCategoryIds(budgets, categories, existing?.id ?? null);
    if ([...expandCategoryIds(input.categoryIds, categories)].some((id) => taken.has(id))) {
      throw new Error('A category already has a budget');
    }
    const fields = budgetSaveFields({
      existing,
      categoryIds: input.categoryIds,
      limit: input.limit,
      categories,
      conjunction: input.conjunction,
    });
    return existing === null
      ? repos.budgets.create({ ...fields, sortOrder: budgets.length })
      : repos.budgets.update(existing.id, fields);
  });
}

/** «Elimina budget»: a tombstone, so «Annulla» can bring it back (D8). */
export function deleteBudget(repos: Repositories, id: string): void {
  repos.budgets.remove(id);
}

/** «Annulla» after «Elimina budget» (D8). */
export function restoreBudget(
  repos: Repositories,
  id: string,
  nowMs: number,
): { ok: true } | { ok: false; reason: 'notDeleted' | 'expired' | 'taken' } {
  const budget = repos.budgets.byId(id);
  if (budget === null) return { ok: false, reason: 'notDeleted' };
  const check = canRestoreBudget({
    budget,
    budgets: repos.budgets.list(),
    categories: repos.categories.list(),
    nowMs,
  });
  if (check.ok) repos.budgets.restore(id);
  return check;
}
