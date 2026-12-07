import type { LocalDate } from './dates';
import type { Recurrence, Tag, Transaction } from './entities';
import { countsInTotals } from './ledger';
import type { MinorUnits } from './money';
import { withinUndoWindow } from './undo';

const tagKey = (name: string) => name.trim().toLowerCase();

/** «Esiste già un tag con questo nome»: another live tag has the same name, ignoring case and spaces. */
export function tagNameTaken(tags: readonly Tag[], name: string, exceptId: string | null): boolean {
  const key = tagKey(name);
  return tags.some(
    (tag) => tag.deletedAt === null && tag.id !== exceptId && tagKey(tag.name) === key,
  );
}

export interface TagListRow {
  tag: Tag;
  /** Live transactions of any date that carry the tag («{n} movimenti»). */
  uses: number;
}

/** Tag (redesign 3.6, §6.13): the live tags, the most used first, then by name. */
export function tagListView(
  tags: readonly Tag[],
  transactions: readonly Transaction[],
): TagListRow[] {
  const uses = new Map<string, number>();
  for (const row of transactions) {
    if (row.deletedAt !== null) continue;
    for (const id of new Set(row.tagIds)) uses.set(id, (uses.get(id) ?? 0) + 1);
  }
  return tags
    .filter((tag) => tag.deletedAt === null)
    .map((tag) => ({ tag, uses: uses.get(tag.id) ?? 0 }))
    .sort((a, b) => b.uses - a.uses || a.tag.name.localeCompare(b.tag.name));
}

export interface TagSpendRow extends TagListRow {
  /** The counted expenses that carry the tag, of every date up to today (the amount at the end of the row). */
  spent: MinorUnits;
}

/**
 * Tag with its amount (redesign v2, profilo G18): `tagListView`, and on each row the counted expenses that carry
 * the tag. A tag spans every date, so the amount does too, up to `today`: no scheduled row, no transfer, no income,
 * no row out of the totals. A row counts once, however many times it carries the tag.
 */
export function tagSpendListView(
  tags: readonly Tag[],
  transactions: readonly Transaction[],
  today: LocalDate,
): TagSpendRow[] {
  const spent = new Map<string, MinorUnits>();
  for (const row of transactions) {
    if (row.deletedAt !== null || row.kind !== 'expense' || !countsInTotals(row, today)) continue;
    for (const id of new Set(row.tagIds)) spent.set(id, (spent.get(id) ?? 0) + row.amount);
  }
  return tagListView(tags, transactions).map((row) => ({
    ...row,
    spent: spent.get(row.tag.id) ?? 0,
  }));
}

export interface RetagEdit {
  id: string;
  tagIds: string[];
  previousTagIds: string[];
}

/** The rows that a merge or a delete rewrites: live transactions and recurrence templates. */
export interface RetagPlan {
  transactions: RetagEdit[];
  recurrences: RetagEdit[];
}

type RetagRows = {
  transactions: readonly Pick<Transaction, 'id' | 'tagIds' | 'deletedAt'>[];
  recurrences: readonly Pick<Recurrence, 'id' | 'template' | 'deletedAt'>[];
};

const mergedIds = (ids: readonly string[], sourceId: string, targetId: string) => [
  ...new Set(ids.map((id) => (id === sourceId ? targetId : id))),
];
const withoutId = (ids: readonly string[], tagId: string) => ids.filter((id) => id !== tagId);

function retag(
  rows: RetagRows,
  tagId: string,
  next: (ids: readonly string[]) => string[],
): RetagPlan {
  return {
    transactions: rows.transactions
      .filter((row) => row.deletedAt === null && row.tagIds.includes(tagId))
      .map((row) => ({ id: row.id, tagIds: next(row.tagIds), previousTagIds: [...row.tagIds] })),
    recurrences: rows.recurrences
      .filter((row) => row.deletedAt === null && row.template.tagIds.includes(tagId))
      .map((row) => ({
        id: row.id,
        tagIds: next(row.template.tagIds),
        previousTagIds: [...row.template.tagIds],
      })),
  };
}

export type RetagResult =
  | { ok: true; plan: RetagPlan }
  | { ok: false; reason: 'notFound' | 'sameTag' };

const liveTag = (tags: readonly Tag[], id: string) =>
  tags.find((tag) => tag.id === id && tag.deletedAt === null);

/**
 * «Unisci» (§5.10): every row with the source gets the target instead, once. The app then tombstones the source.
 */
export function planMergeTags(
  input: RetagRows & { sourceId: string; targetId: string; tags: readonly Tag[] },
): RetagResult {
  if (input.sourceId === input.targetId) return { ok: false, reason: 'sameTag' };
  if (
    liveTag(input.tags, input.sourceId) === undefined ||
    liveTag(input.tags, input.targetId) === undefined
  ) {
    return { ok: false, reason: 'notFound' };
  }
  return {
    ok: true,
    plan: retag(input, input.sourceId, (ids) => mergedIds(ids, input.sourceId, input.targetId)),
  };
}

/** «Elimina» (§5.10): the tag leaves every row. The app then tombstones it. */
export function planDeleteTag(
  input: RetagRows & { tagId: string; tags: readonly Tag[] },
): RetagResult {
  if (liveTag(input.tags, input.tagId) === undefined) return { ok: false, reason: 'notFound' };
  return { ok: true, plan: retag(input, input.tagId, (ids) => withoutId(ids, input.tagId)) };
}

