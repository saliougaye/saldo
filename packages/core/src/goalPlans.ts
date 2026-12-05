import { accountEffect } from './accountSeries';
import { accountBalances } from './accounts';
import type { LocalDate } from './dates';
import type { Account, Recurrence, Transaction } from './entities';
import type { LedgerTx } from './ledger';
import type { MinorUnits } from './money';
import { planStopRecurrence } from './recurrence';
import { withinUndoWindow } from './undo';

/** A row's fields without what the store adds: id, the three stamps. */
export type AccountFields = Omit<Account, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;
export type TransactionFields = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

export interface NewGoalInput {
  name: string;
  icon: string;
  colorIndex: number;
  parentAccountId: string;
  goalTarget: number;
  goalDeadline: LocalDate | null;
  /** «Già da parte»: moved from the parent on creation, never an opening balance. */
  alreadySaved: number;
  today: LocalDate;
  sortOrder: number;
}

/**
 * A goal (§5.14) is an empty, unspendable pocket inside its parent. An opening balance would count
 * the same money twice in Patrimonio complessivo, which is why the money arrives by transfer
 * (`newGoalTransferFields`).
 */
export function newGoalFields(input: NewGoalInput): AccountFields {
  return {
    name: input.name,
    type: 'pocket',
    institution: null,
    openingBalance: 0,
    includeInSpendable: false,
    colorIndex: input.colorIndex,
    icon: input.icon,
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
    archivedAt: null,
    sortOrder: input.sortOrder,
    parentAccountId: input.parentAccountId,
    goalTarget: input.goalTarget,
    goalDeadline: input.goalDeadline,
    goalStartDate: input.today,
  };
}

/** The transfer that moves «Già da parte» from the parent into the new pocket, or `null`. */
export function newGoalTransferFields(
  input: NewGoalInput,
  pocketId: string,
): TransactionFields | null {
  if (input.alreadySaved <= 0) return null;
  return {
    kind: 'transfer',
    amount: input.alreadySaved,
    date: input.today,
    accountId: input.parentAccountId,
    toAccountId: pocketId,
    categoryId: null,
    description: input.name,
    note: null,
    tagIds: [],
    excludeFromTotals: false,
    recurrenceId: null,
  };
}

export interface CloseGoalPlan {
  /**
   * Recurrences in or out of the pocket: ended today, or deleted when they never started. `previousEndDate` is the
   * end before the close: «Annulla» writes it back (D7).
   */
  recurrenceEdits: {
    id: string;
    endDate: LocalDate | null;
    delete: boolean;
    previousEndDate: LocalDate | null;
  }[];
  /** Every row dated after today that touches the pocket, occurrences of those recurrences included. */
  tombstoneTransactionIds: string[];
  /** Brings the pocket to exactly zero: what is left goes to the parent; a deficit is topped up from it. */
  settlement: TransactionFields | null;
}

/**
 * Closing (§5.14), as the phone's `closeGoalIn`:
 *
 * 1. recurrences in or out of the pocket stop, and every row dated after today that touches it
 *    goes — an automatic contribution must not keep draining the parent into an archived account;
 * 2. the pocket is brought to exactly zero;
 * 3. the caller archives it. An archived pocket always has a zero balance, so archiving never
 *    hides money from the totals.
 */
export function planCloseGoal(input: {
  pocket: Account;
  transactions: readonly Transaction[];
  recurrences: readonly Recurrence[];
  today: LocalDate;
}): CloseGoalPlan {
  const { pocket, transactions, recurrences, today } = input;
  const parentId = pocket.parentAccountId;
  if (pocket.type !== 'pocket' || pocket.archivedAt !== null || parentId == null) {
    throw new Error(`No open goal ${pocket.id}`);
  }
  const touches = (row: { accountId: string; toAccountId: string | null }) =>
    row.accountId === pocket.id || row.toAccountId === pocket.id;

  const tombstones = new Set<string>();
  const recurrenceEdits: CloseGoalPlan['recurrenceEdits'] = [];
  for (const recurrence of recurrences) {
    if (!touches(recurrence.template)) continue;
    // A series that already ended moves no more money: ending it «today» would make it longer.
    if (recurrence.endDate !== null && recurrence.endDate <= today) continue;
    const occurrences = transactions
      .filter((row) => row.recurrenceId === recurrence.id)
      .map((row) => ({ id: row.id, date: row.date }));
    const plan = planStopRecurrence(recurrence, occurrences, today);
    for (const id of plan.tombstoneOccurrenceIds) tombstones.add(id);
    const previousEndDate = recurrence.endDate;
    if (plan.deleteRecurrence) {
      recurrenceEdits.push({ id: recurrence.id, endDate: null, delete: true, previousEndDate });
    } else if (plan.endDate !== null) {
      recurrenceEdits.push({
        id: recurrence.id,
        endDate: plan.endDate,
        delete: false,
        previousEndDate,
      });
    }
  }
  for (const row of transactions) {
    if (row.date > today && touches(row)) tombstones.add(row.id);
  }

  const remaining = transactions.filter((row) => !tombstones.has(row.id));
  const balance = accountBalances([pocket], remaining, today).get(pocket.id) ?? 0;
  const settlement: TransactionFields | null =
    balance === 0
      ? null
      : {
          kind: 'transfer',
          amount: Math.abs(balance),
          date: today,
          accountId: balance > 0 ? pocket.id : parentId,
          toAccountId: balance > 0 ? parentId : pocket.id,
          categoryId: null,
          description: pocket.name,
          note: null,
          tagIds: [],
          excludeFromTotals: false,
          recurrenceId: null,
        };
  return { recurrenceEdits, tombstoneTransactionIds: [...tombstones], settlement };
}

