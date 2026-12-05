import type { PeriodDef, RecurrenceFormValues, Transaction } from '@saldo/core';
import {
  applyRecurrenceEdit,
  type RecurrenceEditValues,
  runMaterialiser,
  saveRecurrenceForm,
  startRecurrence,
  stopRecurrence,
  undoStopRecurrence,
} from './recurrenceService';
import { createRepositories } from './repositories';
import { createTestDatabase } from './testing';

/** These tests were written against a pay cycle (§5.2), still one kind among four. */
const CYCLE_DEF: PeriodDef = { kind: 'cycle', startDay: 27 };

const TODAY = '2026-04-18';

const NOW = '2026-04-18T09:00:00.000Z';

const MONTHLY_RULE = { frequency: 'monthly', interval: 1, endDate: null } as const;

const TEMPLATE = {
  kind: 'expense',
  amount: 78000,
  accountId: 'acc-checking',
  toAccountId: null,
  categoryId: 'cat-rent',
  description: 'Affitto',
  tagIds: [],
  excludeFromTotals: false,
} satisfies RecurrenceEditValues;

function setup() {
  const db = createTestDatabase();
  const repos = createRepositories(db, () => NOW);
  return { db, repos };
}

function dates(repos: ReturnType<typeof createRepositories>): string[] {
  return repos.transactions
    .list()
    .map((tx) => tx.date)
    .sort();
}

describe('runMaterialiser', () => {
  it('creates occurrences up to the end of the cycle after the current one', () => {
    const { db, repos } = setup();
    repos.recurrences.create({
      id: 'rec-rent',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-02-27',
      endDate: null,
      template: TEMPLATE,
    });
    const created = runMaterialiser(db, repos, TODAY, CYCLE_DEF);
    // Horizon is 2026-05-26, so Feb, Mar and Apr fire.
    expect(created).toBe(3);
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27', '2026-04-27']);
  });

  it('is idempotent', () => {
    const { db, repos } = setup();
    repos.recurrences.create({
      id: 'rec-rent',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-02-27',
      endDate: null,
      template: TEMPLATE,
    });
    runMaterialiser(db, repos, TODAY, CYCLE_DEF);
    expect(runMaterialiser(db, repos, TODAY, CYCLE_DEF)).toBe(0);
  });

  it('does not resurrect a deleted occurrence', () => {
    const { db, repos } = setup();
    repos.recurrences.create({
      id: 'rec-rent',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-02-27',
      endDate: null,
      template: TEMPLATE,
    });
    runMaterialiser(db, repos, TODAY, CYCLE_DEF);
    repos.transactions.remove('rec-rent:2026-03-27');
    expect(runMaterialiser(db, repos, TODAY, CYCLE_DEF)).toBe(0);
    expect(dates(repos)).toEqual(['2026-02-27', '2026-04-27']);
  });

  it('ignores a tombstoned recurrence', () => {
    const { db, repos } = setup();
    const recurrence = repos.recurrences.create({
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-02-27',
      endDate: null,
      template: TEMPLATE,
    });
    repos.recurrences.remove(recurrence.id);
    expect(runMaterialiser(db, repos, TODAY, CYCLE_DEF)).toBe(0);
  });
});

