import { describe, expect, it } from 'vitest';
import { type Account, accountSchema, recurrenceSchema, transactionSchema } from './entities';
import {
  type ClosedGoalTx,
  type CloseGoalUndo,
  canUndoCloseGoal,
  canUndoGoalRestore,
  closedGoalSummary,
  closeGoalUndo,
  planCloseGoal,
  restoreGoalFields,
} from './goalPlans';

const STAMPS = {
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
};

const account = (patch: Record<string, unknown> = {}) =>
  accountSchema.parse({
    id: 'a1',
    ...STAMPS,
    name: 'Conto',
    type: 'checking',
    institution: null,
    openingBalance: 1000,
    includeInSpendable: true,
    colorIndex: 0,
    icon: 'landmark',
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
    archivedAt: null,
    sortOrder: 0,
    ...patch,
  });

const pocket = (id: string, parent: string, patch: Record<string, unknown> = {}): Account =>
  account({
    id,
    type: 'pocket',
    includeInSpendable: false,
    openingBalance: 0,
    parentAccountId: parent,
    goalTarget: 100000,
    goalStartDate: '2026-01-01',
    ...patch,
  });

const tx = (id: string, patch: Record<string, unknown>) =>
  transactionSchema.parse({
    id,
    ...STAMPS,
    kind: 'expense',
    amount: 100,
    date: '2026-09-01',
    accountId: 'main',
    toAccountId: null,
    categoryId: null,
    description: '',
    note: null,
    tagIds: [],
    excludeFromTotals: false,
    recurrenceId: null,
    ...patch,
  });

const recurrence = (
  id: string,
  template: { accountId: string; toAccountId: string },
  startDate: string,
) =>
  recurrenceSchema.parse({
    id,
    ...STAMPS,
    frequency: 'monthly',
    interval: 1,
    startDate,
    endDate: null,
    template: {
      kind: 'transfer',
      amount: 100,
      categoryId: null,
      description: '',
      tagIds: [],
      excludeFromTotals: false,
      ...template,
    },
  });

describe('planCloseGoal', () => {
  it('returns a positive balance to the parent, tomorrow’s rows are dropped', () => {
    const plan = planCloseGoal({
      pocket: pocket('g1', 'main'),
      transactions: [
        tx('t1', {
          kind: 'transfer',
          amount: 5000,
          date: '2026-09-01',
          accountId: 'main',
          toAccountId: 'g1',
        }),
        tx('t2', {
          kind: 'transfer',
          amount: 900,
          date: '2026-10-05',
          accountId: 'main',
          toAccountId: 'g1',
        }),
      ],
      recurrences: [],
      today: '2026-09-30',
    });
    expect(plan.tombstoneTransactionIds).toEqual(['t2']);
    expect(plan.settlement).toMatchObject({ amount: 5000, accountId: 'g1', toAccountId: 'main' });
  });

  it('tops up a pocket that spent more than it held from the parent', () => {
    const plan = planCloseGoal({
      pocket: pocket('g1', 'main'),
      transactions: [
        tx('t1', {
          kind: 'expense',
          amount: 700,
          date: '2026-09-02',
          accountId: 'g1',
          toAccountId: null,
          categoryId: 'c1',
        }),
      ],
      recurrences: [],
      today: '2026-09-30',
    });
    expect(plan.settlement).toMatchObject({ amount: 700, accountId: 'main', toAccountId: 'g1' });
  });

  it('writes no settlement for an empty pocket', () => {
    expect(
      planCloseGoal({
        pocket: pocket('g1', 'main'),
        transactions: [],
        recurrences: [],
        today: '2026-09-30',
      }).settlement,
    ).toBeNull();
  });

  it('stops a recurrence that touches the pocket and drops its future occurrences', () => {
    const rec = recurrence('r1', { accountId: 'main', toAccountId: 'g1' }, '2026-01-01');
    const plan = planCloseGoal({
      pocket: pocket('g1', 'main'),
      transactions: [
        tx('o1', {
          kind: 'transfer',
          amount: 100,
          date: '2026-09-01',
          accountId: 'main',
          toAccountId: 'g1',
          recurrenceId: 'r1',
        }),
        tx('o2', {
          kind: 'transfer',
          amount: 100,
          date: '2026-10-01',
          accountId: 'main',
          toAccountId: 'g1',
          recurrenceId: 'r1',
        }),
      ],
      recurrences: [rec],
      today: '2026-09-30',
    });
    expect(plan.tombstoneTransactionIds).toEqual(['o2']);
    expect(plan.recurrenceEdits).toEqual([
      { id: 'r1', endDate: '2026-09-30', delete: false, previousEndDate: null },
    ]);
    // o1 (100) is the only row left, so 100 goes back to the parent.
    expect(plan.settlement).toMatchObject({ amount: 100, accountId: 'g1', toAccountId: 'main' });
  });

  it('deletes a recurrence that never started', () => {
    const rec = recurrence('r1', { accountId: 'main', toAccountId: 'g1' }, '2026-11-01');
    const plan = planCloseGoal({
      pocket: pocket('g1', 'main'),
      transactions: [],
      recurrences: [rec],
      today: '2026-09-30',
    });
    expect(plan.recurrenceEdits).toEqual([
      { id: 'r1', endDate: null, delete: true, previousEndDate: null },
    ]);
  });

  it('leaves alone a recurrence that already ended (regression: the close moved its end to today)', () => {
    const ended = {
      ...recurrence('r1', { accountId: 'main', toAccountId: 'g1' }, '2026-01-01'),
      endDate: '2026-06-30',
    };
    const plan = planCloseGoal({
      pocket: pocket('g1', 'main'),
      transactions: [],
      recurrences: [ended],
      today: '2026-09-30',
    });
    expect(plan.recurrenceEdits).toEqual([]);
  });
});

