import { describe, expect, it } from 'vitest';
import type { Recurrence, Tag, Transaction } from './entities';
import {
  canUndoDeleteTag,
  canUndoMergeTags,
  deleteTagUndo,
  mergeTagsUndo,
  planDeleteTag,
  planMergeTags,
  tagListView,
  tagNameTaken,
  tagSpendListView,
} from './tagPlans';

const META = {
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '001775000000000-0000-dev',
  deletedAt: null,
};
const AT = '2026-09-15T18:00:00.000Z';
const NOW = Date.parse(AT) + 30_000;

const tag = (id: string, name: string, deletedAt: string | null = null): Tag => ({
  ...META,
  id,
  name,
  deletedAt,
});

function transaction(id: string, tagIds: string[], deletedAt: string | null = null): Transaction {
  return {
    ...META,
    id,
    kind: 'expense',
    amount: 1000,
    date: '2026-09-01',
    accountId: 'acc',
    toAccountId: null,
    categoryId: 'cat',
    description: '',
    note: null,
    tagIds,
    excludeFromTotals: false,
    recurrenceId: null,
    deletedAt,
  };
}

const recurrence = (id: string, tagIds: string[]): Recurrence => ({
  ...META,
  id,
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-05',
  endDate: null,
  template: {
    kind: 'expense',
    amount: 5000,
    accountId: 'acc',
    toAccountId: null,
    categoryId: 'cat',
    description: id,
    tagIds,
    excludeFromTotals: false,
  },
});

const TRIP = tag('trip', 'Viaggio');
const HOLIDAY = tag('holiday', 'Vacanze');
const WORK = tag('work', 'Lavoro');
const TAGS = [TRIP, HOLIDAY, WORK];
const TRANSACTIONS = [
  transaction('t1', ['trip']),
  transaction('t2', ['trip', 'holiday']),
  transaction('t3', ['work']),
  transaction('t4', ['trip'], '2026-02-01T10:00:00.000Z'),
];
const RECURRENCES = [recurrence('r1', ['trip', 'work'])];

describe('tagNameTaken', () => {
  it('compares names without case and spaces, and skips the tag itself and tombstones', () => {
    expect(tagNameTaken(TAGS, ' viaggio ', null)).toBe(true);
    expect(tagNameTaken(TAGS, 'Viaggio', 'trip')).toBe(false);
    expect(tagNameTaken([tag('x', 'Casa', AT)], 'casa', null)).toBe(false);
  });
});

describe('tagListView (redesign 3.6)', () => {
  it('counts the live transactions of every date, the most used first', () => {
    expect(tagListView(TAGS, TRANSACTIONS).map((row) => [row.tag.id, row.uses])).toEqual([
      ['trip', 2],
      ['work', 1],
      ['holiday', 1],
    ]);
  });
});

describe('tagSpendListView (redesign v2, profilo G18)', () => {
  const at = (row: Transaction, patch: Partial<Transaction>): Transaction => ({ ...row, ...patch });

  it('adds the counted expenses of every date up to today, in the order of tagListView', () => {
    const rows = [
      ...TRANSACTIONS,
      // Counted once although it carries the tag twice.
      at(transaction('t5', ['work', 'work']), { amount: 250, date: '2025-03-01' }),
      // Not counted: an income, a scheduled row, a row out of the totals, a transfer.
      at(transaction('t6', ['trip']), { kind: 'income', categoryId: null }),
      at(transaction('t7', ['trip']), { date: '2026-09-16' }),
      at(transaction('t8', ['holiday']), { excludeFromTotals: true }),
      at(transaction('t9', ['work']), { kind: 'transfer', categoryId: null, toAccountId: 'acc2' }),
    ];
    expect(
      tagSpendListView(TAGS, rows, '2026-09-15').map((row) => [row.tag.id, row.uses, row.spent]),
    ).toEqual([
      ['trip', 4, 2000],
      ['work', 3, 1250],
      ['holiday', 2, 1000],
    ]);
  });

  it('gives 0 to a tag with no counted expense', () => {
    expect(tagSpendListView([tag('new', 'Nuovo')], TRANSACTIONS, '2026-09-15')).toEqual([
      { tag: tag('new', 'Nuovo'), uses: 0, spent: 0 },
    ]);
  });
});

