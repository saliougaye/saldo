import {
  type Account,
  amountBufferToMinor,
  type CloseGoalUndo,
  canRestoreGoal,
  canUndoCloseGoal,
  canUndoGoalRestore,
  closeGoalUndo,
  type GoalMissing,
  getCurrency,
  goalStepMissing,
  isHlc,
  isLocalDate,
  isPocket,
  MAX_COLOR_INDEX,
  newGoalFields,
  newGoalTransferFields,
  newId,
  parseHlc,
  planCloseGoal,
  pocketParentCandidates,
  type Recurrence,
  readSettings,
  restoreGoalFields,
  sanitizeAmountInput,
  type Transaction,
  type UserData,
} from '@saldo/core';
import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { env } from '../env';
import { readUserData } from '../userData/read';
import { loadRow } from '../userData/row';
import { todayFor } from '../userData/today';
import type { AccountResult, AccountWriteError } from './accounts';
import { tombstoned, unstamped } from './rows';
import { type EntityWrite, movedSince, WriteRefused, writeInTransaction } from './writeChanges';

export const goalInputSchema = z.object({
  /** Null for «Nuovo obiettivo». */
  id: z.string().min(1).nullable(),
  name: z.string().max(60),
  icon: z.string().min(1).max(40),
  colorIndex: z.number().int().min(0).max(MAX_COLOR_INDEX),
  /** The target, as the field holds it. */
  buffer: z
    .string()
    .max(32)
    .refine((v) => v === '' || /^\d{1,13}(\.\d{0,3})?$/.test(v), 'Not an amount'),
  deadline: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date').nullable(),
  parentAccountId: z.string().min(1).nullable(),
  /** «Già da parte». Only read when creating. */
  savedBuffer: z
    .string()
    .max(32)
    .refine((v) => v === '' || /^\d{1,13}(\.\d{0,3})?$/.test(v), 'Not an amount'),
  /** §17.4.2: the version the caller read the pocket at; a pocket that moved since is a `conflict`. */
  expectedUpdatedAt: z.string().min(1).optional(),
});

export type GoalInput = z.infer<typeof goalInputSchema>;

export type GoalSaveResult =
  | { ok: true; id: string }
  | { ok: false; missing: GoalMissing }
  | { ok: false; error: AccountWriteError };

/** The writes of a close, and the token that «Annulla» sends back (D7). */
export interface CloseGoalWrites {
  writes: EntityWrite[];
  undo: CloseGoalUndo;
}

/**
 * The writes that close `goalId` (§5.14): its future rows and recurrences stop, the pocket is
 * brought to zero and archived. Shared by «Chiudi» and by «Li ho spesi», whose expense
 * `saveTransaction` writes beside them. `null` when there is no open goal by that id.
 */
export function closeGoalWrites(
  data: UserData,
  goalId: string,
  today: string,
  now: Date,
  /** Rows written in the same batch, not yet stored: the plan reads them, and «Annulla» removes them. */
  extra: readonly Transaction[] = [],
): CloseGoalWrites | null {
  const pocket = data.accounts.find((row) => row.id === goalId);
  if (pocket === undefined || !isPocket(pocket) || pocket.archivedAt !== null) return null;
  const plan = planCloseGoal({
    pocket,
    transactions: [...data.transactions, ...extra],
    recurrences: data.recurrences,
    today,
  });
  const at = now.toISOString();
  const writes: EntityWrite[] = [];
  for (const id of plan.tombstoneTransactionIds) {
    const row = data.transactions.find((tx) => tx.id === id);
    if (row === undefined) continue;
    writes.push({ entity: 'transaction', id, data: tombstoned(row, at), basis: row.updatedAt });
  }
  for (const edit of plan.recurrenceEdits) {
    const row = data.recurrences.find((rec) => rec.id === edit.id);
    if (row === undefined) continue;
    writes.push({
      entity: 'recurrence',
      id: edit.id,
      data: edit.delete ? tombstoned(row, at) : { ...unstamped(row), endDate: edit.endDate },
      basis: row.updatedAt,
    });
  }
  let settlementId: string | null = null;
  if (plan.settlement !== null) {
    settlementId = newId();
    writes.push({
      entity: 'transaction',
      id: settlementId,
      data: { ...plan.settlement, id: settlementId, createdAt: at, deletedAt: null },
      basis: null,
    });
  }
  writes.push({
    entity: 'account',
    id: goalId,
    data: { ...unstamped(pocket), archivedAt: at },
    basis: pocket.updatedAt,
  });
  return {
    writes,
    undo: closeGoalUndo({
      goalId,
      closedAt: at,
      plan,
      createdTransactionIds: [
        ...extra.map((row) => row.id),
        ...(settlementId === null ? [] : [settlementId]),
      ],
    }),
  };
}