describe('canUndoCloseGoal (D7)', () => {
  const CLOSED = '2026-09-30T18:00:00.000Z';
  const NOW = Date.parse(CLOSED) + 60_000;
  const parent = account({ id: 'main' });
  const closed = pocket('g1', 'main', { archivedAt: CLOSED });
  const settlement = tx('s1', {
    kind: 'transfer',
    amount: 5000,
    date: '2026-09-30',
    accountId: 'g1',
    toAccountId: 'main',
    createdAt: CLOSED,
  });
  const future = tx('f1', {
    kind: 'transfer',
    amount: 900,
    date: '2026-10-05',
    accountId: 'main',
    toAccountId: 'g1',
    deletedAt: CLOSED,
  });
  const rec = {
    ...recurrence('r1', { accountId: 'main', toAccountId: 'g1' }, '2026-01-01'),
    endDate: '2026-09-30',
  };
  const undo: CloseGoalUndo = {
    goalId: 'g1',
    closedAt: CLOSED,
    createdTransactionIds: ['s1'],
    tombstonedTransactionIds: ['f1'],
    recurrences: [{ id: 'r1', deleted: false, endDateBefore: null, endDateAfter: '2026-09-30' }],
  };
  const state = {
    pocket: closed,
    accounts: [parent, closed],
    transactions: [settlement, future],
    recurrences: [rec],
  };

  it('allows a full revert right after the close', () => {
    expect(canUndoCloseGoal(undo, state, NOW)).toBe(true);
  });

  it('is built from the plan of the close', () => {
    expect(
      closeGoalUndo({
        goalId: 'g1',
        closedAt: CLOSED,
        plan: {
          recurrenceEdits: [
            { id: 'r1', endDate: '2026-09-30', delete: false, previousEndDate: null },
          ],
          tombstoneTransactionIds: ['f1'],
          settlement: null,
        },
        createdTransactionIds: ['s1'],
      }),
    ).toEqual(undo);
  });

  it('refuses after 10 minutes, after a restore or a new close, and when the account is archived', () => {
    expect(canUndoCloseGoal(undo, state, NOW + 10 * 60_000)).toBe(false);
    expect(canUndoCloseGoal(undo, { ...state, pocket: { ...closed, archivedAt: null } }, NOW)).toBe(
      false,
    );
    expect(
      canUndoCloseGoal(
        undo,
        { ...state, accounts: [{ ...parent, archivedAt: CLOSED }, closed] },
        NOW,
      ),
    ).toBe(false);
  });

  it('refuses when a row of the close changed since', () => {
    const gone = { ...settlement, deletedAt: '2026-09-30T18:01:00.000Z' };
    expect(canUndoCloseGoal(undo, { ...state, transactions: [gone, future] }, NOW)).toBe(false);
    const back = { ...future, deletedAt: null };
    expect(canUndoCloseGoal(undo, { ...state, transactions: [settlement, back] }, NOW)).toBe(false);
    expect(
      canUndoCloseGoal(undo, { ...state, recurrences: [{ ...rec, endDate: '2026-12-31' }] }, NOW),
    ).toBe(false);
  });

  it('refuses a token that names rows outside the goal, or older than the close', () => {
    const other = tx('x1', { accountId: 'main', categoryId: 'c1', createdAt: CLOSED });
    expect(
      canUndoCloseGoal(
        { ...undo, createdTransactionIds: ['x1'] },
        { ...state, transactions: [other, future] },
        NOW,
      ),
    ).toBe(false);
    const older = { ...settlement, createdAt: '2026-09-30T09:00:00.000Z' };
    expect(canUndoCloseGoal(undo, { ...state, transactions: [older, future] }, NOW)).toBe(false);
    const earlier = { ...undo.recurrences[0], endDateBefore: '2026-09-01' };
    expect(
      canUndoCloseGoal(
        { ...undo, recurrences: [earlier as CloseGoalUndo['recurrences'][number]] },
        state,
        NOW,
      ),
    ).toBe(false);
  });
});

