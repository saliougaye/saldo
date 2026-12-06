import { describe, expect, it } from 'vitest';
import type { Account, Recurrence, RecurrenceRule } from './entities';
import { endDateAfterCount, planStopRecurrence } from './recurrence';
import {
  canUndoStopRecurrence,
  nextOccurrences,
  pendingOccurrences,
  planRecurrenceFormSave,
  recurrenceCountAnchor,
  recurrencePresetCadence,
  recurrencePresetOf,
  type StopRecurrenceUndo,
  stopRecurrenceUndo,
} from './recurrencePlans';

const TEMPLATE: Recurrence['template'] = {
  kind: 'expense',
  amount: 78000,
  accountId: 'acc-checking',
  toAccountId: null,
  categoryId: 'cat-rent',
  description: 'Affitto',
  tagIds: [],
  excludeFromTotals: false,
};

const RENT: Recurrence = {
  id: 'rec-rent',
  createdAt: '2026-01-27T10:00:00.000Z',
  updatedAt: '001775000000000-0000-dev',
  deletedAt: null,
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-27',
  endDate: null,
  template: TEMPLATE,
};

const TODAY = '2026-09-15';
const occurrence = (date: string) => ({ id: `rec-rent:${date}`, date });
/** Two rows already recorded, two upcoming ones up to the horizon. */
const OCCURRENCES = ['2026-07-27', '2026-08-27', '2026-09-27', '2026-10-27'].map(occurrence);
const NO_ACCOUNTS: Pick<Account, 'id' | 'type' | 'archivedAt'>[] = [];
const BASE = {
  recurrence: RENT,
  occurrences: OCCURRENCES,
  accounts: NO_ACCOUNTS,
  today: TODAY,
  newId: 'rec-new',
};

describe('recurrence presets (redesign 3.6)', () => {
  it('names the four chips, and anything else is custom', () => {
    expect(recurrencePresetOf({ frequency: 'monthly', interval: 2 })).toBe('bimonthly');
    expect(recurrencePresetOf({ frequency: 'weekly', interval: 2 })).toBe('custom');
    expect(recurrencePresetCadence('yearly')).toEqual({ frequency: 'yearly', interval: 1 });
  });
});

describe('nextOccurrences', () => {
  it('gives the next dates after a day, and fewer once the series ends', () => {
    expect(nextOccurrences(RENT, TODAY, 3)).toEqual(['2026-09-27', '2026-10-27', '2026-11-27']);
    expect(nextOccurrences({ ...RENT, endDate: '2026-10-31' }, TODAY, 3)).toEqual([
      '2026-09-27',
      '2026-10-27',
    ]);
  });
});

describe('recurrenceCountAnchor (review 3.6 R2)', () => {
  it('counts a new cadence from its first date after today, so «Dopo 6 volte» makes six rows (bug: the web counted from the old start and stopped the series)', () => {
    const cadence = { frequency: 'monthly' as const, interval: 2 };
    // Every two months from 27 January: the first date after 15 September is 27 September.
    const anchor = recurrenceCountAnchor(RENT, cadence, TODAY);
    expect(anchor).toBe('2026-09-27');
    const endDate = endDateAfterCount({ ...cadence, startDate: anchor }, 6);
    const result = planRecurrenceFormSave({
      ...BASE,
      values: {
        amount: 78000,
        description: 'Affitto',
        rule: { ...cadence, endDate },
        scope: 'following',
      },
    });
    if (!result.ok || result.plan.create === null) throw new Error('no new series');
    expect(result.plan.create).toMatchObject({ startDate: '2026-09-27', endDate });
    expect(nextOccurrences(result.plan.create, '2026-09-26', 10)).toHaveLength(6);
  });

  it('keeps the start of the series on the same cadence', () => {
    expect(recurrenceCountAnchor(RENT, { frequency: 'monthly', interval: 1 }, TODAY)).toBe(
      '2026-01-27',
    );
  });
});