describe('planMergeTags and planDeleteTag', () => {
  const rows = { tags: TAGS, transactions: TRANSACTIONS, recurrences: RECURRENCES };

  it('gives the target to every live row of the source, once', () => {
    expect(planMergeTags({ ...rows, sourceId: 'trip', targetId: 'holiday' })).toEqual({
      ok: true,
      plan: {
        transactions: [
          { id: 't1', tagIds: ['holiday'], previousTagIds: ['trip'] },
          { id: 't2', tagIds: ['holiday'], previousTagIds: ['trip', 'holiday'] },
        ],
        recurrences: [{ id: 'r1', tagIds: ['holiday', 'work'], previousTagIds: ['trip', 'work'] }],
      },
    });
    expect(planMergeTags({ ...rows, sourceId: 'trip', targetId: 'trip' })).toEqual({
      ok: false,
      reason: 'sameTag',
    });
    expect(planMergeTags({ ...rows, sourceId: 'trip', targetId: 'nope' })).toEqual({
      ok: false,
      reason: 'notFound',
    });
  });

  it('takes the deleted tag off every live row', () => {
    const result = planDeleteTag({ ...rows, tagId: 'work' });
    expect(result).toEqual({
      ok: true,
      plan: {
        transactions: [{ id: 't3', tagIds: [], previousTagIds: ['work'] }],
        recurrences: [{ id: 'r1', tagIds: ['trip'], previousTagIds: ['trip', 'work'] }],
      },
    });
  });
});

describe('canUndoMergeTags and canUndoDeleteTag (D4)', () => {
  const merge = planMergeTags({
    tags: TAGS,
    transactions: TRANSACTIONS,
    recurrences: RECURRENCES,
    sourceId: 'trip',
    targetId: 'holiday',
  });
  if (!merge.ok) throw new Error('refused');
  const undo = mergeTagsUndo({
    sourceId: 'trip',
    targetId: 'holiday',
    plan: merge.plan,
    mergedAt: AT,
  });
  const state = {
    tags: [tag('trip', 'Viaggio', AT), HOLIDAY, WORK],
    transactions: [transaction('t1', ['holiday']), transaction('t2', ['holiday'])],
    recurrences: [recurrence('r1', ['holiday', 'work'])],
  };

  it('allows a full revert of a merge right after it', () => {
    expect(canUndoMergeTags(undo, state, NOW)).toBe(true);
  });

  it('refuses after 60 seconds, after a row changed, or when a new tag took the name', () => {
    expect(canUndoMergeTags(undo, state, NOW + 60_000)).toBe(false);
    const edited = {
      ...state,
      transactions: [transaction('t1', ['holiday', 'work']), state.transactions[1]].filter(
        (row) => row !== undefined,
      ),
    };
    expect(canUndoMergeTags(undo, edited, NOW)).toBe(false);
    const taken = { ...state, tags: [...state.tags, tag('trip-2', 'viaggio')] };
    expect(canUndoMergeTags(undo, taken, NOW)).toBe(false);
  });

  it('refuses a crafted row change that is not the merge', () => {
    const crafted = {
      ...undo,
      transactions: [{ id: 't1', tagIdsBefore: ['trip', 'work'], tagIdsAfter: ['holiday'] }],
    };
    expect(canUndoMergeTags(crafted, state, NOW)).toBe(false);
  });

  it('allows the revert of a delete', () => {
    const deleted = planDeleteTag({
      tags: TAGS,
      transactions: TRANSACTIONS,
      recurrences: RECURRENCES,
      tagId: 'work',
    });
    if (!deleted.ok) throw new Error('refused');
    const deleteUndo = deleteTagUndo({ tagId: 'work', plan: deleted.plan, deletedAt: AT });
    const after = {
      tags: [TRIP, HOLIDAY, tag('work', 'Lavoro', AT)],
      transactions: [transaction('t3', [])],
      recurrences: [recurrence('r1', ['trip'])],
    };
    expect(canUndoDeleteTag(deleteUndo, after, NOW)).toBe(true);
    expect(
      canUndoDeleteTag(deleteUndo, { ...after, transactions: [transaction('t3', [], AT)] }, NOW),
    ).toBe(false);
  });
});