describe('startRecurrence', () => {
  it('replaces the saved transaction with the deterministic first occurrence', () => {
    const { db, repos } = setup();
    const saved = repos.transactions.create({
      kind: 'expense',
      amount: 1299,
      date: '2026-04-10',
      accountId: 'acc-card',
      toAccountId: null,
      categoryId: 'cat-subscriptions',
      description: 'Netflix',
      note: null,
      tagIds: [],
      excludeFromTotals: false,
      recurrenceId: null,
    });
    const { recurrence, occurrence } = startRecurrence(
      db,
      repos,
      saved,
      MONTHLY_RULE,
      TODAY,
      CYCLE_DEF,
    );
    const live = repos.transactions.list();
    expect(occurrence.id).toBe(`${recurrence.id}:2026-04-10`);
    expect(live.map((tx) => tx.id)).toContain(occurrence.id);
    expect(repos.transactions.byId(saved.id)?.deletedAt).not.toBeNull();
    // Horizon 2026-05-26, so the May occurrence is scheduled too.
    expect(dates(repos)).toEqual(['2026-04-10', '2026-05-10']);
  });

  it('takes the receipts to the occurrence that replaces the row (\u00a710)', () => {
    const { db, repos } = setup();
    const saved = repos.transactions.create({
      kind: 'expense',
      amount: 1299,
      date: '2026-04-10',
      accountId: 'acc-card',
      toAccountId: null,
      categoryId: 'cat-subscriptions',
      description: 'Netflix',
      note: null,
      tagIds: [],
      excludeFromTotals: false,
      recurrenceId: null,
    });
    const receipt = repos.attachments.create({
      transactionId: saved.id,
      mimeType: 'image/jpeg',
      byteSize: 1024,
      sha256: 'a'.repeat(64),
      width: 800,
      height: 600,
      localUri: 'file:///attachments/att-1.jpg',
    });

    const { occurrence } = startRecurrence(db, repos, saved, MONTHLY_RULE, TODAY, CYCLE_DEF);

    expect(repos.attachments.listFor(occurrence.id).map((row) => row.id)).toEqual([receipt.id]);
    expect(repos.attachments.listFor(saved.id)).toEqual([]);
  });
});

describe('applyRecurrenceEdit', () => {
  function seeded() {
    const { db, repos } = setup();
    repos.recurrences.create({
      id: 'rec-rent',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-02-27',
      endDate: null,
      template: TEMPLATE,
    });
    runMaterialiser(db, repos, TODAY, CYCLE_DEF);
    const recurrence = repos.recurrences.byId('rec-rent');
    if (recurrence === null) throw new Error('missing recurrence');
    return { db, repos, recurrence };
  }

  const edited: RecurrenceEditValues = { ...TEMPLATE, amount: 80000 };

  function occurrence(repos: ReturnType<typeof createRepositories>, date: string): Transaction {
    const found = repos.transactions.list().find((tx) => tx.date === date);
    if (found === undefined) throw new Error(`no occurrence on ${date}`);
    return found;
  }

  it('"only this" changes one row and leaves the template alone', () => {
    const { db, repos, recurrence } = seeded();
    applyRecurrenceEdit(db, repos, 'only-this', {
      recurrence,
      occurrence: occurrence(repos, '2026-03-27'),
      values: edited,
      date: '2026-03-27',
      today: TODAY,
      def: CYCLE_DEF,
    });
    expect(occurrence(repos, '2026-03-27').amount).toBe(80000);
    expect(occurrence(repos, '2026-02-27').amount).toBe(78000);
    expect(repos.recurrences.byId('rec-rent')?.template.amount).toBe(78000);
  });

  it('"all" rewrites the template and every occurrence, keeping their dates', () => {
    const { db, repos, recurrence } = seeded();
    applyRecurrenceEdit(db, repos, 'all', {
      recurrence,
      occurrence: occurrence(repos, '2026-03-27'),
      values: edited,
      date: '2026-03-27',
      today: TODAY,
      def: CYCLE_DEF,
    });
    expect(repos.transactions.list().every((tx) => tx.amount === 80000)).toBe(true);
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27', '2026-04-27']);
    expect(repos.recurrences.byId('rec-rent')?.template.amount).toBe(80000);
  });

  it('"this and following" closes the old series and starts a new one', () => {
    const { db, repos, recurrence } = seeded();
    applyRecurrenceEdit(db, repos, 'this-and-following', {
      recurrence,
      occurrence: occurrence(repos, '2026-04-27'),
      values: edited,
      date: '2026-04-27',
      today: TODAY,
      def: CYCLE_DEF,
    });
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBe('2026-04-26');
    const series = repos.recurrences.list();
    expect(series).toHaveLength(2);
    // Past occurrences keep the old amount; the new series carries the edited one.
    expect(occurrence(repos, '2026-02-27').amount).toBe(78000);
    expect(occurrence(repos, '2026-03-27').amount).toBe(78000);
    expect(occurrence(repos, '2026-04-27').amount).toBe(80000);
    // The horizon ends on 2026-05-26 (§5.9), so an occurrence on the 27th of the next month is
    // always just out of reach; the run after 27 Apr picks it up.
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27', '2026-04-27']);
  });
});

