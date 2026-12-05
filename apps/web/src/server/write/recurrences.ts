import {
  amountBufferToMinor,
  canUndoStopRecurrence,
  getCurrency,
  isLocalDate,
  type LocalDate,
  newId,
  nextOccurrence,
  type PeriodDef,
  pendingOccurrences,
  planRecurrenceFormSave,
  planStopRecurrence,
  type Recurrence,
  readSettings,
  type StopRecurrenceUndo,
  sanitizeAmountInput,
  stopRecurrenceUndo,
  type Transaction,
  type UserData,
} from '@saldo/core';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { syncRows } from '../db/schema';
import type { ServerDatabase } from '../db/types';
import { env } from '../env';
import { readUserData } from '../userData/read';
import { loadRow } from '../userData/row';
import { todayFor } from '../userData/today';
import { tombstoned, unstamped } from './rows';
import type { WriteError } from './transactions';
import { type EntityWrite, movedSince, WriteRefused, writeInTransaction } from './writeChanges';

/** `ended`: the series fires no more after today (A6). */
export type RecurrenceWriteError = WriteError | 'ended';
export type RecurrenceSaveResult =
  | { ok: true; id: string }
  | { ok: false; error: RecurrenceWriteError };
export type StopRecurrenceResult =
  | { ok: true; undo: StopRecurrenceUndo }
  | { ok: false; error: RecurrenceWriteError };
export type RecurrenceResult = { ok: true } | { ok: false; error: RecurrenceWriteError };

const rowId = z.string().min(1).max(100);
const localDate = z.string().refine(isLocalDate, 'Expected YYYY-MM-DD date');
const version = z.string().min(1).max(100).optional();

/** «Salva» of «Modifica ricorrenza» (A5): amount, name, cadence, end, and the scope of the change (D3). */
export const recurrenceFormInputSchema = z.object({
  id: rowId,
  expectedUpdatedAt: version,
  /** «Importo», as the amount field types it. */
  buffer: z.string().min(1).max(32),
  description: z.string().trim().max(120),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  interval: z.number().int().min(1).max(99),
  endDate: localDate.nullable(),
  scope: z.enum(['following', 'all']),
});

export const stopRecurrenceInputSchema = z.object({ id: rowId, expectedUpdatedAt: version });

/** The token as the client sends it back. `canUndoStopRecurrence` bounds each field against the stored rows. */
export const stopRecurrenceUndoSchema = z.object({
  recurrenceId: rowId,
  stoppedAt: z.iso.datetime(),
  deleted: z.boolean(),
  endDateBefore: localDate.nullable(),
  endDateAfter: localDate.nullable(),
  tombstonedOccurrenceIds: z.array(rowId).max(1_000),
}) satisfies z.ZodType<StopRecurrenceUndo>;

const fail = (error: RecurrenceWriteError) =>
  ({ writes: [], result: { ok: false, error } }) as const;

/** The refusal a race turns into; anything else is a bug and propagates. */
function refused(error: unknown): { ok: false; error: RecurrenceWriteError } {
  if (error instanceof WriteRefused) return { ok: false, error: error.reason };
  throw error;
}

/** «Today» in the user's time zone, and the period that sets the horizon of the materialiser. */
function clockOf(data: UserData, now: Date): { today: LocalDate; def: PeriodDef } {
  const settings = readSettings(data.settings);
  const { today } = todayFor(settings, env().defaultTimeZone, now);
  return { today, def: { kind: settings.periodKind, startDay: settings.cycleStartDay } };
}

/**
 * The ids of every occurrence row of these series, **tombstones included** (C10): a row that the user deleted must
 * not come back. The ids are `${recurrenceId}:${date}` (`occurrenceId`), so a prefix finds them. Only the ids are
 * read, never the row data.
 */
