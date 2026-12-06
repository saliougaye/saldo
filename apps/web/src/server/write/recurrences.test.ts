import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { FIXTURE_NOW, seedOnboarded } from './fixtures';
import { saveRecurrenceForm, stopRecurrence, undoStopRecurrence } from './recurrences';
import { writeChanges } from './writeChanges';

let harness: TestDatabase;
let userId: string;

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

const soon = new Date(FIXTURE_NOW.getTime() + 30_000);
const tooLate = new Date(FIXTURE_NOW.getTime() + 2 * 60_000);
const created = { createdAt: FIXTURE_NOW.toISOString() };
const template = {
  kind: 'expense',
  amount: 80000,
  accountId: 'acc-main',
  toAccountId: null,
  categoryId: 'seed-category-groceries',
  description: 'Affitto',
  tagIds: [],
  excludeFromTotals: false,
};
const occurrence = (date: string, deletedAt: string | null) => ({
  entity: 'transaction' as const,
  id: `rec-rent:${date}`,
  data: {
    id: `rec-rent:${date}`,
    ...template,
    date,
    note: null,
    recurrenceId: 'rec-rent',
    ...created,
    deletedAt,
  },
});

/**
 * «Affitto», monthly on the 27th since July, with its rows of July, August and September. `FIXTURE_NOW` is
 * 2026-09-29 in Europe/Rome, a month period: the horizon of the materialiser ends on 2026-10-31.
 */
async function rent(options: { upcoming?: boolean; deletedUpcoming?: boolean } = {}) {
  userId = (await createTestSession(harness.db)).userId;
  await seedOnboarded(harness.db, userId);
  await writeChanges(
    harness.db,
    userId,
    [
      {
        entity: 'recurrence',
        id: 'rec-rent',
        data: {
          id: 'rec-rent',
          frequency: 'monthly',
          interval: 1,
          startDate: '2026-07-27',
          endDate: null,
          template,
          ...created,
          deletedAt: null,
        },
      },
      occurrence('2026-07-27', null),
      occurrence('2026-08-27', null),
      occurrence('2026-09-27', null),
      ...(options.upcoming === true ? [occurrence('2026-10-27', null)] : []),
      ...(options.deletedUpcoming === true
        ? [occurrence('2026-10-27', FIXTURE_NOW.toISOString())]
        : []),
    ],
    FIXTURE_NOW,
  );
}

const input = {
  id: 'rec-rent',
  buffer: '850',
  description: 'Affitto',
  frequency: 'monthly',
  interval: 1,
  endDate: null,
} as const;
const data = () => readUserData(harness.db, userId);