export interface RetagUndoRow {
  id: string;
  tagIdsBefore: string[];
  tagIdsAfter: string[];
}

/** What «Unisci» returns for «Annulla» (redesign 3.6, D4): the source comes back, and each row its old tags. */
export interface MergeTagsUndo {
  sourceId: string;
  targetId: string;
  /** The instant of the merge: the tombstone of the source carries it or a later one. */
  mergedAt: string;
  transactions: RetagUndoRow[];
  recurrences: RetagUndoRow[];
}

/** What «Elimina» returns for «Annulla» (D4): the tag comes back, and each row its old tags. */
export interface DeleteTagUndo {
  tagId: string;
  deletedAt: string;
  transactions: RetagUndoRow[];
  recurrences: RetagUndoRow[];
}

const undoRows = (edits: readonly RetagEdit[]): RetagUndoRow[] =>
  edits.map((edit) => ({
    id: edit.id,
    tagIdsBefore: [...edit.previousTagIds],
    tagIdsAfter: [...edit.tagIds],
  }));

export function mergeTagsUndo(input: {
  sourceId: string;
  targetId: string;
  plan: RetagPlan;
  mergedAt: string;
}): MergeTagsUndo {
  return {
    sourceId: input.sourceId,
    targetId: input.targetId,
    mergedAt: input.mergedAt,
    transactions: undoRows(input.plan.transactions),
    recurrences: undoRows(input.plan.recurrences),
  };
}

export function deleteTagUndo(input: {
  tagId: string;
  plan: RetagPlan;
  deletedAt: string;
}): DeleteTagUndo {
  return {
    tagId: input.tagId,
    deletedAt: input.deletedAt,
    transactions: undoRows(input.plan.transactions),
    recurrences: undoRows(input.plan.recurrences),
  };
}

/** The rows that «Annulla» reads: the tags (tombstones included) and the rows of the token by id. */
export interface RetagUndoState extends RetagRows {
  tags: readonly Tag[];
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((each, index) => each === b[index]);

function rowsAsLeft(
  undo: { transactions: readonly RetagUndoRow[]; recurrences: readonly RetagUndoRow[] },
  state: RetagRows,
  tagId: string,
  next: (ids: readonly string[]) => string[],
): boolean {
  const transactions = new Map(state.transactions.map((row) => [row.id, row.tagIds] as const));
  const recurrences = new Map(
    state.recurrences.map((row) => [row.id, row.template.tagIds] as const),
  );
  const live = new Set([
    ...state.transactions.filter((row) => row.deletedAt === null).map((row) => `t:${row.id}`),
    ...state.recurrences.filter((row) => row.deletedAt === null).map((row) => `r:${row.id}`),
  ]);
  const check = (
    rows: readonly RetagUndoRow[],
    stored: Map<string, readonly string[]>,
    prefix: string,
  ) =>
    rows.every((row) => {
      const ids = stored.get(row.id);
      return (
        ids !== undefined &&
        live.has(`${prefix}:${row.id}`) &&
        sameIds(ids, row.tagIdsAfter) &&
        row.tagIdsBefore.includes(tagId) &&
        sameIds(next(row.tagIdsBefore), row.tagIdsAfter)
      );
    });
  return check(undo.transactions, transactions, 't') && check(undo.recurrences, recurrences, 'r');
}

/** The tag is a tombstone of this change, and no live tag took its name since. */
function tagComesBack(tags: readonly Tag[], tagId: string, at: string): boolean {
  const tag = tags.find((row) => row.id === tagId);
  if (tag === undefined || tag.deletedAt === null || tag.deletedAt < at) return false;
  return !tagNameTaken(tags, tag.name, tagId);
}

/**
 * «Annulla» after «Unisci» (D4). True only inside `UNDO_WINDOW_MS`, while the source is the tombstone of the merge,
 * the target is live, no live tag took the source's name, and every row is as the merge left it. A crafted token
 * can only undo a merge of these two tags: each row change must be the replacement of the source by the target.
 */
export function canUndoMergeTags(
  undo: MergeTagsUndo,
  state: RetagUndoState,
  nowMs: number,
): boolean {
  if (!withinUndoWindow(undo.mergedAt, nowMs) || undo.sourceId === undo.targetId) return false;
  if (liveTag(state.tags, undo.targetId) === undefined) return false;
  if (!tagComesBack(state.tags, undo.sourceId, undo.mergedAt)) return false;
  return rowsAsLeft(undo, state, undo.sourceId, (ids) =>
    mergedIds(ids, undo.sourceId, undo.targetId),
  );
}

/** «Annulla» after «Elimina» (D4): the same checks, with the removal of the tag as the only row change. */
export function canUndoDeleteTag(
  undo: DeleteTagUndo,
  state: RetagUndoState,
  nowMs: number,
): boolean {
  if (!withinUndoWindow(undo.deletedAt, nowMs)) return false;
  if (!tagComesBack(state.tags, undo.tagId, undo.deletedAt)) return false;
  return rowsAsLeft(undo, state, undo.tagId, (ids) => withoutId(ids, undo.tagId));
}
