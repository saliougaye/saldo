import {
  canCreateTag,
  canUndoDeleteTag,
  canUndoMergeTags,
  type DeleteTagUndo,
  deleteTagUndo,
  type MergeTagsUndo,
  mergeTagsUndo,
  newId,
  planDeleteTag,
  planMergeTags,
  type Recurrence,
  type RetagPlan,
  type RetagUndoRow,
  type Tag,
  type Transaction,
  tagNameTaken,
  type UserData,
} from '@saldo/core';
import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { readUserData } from '../userData/read';
import { loadRow } from '../userData/row';
import { tombstoned, unstamped } from './rows';
import { type EntityWrite, movedSince, WriteRefused, writeInTransaction } from './writeChanges';

/**
 * Tag maintenance (§5.10), as the phone's `adminService`. `taken` is a name another tag already
 * holds: names are unique case-insensitively, on create and on rename.
 */
export type TagWriteError = 'invalid' | 'notFound' | 'conflict' | 'taken';
export type TagResult = { ok: true } | { ok: false; error: TagWriteError };
export type NewTagResult = { ok: true; id: string } | { ok: false; error: TagWriteError };

/** `tagSchema`'s own limit. */
const MAX_NAME = 40;

export const renameTagInputSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(MAX_NAME),
  /** §17.4.2: the version the caller read the tag at; a tag that moved since is a `conflict`. */
  expectedUpdatedAt: z.string().min(1).optional(),
});

export const mergeTagsInputSchema = z.object({
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
  /** §17.4.2: the version the caller read the **source** at. */
  expectedUpdatedAt: z.string().min(1).optional(),
});

const fail = (error: TagWriteError) => ({ writes: [], result: { ok: false, error } }) as const;

/** The refusal a race turns into; anything else is a bug and propagates. */
function refused(error: unknown): { ok: false; error: TagWriteError } {
  if (error instanceof WriteRefused) return { ok: false, error: error.reason };
  throw error;
}

export type CreateTagResult =
  | { ok: true; tag: Pick<Tag, 'id' | 'name'>; created: boolean }
  | { ok: false; error: 'invalid' | 'conflict' };