describe('restore', () => {
  it('reopens empty from today and drops a deadline that has passed', () => {
    const past = pocket('g1', 'main', {
      archivedAt: '2026-08-01T00:00:00.000Z',
      goalDeadline: '2026-08-15',
    });
    expect(restoreGoalFields(past, '2026-09-30')).toEqual({
      archivedAt: null,
      goalStartDate: '2026-09-30',
      goalDeadline: null,
    });
    const future = pocket('g1', 'main', {
      archivedAt: '2026-08-01T00:00:00.000Z',
      goalDeadline: '2027-01-01',
    });
    expect(restoreGoalFields(future, '2026-09-30').goalDeadline).toBe('2027-01-01');
  });
});

/** The instant «Chiudi obiettivo» ran: the close movement is stamped at it or just after (both apps). */
const CLOSED_AT = '2026-09-30T18:00:00.000Z';
/** Rows the user made before the close. */
const BEFORE = '2026-09-30T09:00:00.000Z';

const row = (
  over: Partial<ClosedGoalTx> & Pick<ClosedGoalTx, 'date' | 'amount' | 'kind' | 'accountId'>,
): ClosedGoalTx => ({
  id: `${over.date}-${over.kind}-${over.amount}-${over.accountId}-${over.createdAt ?? BEFORE}`,
  toAccountId: null,
  categoryId: null,
  tagIds: [],
  excludeFromTotals: false,
  recurrenceId: null,
  description: '',
  createdAt: BEFORE,
  ...over,
});
const setAside = (date: string, amount: number, createdAt = BEFORE) =>
  row({ date, amount, kind: 'transfer', accountId: 'main', toAccountId: 'g1', createdAt });
const back = (date: string, amount: number, createdAt = BEFORE) =>
  row({ date, amount, kind: 'transfer', accountId: 'g1', toAccountId: 'main', createdAt });
const spent = (date: string, amount: number, createdAt = BEFORE) =>
  row({ date, amount, kind: 'expense', accountId: 'g1', categoryId: 'c1', createdAt });
/** What `planCloseGoal` writes: the money left goes back, or a deficit is topped up, stamped with the close. */
const closeBack = (amount: number) => back('2026-09-30', amount, CLOSED_AT);
const closeTopUp = (amount: number) => setAside('2026-09-30', amount, CLOSED_AT);

