import {
  type Account,
  type CloseGoalUndo,
  canRestoreGoal,
  canUndoCloseGoal,
  canUndoGoalRestore,
  closeGoalUndo,
  type GoalRestoreSnapshot,
  type LocalDate,
  type NewGoalInput,
  newGoalFields,
  newGoalTransferFields,
  planCloseGoal,
  restoreGoalFields,
  type Transaction,
} from '@saldo/core';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';

type TransactionInput = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & {
  id?: string;
};

/**
 * Creates a goal (§5.14): an empty, unspendable pocket inside its parent, plus — when something is
 * already aside — the transfer that moves it there. One database transaction: a pocket without its
 * money, or money without its pocket, would both misstate the totals.
 *
 * An opening balance would count the same money twice in Patrimonio complessivo, which is why the
 * money arrives by transfer.
 */
export function createGoal(
  db: RepositoryDatabase,
  repos: Repositories,
  input: NewGoalInput,
): Account {
  return db.transaction(() => {
    const pocket = repos.accounts.create(newGoalFields(input));
    const transfer = newGoalTransferFields(input, pocket.id);
    if (transfer !== null) repos.transactions.create(transfer);
    return pocket;
  });
}

/**
 * Closing, without a transaction of its own so both close paths can share one (§5.14):
 *
 * 1. recurrences in or out of the pocket stop, and every row dated after today that touches it
 *    goes — an automatic contribution must not keep draining the parent into an archived account;
 * 2. the pocket is brought to exactly zero: what is left returns to the parent, and a pocket that
 *    spent more than it held is topped up from it (the parent paid the difference);
 * 3. the pocket is archived. An archived pocket always has a zero balance, so archiving never
 *    hides money from the totals.
 *
 * Returns the token of «Annulla» (redesign 3.5, D7). `canUndoCloseGoal` needs every row that the close creates or
 * deletes to be stamped at or after `archivedAt`: the repositories stamp with their own clock when they write, so
 * `nowIso` must be read before the close starts (the screens read it just before the call).
 */
function closeGoalIn(
  repos: Repositories,
  goalId: string,
  today: LocalDate,
  nowIso: string,
  /** The expense of «Registra la spesa», written in the same transaction: «Annulla» removes it too. */
  createdIds: readonly string[] = [],
): CloseGoalUndo {
  const pocket = repos.accounts.byId(goalId);
  const parentId = pocket?.parentAccountId;
  if (
    pocket == null ||
    pocket.type !== 'pocket' ||
    pocket.archivedAt !== null ||
    parentId == null
  ) {
    throw new Error(`No open goal ${goalId}`);
  }
  const plan = planCloseGoal({
    pocket,
    transactions: repos.transactions.list(),
    recurrences: repos.recurrences.list(),
    today,
  });
  for (const edit of plan.recurrenceEdits) {
    if (edit.delete) repos.recurrences.remove(edit.id);
    else repos.recurrences.update(edit.id, { endDate: edit.endDate });
  }
  for (const id of plan.tombstoneTransactionIds) repos.transactions.remove(id);
  const settlement = plan.settlement === null ? null : repos.transactions.create(plan.settlement);
  repos.accounts.update(goalId, { archivedAt: nowIso });
  return closeGoalUndo({
    goalId,
    closedAt: nowIso,
    plan,
    createdTransactionIds: [...createdIds, ...(settlement === null ? [] : [settlement.id])],
  });
}

/** «Riporta in {conto}» and the close of an empty goal (§6.38), in one database transaction. */
export function closeGoal(
  db: RepositoryDatabase,
  repos: Repositories,
  goalId: string,
  today: LocalDate,
  nowIso: string,
): CloseGoalUndo {
  return db.transaction(() => closeGoalIn(repos, goalId, today, nowIso));
}

export interface CloseWithExpenseInput {
  goalId: string;
  /** The expense as the sheet left it; the account, date and repetition are forced. */
  expense: TransactionInput;
  today: LocalDate;
  nowIso: string;
}

