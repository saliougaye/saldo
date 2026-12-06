import { mappingFor, parseCsv } from '@saldo/core';
import { accountTypeColorIndex } from '@saldo/ui';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { readUserData } from '../userData/read';
import { type FirstRunInput, finishWebOnboarding, previewFirstRunImport } from './onboarding';

let harness: TestDatabase;
const NOW = new Date('2026-09-29T10:00:00.000Z');
const OPTIONS = { locale: 'it' as const, now: NOW, defaultTimeZone: 'Europe/Rome' };

type FreshInput = Extract<FirstRunInput, { path: 'fresh' }>;
type ImportInput = Extract<FirstRunInput, { path: 'import' }>;

const FRESH: FreshInput = {
  path: 'fresh',
  periodKind: 'cycle',
  cycleStartDay: 27,
  currency: 'EUR',
  accountName: 'Conto corrente',
  accountType: 'checking',
  balanceBuffer: '1250.5',
  selectedCategoryKeys: ['groceries', 'restaurants'],
  timeZone: 'Europe/Rome',
};

/** A Spendee export: «Conto BPM» adds up to +1 457,50 €, «Contanti» to −3 €. Every row is before NOW. */
const CSV = [
  'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
  '2026-09-20T12:00:00+02:00,Conto BPM,Expense,Spesa,-42.50,EUR,Esselunga,casa,Ada',
  '2026-09-25T09:00:00+02:00,Conto BPM,Income,Stipendio,1500,EUR,Settembre,,Ada',
  '2026-09-26T10:00:00+02:00,Contanti,Expense,Bar,-3,EUR,Caffè,,Ada',
].join('\n');

/** One row, in another currency: nothing to import. */
const CSV_NOTHING = [
  'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
  '2026-09-26T10:00:00+02:00,Conto BPM,Expense,Spesa,-10,USD,Amazon,,Ada',
].join('\n');

function spendeeMapping(text: string) {
  const [headers = []] = parseCsv(text).rows;
  return mappingFor(headers, 'spendee');
}

const IMPORT: ImportInput = {
  path: 'import',
  periodKind: 'month',
  cycleStartDay: 27,
  currency: 'EUR',
  timeZone: 'Europe/Rome',
  text: CSV,
  mapping: spendeeMapping(CSV),
  balances: [{ name: 'Conto BPM', buffer: '2000' }],
};

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

describe('finishWebOnboarding: fresh', () => {
  it('writes settings, the first account and the seed with the ids every device uses', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(await finishWebOnboarding(harness.db, userId, FRESH, OPTIONS)).toEqual({
      ok: true,
      imported: 0,
    });
    const data = await readUserData(harness.db, userId);
    expect(data.settings).toMatchObject({
      periodKind: 'cycle',
      cycleStartDay: 27,
      currency: 'EUR',
      language: 'system',
      theme: 'system',
      timeZone: 'Europe/Rome',
      onboardingCompletedAt: NOW.toISOString(),
    });
    expect(data.accounts).toHaveLength(1);
    expect(data.accounts[0]).toMatchObject({
      name: 'Conto corrente',
      type: 'checking',
      openingBalance: 125050,
      icon: 'landmark',
    });
    const ids = data.categories.map((category) => category.id);
    expect(ids).toContain('seed-category-groceries');
    expect(ids).toContain('seed-category-supermarket');
    expect(ids).toContain('seed-category-restaurants');
    // Hidden seed rows are created regardless; unselected ones are not.
    expect(ids).toContain('seed-category-refunds');
    expect(ids).not.toContain('seed-category-home');
    expect(
      data.categories.find((category) => category.id === 'seed-category-groceries')?.name,
    ).toBe('Spesa');
  });

  /** 3.7a A3 and A6: `seed.firstAccount` is no longer the name of a blank first account. */
  it('names a blank account after its type, in the colour of its type', async () => {
    const { userId } = await createTestSession(harness.db);
    await finishWebOnboarding(
      harness.db,
      userId,
      { ...FRESH, accountName: '   ', accountType: 'cash' },
      OPTIONS,
    );
    const [account] = (await readUserData(harness.db, userId)).accounts;
    expect(account).toMatchObject({
      name: 'Contanti',
      type: 'cash',
      colorIndex: accountTypeColorIndex.cash,
    });
  });

  it('writes nothing over an account that already has settings', async () => {
    const { userId } = await createTestSession(harness.db);
    await finishWebOnboarding(harness.db, userId, FRESH, OPTIONS);
    expect(
      await finishWebOnboarding(harness.db, userId, { ...FRESH, currency: 'USD' }, OPTIONS),
    ).toEqual({ ok: false, error: 'alreadyOnboarded' });
    const data = await readUserData(harness.db, userId);
    expect(data.settings?.currency).toBe('EUR');
    expect(data.accounts).toHaveLength(1);
  });

  it('saves no time zone when the browser reported one Intl does not know', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(
      await finishWebOnboarding(
        harness.db,
        userId,
        { ...FRESH, timeZone: 'Mars/Olympus' },
        OPTIONS,
      ),
    ).toEqual({ ok: true, imported: 0 });
    expect((await readUserData(harness.db, userId)).settings?.timeZone).toBeNull();
  });
});