async function occurrenceIds(
  tx: ServerDatabase,
  userId: string,
  recurrenceIds: readonly string[],
): Promise<Set<string>> {
  const ids = new Set<string>();
  for (const recurrenceId of recurrenceIds) {
    const prefix = `${recurrenceId}:`;
    const rows = await tx
      .select({ id: syncRows.id })
      .from(syncRows)
      .where(
        and(
          eq(syncRows.userId, userId),
          eq(syncRows.entity, 'transaction'),
          sql`left(${syncRows.id}, ${prefix.length}) = ${prefix}`,
        ),
      );
    for (const row of rows) ids.add(row.id);
  }
  return ids;
}

/**
 * «Salva» of «Modifica ricorrenza» (redesign 3.6, D3, A5) with `planRecurrenceFormSave`. Then the server creates
 * the occurrences up to the end of the next period, for the series that it wrote only (D2, C9).
 */
export async function saveRecurrenceForm(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<RecurrenceSaveResult> {
  const parsed = recurrenceFormInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const input = parsed.data;
  try {
    return await writeInTransaction<RecurrenceSaveResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const recurrence = data.recurrences.find((row) => row.id === input.id);
      if (recurrence === undefined) return fail('notFound');
      if (movedSince(recurrence, input.expectedUpdatedAt)) return fail('conflict');
      const { minorDigits } = getCurrency(readSettings(data.settings).currency);
      if (input.buffer !== sanitizeAmountInput(input.buffer, minorDigits)) return fail('invalid');
      const amount = amountBufferToMinor(input.buffer, minorDigits);
      const { today, def } = clockOf(data, now);
      const occurrences = data.transactions
        .filter((row) => row.recurrenceId === recurrence.id)
        .map((row) => ({ id: row.id, date: row.date }));

      const planned = planRecurrenceFormSave({
        recurrence,
        occurrences,
        accounts: data.accounts,
        today,
        newId: newId(),
        values: {
          amount,
          description: input.description,
          rule: { frequency: input.frequency, interval: input.interval, endDate: input.endDate },
          scope: input.scope,
        },
      });
      if (!planned.ok) return fail(planned.reason);
      const { plan } = planned;
      if (!plan.changed) return { writes: [], result: { ok: true, id: recurrence.id } };

      const at = now.toISOString();
      const writes: EntityWrite[] = [
        {
          entity: 'recurrence',
          id: recurrence.id,
          data: plan.current.delete
            ? tombstoned(recurrence, at)
            : {
                ...unstamped(recurrence),
                endDate: plan.current.endDate,
                template: plan.current.template,
              },
          basis: recurrence.updatedAt,
        },
      ];
      const rows = new Map(data.transactions.map((row) => [row.id, row]));
      for (const id of plan.updateOccurrenceIds) {
        const row = rows.get(id);
        if (row === undefined) continue;
        writes.push({
          entity: 'transaction',
          id,
          data: {
            ...unstamped(row),
            amount: plan.current.template.amount,
            description: plan.current.template.description,
          },
          basis: row.updatedAt,
        });
      }
      for (const id of plan.tombstoneOccurrenceIds) {
        const row = rows.get(id);
        if (row === undefined) continue;
        writes.push({ entity: 'transaction', id, data: tombstoned(row, at), basis: row.updatedAt });
      }
      if (plan.create !== null) {
        writes.push({
          entity: 'recurrence',
          id: plan.create.id,
          data: { ...plan.create, createdAt: at, deletedAt: null },
          basis: null,
        });
      }

      const series: Recurrence[] = [];
      if (!plan.current.delete) {
        series.push({
          ...recurrence,
          endDate: plan.current.endDate,
          template: plan.current.template,
        });
      }
      if (plan.create !== null) {
        series.push({ ...plan.create, createdAt: at, updatedAt: at, deletedAt: null });
      }
      // A row that this batch tombstones keeps its id in the set: the materialiser never makes it again.
      const existingIds = await occurrenceIds(
        tx,
        userId,
        series.map((each) => each.id),
      );
      for (const row of pendingOccurrences({ recurrences: series, existingIds, def, today })) {
        writes.push({
          entity: 'transaction',
          id: row.id,
          data: { ...row, createdAt: at, deletedAt: null },
          basis: null,
        });
      }
      return { writes, result: { ok: true, id: plan.create?.id ?? recurrence.id } };
    });
  } catch (error) {
    return refused(error);
  }
}