describe('pendingOccurrences (D2)', () => {
  it('creates only the missing rows up to the horizon, with the fixed ids', () => {
    const existing = new Set(
      ['01', '02', '03', '04', '05', '06', '07', '08', '09'].map(
        (month) => `rec-rent:2026-${month}-27`,
      ),
    );
    const pending = pendingOccurrences({
      recurrences: [RENT, { ...RENT, id: 'rec-gone', deletedAt: '2026-09-01T10:00:00.000Z' }],
      existingIds: existing,
      def: { kind: 'month', startDay: 1 },
      today: TODAY,
    });
    expect(pending.map((row) => row.id)).toEqual(['rec-rent:2026-10-27']);
    expect(pending[0]).toMatchObject({
      recurrenceId: 'rec-rent',
      amount: 78000,
      date: '2026-10-27',
    });
  });
});

// The rule alone, as the phone's `changeRecurrenceRule` planned it before redesign 3.6: same amount and name.
describe('planRecurrenceFormSave: a new rule only', () => {
  const ruleOnly = (rule: RecurrenceRule) => ({
    amount: TEMPLATE.amount,
    description: TEMPLATE.description,
    rule,
    scope: 'following' as const,
  });

  it('moves only the end on the same cadence, and removes the rows past it', () => {
    const result = planRecurrenceFormSave({
      ...BASE,
      values: ruleOnly({ frequency: 'monthly', interval: 1, endDate: '2026-09-30' }),
    });
    expect(result).toEqual({
      ok: true,
      plan: {
        changed: true,
        updateOccurrenceIds: [],
        tombstoneOccurrenceIds: ['rec-rent:2026-10-27'],
        current: { endDate: '2026-09-30', template: TEMPLATE, delete: false },
        create: null,
      },
    });
  });

  it('splits on a new cadence: the old series ends today, the new one starts on the anchored next date', () => {
    const result = planRecurrenceFormSave({
      ...BASE,
      values: ruleOnly({ frequency: 'weekly', interval: 1, endDate: null }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.tombstoneOccurrenceIds).toEqual([
      'rec-rent:2026-09-27',
      'rec-rent:2026-10-27',
    ]);
    expect(result.plan.current).toEqual({ endDate: TODAY, template: TEMPLATE, delete: false });
    // 2026-01-27 is a Tuesday, as 2026-09-15: the next Tuesday after today.
    expect(result.plan.create).toEqual({
      id: 'rec-new',
      frequency: 'weekly',
      interval: 1,
      startDate: '2026-09-22',
      endDate: null,
      template: TEMPLATE,
    });
  });

  it('deletes a series that never fired', () => {
    const future = { ...RENT, startDate: '2026-10-01' };
    const result = planRecurrenceFormSave({
      ...BASE,
      recurrence: future,
      occurrences: [{ id: 'rec-rent:2026-10-01', date: '2026-10-01' }],
      values: ruleOnly({ frequency: 'yearly', interval: 1, endDate: null }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.current.delete).toBe(true);
    expect(result.plan.create?.startDate).toBe('2026-10-01');
  });

  it('refuses a contribution to a closed goal', () => {
    const toGoal = {
      ...RENT,
      template: { ...TEMPLATE, kind: 'transfer' as const, categoryId: null, toAccountId: 'goal' },
    };
    const accounts = [
      { id: 'goal', type: 'pocket' as const, archivedAt: '2026-09-01T10:00:00.000Z' },
    ];
    expect(
      planRecurrenceFormSave({
        ...BASE,
        recurrence: toGoal,
        accounts,
        values: ruleOnly({ frequency: 'monthly', interval: 1, endDate: null }),
      }),
    ).toEqual({ ok: false, reason: 'closedGoal' });
  });
});

describe('planRecurrenceFormSave (D3)', () => {
  const values = (patch: Partial<Parameters<typeof planRecurrenceFormSave>[0]['values']> = {}) => ({
    amount: 78000,
    description: 'Affitto',
    rule: { frequency: 'monthly' as const, interval: 1, endDate: null },
    scope: 'following' as const,
    ...patch,
  });

  it('«Le prossime» with a new amount splits the series at its next date', () => {
    const result = planRecurrenceFormSave({ ...BASE, values: values({ amount: 80000 }) });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.updateOccurrenceIds).toEqual([]);
    expect(result.plan.tombstoneOccurrenceIds).toEqual([
      'rec-rent:2026-09-27',
      'rec-rent:2026-10-27',
    ]);
    expect(result.plan.current).toEqual({ endDate: TODAY, template: TEMPLATE, delete: false });
    expect(result.plan.create).toMatchObject({
      startDate: '2026-09-27',
      frequency: 'monthly',
      template: { ...TEMPLATE, amount: 80000 },
    });
  });

  it('«Anche quelle già registrate» rewrites every row and keeps the series', () => {
    const result = planRecurrenceFormSave({
      ...BASE,
      values: values({ amount: 80000, description: ' Casa ', scope: 'all' }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan).toEqual({
      changed: true,
      updateOccurrenceIds: OCCURRENCES.map((row) => row.id),
      tombstoneOccurrenceIds: [],
      current: {
        endDate: null,
        template: { ...TEMPLATE, amount: 80000, description: 'Casa' },
        delete: false,
      },
      create: null,
    });
  });

  it('«Anche quelle già registrate» with a new cadence rewrites the past rows and splits', () => {
    const result = planRecurrenceFormSave({
      ...BASE,
      values: values({
        amount: 80000,
        scope: 'all',
        rule: { frequency: 'monthly', interval: 2, endDate: null },
      }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.updateOccurrenceIds).toEqual(['rec-rent:2026-07-27', 'rec-rent:2026-08-27']);
    expect(result.plan.tombstoneOccurrenceIds).toEqual([
      'rec-rent:2026-09-27',
      'rec-rent:2026-10-27',
    ]);
    expect(result.plan.current.template.amount).toBe(80000);
    // Every two months from 27 January: March, May, July, September.
    expect(result.plan.create).toMatchObject({ startDate: '2026-09-27', interval: 2 });
  });

  it('writes nothing when nothing changed', () => {
    const result = planRecurrenceFormSave({ ...BASE, values: values() });
    expect(result.ok && result.plan.changed).toBe(false);
  });

  it('renames a series with no recorded row in place (bug 3.6i: a rename replaced it with a new series id)', () => {
    const future = { ...RENT, startDate: '2026-09-27' };
    const rows = [occurrence('2026-09-27'), occurrence('2026-10-27')];
    const result = planRecurrenceFormSave({
      ...BASE,
      recurrence: future,
      occurrences: rows,
      values: values({ amount: 80000, description: 'Casa' }),
    });
    expect(result).toEqual({
      ok: true,
      plan: {
        changed: true,
        updateOccurrenceIds: ['rec-rent:2026-09-27', 'rec-rent:2026-10-27'],
        tombstoneOccurrenceIds: [],
        current: {
          endDate: null,
          template: { ...TEMPLATE, amount: 80000, description: 'Casa' },
          delete: false,
        },
        create: null,
      },
    });
  });

  it('keeps the id of a series with no recorded row when the end moves with the name (3.6i, U4)', () => {
    const future = { ...RENT, startDate: '2026-09-27' };
    const rows = [occurrence('2026-09-27'), occurrence('2026-10-27')];
    const result = planRecurrenceFormSave({
      ...BASE,
      recurrence: future,
      occurrences: rows,
      values: values({
        description: 'Casa',
        rule: { frequency: 'monthly', interval: 1, endDate: '2026-09-30' },
      }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.create).toBeNull();
    expect(result.plan.current.delete).toBe(false);
    expect(result.plan.current.endDate).toBe('2026-09-30');
    expect(result.plan.updateOccurrenceIds).toEqual(['rec-rent:2026-09-27']);
    expect(result.plan.tombstoneOccurrenceIds).toEqual(['rec-rent:2026-10-27']);
  });

  it('still splits a series with no recorded row on a new cadence (3.6i, I6)', () => {
    const future = { ...RENT, startDate: '2026-09-27' };
    const result = planRecurrenceFormSave({
      ...BASE,
      recurrence: future,
      occurrences: [occurrence('2026-09-27')],
      values: values({ rule: { frequency: 'weekly', interval: 1, endDate: null } }),
    });
    if (!result.ok) throw new Error('refused');
    expect(result.plan.current.delete).toBe(true);
    expect(result.plan.create).toMatchObject({ id: 'rec-new', frequency: 'weekly' });
  });

  it('refuses an ended series and an amount of zero', () => {
    expect(
      planRecurrenceFormSave({
        ...BASE,
        recurrence: { ...RENT, endDate: '2026-08-31' },
        values: values(),
      }),
    ).toEqual({ ok: false, reason: 'ended' });
    expect(planRecurrenceFormSave({ ...BASE, values: values({ amount: 0 }) })).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});

describe('canUndoStopRecurrence (D4)', () => {
  const STOPPED = '2026-09-15T18:00:00.000Z';
  const NOW = Date.parse(STOPPED) + 30_000;
  const plan = planStopRecurrence(RENT, OCCURRENCES, TODAY);
  const undo = stopRecurrenceUndo({ recurrence: RENT, plan, stoppedAt: STOPPED });
  const tombstone = (date: string) => ({
    id: `rec-rent:${date}`,
    recurrenceId: 'rec-rent',
    deletedAt: STOPPED,
  });
  const state = {
    recurrence: { id: 'rec-rent', endDate: TODAY, deletedAt: null },
    occurrences: [tombstone('2026-09-27'), tombstone('2026-10-27')],
  };

  it('is built from the plan of the stop', () => {
    expect(undo).toEqual({
      recurrenceId: 'rec-rent',
      stoppedAt: STOPPED,
      deleted: false,
      endDateBefore: null,
      endDateAfter: TODAY,
      tombstonedOccurrenceIds: ['rec-rent:2026-09-27', 'rec-rent:2026-10-27'],
    });
  });

  it('allows a full revert right after the stop', () => {
    expect(canUndoStopRecurrence(undo, state, NOW)).toBe(true);
  });

  it('refuses after 60 seconds, and when the series or a row changed since', () => {
    expect(canUndoStopRecurrence(undo, state, NOW + 60_000)).toBe(false);
    const moved = { ...state, recurrence: { ...state.recurrence, endDate: '2026-12-31' } };
    expect(canUndoStopRecurrence(undo, moved, NOW)).toBe(false);
    const back = {
      ...state,
      occurrences: [{ ...tombstone('2026-09-27'), deletedAt: null }, tombstone('2026-10-27')],
    };
    expect(canUndoStopRecurrence(undo, back, NOW)).toBe(false);
  });

  it('refuses a crafted token: a row of another series, or an end that moves later', () => {
    const foreign: StopRecurrenceUndo = {
      ...undo,
      tombstonedOccurrenceIds: ['rec-other:2026-09-27'],
    };
    const other = { id: 'rec-other:2026-09-27', recurrenceId: 'rec-other', deletedAt: STOPPED };
    expect(canUndoStopRecurrence(foreign, { ...state, occurrences: [other] }, NOW)).toBe(false);
    expect(canUndoStopRecurrence({ ...undo, endDateBefore: '2026-09-01' }, state, NOW)).toBe(false);
  });

  it('brings back a series that the stop deleted', () => {
    const future = { ...RENT, startDate: '2026-10-01' };
    const futurePlan = planStopRecurrence(future, [], TODAY);
    const futureUndo = stopRecurrenceUndo({
      recurrence: future,
      plan: futurePlan,
      stoppedAt: STOPPED,
    });
    expect(futureUndo.deleted).toBe(true);
    expect(
      canUndoStopRecurrence(
        futureUndo,
        { recurrence: { id: 'rec-rent', endDate: null, deletedAt: STOPPED }, occurrences: [] },
        NOW,
      ),
    ).toBe(true);
  });
});