/**
 * «Registra la spesa» (§6.38): the expense and the close in one transaction, so a failure leaves
 * neither. The expense comes out of the pocket, is dated today at the latest (a future date would
 * drain the pocket after it is archived) and never repeats.
 */
export function closeGoalWithExpense(
  db: RepositoryDatabase,
  repos: Repositories,
  input: CloseWithExpenseInput,
): CloseGoalUndo {
  return db.transaction(() => {
    const expense = repos.transactions.create({
      ...input.expense,
      kind: 'expense',
      accountId: input.goalId,
      toAccountId: null,
      date: input.expense.date > input.today ? input.today : input.expense.date,
      recurrenceId: null,
    });
    return closeGoalIn(repos, input.goalId, input.today, input.nowIso, [expense.id]);
  });
}

/**
 * «Annulla» after a close (D7): the goal opens again, the rows that the close made go, the rows it removed come
 * back, each recurrence gets its old end date. Throws when `canUndoCloseGoal` refuses (late, or the goal changed).
 */
export function undoCloseGoal(
  db: RepositoryDatabase,
  repos: Repositories,
  undo: CloseGoalUndo,
  nowMs: number,
): void {
  db.transaction(() => {
    const ids = [...undo.createdTransactionIds, ...undo.tombstonedTransactionIds];
    const transactions = ids.flatMap((id) => repos.transactions.byId(id) ?? []);
    const recurrences = undo.recurrences.flatMap((edit) => repos.recurrences.byId(edit.id) ?? []);
    const state = {
      pocket: repos.accounts.byId(undo.goalId),
      // `list` keeps the archived accounts: `canRestoreGoal` reads the parent's `archivedAt`.
      accounts: repos.accounts.list(),
      transactions,
      recurrences,
    };
    if (!canUndoCloseGoal(undo, state, nowMs))
      throw new Error(`Cannot undo the close of ${undo.goalId}`);
    repos.accounts.update(undo.goalId, { archivedAt: null });
    for (const id of undo.createdTransactionIds) repos.transactions.remove(id);
    for (const id of undo.tombstonedTransactionIds) repos.transactions.restore(id);
    for (const edit of undo.recurrences) {
      if (edit.deleted) repos.recurrences.restore(edit.id);
      else repos.recurrences.update(edit.id, { endDate: edit.endDateBefore });
    }
  });
}

/**
 * Reopens a closed goal, empty (§5.14): its pace starts again today, and a deadline that has
 * passed is dropped. A goal whose parent is archived stays closed: it would be invisible in Conti
 * and still counted in Patrimonio.
 */
export function restoreGoal(repos: Repositories, goalId: string, today: LocalDate): void {
  const pocket = repos.accounts.byId(goalId);
  if (pocket == null || pocket.type !== 'pocket') throw new Error(`No goal ${goalId}`);
  if (!canRestoreGoal(pocket, repos.accounts.list())) {
    throw new Error(`The parent of goal ${goalId} is archived`);
  }
  repos.accounts.update(goalId, restoreGoalFields(pocket, today));
}

/**
 * «Annulla» after «Ripristina obiettivo» (redesign 3.4): writes back what the restore changed. Throws when the goal
 * is not an open, empty pocket any more (`canUndoGoalRestore`): an archived pocket always holds zero (§5.14).
 */
export function undoGoalRestore(
  repos: Repositories,
  goalId: string,
  snapshot: GoalRestoreSnapshot,
  today: LocalDate,
): void {
  const pocket = repos.accounts.byId(goalId);
  if (pocket == null) throw new Error(`No goal ${goalId}`);
  const rows = repos.transactions
    .list()
    .filter((tx) => tx.accountId === goalId || tx.toAccountId === goalId);
  if (!canUndoGoalRestore(pocket, rows, today, repos.recurrences.list())) {
    throw new Error(`Goal ${goalId} is not empty any more`);
  }
  repos.accounts.update(goalId, snapshot);
}