export async function saveGoal(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<GoalSaveResult> {
  const parsed = goalInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const input = parsed.data;
  try {
    return await writeInTransaction<GoalSaveResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const settings = readSettings(data.settings);
      const { minorDigits } = getCurrency(settings.currency);
      const { today } = todayFor(settings, env().defaultTimeZone, now);
      const fail = (error: AccountWriteError) => ({
        writes: [],
        result: { ok: false, error } as const,
      });

      // The buffers are ones the keypad could have typed in this currency.
      for (const buffer of [input.buffer, input.savedBuffer]) {
        if (buffer !== sanitizeAmountInput(buffer, minorDigits)) return fail('invalid');
        if (!Number.isSafeInteger(amountBufferToMinor(buffer, minorDigits))) return fail('invalid');
      }

      const existing =
        input.id === null ? null : (data.accounts.find((row) => row.id === input.id) ?? null);
      if (
        input.id !== null &&
        (existing === null || !isPocket(existing) || existing.archivedAt !== null)
      ) {
        return fail('notFound');
      }
      if (existing !== null && movedSince(existing, input.expectedUpdatedAt)) {
        return fail('conflict');
      }
      const values = { ...input, icon: input.icon };
      const gap = goalStepMissing(
        existing === null ? 'account' : 'edit',
        values,
        today,
        minorDigits,
      );
      if (gap !== null) return { writes: [], result: { ok: false, missing: gap } };

      const goalTarget = amountBufferToMinor(input.buffer, minorDigits);
      const name = input.name.trim();
      if (existing !== null) {
        return {
          writes: [
            {
              entity: 'account',
              id: existing.id,
              data: {
                ...unstamped(existing),
                name,
                icon: input.icon,
                colorIndex: input.colorIndex,
                goalTarget,
                goalDeadline: input.deadline,
              },
              basis: existing.updatedAt,
            },
          ],
          result: { ok: true, id: existing.id },
        };
      }

      const parent = pocketParentCandidates(data.accounts).find(
        (row) => row.id === input.parentAccountId,
      );
      if (parent === undefined) return fail('invalid');
      const goal = {
        name,
        icon: input.icon,
        colorIndex: input.colorIndex,
        parentAccountId: parent.id,
        goalTarget,
        goalDeadline: input.deadline,
        alreadySaved: amountBufferToMinor(input.savedBuffer, minorDigits),
        today,
        sortOrder: data.accounts.length,
      };
      const id = newId();
      const at = now.toISOString();
      const writes: EntityWrite[] = [
        {
          entity: 'account',
          id,
          data: { ...newGoalFields(goal), id, createdAt: at, deletedAt: null },
          basis: null,
        },
      ];
      const transfer = newGoalTransferFields(goal, id);
      if (transfer !== null) {
        const transferId = newId();
        writes.push({
          entity: 'transaction',
          id: transferId,
          data: { ...transfer, id: transferId, createdAt: at, deletedAt: null },
          basis: null,
        });
      }
      return { writes, result: { ok: true, id } };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}

export type CloseGoalResult =
  | { ok: true; undo: CloseGoalUndo }
  | { ok: false; error: AccountWriteError };

/** «Tornano liberi» and the close of an empty goal (§6.38). Returns the token of «Annulla» (D7). */
export async function closeGoal(
  db: ServerDatabase,
  userId: string,
  goalId: string,
  now: Date,
  /** §17.4.2: the version the caller read; none checks nothing. */
  expectedUpdatedAt?: string,
): Promise<CloseGoalResult> {
  try {
    return await writeInTransaction<CloseGoalResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      // Only an open goal's version is compared: any other id is `notFound` below, not `conflict`.
      const pocket = data.accounts.find(
        (row) => row.id === goalId && isPocket(row) && row.archivedAt === null,
      );
      if (pocket !== undefined && movedSince(pocket, expectedUpdatedAt)) {
        return { writes: [], result: { ok: false, error: 'conflict' } };
      }
      const { today } = todayFor(readSettings(data.settings), env().defaultTimeZone, now);
      const closing = closeGoalWrites(data, goalId, today, now);
      if (closing === null) return { writes: [], result: { ok: false, error: 'notFound' } };
      return { writes: closing.writes, result: { ok: true, undo: closing.undo } };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}

/** Ripristina on a closed goal (§5.14): from today, or refused while its account is archived. */
export async function restoreGoal(
  db: ServerDatabase,
  userId: string,
  goalId: string,
  now: Date,
): Promise<AccountResult> {
  try {
    return await writeInTransaction<AccountResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const { today } = todayFor(readSettings(data.settings), env().defaultTimeZone, now);
      const pocket: Account | undefined = data.accounts.find((row) => row.id === goalId);
      if (pocket === undefined || !isPocket(pocket) || pocket.archivedAt === null) {
        return { writes: [], result: { ok: false, error: 'notFound' } };
      }
      if (!canRestoreGoal(pocket, data.accounts)) {
        return { writes: [], result: { ok: false, error: 'parentArchived' } };
      }
      return {
        writes: [
          {
            entity: 'account',
            id: goalId,
            data: { ...unstamped(pocket), ...restoreGoalFields(pocket, today) },
            basis: pocket.updatedAt,
          },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}

export const goalRestoreSnapshotSchema = z.object({
  archivedAt: z.iso.datetime(),
  goalStartDate: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date').nullable(),
  goalDeadline: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date').nullable(),
});

/**
 * The wall time of a row's version: an HLC stamp (`1733400000000-0001-server`) or, for an older row, an ISO
 * instant. Null when it is neither.
 */
function versionMs(version: string): number | null {
  if (isHlc(version)) return parseHlc(version).wallMs;
  const ms = Date.parse(version);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * «Annulla» after «Ripristina obiettivo»: writes back what the restore changed (`GoalRestoreSnapshot`).
 *
 * The client sends the snapshot, so the server bounds it (review 3.4, fix 1):
 * - `expectedUpdatedAt` is required: the version that `restoreGoal` wrote. Any other version is `conflict`, so
 *   «Annulla» applies only on top of the restore, never after a later edit.
 * - The goal must be open and pass `canUndoGoalRestore` (empty, no future row, no live recurrence): `conflict`.
 * - `archivedAt` must fall in the goal's life before that version: `createdAt ≤ archivedAt ≤` the version's
 *   wall time, and not after `now`. Else `invalid`.
 * A crafted call can thus only close one of the user's own open, empty goals, at an instant of its past.
 */
export async function undoGoalRestore(
  db: ServerDatabase,
  userId: string,
  goalId: string,
  snapshot: z.infer<typeof goalRestoreSnapshotSchema>,
  expectedUpdatedAt: string,
  now: Date,
): Promise<AccountResult> {
  try {
    return await writeInTransaction<AccountResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const { today } = todayFor(readSettings(data.settings), env().defaultTimeZone, now);
      const pocket = data.accounts.find((row) => row.id === goalId);
      if (pocket === undefined || !isPocket(pocket)) {
        return { writes: [], result: { ok: false, error: 'notFound' } };
      }
      if (
        movedSince(pocket, expectedUpdatedAt) ||
        !canUndoGoalRestore(pocket, data.transactions, today, data.recurrences)
      ) {
        return { writes: [], result: { ok: false, error: 'conflict' } };
      }
      const closedAt = Date.parse(snapshot.archivedAt);
      const restoredAt = versionMs(pocket.updatedAt);
      if (
        restoredAt === null ||
        closedAt < Date.parse(pocket.createdAt) ||
        closedAt > restoredAt ||
        closedAt > now.getTime()
      ) {
        return { writes: [], result: { ok: false, error: 'invalid' } };
      }
      return {
        writes: [
          {
            entity: 'account',
            id: goalId,
            data: { ...unstamped(pocket), ...snapshot },
            basis: pocket.updatedAt,
          },
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}

const localDate = z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date');
const rowId = z.string().min(1).max(100);

/** The token as the client sends it back. `canUndoCloseGoal` bounds each field against the stored rows. */
export const closeGoalUndoSchema = z.object({
  goalId: rowId,
  closedAt: z.iso.datetime(),
  createdTransactionIds: z.array(rowId).max(2),
  tombstonedTransactionIds: z.array(rowId).max(500),
  recurrences: z
    .array(
      z.object({
        id: rowId,
        deleted: z.boolean(),
        endDateBefore: localDate.nullable(),
        endDateAfter: localDate.nullable(),
      }),
    )
    .max(100),
}) satisfies z.ZodType<CloseGoalUndo>;

/**
 * «Annulla» after a close (D7): the goal opens again, the rows that the close made go, the rows that it removed
 * come back, each recurrence gets its old end date. The client sends the token, so the server bounds it:
 * - `expectedUpdatedAt` is required: the version that the close wrote. Any other version is `conflict`.
 * - every row is read for this user only (`loadRow`), tombstones included; a row of another user is missing;
 * - `canUndoCloseGoal` checks each row against the token, and the 60 seconds. A failure is `conflict`.
 */
export async function undoCloseGoal(
  db: ServerDatabase,
  userId: string,
  undo: CloseGoalUndo,
  expectedUpdatedAt: string,
  now: Date,
): Promise<AccountResult> {
  try {
    return await writeInTransaction<AccountResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const pocket = data.accounts.find((row) => row.id === undo.goalId);
      if (pocket === undefined || !isPocket(pocket)) {
        return { writes: [], result: { ok: false, error: 'notFound' } };
      }
      const conflict = { writes: [], result: { ok: false, error: 'conflict' } } as const;
      if (movedSince(pocket, expectedUpdatedAt)) return conflict;

      const transactions: Transaction[] = [];
      for (const id of [...undo.createdTransactionIds, ...undo.tombstonedTransactionIds]) {
        const found = await loadRow(tx, userId, 'transaction', id);
        if (found.status !== 'found') return conflict;
        transactions.push(found.row);
      }
      const recurrences: Recurrence[] = [];
      for (const edit of undo.recurrences) {
        const found = await loadRow(tx, userId, 'recurrence', edit.id);
        if (found.status !== 'found') return conflict;
        recurrences.push(found.row);
      }
      const state = { pocket, accounts: data.accounts, transactions, recurrences };
      if (!canUndoCloseGoal(undo, state, now.getTime())) return conflict;

      const at = now.toISOString();
      const byId = new Map(transactions.map((row) => [row.id, row]));
      const writes: EntityWrite[] = [
        {
          entity: 'account',
          id: pocket.id,
          data: { ...unstamped(pocket), archivedAt: null },
          basis: pocket.updatedAt,
        },
      ];
      for (const id of undo.createdTransactionIds) {
        const row = byId.get(id);
        if (row !== undefined) {
          writes.push({
            entity: 'transaction',
            id,
            data: tombstoned(row, at),
            basis: row.updatedAt,
          });
        }
      }
      for (const id of undo.tombstonedTransactionIds) {
        const row = byId.get(id);
        if (row !== undefined) {
          writes.push({
            entity: 'transaction',
            id,
            data: { ...unstamped(row), deletedAt: null },
            basis: row.updatedAt,
          });
        }
      }
      for (const edit of undo.recurrences) {
        const row = recurrences.find((rec) => rec.id === edit.id);
        if (row === undefined) continue;
        writes.push({
          entity: 'recurrence',
          id: row.id,
          data: edit.deleted
            ? { ...unstamped(row), deletedAt: null }
            : { ...unstamped(row), endDate: edit.endDateBefore },
          basis: row.updatedAt,
        });
      }
      return { writes, result: { ok: true } };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}