describe('startRecurrence with a rule', () => {
  it('fires every two weeks from the saved transaction', () => {
    const { db, repos } = setup();
    const tx = repos.transactions.create({
      ...TEMPLATE,
      date: '2026-04-17',
      note: null,
      recurrenceId: null,
    });
    const { recurrence } = startRecurrence(
      db,
      repos,
      tx,
      { frequency: 'weekly', interval: 2, endDate: null },
      TODAY,
      CYCLE_DEF,
    );
    expect(recurrence.frequency).toBe('weekly');
    expect(recurrence.interval).toBe(2);
    // Horizon 2026-05-26: 17 Apr, 1 May, 15 May.
    expect(dates(repos)).toEqual(['2026-04-17', '2026-05-01', '2026-05-15']);
  });
});

describe('stopRecurrence', () => {
  it('keeps the past, ends today, removes the scheduled future', () => {
    const { db, repos } = setup();
    const recurrence = repos.recurrences.create({
      id: 'rec-rent',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-02-27',
      endDate: null,
      template: TEMPLATE,
    });
    runMaterialiser(db, repos, TODAY, CYCLE_DEF);
    stopRecurrence(db, repos, recurrence, TODAY, NOW);
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27']);
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBe(TODAY);
    // And the materialiser does not bring April back.
    expect(runMaterialiser(db, repos, TODAY, CYCLE_DEF)).toBe(0);
  });

  it('removes a series that has not started', () => {
    const { db, repos } = setup();
    const recurrence = repos.recurrences.create({
      id: 'rec-future',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-05-01',
      endDate: null,
      template: TEMPLATE,
    });
    runMaterialiser(db, repos, TODAY, CYCLE_DEF);
    stopRecurrence(db, repos, recurrence, TODAY, NOW);
    expect(dates(repos)).toEqual([]);
    expect(repos.recurrences.byId('rec-future')?.deletedAt).not.toBeNull();
  });
});

function rentSeries() {
  const { db, repos } = setup();
  const recurrence = repos.recurrences.create({
    id: 'rec-rent',
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-02-27',
    endDate: null,
    template: TEMPLATE,
  });
  runMaterialiser(db, repos, TODAY, CYCLE_DEF);
  return { db, repos, recurrence };
}

const SAME: RecurrenceFormValues = {
  amount: 78000,
  description: 'Affitto',
  rule: MONTHLY_RULE,
  scope: 'following',
};

function descriptions(repos: ReturnType<typeof createRepositories>): string[] {
  return [...repos.transactions.list()]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((tx) => `${tx.date} ${tx.description}`);
}