/** A goal whose parent is archived stays closed: it would be invisible in Conti and still counted in Patrimonio. */
export function canRestoreGoal(
  pocket: Pick<Account, 'type' | 'parentAccountId'>,
  accounts: readonly Pick<Account, 'id' | 'archivedAt'>[],
): boolean {
  if (pocket.type !== 'pocket' || pocket.parentAccountId == null) return false;
  const parent = accounts.find((account) => account.id === pocket.parentAccountId);
  return parent !== undefined && parent.archivedAt === null;
}

/** Reopens a closed goal, empty (§5.14): its pace starts again today, a deadline that has passed is dropped. */
export function restoreGoalFields(
  pocket: Pick<Account, 'goalDeadline'>,
  today: LocalDate,
): { archivedAt: null; goalStartDate: LocalDate; goalDeadline: LocalDate | null } {
  return {
    archivedAt: null,
    goalStartDate: today,
    goalDeadline:
      pocket.goalDeadline != null && pocket.goalDeadline > today ? pocket.goalDeadline : null,
  };
}

/**
 * How a closed goal ended, for its row and its detail (redesign 3.4, Q11): `spent` and `returned` both above 0 is
 * `mixed`, the detail names both; neither is `empty`, the goal held nothing when it closed.
 */
export type ClosedGoalOutcome = 'spent' | 'returned' | 'mixed' | 'empty';

/** How a closed goal ended (redesign 3.4, «Archivio»). */
export interface ClosedGoalSummary {
  /** What the goal held when it closed: «{saved} di {target}». */
  saved: MinorUnits;
  /** The expenses out of the pocket: «{x} spesi», «Li hai spesi». */
  spent: MinorUnits;
  /** What the close moved back to the account: «{x} tornati liberi». */
  returned: MinorUnits;
  outcome: ClosedGoalOutcome;
  /**
   * The figure of the row (Q11): the larger of `spent` and `returned`, `spent` on a tie. Null when `empty`.
   */
  lead: { kind: 'spent' | 'returned'; amount: MinorUnits } | null;
}

/** A ledger row with its creation instant: the close movement is told apart by it. */
export type ClosedGoalTx = LedgerTx & Pick<Transaction, 'createdAt'>;

/**
 * The transfer that brought the pocket to zero (`planCloseGoal`'s settlement), or null when the pocket was already
 * empty. Both apps write it in the same database transaction as `archivedAt`, and stamp its `createdAt` at that
 * instant (web) or just after it (phone). A row the user made before the close has an earlier `createdAt`, so a
 * top-up or a withdrawal on the close day is not taken for the close. After a restore and a new close, the
 * movement of the earlier close is older than the new `archivedAt`.
 */
function closeMovement(
  pocket: Pick<Account, 'id' | 'archivedAt' | 'parentAccountId'>,
  txs: readonly ClosedGoalTx[],
  closedOn: LocalDate,
): ClosedGoalTx | null {
  const closedAt = pocket.archivedAt;
  const parentId = pocket.parentAccountId;
  if (closedAt === null || parentId == null) return null;
  let found: ClosedGoalTx | null = null;
  for (const tx of txs) {
    if (tx.kind !== 'transfer' || tx.date !== closedOn || tx.createdAt < closedAt) continue;
    const out = tx.accountId === pocket.id && tx.toAccountId === parentId;
    const into = tx.accountId === parentId && tx.toAccountId === pocket.id;
    if (!out && !into) continue;
    if (found === null || tx.createdAt >= found.createdAt) found = tx;
  }
  return found;
}