describe('saveRecurrenceForm (redesign 3.6, D2, D3)', () => {
  it('«Anche quelle già registrate» rewrites the recorded rows and creates the next one', async () => {
    await rent();
    expect(
      await saveRecurrenceForm(harness.db, userId, { ...input, scope: 'all' }, FIXTURE_NOW),
    ).toEqual({
      ok: true,
      id: 'rec-rent',
    });
    const rows = (await data()).transactions
      .filter((row) => row.recurrenceId === 'rec-rent')
      .sort((a, b) => a.date.localeCompare(b.date));
    expect(rows.map((row) => [row.id, row.amount])).toEqual([
      ['rec-rent:2026-07-27', 85000],
      ['rec-rent:2026-08-27', 85000],
      ['rec-rent:2026-09-27', 85000],
      ['rec-rent:2026-10-27', 85000],
    ]);
  });

  it('«Le prossime» ends the series today and starts a new one on the next date', async () => {
    await rent({ upcoming: true });
    const result = await saveRecurrenceForm(
      harness.db,
      userId,
      { ...input, scope: 'following' },
      FIXTURE_NOW,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.id).not.toBe('rec-rent');

    const after = await data();
    const old = after.recurrences.find((row) => row.id === 'rec-rent');
    const next = after.recurrences.find((row) => row.id === result.id);
    expect(old?.endDate).toBe('2026-09-29');
    expect(next).toMatchObject({ startDate: '2026-10-27', template: { amount: 85000 } });
    const ids = after.transactions.map((row) => row.id);
    expect(ids).not.toContain('rec-rent:2026-10-27');
    expect(ids).toContain(`${result.id}:2026-10-27`);
    expect(after.transactions.find((row) => row.id === 'rec-rent:2026-09-27')?.amount).toBe(80000);
  });

  it('does not create again an occurrence that the user deleted', async () => {
    await rent({ deletedUpcoming: true });
    await saveRecurrenceForm(harness.db, userId, { ...input, scope: 'all' }, FIXTURE_NOW);
    expect((await data()).transactions.map((row) => row.id)).not.toContain('rec-rent:2026-10-27');
  });

  it('refuses an ended series (A6)', async () => {
    await rent();
    await saveRecurrenceForm(
      harness.db,
      userId,
      { ...input, buffer: '800', endDate: '2026-09-01', scope: 'all' },
      FIXTURE_NOW,
    );
    expect(await saveRecurrenceForm(harness.db, userId, { ...input, scope: 'all' }, soon)).toEqual({
      ok: false,
      error: 'ended',
    });
  });

  it('renames a series with no recorded row in place (bug 3.6i: the rename replaced it with a new series id)', async () => {
    userId = (await createTestSession(harness.db)).userId;
    await seedOnboarded(harness.db, userId);
    const gym = { ...template, description: 'Palestra' };
    await writeChanges(
      harness.db,
      userId,
      [
        {
          entity: 'recurrence',
          id: 'rec-gym',
          data: {
            id: 'rec-gym',
            frequency: 'monthly',
            interval: 1,
            startDate: '2026-10-03',
            endDate: null,
            template: gym,
            ...created,
            deletedAt: null,
          },
        },
        {
          entity: 'transaction',
          id: 'rec-gym:2026-10-03',
          data: {
            id: 'rec-gym:2026-10-03',
            ...gym,
            date: '2026-10-03',
            note: null,
            recurrenceId: 'rec-gym',
            ...created,
            deletedAt: null,
          },
        },
      ],
      FIXTURE_NOW,
    );
    const result = await saveRecurrenceForm(
      harness.db,
      userId,
      { ...input, id: 'rec-gym', buffer: '800', description: 'Piscina', scope: 'following' },
      FIXTURE_NOW,
    );
    expect(result).toEqual({ ok: true, id: 'rec-gym' });
    const after = await data();
    expect(after.recurrences.map((row) => [row.id, row.template.description])).toEqual([
      ['rec-gym', 'Piscina'],
    ]);
    expect(
      after.transactions
        .filter((row) => row.recurrenceId === 'rec-gym')
        .map((row) => [row.id, row.description]),
    ).toEqual([['rec-gym:2026-10-03', 'Piscina']]);
  });
});

describe('stopRecurrence and undoStopRecurrence (redesign 3.6, D4)', () => {
  it('ends the series today, removes the upcoming row, and «Annulla» puts both back', async () => {
    await rent({ upcoming: true });
    const stopped = await stopRecurrence(harness.db, userId, { id: 'rec-rent' }, FIXTURE_NOW);
    if (!stopped.ok) throw new Error(stopped.error);
    let after = await data();
    expect(after.recurrences.find((row) => row.id === 'rec-rent')?.endDate).toBe('2026-09-29');
    expect(after.transactions.map((row) => row.id)).not.toContain('rec-rent:2026-10-27');

    expect(await undoStopRecurrence(harness.db, userId, stopped.undo, soon)).toEqual({ ok: true });
    after = await data();
    expect(after.recurrences.find((row) => row.id === 'rec-rent')?.endDate).toBeNull();
    expect(after.transactions.map((row) => row.id)).toContain('rec-rent:2026-10-27');
  });

  it('refuses the undo after 60 seconds', async () => {
    await rent({ upcoming: true });
    const stopped = await stopRecurrence(harness.db, userId, { id: 'rec-rent' }, FIXTURE_NOW);
    if (!stopped.ok) throw new Error(stopped.error);
    expect(await undoStopRecurrence(harness.db, userId, stopped.undo, tooLate)).toEqual({
      ok: false,
      error: 'conflict',
    });
  });
});
