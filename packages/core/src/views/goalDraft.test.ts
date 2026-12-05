import { describe, expect, it } from 'vitest';
import type { LedgerTx } from '../ledger';
import { goalDeadlineChoices, goalDraftPreview, newGoalForm } from './goalDraft';

const TODAY = '2026-11-19';
const MONTHS = { kind: 'month', startDay: 1 } as const;

const transfer = (date: string, amount: number, toAccountId: string): LedgerTx => ({
  id: `t-${date}`,
  kind: 'transfer',
  amount,
  date,
  accountId: 'main',
  toAccountId,
  categoryId: null,
  tagIds: [],
  excludeFromTotals: false,
  recurrenceId: null,
  description: '',
});

describe('goalDeadlineChoices', () => {
  it('offers no deadline, 6 months, a year and 2 years, each at a month end', () => {
    expect(goalDeadlineChoices(TODAY, null)).toEqual([
      { key: 'none', date: null },
      { key: '6m', date: '2027-05-31' },
      { key: '1y', date: '2027-11-30' },
      { key: '2y', date: '2028-11-30' },
    ]);
  });

  it('puts a stored or picked date first, unless a chip already has it', () => {
    expect(goalDeadlineChoices(TODAY, '2027-03-15')[0]).toEqual({
      key: 'current',
      date: '2027-03-15',
    });
    expect(goalDeadlineChoices(TODAY, '2027-11-30')).toHaveLength(4);
  });
});

describe('newGoalForm', () => {
  it('starts with «Tra un anno» and the first spending account (redesign 3.5)', () => {
    const values = newGoalForm(TODAY, [
      { id: 'dep', type: 'savings' },
      { id: 'main', type: 'checking' },
    ]);
    expect(values.deadline).toBe('2027-11-30');
    expect(values.parentAccountId).toBe('main');
  });
});

describe('goalDraftPreview', () => {
  const base = { today: TODAY, def: MONTHS, alreadySaved: 0, pocket: null };

  it('asks for a target first', () => {
    expect(goalDraftPreview({ ...base, target: 0, deadline: null })).toEqual({ kind: 'noTarget' });
  });

  it('gives the amount for each period, rounded up in minor units (§5.14)', () => {
    // November 2026 to May 2027: 7 months. 240 000 / 7 = 34 285.7.
    expect(goalDraftPreview({ ...base, target: 240000, deadline: '2027-05-31' })).toEqual({
      kind: 'perPeriod',
      perPeriod: 34286,
    });
  });

  it('counts «Già messi da parte» of a new goal', () => {
    expect(
      goalDraftPreview({ ...base, target: 80000, deadline: null, alreadySaved: 20000 }),
    ).toEqual({ kind: 'noDeadline', missing: 60000 });
    expect(
      goalDraftPreview({ ...base, target: 80000, deadline: null, alreadySaved: 80000 }),
    ).toEqual({ kind: 'reached' });
  });

  it('gives the days left when the deadline is in this period', () => {
    expect(goalDraftPreview({ ...base, target: 10000, deadline: '2026-11-30' })).toEqual({
      kind: 'lastPeriod',
      missing: 10000,
      days: 12,
    });
  });

  it('measures an edit from the goal ledger, with the new target and deadline', () => {
    const pocket = {
      goal: { id: 'g1', openingBalance: 0, goalStartDate: '2026-09-01' },
      txs: [transfer('2026-10-01', 50000, 'g1')],
    };
    // November 2026 to April 2027: 6 months. 50 000 / 6 = 8 333.3.
    expect(goalDraftPreview({ ...base, target: 100000, deadline: '2027-04-30', pocket })).toEqual({
      kind: 'perPeriod',
      perPeriod: 8334,
    });
  });
});