describe('saveRecurrenceForm (redesign 3.6, D3, A5)', () => {
  const save = (
    db: ReturnType<typeof setup>['db'],
    repos: ReturnType<typeof createRepositories>,
    values: RecurrenceFormValues,
  ) =>
    saveRecurrenceForm(db, repos, {
      recurrenceId: 'rec-rent',
      values,
      today: TODAY,
      def: CYCLE_DEF,
    });

  it('writes nothing when nothing changed', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, SAME);
    expect(result).toMatchObject({ ok: true, changed: false });
    expect(repos.recurrences.list()).toHaveLength(1);
  });

  it('«Le prossime» splits the series at the next date and keeps the rows already recorded', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, { ...SAME, description: 'Affitto nuovo' });
    if (!result.ok || result.carriedOn === null) throw new Error('expected a new series');
    expect(result.carriedOn.id).not.toBe('rec-rent');
    expect(result.carriedOn.startDate).toBe('2026-04-27');
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBe(TODAY);
    expect(descriptions(repos)).toEqual([
      '2026-02-27 Affitto',
      '2026-03-27 Affitto',
      '2026-04-27 Affitto nuovo',
    ]);
  });

  it('«Anche quelle già registrate» rewrites every row of the same series', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, {
      ...SAME,
      amount: 80000,
      description: 'Affitto nuovo',
      scope: 'all',
    });
    expect(result).toMatchObject({ ok: true, changed: true });
    expect(repos.recurrences.list().map((row) => row.id)).toEqual(['rec-rent']);
    expect(repos.recurrences.byId('rec-rent')?.template.amount).toBe(80000);
    expect(repos.transactions.list().every((tx) => tx.amount === 80000)).toBe(true);
    expect(descriptions(repos)).toEqual([
      '2026-02-27 Affitto nuovo',
      '2026-03-27 Affitto nuovo',
      '2026-04-27 Affitto nuovo',
    ]);
  });

  it('a new end keeps the same series and removes the rows after it', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, {
      ...SAME,
      rule: { frequency: 'monthly', interval: 1, endDate: '2026-03-31' },
    });
    if (!result.ok) throw new Error('expected ok');
    expect(result.carriedOn?.id).toBe('rec-rent');
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27']);
  });

  it('a new cadence closes the series today and starts a new one after today', () => {
    const { db, repos } = rentSeries();
    const result = save(db, repos, {
      ...SAME,
      rule: { frequency: 'weekly', interval: 1, endDate: null },
    });
    if (!result.ok || result.carriedOn === null) throw new Error('expected a new series');
    expect(result.carriedOn.frequency).toBe('weekly');
    // 2026-02-27 is a Friday; the first Friday after 2026-04-18 is 2026-04-24.
    expect(result.carriedOn.startDate).toBe('2026-04-24');
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBe(TODAY);
    expect(dates(repos)).toEqual([
      '2026-02-27',
      '2026-03-27',
      '2026-04-24',
      '2026-05-01',
      '2026-05-08',
      '2026-05-15',
      '2026-05-22',
    ]);
  });

  it('refuses an amount of zero and an ended series (A6)', () => {
    const { db, repos } = rentSeries();
    expect(save(db, repos, { ...SAME, amount: 0 })).toEqual({ ok: false, reason: 'invalid' });
    repos.recurrences.update('rec-rent', { endDate: '2026-03-31' });
    expect(save(db, repos, { ...SAME, description: 'Altro' })).toEqual({
      ok: false,
      reason: 'ended',
    });
  });

  it('answers notFound for a series that went away', () => {
    const { db, repos } = rentSeries();
    repos.recurrences.remove('rec-rent');
    expect(save(db, repos, SAME)).toEqual({ ok: false, reason: 'notFound' });
  });
});

