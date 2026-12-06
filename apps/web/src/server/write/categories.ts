import {
  type ArchiveCategoryUndo,
  amountBufferToMinor,
  archiveCategoryUndo,
  archiveMovedCount,
  type Budget,
  type Category,
  canUndoArchiveCategory,
  categoryBudgetPlan,
  categoryLook,
  categoryParentCandidates,
  childCategories,
  childLookUpdates,
  getCurrency,
  MAX_COLOR_INDEX,
  newId,
  planArchiveCategory,
  type Recurrence,
  readSettings,
  reorderSiblings,
  sanitizeAmountInput,
  type Transaction,
  topLevelCategories,
} from '@saldo/core';
import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { readUserData } from '../userData/read';
import { loadRow } from '../userData/row';
import { tombstoned, unstamped } from './rows';
import type { WriteError } from './transactions';
import { type EntityWrite, movedSince, WriteRefused, writeInTransaction } from './writeChanges';

export type CategoryWriteError = WriteError | 'parentInvalid' | 'moveInvalid' | 'moveRequired';

export const categoryInputSchema = z.object({
  /** Null for «Nuova categoria». */
  id: z.string().min(1).nullable(),
  name: z.string().trim().min(1).max(40),
  /** Only read when creating: the phone's edit never changes a category's direction. */
  direction: z.enum(['expense', 'income']),
  parentId: z.string().min(1).nullable(),
  icon: z.string().min(1).max(40),
  colorIndex: z.number().int().min(0).max(MAX_COLOR_INDEX),
  /** «Budget mensile» (§5.11, §6.19). */
  budgetEnabled: z.boolean(),
  budgetBuffer: z
    .string()
    .max(32)
    .refine((v) => v === '' || /^\d{1,13}(\.\d{0,3})?$/.test(v), 'Not an amount'),
  /** §17.4.2: the version the caller read the row at; a row that moved since is a `conflict`. */
  expectedUpdatedAt: z.string().min(1).optional(),
});

export const archiveCategoryInputSchema = z.object({
  id: z.string().min(1),
  /** «Sposta in»; null archives without moving, refused (`moveRequired`) while a template or a budget uses it. */
  moveToId: z.string().min(1).nullable(),
  /** §17.4.2: the version the caller read the row at; a row that moved since is a `conflict`. */
  expectedUpdatedAt: z.string().min(1).optional(),
});

