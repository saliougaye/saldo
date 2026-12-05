import {
  canUndoStopRecurrence,
  type LocalDate,
  newId,
  occurrenceId,
  type PeriodDef,
  pendingOccurrences,
  planRecurrenceEdit,
  planRecurrenceFormSave,
  planStopRecurrence,
  type Recurrence,
  type RecurrenceChangePlan,
  type RecurrenceEditScope,
  type RecurrenceFormValues,
  type RecurrenceRule,
  type StopRecurrenceUndo,
  stopRecurrenceUndo,
  type Transaction,
} from '@saldo/core';
import { isNotNull } from 'drizzle-orm';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';
import { transactions } from './schema';

function present<T>(row: T | null): row is T {
  return row !== null;
}

/**
 * Runs the materialiser for every live recurrence (§5.9): on app start, on foreground, after a sync pull and after
 * any recurrence write. Core `pendingOccurrences` decides what must exist: the web server calls the same rule, so
 * the two apps never make two rows for one date (D2). The ids hold tombstones too, so a deleted occurrence does not
 * come back. Returns how many occurrences it created.
 */
export function runMaterialiser(
  db: RepositoryDatabase,
  repos: Repositories,
  today: LocalDate,
  def: PeriodDef,
): number {
  const existingIds = new Set(
    db
      .select({ id: transactions.id })
      .from(transactions)
      .where(isNotNull(transactions.recurrenceId))
      .all()
      .map((row) => row.id),
  );
  const pending = pendingOccurrences({
    recurrences: repos.recurrences.list(),
    existingIds,
    def,
    today,
  });
  for (const occurrence of pending) repos.transactions.create(occurrence);
  return pending.length;
}

/** Fields the sheet can change on an occurrence or a template. */
export type RecurrenceEditValues = Pick<
  Transaction,
  | 'kind'
  | 'amount'
  | 'accountId'
  | 'toAccountId'
  | 'categoryId'
  | 'description'
  | 'tagIds'
  | 'excludeFromTotals'
>;

export interface ApplyRecurrenceEditInput {
  recurrence: Recurrence;
  occurrence: Transaction;
  values: RecurrenceEditValues;
  /** Only "only this" can move a single occurrence to another date. */
  date: LocalDate;
  today: LocalDate;
  def: PeriodDef;
}

/**
 * Applies the plan of §5.9 for the scope the user picked. Every branch touches several rows, so it
 * runs inside one transaction (§7): a half-applied scope edit would leave duplicate occurrences.
 */
export function applyRecurrenceEdit(
  db: RepositoryDatabase,
  repos: Repositories,
  scope: RecurrenceEditScope,
  input: ApplyRecurrenceEditInput,
): void {
  const { recurrence, occurrence, values, date, today, def } = input;
  const occurrences = repos.transactions
    .list()
    .filter((tx) => tx.recurrenceId === recurrence.id)
    .map((tx) => ({ id: tx.id, date: tx.date }));

  const plan = planRecurrenceEdit(scope, {
    recurrence,
    occurrenceDate: occurrence.date,
    occurrences,
    today,
  });

  db.transaction(() => {
    for (const id of plan.updateOccurrenceIds) {
      const existing = repos.transactions.byId(id);
      if (existing === null) continue;
      repos.transactions.update(id, {
        ...values,
        // "Only this" may move the row; "all" keeps each occurrence on its own date (§5.9).
        date: plan.scope === 'only-this' ? date : existing.date,
      });
    }
    for (const id of plan.tombstoneOccurrenceIds) repos.transactions.remove(id);

    if (plan.updateTemplate) {
      repos.recurrences.update(recurrence.id, { template: values });
    }
    if (plan.endCurrentRecurrenceOn !== null) {
      repos.recurrences.update(recurrence.id, { endDate: plan.endCurrentRecurrenceOn });
    }
    if (plan.startNewRecurrenceOn !== null) {
      repos.recurrences.create({
        // The new series keeps the cadence and the end of the one it continues.
        frequency: recurrence.frequency,
        interval: recurrence.interval,
        startDate: plan.startNewRecurrenceOn,
        endDate: recurrence.endDate,
        template: values,
      });
      // Materialise the new series immediately so the list does not show a gap. The same rule as every other
      // write: core `pendingOccurrences` with the fixed ids (D2).
      runMaterialiser(db, repos, today, def);
    }
  });
}

export interface StartedRecurrence {
  recurrence: Recurrence;
  /** The row that replaced the saved transaction: the callers navigate to it (§5.9). */
  occurrence: Transaction;
}

/** Creates a recurrence from a transaction the user set "Ripeti" on (§5.9). */
export function startRecurrence(
  db: RepositoryDatabase,
  repos: Repositories,
  transaction: Transaction,
  rule: RecurrenceRule,
  today: LocalDate,
  def: PeriodDef,
): StartedRecurrence {
  return db.transaction(() => {
    const recurrence = repos.recurrences.create({
      frequency: rule.frequency,
      interval: rule.interval,
      startDate: transaction.date,
      endDate: rule.endDate,
      template: {
        kind: transaction.kind,
        amount: transaction.amount,
        accountId: transaction.accountId,
        toAccountId: transaction.toAccountId,
        categoryId: transaction.categoryId,
        description: transaction.description,
        tagIds: transaction.tagIds,
        excludeFromTotals: transaction.excludeFromTotals,
      },
    });
    // The transaction the user just saved becomes the first occurrence, keeping its own id out of
    // the way: the deterministic id is what other devices will converge on (D21).
    repos.transactions.remove(transaction.id);
    const occurrence = repos.transactions.create({
      ...transaction,
      id: occurrenceId(recurrence.id, transaction.date),
      recurrenceId: recurrence.id,
    });
    // The receipts belong to the row, not to its id: they follow it onto the occurrence (§10).
    repos.attachments.moveTo(transaction.id, occurrence.id);
    runMaterialiser(db, repos, today, def);
    return { recurrence, occurrence };
  });
}