describe('the occurrence ids of the materialiser (redesign 3.6, D2)', () => {
  /** Every live occurrence, as `id date`: two rows for one date of one series would be twins. */
  function occurrenceKeys(repos: ReturnType<typeof createRepositories>): string[] {
    return repos.transactions
      .list()
      .filter((tx) => tx.recurrenceId !== null)
      .map((tx) => `${tx.recurrenceId} ${tx.date}`)
      .sort();
  }

  it('materialising after an edit creates no twins', () => {
    const { db, repos } = rentSeries();
    const result = saveRecurrenceForm(db, repos, {
      recurrenceId: 'rec-rent',
      values: { ...SAME, description: 'Affitto nuovo' },
      today: TODAY,
      def: CYCLE_DEF,
    });
    if (!result.ok || result.carriedOn === null) throw new Error('expected a new series');

    expect(runMaterialiser(db, repos, TODAY, CYCLE_DEF)).toBe(0);
    // A later day runs it again: only the dates that come into the horizon appear.
    expect(runMaterialiser(db, repos, '2026-04-28', CYCLE_DEF)).toBe(1);
    expect(runMaterialiser(db, repos, '2026-04-28', CYCLE_DEF)).toBe(0);

    const keys = occurrenceKeys(repos);
    expect(new Set(keys).size).toBe(keys.length);
    for (const tx of repos.transactions.list()) {
      expect(tx.id).toBe(`${tx.recurrenceId}:${tx.date}`);
    }
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27', '2026-04-27', '2026-05-27']);
  });

  it('does not make a twin of an occurrence that another device created with the fixed id', () => {
    const { db, repos } = setup();
    repos.recurrences.create({
      id: 'rec-rent',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-02-27',
      endDate: null,
      template: TEMPLATE,
    });
    // The web server materialised April after a web edit, with the same id rule (D2); a pull wrote it here.
    repos.transactions.create({
      ...TEMPLATE,
      id: 'rec-rent:2026-04-27',
      date: '2026-04-27',
      note: null,
      recurrenceId: 'rec-rent',
    });
    expect(runMaterialiser(db, repos, TODAY, CYCLE_DEF)).toBe(2);
    expect(occurrenceKeys(repos)).toEqual([
      'rec-rent 2026-02-27',
      'rec-rent 2026-03-27',
      'rec-rent 2026-04-27',
    ]);
  });
});

describe('undoStopRecurrence (redesign 3.6, D4)', () => {
  const LATER_MS = Date.parse(NOW) + 60_000;

  it('brings back the end and the upcoming rows', () => {
    const { db, repos, recurrence } = rentSeries();
    const undo = stopRecurrence(db, repos, recurrence, TODAY, NOW);
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27']);
    expect(undoStopRecurrence(db, repos, undo, LATER_MS)).toBe(true);
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBeNull();
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27', '2026-04-27']);
  });

  it('brings back a series that the stop deleted', () => {
    const { db, repos } = setup();
    const recurrence = repos.recurrences.create({
      id: 'rec-future',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-05-01',
      endDate: null,
      template: TEMPLATE,
    });
    runMaterialiser(db, repos, TODAY, CYCLE_DEF);
    const undo = stopRecurrence(db, repos, recurrence, TODAY, NOW);
    expect(undo.deleted).toBe(true);
    expect(undoStopRecurrence(db, repos, undo, LATER_MS)).toBe(true);
    expect(repos.recurrences.byId('rec-future')?.deletedAt).toBeNull();
    expect(dates(repos)).toEqual(['2026-05-01']);
  });

  it('is refused after the window, and after a new end', () => {
    const { db, repos, recurrence } = rentSeries();
    const undo = stopRecurrence(db, repos, recurrence, TODAY, NOW);
    expect(undoStopRecurrence(db, repos, undo, Date.parse(NOW) + 11 * 60_000)).toBe(false);
    repos.recurrences.update('rec-rent', { endDate: '2026-04-10' });
    expect(undoStopRecurrence(db, repos, undo, LATER_MS)).toBe(false);
    expect(dates(repos)).toEqual(['2026-02-27', '2026-03-27']);
  });

  it('is refused when a later write brought back a removed row, and writes nothing', () => {
    const { db, repos, recurrence } = rentSeries();
    const undo = stopRecurrence(db, repos, recurrence, TODAY, NOW);
    repos.transactions.restore('rec-rent:2026-04-27');
    expect(undoStopRecurrence(db, repos, undo, LATER_MS)).toBe(false);
    expect(repos.recurrences.byId('rec-rent')?.endDate).toBe(TODAY);
  });
});