export const reorderCategoryInputSchema = z.object({
  id: z.string().min(1),
  direction: z.union([z.literal(-1), z.literal(1)]),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
export type CategorySaveResult =
  | { ok: true; id: string }
  | { ok: false; error: CategoryWriteError };
export type CategoryResult = { ok: true } | { ok: false; error: CategoryWriteError };

const fail = (error: CategoryWriteError) => ({ writes: [], result: { ok: false, error } }) as const;

/** The refusal a race turns into; anything else is a bug and propagates. */
function refused(error: unknown): { ok: false; error: CategoryWriteError } {
  if (error instanceof WriteRefused) return { ok: false, error: error.reason };
  throw error;
}

/**
 * The parent must be a live top-level category of the same direction (a child cannot have children, and a category
 * that has children cannot get a parent). An edit may keep an unchanged parent even if it was archived since, but
 * a category that grew children meanwhile still cannot hold one.
 */
function parentRefused(
  categories: readonly Category[],
  existing: Category | null,
  direction: Category['direction'],
  parentId: string | null,
): boolean {
  if (parentId === null) return false;
  if (existing === null || parentId !== existing.parentId) {
    return !categoryParentCandidates(categories, direction, existing?.id ?? null).some(
      (candidate) => candidate.id === parentId,
    );
  }
  return categories.some((row) => row.parentId === existing.id);
}

/**
 * Creates or edits a category, mirroring the phone's category screens: the parent must be a live
 * top-level category of the same direction (a child cannot have children, and a category that has
 * children cannot get a parent); «Budget mensile» creates, updates or removes the category's own
 * single-category budget.
 */
export async function saveCategory(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<CategorySaveResult> {
  const parsed = categoryInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const input = parsed.data;
  try {
    return await writeInTransaction<CategorySaveResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const { minorDigits } = getCurrency(readSettings(data.settings).currency);
      if (input.budgetBuffer !== sanitizeAmountInput(input.budgetBuffer, minorDigits)) {
        return fail('invalid');
      }
      const amount = amountBufferToMinor(input.budgetBuffer, minorDigits);
      if (!Number.isSafeInteger(amount)) return fail('invalid');

      const existing =
        input.id === null ? null : (data.categories.find((row) => row.id === input.id) ?? null);
      if (input.id !== null && existing === null) return fail('notFound');
      if (existing !== null && movedSince(existing, input.expectedUpdatedAt)) {
        return fail('conflict');
      }
      const direction = existing?.direction ?? input.direction;

      if (parentRefused(data.categories, existing, direction, input.parentId)) {
        return fail('parentInvalid');
      }

      const id = existing?.id ?? newId();
      const fields = {
        name: input.name,
        parentId: input.parentId,
        icon: input.icon,
        colorIndex: input.colorIndex,
      };
      const writes: EntityWrite[] = [
        {
          entity: 'category',
          id,
          data:
            existing === null
              ? {
                  ...fields,
                  id,
                  direction,
                  archivedAt: null,
                  sortOrder: data.categories.length,
                  createdAt: now.toISOString(),
                  deletedAt: null,
                }
              : { ...unstamped(existing), ...fields },
          basis: existing?.updatedAt ?? null,
        },
      ];

      // Income has nothing to cap: the form hides the switch, and a budget only covers spending.
      if (direction === 'expense') {
        const own =
          data.budgets.find(
            (budget) => budget.categoryIds.length === 1 && budget.categoryIds[0] === id,
          ) ?? null;
        if (input.budgetEnabled && amount > 0) {
          if (own === null) {
            const budgetId = newId();
            writes.push({
              entity: 'budget',
              id: budgetId,
              data: {
                id: budgetId,
                name: input.name,
                categoryIds: [id],
                amount,
                period: 'period',
                alertThreshold: 90,
                rollover: false,
                icon: input.icon,
                sortOrder: data.budgets.length,
                createdAt: now.toISOString(),
                deletedAt: null,
              },
              basis: null,
            });
          } else if (own.amount !== amount) {
            writes.push({
              entity: 'budget',
              id: own.id,
              data: { ...unstamped(own), amount },
              basis: own.updatedAt,
            });
          }
        } else if (own !== null) {
          writes.push({
            entity: 'budget',
            id: own.id,
            data: tombstoned(own, now.toISOString()),
            basis: own.updatedAt,
          });
        }
      }
      return { writes, result: { ok: true, id } };
    });
  } catch (error) {
    return refused(error);
  }
}

export const categoryFormInputSchema = z.object({
  /** Null for «Nuova categoria». */
  id: z.string().min(1).max(100).nullable(),
  name: z.string().trim().min(1).max(40),
  /** Only read when creating. */
  direction: z.enum(['expense', 'income']),
  parentId: z.string().min(1).max(100).nullable(),
  icon: z.string().min(1).max(40),
  colorIndex: z.number().int().min(0).max(MAX_COLOR_INDEX),
  /** «Budget (facoltativo)» (D6): empty means no budget. */
  budgetBuffer: z.string().max(32),
  /** §17.4.2: the version the caller read the row at; a row that moved since is a `conflict`. */
  expectedUpdatedAt: z.string().min(1).max(100).optional(),
});

/**
 * «Nuova categoria» and «Modifica categoria» of the web (redesign 3.6). A subcategory stores the look of its parent
 * (D5). The budget field writes the category's own budget with `categoryBudgetPlan` (D6, A4). The MCP tools keep
 * `saveCategory` and its switch (C2).
 */
export async function saveCategoryForm(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<CategorySaveResult> {
  const parsed = categoryFormInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const input = parsed.data;
  try {
    return await writeInTransaction<CategorySaveResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const { minorDigits } = getCurrency(readSettings(data.settings).currency);
      if (input.budgetBuffer !== sanitizeAmountInput(input.budgetBuffer, minorDigits)) {
        return fail('invalid');
      }
      const amount =
        input.budgetBuffer === '' ? null : amountBufferToMinor(input.budgetBuffer, minorDigits);
      if (amount !== null && !Number.isSafeInteger(amount)) return fail('invalid');

      const existing =
        input.id === null ? null : (data.categories.find((row) => row.id === input.id) ?? null);
      if (input.id !== null && existing === null) return fail('notFound');
      if (existing !== null && movedSince(existing, input.expectedUpdatedAt)) {
        return fail('conflict');
      }
      const direction = existing?.direction ?? input.direction;
      if (parentRefused(data.categories, existing, direction, input.parentId)) {
        return fail('parentInvalid');
      }

      const id = existing?.id ?? newId();
      const at = now.toISOString();
      const look = categoryLook(
        { parentId: input.parentId, icon: input.icon, colorIndex: input.colorIndex },
        data.categories,
      );
      const fields = { name: input.name, parentId: input.parentId, ...look };
      const writes: EntityWrite[] = [
        {
          entity: 'category',
          id,
          data:
            existing === null
              ? {
                  ...fields,
                  id,
                  direction,
                  archivedAt: null,
                  sortOrder: data.categories.length,
                  createdAt: at,
                  deletedAt: null,
                }
              : { ...unstamped(existing), ...fields },
          basis: existing?.updatedAt ?? null,
        },
      ];
      // D5, F7, review 3.6 R3: a main category gives its new look to its children, in the same batch.
      for (const update of childLookUpdates(data.categories, {
        id,
        parentId: input.parentId,
        ...look,
      })) {
        const child = data.categories.find((row) => row.id === update.id);
        if (child === undefined) continue;
        writes.push({
          entity: 'category',
          id: child.id,
          data: { ...unstamped(child), icon: update.icon, colorIndex: update.colorIndex },
          basis: child.updatedAt,
        });
      }

      const budget = categoryBudgetPlan({
        categoryId: id,
        parentId: input.parentId,
        direction,
        name: input.name,
        icon: look.icon,
        amount,
        budgets: data.budgets,
        newId: newId(),
      });
      if (budget.kind === 'create') {
        writes.push({
          entity: 'budget',
          id: budget.budget.id,
          data: { ...budget.budget, createdAt: at, deletedAt: null },
          basis: null,
        });
      } else if (budget.kind === 'update' || budget.kind === 'delete') {
        const own = data.budgets.find((row) => row.id === budget.id);
        if (own !== undefined) {
          writes.push({
            entity: 'budget',
            id: own.id,
            data:
              budget.kind === 'update'
                ? { ...unstamped(own), amount: budget.amount }
                : tombstoned(own, at),
            basis: own.updatedAt,
          });
        }
      }
      return { writes, result: { ok: true, id } };
    });
  } catch (error) {
    return refused(error);
  }
}