/**
 * Reads the end of a closed goal from the ledger. Closing brings the pocket to exactly zero (§5.14): what is left
 * goes back to the parent, a deficit is topped up from it, in one movement (`closeMovement`). Thus
 * `saved = spent + returned − topped up`. An expense recorded with «Registra la spesa» can be dated before the
 * close day; every expense out of the pocket up to the close day counts as spent.
 */
export function closedGoalSummary(
  pocket: Pick<Account, 'id' | 'archivedAt' | 'parentAccountId'>,
  txs: readonly ClosedGoalTx[],
  closedOn: LocalDate,
): ClosedGoalSummary {
  let spent = 0;
  for (const tx of txs) {
    if (tx.date <= closedOn && tx.kind === 'expense' && tx.accountId === pocket.id)
      spent += tx.amount;
  }
  const close = closeMovement(pocket, txs, closedOn);
  const returned = close !== null && close.accountId === pocket.id ? close.amount : 0;
  const toppedUp = close !== null && close.toAccountId === pocket.id ? close.amount : 0;
  const outcome: ClosedGoalOutcome =
    spent > 0 && returned > 0 ? 'mixed' : spent > 0 ? 'spent' : returned > 0 ? 'returned' : 'empty';
  return {
    saved: Math.max(0, spent + returned - toppedUp),
    spent,
    returned,
    outcome,
    lead:
      outcome === 'empty'
        ? null
        : spent >= returned
          ? { kind: 'spent', amount: spent }
          : { kind: 'returned', amount: returned },
  };
}

/** The fields that a restore rewrites (`restoreGoalFields`): «Annulla» writes them back. */
export interface GoalRestoreSnapshot {
  archivedAt: string | null;
  goalStartDate: LocalDate | null;
  goalDeadline: LocalDate | null;
}

export function goalRestoreSnapshot(
  pocket: Pick<Account, 'archivedAt' | 'goalStartDate' | 'goalDeadline'>,
): GoalRestoreSnapshot {
  return {
    archivedAt: pocket.archivedAt,
    goalStartDate: pocket.goalStartDate ?? null,
    goalDeadline: pocket.goalDeadline ?? null,
  };
}

/** The recurrence fields that tell whether one still moves money in or out of a goal. */
export type GoalRecurrenceRef = Pick<Recurrence, 'endDate' | 'deletedAt'> & {
  template: Pick<Recurrence['template'], 'accountId' | 'toAccountId'>;
};

/**
 * «Annulla» after a goal restore closes it again only while nothing can fill it: an archived pocket always holds
 * zero (§5.14), so archiving never hides money from the totals. Thus the goal must be open, hold zero today, have
 * no row dated after today, and no live recurrence in or out of it (not deleted, `endDate` today or later, or
 * none). The rows of its earlier life stay: the close emptied it, so they add up to zero.
 */
export function canUndoGoalRestore(
  pocket: Pick<Account, 'id' | 'type' | 'archivedAt' | 'openingBalance'>,
  txs: readonly LedgerTx[],
  today: LocalDate,
  recurrences: readonly GoalRecurrenceRef[],
): boolean {
  if (pocket.type !== 'pocket' || pocket.archivedAt !== null) return false;
  const touches = (row: { accountId: string; toAccountId: string | null }) =>
    row.accountId === pocket.id || row.toAccountId === pocket.id;
  let balance = pocket.openingBalance;
  for (const tx of txs) {
    if (!touches(tx)) continue;
    if (tx.date > today) return false;
    balance += accountEffect(tx, pocket.id);
  }
  const live = recurrences.some(
    (recurrence) =>
      recurrence.deletedAt === null &&
      (recurrence.endDate === null || recurrence.endDate >= today) &&
      touches(recurrence.template),
  );
  return balance === 0 && !live;
}

/** A recurrence that a close ended or deleted, and what «Annulla» writes back (D7). */
export interface CloseGoalRecurrenceUndo {
  id: string;
  /** The close deleted it (it never started); «Annulla» brings it back. Else the close ended it. */
  deleted: boolean;
  /** The end date before the close. */
  endDateBefore: LocalDate | null;
  /** The end date that the close wrote; null when it deleted the recurrence. */
  endDateAfter: LocalDate | null;
}