describe('closedGoalSummary', () => {
  const goal = pocket('g1', 'main', { archivedAt: CLOSED_AT });
  const read = (txs: ClosedGoalTx[]) => closedGoalSummary(goal, txs, '2026-09-30');

  it('reads a goal whose money went back to the account', () => {
    expect(read([setAside('2026-05-01', 60000), closeBack(60000)])).toEqual({
      saved: 60000,
      spent: 0,
      returned: 60000,
      outcome: 'returned',
      lead: { kind: 'returned', amount: 60000 },
    });
  });

  it('reads a goal closed with «Registra la spesa», the expense dated before the close', () => {
    expect(read([setAside('2026-05-01', 60000), spent('2026-09-28', 60000, CLOSED_AT)])).toEqual({
      saved: 60000,
      spent: 60000,
      returned: 0,
      outcome: 'spent',
      lead: { kind: 'spent', amount: 60000 },
    });
  });

  it('names both parts when a part was spent and the rest went back; the row leads with the larger', () => {
    const txs = [
      setAside('2026-05-01', 60000),
      spent('2026-09-30', 45000, CLOSED_AT),
      closeBack(15000),
    ];
    expect(read(txs)).toEqual({
      saved: 60000,
      spent: 45000,
      returned: 15000,
      outcome: 'mixed',
      lead: { kind: 'spent', amount: 45000 },
    });
  });

  it('does not count the top-up of a deficit as saved money', () => {
    const txs = [
      setAside('2026-05-01', 60000),
      spent('2026-09-30', 70000, CLOSED_AT),
      closeTopUp(10000),
    ];
    expect(read(txs)).toMatchObject({ saved: 60000, spent: 70000, returned: 0, outcome: 'spent' });
  });

  it('counts a top-up made on the close day as saved (review 3.4: it read 0)', () => {
    expect(read([setAside('2026-09-30', 100000), closeBack(100000)])).toMatchObject({
      saved: 100000,
      returned: 100000,
      outcome: 'returned',
    });
    const halves = [
      setAside('2026-05-01', 50000),
      setAside('2026-09-30', 50000),
      closeBack(100000),
    ];
    expect(read(halves)).toMatchObject({ saved: 100000, returned: 100000 });
  });

  it('reads a goal made with «Già da parte» and closed the same day', () => {
    const created = setAside('2026-09-30', 30000, '2026-09-30T08:00:00.000Z');
    expect(read([created, closeBack(30000)])).toMatchObject({ saved: 30000, returned: 30000 });
  });

  it('does not take a withdrawal on the close day for the close', () => {
    const txs = [setAside('2026-05-01', 60000), back('2026-09-30', 20000), closeBack(40000)];
    expect(read(txs)).toMatchObject({
      saved: 40000,
      spent: 0,
      returned: 40000,
      outcome: 'returned',
    });
  });

  it('says «empty» when everything left before the close', () => {
    const txs = [setAside('2026-05-01', 60000), back('2026-09-30', 60000)];
    expect(read(txs)).toEqual({ saved: 0, spent: 0, returned: 0, outcome: 'empty', lead: null });
  });

  it('ignores the movement of an earlier close, before a restore', () => {
    const earlier = back('2026-06-30', 20000, '2026-06-30T18:00:00.000Z');
    const txs = [
      setAside('2026-05-01', 20000),
      earlier,
      setAside('2026-08-01', 10000),
      closeBack(10000),
    ];
    expect(read(txs)).toMatchObject({ saved: 10000, returned: 10000 });
  });
});

describe('canUndoGoalRestore', () => {
  const restored = pocket('g1', 'main');
  const TODAY = '2026-09-30';
  const repeating = (
    patch: { endDate?: string | null; deletedAt?: string | null; to?: string } = {},
  ) => ({
    endDate: patch.endDate ?? null,
    deletedAt: patch.deletedAt ?? null,
    template: { accountId: 'main', toAccountId: patch.to ?? 'g1' },
  });

  it('lets «Annulla» close a restored goal again while it is empty', () => {
    expect(canUndoGoalRestore(restored, [], TODAY, [])).toBe(true);
    // The rows of its earlier life net to zero: the close emptied it.
    const earlier = [setAside('2026-05-01', 5000), back('2026-06-30', 5000)];
    expect(canUndoGoalRestore(restored, earlier, TODAY, [])).toBe(true);
  });

  it('refuses once money is in it, or when it is closed already', () => {
    expect(canUndoGoalRestore(restored, [setAside(TODAY, 100)], TODAY, [])).toBe(false);
    const closed = pocket('g1', 'main', { archivedAt: '2026-09-30T10:00:00.000Z' });
    expect(canUndoGoalRestore(closed, [], TODAY, [])).toBe(false);
  });

  it('refuses a row scheduled after today (review 3.4: the archived goal would fill up later)', () => {
    expect(canUndoGoalRestore(restored, [setAside('2026-10-15', 100)], TODAY, [])).toBe(false);
  });

  it('refuses while a live recurrence moves money in or out of it', () => {
    expect(canUndoGoalRestore(restored, [], TODAY, [repeating()])).toBe(false);
    expect(canUndoGoalRestore(restored, [], TODAY, [repeating({ endDate: TODAY })])).toBe(false);
  });

  it('lets an ended, a deleted or an unrelated recurrence be', () => {
    const others = [
      repeating({ endDate: '2026-09-29' }),
      repeating({ deletedAt: '2026-09-30T08:00:00.000Z' }),
      repeating({ to: 'save' }),
    ];
    expect(canUndoGoalRestore(restored, [], TODAY, others)).toBe(true);
  });
});
