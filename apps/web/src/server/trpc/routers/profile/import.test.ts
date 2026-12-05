import { IMPORT_LIMITS, type ImportMapping, mappingFor, parseCsv } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { readUserData } from '../../../userData/read';
import { FIXTURE_NOW, seedOnboarded } from '../../../write/fixtures';
import { writeChanges } from '../../../write/writeChanges';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
}

/**
 * A Spendee export: three good rows and one in another currency. «Conto BPM», «Spesa», «Bar», «Stipendio» and the
 * tag «casa» do not exist after `seedOnboarded` (its categories are the `groceries` seed, with keys as names).
 */
const CSV = [
  'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
  '2026-09-20T12:00:00+02:00,Conto BPM,Expense,Spesa,-42.50,EUR,Esselunga,casa,Ada',
  '2026-09-21T08:30:00+02:00,Conto BPM,Expense,Bar,-1.20,EUR,Caffè,,Ada',
  '2026-09-25T09:00:00+02:00,Conto BPM,Income,Stipendio,1500,EUR,Settembre,,Ada',
  '2026-09-26T10:00:00+02:00,Conto BPM,Expense,Spesa,-10,USD,Amazon,,Ada',
].join('\n');

function spendeeMapping(text: string): ImportMapping {
  const [headers = []] = parseCsv(text).rows;
  return mappingFor(headers, 'spendee');
}

/** The generic preset with the date in column 0 and the amount in column 1. */
function genericMapping(): ImportMapping {
  const mapping = mappingFor([], 'generic');
  return { ...mapping, columns: { ...mapping.columns, date: 0, amount: 1 } };
}

const NO_MATCHES = { accounts: [], categories: { expense: [], income: [] } };

/** «Conto BPM» → the seed account «Conto»; «Bar» → the seed category `groceries`. */
const ADA_MATCHES = {
  accounts: [{ key: 'conto bpm', target: { kind: 'existing' as const, id: 'acc-main' } }],
  categories: {
    expense: [{ key: 'bar', target: { kind: 'existing' as const, id: 'seed-category-groceries' } }],
    income: [],
  },
};

async function onboarded(name: string) {
  const session = await createTestSession(harness.db, name);
  await seedOnboarded(harness.db, session.userId);
  return session;
}

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