/** «Crea «X»» in the tag field (§5.10): a new tag, or the one that already has the name. */
export async function createTag(
  db: ServerDatabase,
  userId: string,
  rawName: string,
  now: Date,
): Promise<CreateTagResult> {
  const name = rawName.trim();
  if (name.length === 0 || name.length > MAX_NAME) return { ok: false, error: 'invalid' };
  try {
    return await writeInTransaction<CreateTagResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      if (!canCreateTag(data.tags, name)) {
        const existing = data.tags.find(
          (tag) => tag.name.trim().toLowerCase() === name.toLowerCase(),
        );
        if (existing !== undefined) {
          return {
            writes: [],
            result: { ok: true, tag: { id: existing.id, name: existing.name }, created: false },
          };
        }
      }
      const id = newId();
      return {
        writes: [
          {
            entity: 'tag',
            id,
            data: { id, name, createdAt: now.toISOString(), deletedAt: null },
            basis: null,
          },
        ],
        result: { ok: true, tag: { id, name }, created: true },
      };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}

/**
 * «Nuovo tag» on the tag admin (§5.10). Unlike the tag field's «Crea «X»», which picks the tag that
 * already has the name, a name in use is refused here: the person asked for a new tag.
 */
export async function newTag(
  db: ServerDatabase,
  userId: string,
  rawName: string,
  now: Date,
): Promise<NewTagResult> {
  const name = rawName.trim();
  if (name.length === 0 || name.length > MAX_NAME) return { ok: false, error: 'invalid' };
  try {
    return await writeInTransaction<NewTagResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      if (!canCreateTag(data.tags, name)) return fail('taken');
      const id = newId();
      return {
        writes: [
          {
            entity: 'tag',
            id,
            data: { id, name, createdAt: now.toISOString(), deletedAt: null },
            basis: null,
          },
        ],
        result: { ok: true, id },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/**
 * Renames a tag; the id, and so every transaction that carries it, stays (§5.10). A tag may keep
 * its own name or change only its case; the name it already has writes nothing.
 */
export async function renameTag(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<TagResult> {
  const parsed = renameTagInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const { id, name, expectedUpdatedAt } = parsed.data;
  try {
    return await writeInTransaction<TagResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const existing = data.tags.find((tag) => tag.id === id);
      if (existing === undefined) return fail('notFound');
      if (movedSince(existing, expectedUpdatedAt)) return fail('conflict');
      if (existing.name === name) return { writes: [], result: { ok: true } };
      const others = data.tags.filter((tag) => tag.id !== id);
      if (!canCreateTag(others, name)) return fail('taken');
      return {
        writes: [
          { entity: 'tag', id, data: { ...unstamped(existing), name }, basis: existing.updatedAt },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** The writes of a retag plan: each row gets its new tag ids. */
function retagWrites(data: UserData, plan: RetagPlan): EntityWrite[] {
  const writes: EntityWrite[] = [];
  for (const edit of plan.transactions) {
    const row = data.transactions.find((each) => each.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'transaction',
      id: row.id,
      data: { ...unstamped(row), tagIds: edit.tagIds },
      basis: row.updatedAt,
    });
  }
  for (const edit of plan.recurrences) {
    const row = data.recurrences.find((each) => each.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'recurrence',
      id: row.id,
      data: { ...unstamped(row), template: { ...row.template, tagIds: edit.tagIds } },
      basis: row.updatedAt,
    });
  }
  return writes;
}

export type MergeTagsWithUndoResult =
  | { ok: true; undo: MergeTagsUndo }
  | { ok: false; error: TagWriteError };
export type DeleteTagWithUndoResult =
  | { ok: true; undo: DeleteTagUndo }
  | { ok: false; error: TagWriteError };

/**
 * «Unisci» (§5.10) with `planMergeTags`: every row with the source gets the target instead, once, and the source is
 * tombstoned, in one batch. The result carries the payload of «Annulla» (D4).
 */
export async function mergeTagsWithUndo(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<MergeTagsWithUndoResult> {
  const parsed = mergeTagsInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const { sourceId, targetId, expectedUpdatedAt } = parsed.data;
  try {
    return await writeInTransaction<MergeTagsWithUndoResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const source = data.tags.find((tag) => tag.id === sourceId);
      if (source !== undefined && movedSince(source, expectedUpdatedAt)) return fail('conflict');
      const planned = planMergeTags({
        sourceId,
        targetId,
        tags: data.tags,
        transactions: data.transactions,
        recurrences: data.recurrences,
      });
      if (!planned.ok) return fail(planned.reason === 'sameTag' ? 'invalid' : 'notFound');
      if (source === undefined) return fail('notFound');
      const at = now.toISOString();
      return {
        writes: [
          ...retagWrites(data, planned.plan),
          { entity: 'tag', id: sourceId, data: tombstoned(source, at), basis: source.updatedAt },
        ],
        result: {
          ok: true,
          undo: mergeTagsUndo({ sourceId, targetId, plan: planned.plan, mergedAt: at }),
        },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** The MCP result (C1). */
export async function mergeTags(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<TagResult> {
  const result = await mergeTagsWithUndo(db, userId, raw, now);
  return result.ok ? { ok: true } : result;
}

/** «Elimina» (§5.10) with `planDeleteTag`: the id leaves every row, then the tag is tombstoned. */
export async function deleteTagWithUndo(
  db: ServerDatabase,
  userId: string,
  id: string,
  now: Date,
  /** §17.4.2: the version the caller read; none checks nothing. */
  expectedUpdatedAt?: string,
): Promise<DeleteTagWithUndoResult> {
  if (id === '') return { ok: false, error: 'invalid' };
  try {
    return await writeInTransaction<DeleteTagWithUndoResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const existing = data.tags.find((tag) => tag.id === id);
      if (existing === undefined) return fail('notFound');
      if (movedSince(existing, expectedUpdatedAt)) return fail('conflict');
      const planned = planDeleteTag({
        tagId: id,
        tags: data.tags,
        transactions: data.transactions,
        recurrences: data.recurrences,
      });
      if (!planned.ok) return fail('notFound');
      const at = now.toISOString();
      return {
        writes: [
          ...retagWrites(data, planned.plan),
          { entity: 'tag', id, data: tombstoned(existing, at), basis: existing.updatedAt },
        ],
        result: { ok: true, undo: deleteTagUndo({ tagId: id, plan: planned.plan, deletedAt: at }) },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** The MCP result (C1). */
export async function deleteTag(
  db: ServerDatabase,
  userId: string,
  id: string,
  now: Date,
  expectedUpdatedAt?: string,
): Promise<TagResult> {
  const result = await deleteTagWithUndo(db, userId, id, now, expectedUpdatedAt);
  return result.ok ? { ok: true } : result;
}

const rowId = z.string().min(1).max(100);
const undoRows = z
  .array(
    z.object({
      id: rowId,
      tagIdsBefore: z.array(rowId).max(100),
      tagIdsAfter: z.array(rowId).max(100),
    }),
  )
  .max(20_000);

/** The tokens as the client sends them back. The `canUndo…` rules bound each field against the stored rows. */
export const mergeTagsUndoSchema = z.object({
  sourceId: rowId,
  targetId: rowId,
  mergedAt: z.iso.datetime(),
  transactions: undoRows,
  recurrences: undoRows.max(1_000),
}) satisfies z.ZodType<MergeTagsUndo>;

export const deleteTagUndoSchema = z.object({
  tagId: rowId,
  deletedAt: z.iso.datetime(),
  transactions: undoRows,
  recurrences: undoRows.max(1_000),
}) satisfies z.ZodType<DeleteTagUndo>;

/** The rows of a token, for this user only, tombstones included. Null when one is missing. */
async function retagRows(
  tx: ServerDatabase,
  userId: string,
  undo: { transactions: readonly RetagUndoRow[]; recurrences: readonly RetagUndoRow[] },
): Promise<{ transactions: Transaction[]; recurrences: Recurrence[] } | null> {
  const transactions: Transaction[] = [];
  for (const edit of undo.transactions) {
    const found = await loadRow(tx, userId, 'transaction', edit.id);
    if (found.status !== 'found') return null;
    transactions.push(found.row);
  }
  const recurrences: Recurrence[] = [];
  for (const edit of undo.recurrences) {
    const found = await loadRow(tx, userId, 'recurrence', edit.id);
    if (found.status !== 'found') return null;
    recurrences.push(found.row);
  }
  return { transactions, recurrences };
}

/** The writes that put each row of a token back to `tagIdsBefore`. */
function restoreTagWrites(
  rows: { transactions: Transaction[]; recurrences: Recurrence[] },
  undo: { transactions: readonly RetagUndoRow[]; recurrences: readonly RetagUndoRow[] },
): EntityWrite[] {
  const writes: EntityWrite[] = [];
  for (const edit of undo.transactions) {
    const row = rows.transactions.find((each) => each.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'transaction',
      id: row.id,
      data: { ...unstamped(row), tagIds: edit.tagIdsBefore },
      basis: row.updatedAt,
    });
  }
  for (const edit of undo.recurrences) {
    const row = rows.recurrences.find((each) => each.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'recurrence',
      id: row.id,
      data: { ...unstamped(row), template: { ...row.template, tagIds: edit.tagIdsBefore } },
      basis: row.updatedAt,
    });
  }
  return writes;
}

/** «Annulla» after «Unisci» (D4, A1): the source comes back on its rows. A live tag with its name is `taken` (C8). */
export async function undoMergeTags(
  db: ServerDatabase,
  userId: string,
  undo: MergeTagsUndo,
  now: Date,
): Promise<TagResult> {
  try {
    return await writeInTransaction<TagResult>(db, userId, now, async (tx) => {
      const source = await loadRow(tx, userId, 'tag', undo.sourceId);
      const target = await loadRow(tx, userId, 'tag', undo.targetId);
      const rows = await retagRows(tx, userId, undo);
      if (source.status !== 'found' || target.status !== 'found' || rows === null) {
        return fail('conflict');
      }
      const state = { tags: [source.row, target.row], ...rows };
      if (!canUndoMergeTags(undo, state, now.getTime())) return fail('conflict');
      const live = (await readUserData(tx, userId)).tags;
      if (tagNameTaken(live, source.row.name, source.row.id)) return fail('taken');
      return {
        writes: [
          ...restoreTagWrites(rows, undo),
          {
            entity: 'tag',
            id: source.row.id,
            data: { ...unstamped(source.row), deletedAt: null },
            basis: source.row.updatedAt,
          },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/** «Annulla» after «Elimina» (D4, A1): the tag comes back on its rows. */
export async function undoDeleteTag(
  db: ServerDatabase,
  userId: string,
  undo: DeleteTagUndo,
  now: Date,
): Promise<TagResult> {
  try {
    return await writeInTransaction<TagResult>(db, userId, now, async (tx) => {
      const tag = await loadRow(tx, userId, 'tag', undo.tagId);
      const rows = await retagRows(tx, userId, undo);
      if (tag.status !== 'found' || rows === null) return fail('conflict');
      if (!canUndoDeleteTag(undo, { tags: [tag.row], ...rows }, now.getTime())) {
        return fail('conflict');
      }
      const live = (await readUserData(tx, userId)).tags;
      if (tagNameTaken(live, tag.row.name, tag.row.id)) return fail('taken');
      return {
        writes: [
          ...restoreTagWrites(rows, undo),
          {
            entity: 'tag',
            id: tag.row.id,
            data: { ...unstamped(tag.row), deletedAt: null },
            basis: tag.row.updatedAt,
          },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    return refused(error);
  }
}