export type ArchiveCategoryWithUndoResult =
  | { ok: true; undo: ArchiveCategoryUndo | null; moved: number }
  | { ok: false; error: CategoryWriteError };

/**
 * Archives a category and its children (§5.11) with `planArchiveCategory`. With `moveToId`, the transactions,
 * recurrence templates and budgets of the category and of its children move to the target in the same batch. Without
 * it, a category that a template or a budget uses is `moveRequired`. Already archived: ok, no undo, nothing written.
 * The result carries the payload of «Annulla» (D4): the router signs it.
 */
export async function archiveCategoryWithUndo(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<ArchiveCategoryWithUndoResult> {
  const parsed = archiveCategoryInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const { id, moveToId, expectedUpdatedAt } = parsed.data;
  try {
    return await writeInTransaction<ArchiveCategoryWithUndoResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const existing = data.categories.find((row) => row.id === id);
      if (existing === undefined) return fail('notFound');
      if (movedSince(existing, expectedUpdatedAt)) return fail('conflict');
      const planned = planArchiveCategory({
        categoryId: id,
        moveToId,
        categories: data.categories,
        transactions: data.transactions,
        recurrences: data.recurrences,
        budgets: data.budgets,
      });
      if (!planned.ok) return fail(planned.reason);
      const { plan } = planned;
      if (plan === null) return { writes: [], result: { ok: true, undo: null, moved: 0 } };

      const at = now.toISOString();
      const writes: EntityWrite[] = [];
      for (const categoryId of plan.archiveCategoryIds) {
        const row = data.categories.find((each) => each.id === categoryId);
        if (row === undefined) continue;
        writes.push({
          entity: 'category',
          id: row.id,
          data: { ...unstamped(row), archivedAt: at },
          basis: row.updatedAt,
        });
      }
      if (moveToId !== null) {
        for (const move of plan.moves) {
          for (const rowId of move.transactionIds) {
            const row = data.transactions.find((each) => each.id === rowId);
            if (row === undefined) continue;
            writes.push({
              entity: 'transaction',
              id: row.id,
              data: { ...unstamped(row), categoryId: moveToId },
              basis: row.updatedAt,
            });
          }
          for (const rowId of move.recurrenceIds) {
            const row = data.recurrences.find((each) => each.id === rowId);
            if (row === undefined) continue;
            writes.push({
              entity: 'recurrence',
              id: row.id,
              data: { ...unstamped(row), template: { ...row.template, categoryId: moveToId } },
              basis: row.updatedAt,
            });
          }
        }
        for (const edit of plan.budgetEdits) {
          const row = data.budgets.find((each) => each.id === edit.id);
          if (row === undefined) continue;
          writes.push({
            entity: 'budget',
            id: row.id,
            data: { ...unstamped(row), categoryIds: edit.categoryIds },
            basis: row.updatedAt,
          });
        }
      }
      return {
        writes,
        result: {
          ok: true,
          undo: archiveCategoryUndo({ categoryId: id, moveToId, plan, archivedAt: at }),
          moved: archiveMovedCount(plan.moves),
        },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** The MCP result (C1): ok or the refusal, without the undo. */
export async function archiveCategory(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<CategoryResult> {
  const result = await archiveCategoryWithUndo(db, userId, raw, now);
  return result.ok ? { ok: true } : result;
}

const rowId = z.string().min(1).max(100);

const moveSchema = z.object({
  fromId: rowId,
  transactionIds: z.array(rowId).max(20_000),
  recurrenceIds: z.array(rowId).max(1_000),
});

/** The token as the client sends it back. `canUndoArchiveCategory` bounds each field against the stored rows. */
export const archiveCategoryUndoSchema = z.object({
  categoryId: rowId,
  moveToId: rowId.nullable(),
  archivedAt: z.iso.datetime(),
  archivedCategoryIds: z.array(rowId).max(200),
  moves: z
    .array(moveSchema)
    .max(200)
    .refine(
      (moves) =>
        moves.reduce((sum, move) => sum + move.transactionIds.length, 0) <= 20_000 &&
        moves.reduce((sum, move) => sum + move.recurrenceIds.length, 0) <= 1_000,
      'Too many rows',
    ),
  budgets: z
    .array(
      z.object({
        id: rowId,
        categoryIdsBefore: z.array(rowId).max(200),
        categoryIdsAfter: z.array(rowId).max(200),
      }),
    )
    .max(200),
}) satisfies z.ZodType<ArchiveCategoryUndo>;

/**
 * «Annulla» after «Archivia» (D4): every row of the token goes back. The client sends the token, so the server
 * bounds it: the router checks the signature, each row is read for this user only (`loadRow`, tombstones
 * included), and `canUndoArchiveCategory` checks each field and the 60 seconds (A1). A failure is `conflict`.
 */
export async function undoArchiveCategory(
  db: ServerDatabase,
  userId: string,
  undo: ArchiveCategoryUndo,
  now: Date,
): Promise<CategoryResult> {
  try {
    return await writeInTransaction<CategoryResult>(db, userId, now, async (tx) => {
      const conflict = fail('conflict');
      const categories: Category[] = [];
      for (const id of undo.archivedCategoryIds) {
        const found = await loadRow(tx, userId, 'category', id);
        if (found.status !== 'found') return conflict;
        categories.push(found.row);
      }
      const transactions: { row: Transaction; fromId: string }[] = [];
      const recurrences: { row: Recurrence; fromId: string }[] = [];
      for (const move of undo.moves) {
        for (const id of move.transactionIds) {
          const found = await loadRow(tx, userId, 'transaction', id);
          if (found.status !== 'found') return conflict;
          transactions.push({ row: found.row, fromId: move.fromId });
        }
        for (const id of move.recurrenceIds) {
          const found = await loadRow(tx, userId, 'recurrence', id);
          if (found.status !== 'found') return conflict;
          recurrences.push({ row: found.row, fromId: move.fromId });
        }
      }
      const budgets: Budget[] = [];
      for (const edit of undo.budgets) {
        const found = await loadRow(tx, userId, 'budget', edit.id);
        if (found.status !== 'found') return conflict;
        budgets.push(found.row);
      }
      const state = {
        categories,
        transactions: transactions.map((each) => each.row),
        recurrences: recurrences.map((each) => each.row),
        budgets,
      };
      if (!canUndoArchiveCategory(undo, state, now.getTime())) return conflict;

      const writes: EntityWrite[] = [
        ...categories.map((row) => ({
          entity: 'category' as const,
          id: row.id,
          data: { ...unstamped(row), archivedAt: null },
          basis: row.updatedAt,
        })),
        ...transactions.map(({ row, fromId }) => ({
          entity: 'transaction' as const,
          id: row.id,
          data: { ...unstamped(row), categoryId: fromId },
          basis: row.updatedAt,
        })),
        ...recurrences.map(({ row, fromId }) => ({
          entity: 'recurrence' as const,
          id: row.id,
          data: { ...unstamped(row), template: { ...row.template, categoryId: fromId } },
          basis: row.updatedAt,
        })),
      ];
      for (const edit of undo.budgets) {
        const row = budgets.find((each) => each.id === edit.id);
        if (row === undefined) continue;
        writes.push({
          entity: 'budget',
          id: row.id,
          data: { ...unstamped(row), categoryIds: edit.categoryIdsBefore },
          basis: row.updatedAt,
        });
      }
      return { writes, result: { ok: true } };
    });
  } catch (error) {
    return refused(error);
  }
}

/**
 * Restores an archived category. A child whose parent is still archived stays refused
 * (`parentInvalid`): it would dangle under a category the lists hide. Live already: ok, nothing
 * written.
 */
export async function restoreCategory(
  db: ServerDatabase,
  userId: string,
  id: string,
  now: Date,
  /** §17.4.2: the version the caller read; none checks nothing. */
  expectedUpdatedAt?: string,
): Promise<CategoryResult> {
  if (id === '') return { ok: false, error: 'invalid' };
  try {
    return await writeInTransaction<CategoryResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const existing = data.categories.find((row) => row.id === id);
      if (existing === undefined) return fail('notFound');
      if (movedSince(existing, expectedUpdatedAt)) return fail('conflict');
      if (existing.archivedAt === null) return { writes: [], result: { ok: true } };
      if (existing.parentId !== null) {
        const parent = data.categories.find((row) => row.id === existing.parentId);
        if (parent === undefined || parent.archivedAt !== null) return fail('parentInvalid');
      }
      return {
        writes: [
          {
            entity: 'category',
            id,
            data: { ...unstamped(existing), archivedAt: null },
            basis: existing.updatedAt,
          },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** One place up or down inside the sibling group (§5.11); the group is renumbered. */
export async function reorderCategory(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<CategoryResult> {
  const parsed = reorderCategoryInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const { id, direction } = parsed.data;
  try {
    return await writeInTransaction<CategoryResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const existing = data.categories.find((row) => row.id === id);
      if (existing === undefined || existing.archivedAt !== null) return fail('notFound');
      const siblings: Category[] =
        existing.parentId === null
          ? topLevelCategories(data.categories, existing.direction)
          : childCategories(data.categories, existing.parentId);
      const writes: EntityWrite[] = [];
      for (const move of reorderSiblings(siblings, id, direction)) {
        const row = siblings.find((sibling) => sibling.id === move.id);
        if (row === undefined || row.sortOrder === move.sortOrder) continue;
        writes.push({
          entity: 'category',
          id: row.id,
          data: { ...unstamped(row), sortOrder: move.sortOrder },
          basis: row.updatedAt,
        });
      }
      return { writes, result: { ok: true } };
    });
  } catch (error) {
    return refused(error);
  }
}
