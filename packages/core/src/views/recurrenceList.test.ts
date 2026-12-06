import { describe, expect, it } from 'vitest';
import type { Recurrence } from '../entities';
import { recurrenceListView, recurrenceTitle } from './recurrenceList';

const TODAY = '2026-09-15';

function recurrence(
  id: string,
  patch: Partial<Omit<Recurrence, 'template'>> & {
    template?: Partial<Recurrence['template']>;
  } = {},
): Recurrence {
  const { template, ...rest } = patch;
  return {
    id,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '001775000000000-0000-dev',
    deletedAt: null,
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-01-27',
    endDate: null,
    template: {
      kind: 'expense',
      amount: 10000,
      accountId: 'acc-checking',
      toAccountId: null,
      categoryId: 'cat-home',
      description: id,
      tagIds: [],
      excludeFromTotals: false,
      ...template,
    },
    ...rest,
  };
}

describe('recurrenceListView (redesign 3.6)', () => {
  const rent = recurrence('rent', { template: { amount: 78000 } });
  const phone = recurrence('phone', { startDate: '2026-01-02', template: { amount: 1000 } });
  const insurance = recurrence('insurance', { interval: 2, template: { amount: 6000 } });
  const gym = recurrence('gym', {
    frequency: 'weekly',
    startDate: '2026-01-06',
    template: { amount: 1200 },
  });
  const salary = recurrence('salary', {
    startDate: '2026-01-10',
    template: { kind: 'income', amount: 200000 },
  });
  const saving = recurrence('saving', {
    template: { kind: 'transfer', categoryId: null, toAccountId: 'acc-savings', amount: 20000 },
  });
  const oldGym = recurrence('old-gym', { endDate: '2026-06-27' });
  const olderGym = recurrence('older-gym', { endDate: '2026-03-27' });
  const gone = recurrence('gone', { deletedAt: '2026-09-01T10:00:00.000Z' });
  const view = recurrenceListView(
    [rent, phone, insurance, gym, salary, saving, oldGym, olderGym, gone],
    TODAY,
  );

  it('groups the live series by cadence, monthly first, each by its next date', () => {
    expect(view.groups.map((group) => [group.frequency, group.interval])).toEqual([
      ['monthly', 1],
      ['monthly', 2],
      ['weekly', 1],
    ]);
    expect(view.groups[0]?.rows.map((row) => row.recurrence.id)).toEqual([
      'rent',
      'saving',
      'phone',
      'salary',
    ]);
    expect(view.groups[0]?.rows[2]?.next).toBe('2026-10-02');
  });

  it('gives each row and each group its amount in an average month, expenses only for the group', () => {
    // 52 weeks / 12 months × 12 € = 52 €.
    expect(view.groups[2]?.rows[0]?.perMonth).toBe(5200);
    expect(view.groups[1]?.rows[0]?.perMonth).toBe(3000);
    expect(view.groups[0]?.expensePerMonth).toBe(79000);
  });

  it('sums the fixed expenses and income, and the share of one in the other', () => {
    expect(view.summary).toEqual({ expense: 87200, income: 200000, sharePercent: 44 });
    expect(recurrenceListView([rent], TODAY).summary.sharePercent).toBeNull();
  });

  it('lists the ended series under «Finite», the last ended first, and counts the live ones', () => {
    expect(view.ended.map((row) => row.recurrence.id)).toEqual(['old-gym', 'older-gym']);
    expect(view.activeCount).toBe(6);
  });
});

describe('recurrenceTitle (review 3.6 R6)', () => {
  it('names a series by its description, else the transfer label, else its category (bug: the web showed «—» for a transfer)', () => {
    expect(recurrenceTitle({ kind: 'expense', description: ' Affitto ' }, 'Casa', 'Transfer')).toBe(
      'Affitto',
    );
    expect(recurrenceTitle({ kind: 'transfer', description: '' }, null, 'Transfer')).toBe(
      'Transfer',
    );
    expect(recurrenceTitle({ kind: 'expense', description: '' }, 'Casa', 'Transfer')).toBe('Casa');
    expect(recurrenceTitle({ kind: 'income', description: '' }, null, 'Transfer')).toBe('');
  });
});