/**
 * «Interrompi» (§5.9) with `planStopRecurrence`: the series ends today and its upcoming rows go; a series that has
 * not started is deleted. An ended series is refused (C15). The result carries the payload of «Annulla» (D4).
 */
export async function stopRecurrence(
  db: ServerDatabase,
  userId: string,
  raw: unknown,
  now: Date,
): Promise<StopRecurrenceResult> {
  const parsed = stopRecurrenceInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  try {
    return await writeInTransaction<StopRecurrenceResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      const recurrence = data.recurrences.find((row) => row.id === parsed.data.id);
      if (recurrence === undefined) return fail('notFound');
      if (movedSince(recurrence, parsed.data.expectedUpdatedAt)) return fail('conflict');
      const { today } = clockOf(data, now);
      if (nextOccurrence(recurrence, today) === null) return fail('ended');
      const occurrences = data.transactions.filter((row) => row.recurrenceId === recurrence.id);
      const plan = planStopRecurrence(recurrence, occurrences, today);
      const at = now.toISOString();
      const writes: EntityWrite[] = [
        {
          entity: 'recurrence',
          id: recurrence.id,
          data: plan.deleteRecurrence
            ? tombstoned(recurrence, at)
            : { ...unstamped(recurrence), endDate: plan.endDate },
          basis: recurrence.updatedAt,
        },
      ];
      for (const id of plan.tombstoneOccurrenceIds) {
        const row = occurrences.find((each) => each.id === id);
        if (row === undefined) continue;
        writes.push({ entity: 'transaction', id, data: tombstoned(row, at), basis: row.updatedAt });
      }
      return {
        writes,
        result: { ok: true, undo: stopRecurrenceUndo({ recurrence, plan, stoppedAt: at }) },
      };
    });
  } catch (error) {
    return refused(error);
  }
}

/**
 * «Annulla» after «Interrompi» (D4, A1): the series gets its old end, or comes back, and the removed rows come
 * back. The router checks the signature. Each row is read for this user only, tombstones included. A failure is
 * `conflict`.
 */
export async function undoStopRecurrence(
  db: ServerDatabase,
  userId: string,
  undo: StopRecurrenceUndo,
  now: Date,
): Promise<RecurrenceResult> {
  try {
    return await writeInTransaction<RecurrenceResult>(db, userId, now, async (tx) => {
      const found = await loadRow(tx, userId, 'recurrence', undo.recurrenceId);
      if (found.status !== 'found') return fail('conflict');
      const occurrences: Transaction[] = [];
      for (const id of undo.tombstonedOccurrenceIds) {
        const row = await loadRow(tx, userId, 'transaction', id);
        if (row.status !== 'found') return fail('conflict');
        occurrences.push(row.row);
      }
      const state = { recurrence: found.row, occurrences };
      if (!canUndoStopRecurrence(undo, state, now.getTime())) return fail('conflict');
      const recurrence = found.row;
      return {
        writes: [
          {
            entity: 'recurrence',
            id: recurrence.id,
            data: undo.deleted
              ? { ...unstamped(recurrence), deletedAt: null }
              : { ...unstamped(recurrence), endDate: undo.endDateBefore },
            basis: recurrence.updatedAt,
          },
          ...occurrences.map((row) => ({
            entity: 'transaction' as const,
            id: row.id,
            data: { ...unstamped(row), deletedAt: null },
            basis: row.updatedAt,
          })),
        ],
        result: { ok: true },
      };
    });
  } catch (error) {
    return refused(error);
  }
}