describe('finishWebOnboarding: import (E13)', () => {
  it('writes settings, the hidden seed and the file, and opens each account at the balance given', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(await finishWebOnboarding(harness.db, userId, IMPORT, OPTIONS)).toEqual({
      ok: true,
      imported: 3,
    });
    const data = await readUserData(harness.db, userId);
    expect(data.settings).toMatchObject({ periodKind: 'month', currency: 'EUR' });
    expect(data.transactions).toHaveLength(3);
    // 2 000 € entered − 1 457,50 € of history; «Contanti» has no entry, so its history stands.
    expect(data.accounts.find((account) => account.name === 'Conto BPM')?.openingBalance).toBe(
      54250,
    );
    expect(data.accounts.find((account) => account.name === 'Contanti')?.openingBalance).toBe(0);
    const ids = data.categories.map((category) => category.id);
    expect(ids).toContain('seed-category-refunds');
    expect(ids).toContain('seed-category-gifts');
    expect(ids).not.toContain('seed-category-groceries');
    const names = data.categories.map((category) => category.name);
    expect(names).toEqual(expect.arrayContaining(['Spesa', 'Stipendio', 'Bar']));
  });

  it('refuses a file with no row to import, and writes nothing', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(
      await finishWebOnboarding(
        harness.db,
        userId,
        { ...IMPORT, text: CSV_NOTHING, mapping: spendeeMapping(CSV_NOTHING), balances: [] },
        OPTIONS,
      ),
    ).toEqual({ ok: false, error: 'empty' });
    expect((await readUserData(harness.db, userId)).settings).toBeNull();
  });

  it('refuses a balance with more decimals than the currency has', async () => {
    const { userId } = await createTestSession(harness.db);
    expect(
      await finishWebOnboarding(
        harness.db,
        userId,
        { ...IMPORT, balances: [{ name: 'Conto BPM', buffer: '10.505' }] },
        OPTIONS,
      ),
    ).toEqual({ ok: false, error: 'invalid' });
    expect((await readUserData(harness.db, userId)).settings).toBeNull();
  });
});

describe('previewFirstRunImport (C2)', () => {
  it('previews the file before settings exist, with what each new account adds up to today', async () => {
    const { userId } = await createTestSession(harness.db);
    const result = await previewFirstRunImport(
      harness.db,
      userId,
      { currency: 'EUR', timeZone: 'Europe/Rome', text: CSV, mapping: spendeeMapping(CSV) },
      OPTIONS,
    );
    if (!result.ok) throw new Error(`preview refused: ${result.error}`);
    expect(result.preview.summary).toEqual({ imported: 3, duplicates: 0, errors: 0 });
    expect(result.preview.balances).toHaveLength(2);
    expect(result.preview.balances).toEqual(
      expect.arrayContaining([
        { name: 'Conto BPM', imported: 145750 },
        { name: 'Contanti', imported: -300 },
      ]),
    );
    expect((await readUserData(harness.db, userId)).settings).toBeNull();
  });
});