describe('profile.import (redesign 3.6e, D15, D19)', () => {
  it('refuses a caller without a session', async () => {
    const anonymous = await callerFor(null);
    await expect(anonymous.profile.import.start()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(
      anonymous.profile.import.preview({
        text: CSV,
        mapping: spendeeMapping(CSV),
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(
      anonymous.profile.import.confirm({
        text: CSV,
        mapping: spendeeMapping(CSV),
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('previews the plan, the values of the file and the candidates, and writes nothing', async () => {
    const ada = await onboarded('Ada');
    const caller = await callerFor(ada.bearer);
    expect((await caller.profile.import.start()).accounts.map((row) => row.id).sort()).toEqual([
      'acc-main',
      'acc-savings',
    ]);

    const { preview } = await caller.profile.import.preview({
      text: CSV,
      mapping: spendeeMapping(CSV),
      matches: NO_MATCHES,
    });

    expect(preview.summary).toEqual({ imported: 3, duplicates: 0, errors: 1 });
    expect(preview.errors).toEqual([{ rowNumber: 4, reason: 'currency', value: 'USD' }]);
    expect(preview.newAccounts).toEqual(['Conto BPM']);
    expect(preview.newCategories).toEqual([
      { name: 'Spesa', direction: 'expense' },
      { name: 'Bar', direction: 'expense' },
      { name: 'Stipendio', direction: 'income' },
    ]);
    expect(preview.newTags).toEqual(['casa']);
    expect(preview.rows.map((row) => row.description)).toEqual(['Esselunga', 'Caffè', 'Settembre']);
    expect(preview.values.accounts).toEqual([
      { key: 'conto bpm', name: 'Conto BPM', rows: 3, match: null },
    ]);
    expect(preview.values.categories.expense.map((value) => value.name)).toEqual(['Bar', 'Spesa']);
    expect(preview.values.categories.income.map((value) => value.name)).toEqual(['Stipendio']);
    expect(preview.candidates.accounts.map((row) => row.id).sort()).toEqual([
      'acc-main',
      'acc-savings',
    ]);
    expect(preview.candidates.categories.expense.map((row) => row.id)).toContain(
      'seed-category-groceries',
    );

    const data = await readUserData(harness.db, ada.userId);
    expect(data.transactions).toHaveLength(0);
    expect(data.accounts).toHaveLength(2);
  });

  it('applies the choices of «Valori nel file», creates the rest, and finds only duplicates the second time', async () => {
    const ada = await onboarded('Ada');
    const input = { text: CSV, mapping: spendeeMapping(CSV), matches: ADA_MATCHES };

    const first = await (await callerFor(ada.bearer)).profile.import.confirm(input);
    expect(first).toEqual({ ok: true, imported: 3, duplicates: 0, errors: 1 });

    const data = await readUserData(harness.db, ada.userId);
    expect(data.accounts.map((row) => row.name).sort()).toEqual(['Conto', 'Risparmi']);
    expect(data.transactions).toHaveLength(3);
    expect(new Set(data.transactions.map((row) => row.accountId))).toEqual(new Set(['acc-main']));
    const created = data.categories.filter((row) => !row.id.startsWith('seed-'));
    expect(created.map((row) => `${row.direction}:${row.name}`).sort()).toEqual([
      'expense:Spesa',
      'income:Stipendio',
    ]);
    const coffee = data.transactions.find((row) => row.description === 'Caffè');
    expect(coffee?.categoryId).toBe('seed-category-groceries');
    const tag = data.tags.find((row) => row.name === 'casa');
    const groceries = data.transactions.find((row) => row.description === 'Esselunga');
    expect(tag).toBeDefined();
    expect(groceries?.tagIds).toEqual([tag?.id]);

    // A new caller: the context of the first one holds the rows it read.
    const second = await (await callerFor(ada.bearer)).profile.import.confirm(input);
    expect(second).toEqual({ ok: true, imported: 0, duplicates: 3, errors: 1 });
    expect((await readUserData(harness.db, ada.userId)).transactions).toHaveLength(3);
  });

  it('ignores a choice that points at the account or the category of another user (A8)', async () => {
    const ada = await onboarded('Ada');
    const bob = await onboarded('Bob');
    await writeChanges(
      harness.db,
      bob.userId,
      [
        {
          entity: 'account',
          id: 'acc-bob',
          data: {
            id: 'acc-bob',
            name: 'Conto di Bob',
            type: 'checking',
            institution: null,
            openingBalance: 0,
            includeInSpendable: true,
            colorIndex: 2,
            icon: 'landmark',
            creditCloseDay: null,
            creditChargeDay: null,
            creditPaymentAccountId: null,
            archivedAt: null,
            sortOrder: 5,
            createdAt: FIXTURE_NOW.toISOString(),
            deletedAt: null,
          },
        },
        {
          entity: 'category',
          id: 'cat-bob',
          data: {
            id: 'cat-bob',
            name: 'Caffè di Bob',
            direction: 'expense',
            parentId: null,
            icon: 'tag',
            colorIndex: 2,
            archivedAt: null,
            sortOrder: 9,
            createdAt: FIXTURE_NOW.toISOString(),
            deletedAt: null,
          },
        },
      ],
      FIXTURE_NOW,
    );
    const matches = {
      accounts: [{ key: 'conto bpm', target: { kind: 'existing' as const, id: 'acc-bob' } }],
      categories: {
        expense: [{ key: 'bar', target: { kind: 'existing' as const, id: 'cat-bob' } }],
        income: [],
      },
    };
    const input = { text: CSV, mapping: spendeeMapping(CSV), matches };

    // The same choice works for its owner.
    await (await callerFor(bob.bearer)).profile.import.confirm(input);
    const bobData = await readUserData(harness.db, bob.userId);
    expect(new Set(bobData.transactions.map((row) => row.accountId))).toEqual(new Set(['acc-bob']));
    expect(bobData.transactions.find((row) => row.description === 'Caffè')?.categoryId).toBe(
      'cat-bob',
    );

    // For Ada both choices are ignored: «Conto BPM» and «Bar» are new rows of hers.
    const { preview } = await (await callerFor(ada.bearer)).profile.import.preview(input);
    expect(preview.newAccounts).toEqual(['Conto BPM']);
    expect(preview.newCategories.map((row) => row.name)).toContain('Bar');
    await (await callerFor(ada.bearer)).profile.import.confirm(input);
    const adaData = await readUserData(harness.db, ada.userId);
    const bpm = adaData.accounts.find((row) => row.name === 'Conto BPM');
    const bar = adaData.categories.find((row) => row.name === 'Bar');
    expect(bpm).toBeDefined();
    expect(new Set(adaData.transactions.map((row) => row.accountId))).toEqual(new Set([bpm?.id]));
    expect(adaData.transactions.find((row) => row.description === 'Caffè')?.categoryId).toBe(
      bar?.id,
    );
    expect(adaData.accounts.some((row) => row.id === 'acc-bob')).toBe(false);
    expect(adaData.categories.some((row) => row.id === 'cat-bob')).toBe(false);
    expect((await readUserData(harness.db, bob.userId)).transactions).toHaveLength(3);
  });

  it('refuses a file above the limits before it plans (A9)', async () => {
    const ada = await onboarded('Ada');
    const caller = await callerFor(ada.bearer);
    const mapping = genericMapping();

    // More UTF-16 units than the limit: zod refuses the input.
    await expect(
      caller.profile.import.preview({
        text: 'a'.repeat(IMPORT_LIMITS.bytes + 1),
        mapping,
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });

    // Under the limit in UTF-16 units, above it in UTF-8 bytes: the byte check refuses it.
    await expect(
      caller.profile.import.preview({
        text: 'é'.repeat(IMPORT_LIMITS.bytes / 2 + 1),
        mapping,
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'limit_bytes' });

    const wide = [
      Array.from({ length: IMPORT_LIMITS.columns + 1 }, (_, index) => `c${index}`).join(','),
      Array.from({ length: IMPORT_LIMITS.columns + 1 }, () => '1').join(','),
    ].join('\n');
    await expect(
      caller.profile.import.confirm({ text: wide, mapping, matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'limit_columns' });

    const long = ['date,amount', `2026-09-20,${'1'.repeat(IMPORT_LIMITS.cellLength + 1)}`].join(
      '\n',
    );
    await expect(
      caller.profile.import.preview({ text: long, mapping, matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'limit_cell' });

    const tall = [
      'date,amount',
      ...Array.from({ length: IMPORT_LIMITS.rows + 1 }, () => '2026-09-20,1'),
    ].join('\n');
    await expect(
      caller.profile.import.confirm({ text: tall, mapping, matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'limit_rows' });
    expect((await readUserData(harness.db, ada.userId)).transactions).toHaveLength(0);
  });

  it('refuses a mapping without an amount column, and a file without data rows', async () => {
    const ada = await onboarded('Ada');
    const caller = await callerFor(ada.bearer);
    const mapping = spendeeMapping(CSV);

    await expect(
      caller.profile.import.confirm({
        text: CSV,
        mapping: { ...mapping, columns: { ...mapping.columns, amount: null } },
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'invalid' });

    const [header = ''] = CSV.split('\n');
    await expect(
      caller.profile.import.preview({ text: header, mapping, matches: NO_MATCHES }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'empty' });
    expect((await readUserData(harness.db, ada.userId)).transactions).toHaveLength(0);
  });

  it('answers NOT_FOUND to an account that never onboarded', async () => {
    const newcomer = await createTestSession(harness.db, 'Nuovo');
    const caller = await callerFor(newcomer.bearer);
    await expect(
      caller.profile.import.preview({
        text: CSV,
        mapping: spendeeMapping(CSV),
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      caller.profile.import.confirm({
        text: CSV,
        mapping: spendeeMapping(CSV),
        matches: NO_MATCHES,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