function occurrencesOf(
  repos: Repositories,
  recurrenceId: string,
): { id: string; date: LocalDate }[] {
  return repos.transactions
    .list()
    .filter((tx) => tx.recurrenceId === recurrenceId)
    .map((tx) => ({ id: tx.id, date: tx.date }));
}

/**
 * «Interrompi» (§5.9, redesign 3.6): applies `planStopRecurrence` in one transaction and returns the undo token
 * (D4). `nowIso` is taken before the writes, so every tombstone carries it or a later instant (G10).
 */
export function stopRecurrence(
  db: RepositoryDatabase,
  repos: Repositories,
  recurrence: Recurrence,
  today: LocalDate,
  nowIso: string,
): StopRecurrenceUndo {
  return db.transaction(() => {
    const plan = planStopRecurrence(recurrence, occurrencesOf(repos, recurrence.id), today);
    for (const id of plan.tombstoneOccurrenceIds) repos.transactions.remove(id);
    if (plan.deleteRecurrence) repos.recurrences.remove(recurrence.id);
    else if (plan.endDate !== null) {
      repos.recurrences.update(recurrence.id, { endDate: plan.endDate });
    }
    return stopRecurrenceUndo({ recurrence, plan, stoppedAt: nowIso });
  });
}

/**
 * «Annulla» after «Interrompi» (D4). Reads the series and the removed rows, asks core `canUndoStopRecurrence`, then
 * writes back only what the token holds. Returns false when refused.
 */
export function undoStopRecurrence(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: StopRecurrenceUndo,
  nowMs: number,
): boolean {
  return db.transaction(() => {
    const state = {
      recurrence: repos.recurrences.byId(undo.recurrenceId),
      occurrences: undo.tombstonedOccurrenceIds
        .map((id) => repos.transactions.byId(id))
        .filter(present),
    };
    if (!canUndoStopRecurrence(undo, state, nowMs)) return false;
    if (undo.deleted) repos.recurrences.restore(undo.recurrenceId);
    else repos.recurrences.update(undo.recurrenceId, { endDate: undo.endDateBefore });
    for (const id of undo.tombstonedOccurrenceIds) repos.transactions.restore(id);
    return true;
  });
}

/** Writes a core change plan. Returns the series that carries on, or null when none does. */
function applyChangePlan(
  repos: Repositories,
  recurrence: Recurrence,
  plan: RecurrenceChangePlan,
): Recurrence | null {
  const { amount, description } = plan.current.template;
  for (const id of plan.updateOccurrenceIds) {
    repos.transactions.update(id, { amount, description });
  }
  for (const id of plan.tombstoneOccurrenceIds) repos.transactions.remove(id);
  if (plan.current.delete) repos.recurrences.remove(recurrence.id);
  else {
    repos.recurrences.update(recurrence.id, {
      endDate: plan.current.endDate,
      template: plan.current.template,
    });
  }
  if (plan.create !== null) return repos.recurrences.create(plan.create);
  return plan.current.delete ? null : repos.recurrences.byId(recurrence.id);
}

export type RecurrenceSaveResult =
  | { ok: true; changed: boolean; carriedOn: Recurrence | null }
  | { ok: false; reason: 'notFound' | 'closedGoal' | 'ended' | 'invalid' };

/**
 * «Salva» of «Modifica ricorrenza» (redesign 3.6, D3, A5): core `planRecurrenceFormSave` on the stored rows, in one
 * transaction, then the materialiser. `carriedOn` is the series that goes on: the same one, a new one after a
 * split, or null when the new rule never fires again.
 */
export function saveRecurrenceForm(
  db: RepositoryDatabase,
  repos: Repositories,
  input: { recurrenceId: string; values: RecurrenceFormValues; today: LocalDate; def: PeriodDef },
): RecurrenceSaveResult {
  return db.transaction((): RecurrenceSaveResult => {
    const recurrence = repos.recurrences.byId(input.recurrenceId);
    if (recurrence === null || recurrence.deletedAt !== null) {
      return { ok: false, reason: 'notFound' };
    }
    const result = planRecurrenceFormSave({
      recurrence,
      occurrences: occurrencesOf(repos, recurrence.id),
      // Archived accounts included: the closed-goal rule looks for archived pockets (§5.14).
      accounts: repos.accounts.list(),
      today: input.today,
      newId: newId(),
      values: input.values,
    });
    if (!result.ok) return result;
    if (!result.plan.changed) return { ok: true, changed: false, carriedOn: recurrence };
    const carriedOn = applyChangePlan(repos, recurrence, result.plan);
    runMaterialiser(db, repos, input.today, input.def);
    return { ok: true, changed: true, carriedOn };
  });
}