/**
 * What a close returns for «Annulla» (redesign 3.5, D7): a full revert. The goal opens again, the rows that the
 * close made (the settlement, the expense of «Li ho spesi») go, the rows it removed come back, and each recurrence
 * gets its old end date. The web client sends it back: the server checks it with `canUndoCloseGoal`.
 */
export interface CloseGoalUndo {
  goalId: string;
  /** The `archivedAt` that the close wrote. */
  closedAt: string;
  createdTransactionIds: string[];
  tombstonedTransactionIds: string[];
  recurrences: CloseGoalRecurrenceUndo[];
}

export function closeGoalUndo(input: {
  goalId: string;
  closedAt: string;
  plan: CloseGoalPlan;
  /** The settlement's id, and the expense's id of «Li ho spesi». */
  createdTransactionIds: readonly string[];
}): CloseGoalUndo {
  return {
    goalId: input.goalId,
    closedAt: input.closedAt,
    createdTransactionIds: [...input.createdTransactionIds],
    tombstonedTransactionIds: [...input.plan.tombstoneTransactionIds],
    recurrences: input.plan.recurrenceEdits.map((edit) => ({
      id: edit.id,
      deleted: edit.delete,
      endDateBefore: edit.previousEndDate,
      endDateAfter: edit.delete ? null : edit.endDate,
    })),
  };
}

/** The rows that «Annulla» reads: the goal, the accounts, and each row of the token by id, tombstones included. */
export interface CloseGoalUndoState {
  pocket: Pick<Account, 'id' | 'type' | 'archivedAt' | 'parentAccountId'> | null;
  accounts: readonly Pick<Account, 'id' | 'archivedAt'>[];
  transactions: readonly Pick<
    Transaction,
    'id' | 'accountId' | 'toAccountId' | 'recurrenceId' | 'createdAt' | 'deletedAt'
  >[];
  recurrences: readonly (Pick<Recurrence, 'id' | 'endDate' | 'deletedAt'> & {
    template: Pick<Recurrence['template'], 'accountId' | 'toAccountId'>;
  })[];
}

/**
 * «Annulla» after a close (D7). True only while nothing touched the goal since, inside `UNDO_WINDOW_MS`:
 * - the goal is still closed at `closedAt`, and its account is live (`canRestoreGoal`);
 * - each created row is live, touches the goal and was created at the close or later;
 * - each tombstoned row is deleted at the close or later, and touches the goal or one of its recurrences;
 * - each recurrence touches the goal and is as the close left it; an ended one's old end is later, or open.
 * A token from a client can thus only undo a close of the user's own goal.
 */
export function canUndoCloseGoal(
  undo: CloseGoalUndo,
  state: CloseGoalUndoState,
  nowMs: number,
): boolean {
  const { pocket } = state;
  if (pocket === null || pocket.id !== undo.goalId || pocket.type !== 'pocket') return false;
  if (pocket.archivedAt !== undo.closedAt || !withinUndoWindow(undo.closedAt, nowMs)) return false;
  if (!canRestoreGoal(pocket, state.accounts)) return false;
  const touches = (row: { accountId: string; toAccountId: string | null }) =>
    row.accountId === pocket.id || row.toAccountId === pocket.id;
  const rows = new Map(state.transactions.map((row) => [row.id, row]));
  const recurrenceIds = new Set(undo.recurrences.map((edit) => edit.id));

  for (const id of undo.createdTransactionIds) {
    const row = rows.get(id);
    if (row === undefined || row.deletedAt !== null || !touches(row)) return false;
    if (row.createdAt < undo.closedAt) return false;
  }
  for (const id of undo.tombstonedTransactionIds) {
    const row = rows.get(id);
    if (row === undefined || row.deletedAt === null || row.deletedAt < undo.closedAt) return false;
    const ofRecurrence = row.recurrenceId !== null && recurrenceIds.has(row.recurrenceId);
    if (!touches(row) && !ofRecurrence) return false;
  }
  const recurrences = new Map(state.recurrences.map((row) => [row.id, row]));
  for (const edit of undo.recurrences) {
    const row = recurrences.get(edit.id);
    if (row === undefined || !touches(row.template)) return false;
    if (edit.deleted) {
      if (row.deletedAt === null || row.deletedAt < undo.closedAt) return false;
      continue;
    }
    if (row.deletedAt !== null || edit.endDateAfter === null || row.endDate !== edit.endDateAfter) {
      return false;
    }
    // A close only ends a series earlier.
    if (edit.endDateBefore !== null && edit.endDateBefore <= edit.endDateAfter) return false;
  }
  return true;
}
