import { CYCLE_START_DAY_MAX, mappingFor, parseCsv } from '@saldo/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestSession } from '../../test/session';
import { readUserData } from '../../userData/read';
import { firstRunInputSchema } from '../../write/onboarding';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const NOW = new Date('2026-09-29T10:00:00.000Z');

async function callerFor(bearer: string | null) {
  const headers = new Headers({ 'accept-language': 'it-IT' });
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db, now: NOW }));
}

const FRESH = {
  path: 'fresh' as const,
  periodKind: 'month' as const,
  cycleStartDay: 27,
  currency: 'EUR' as const,
  accountName: '',
  accountType: 'checking' as const,
  balanceBuffer: '100',
  selectedCategoryKeys: ['groceries'],
  timeZone: 'Europe/Rome',
};

const CSV = [
  'Date,Wallet,Type,Category name,Amount,Currency,Note,Labels,Author',
  '2026-09-20T12:00:00+02:00,Conto BPM,Expense,Spesa,-42.50,EUR,Esselunga,,Ada',
].join('\n');

function preview() {
  const [headers = []] = parseCsv(CSV).rows;
  return {
    currency: 'EUR' as const,
    timeZone: 'Europe/Rome',
    text: CSV,
    mapping: mappingFor(headers, 'spendee'),
  };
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

describe('onboarding (redesign 3.7c)', () => {
  it('refuses a caller without a session', async () => {
    const anonymous = await callerFor(null);
    await expect(anonymous.onboarding.finish(FRESH)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    await expect(anonymous.onboarding.importPreview(preview())).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  /** E9: the grid offers 1–28. The old schema took 31. */
  it('takes a cycle day up to CYCLE_START_DAY_MAX and refuses the day after', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const caller = await callerFor(ada.bearer);
    await expect(
      caller.onboarding.finish({
        ...FRESH,
        periodKind: 'cycle',
        cycleStartDay: CYCLE_START_DAY_MAX + 1,
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect((await readUserData(harness.db, ada.userId)).settings).toBeNull();
    await expect(
      caller.onboarding.finish({
        ...FRESH,
        periodKind: 'cycle',
        cycleStartDay: CYCLE_START_DAY_MAX,
      }),
    ).resolves.toEqual({ ok: true, imported: 0 });
  });

  /** E10: a credit card needs its days and a payment account, so it comes later, from «Nuovo conto». */
  it('takes only the four first-run account types', () => {
    expect(firstRunInputSchema.safeParse({ ...FRESH, accountType: 'savings' }).success).toBe(true);
    expect(firstRunInputSchema.safeParse({ ...FRESH, accountType: 'credit_card' }).success).toBe(
      false,
    );
    expect(firstRunInputSchema.safeParse({ ...FRESH, accountType: 'pocket' }).success).toBe(false);
  });

  it('writes only the session user’s first run, and refuses a second one', async () => {
    const ada = await createTestSession(harness.db, 'Ada');
    const bob = await createTestSession(harness.db, 'Bob');
    const asAda = await callerFor(ada.bearer);
    await expect(asAda.onboarding.finish(FRESH)).resolves.toEqual({ ok: true, imported: 0 });
    // Bob's first run is still open: the write is Ada's only.
    expect((await readUserData(harness.db, bob.userId)).settings).toBeNull();
    const asBob = await callerFor(bob.bearer);
    const bobPreview = await asBob.onboarding.importPreview(preview());
    expect(bobPreview.preview.balances).toEqual([{ name: 'Conto BPM', imported: -4250 }]);

    // A phone or another tab finished first: the reason travels to the client, and nothing changes.
    await expect(asAda.onboarding.finish({ ...FRESH, currency: 'USD' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: 'alreadyOnboarded',
    });
    await expect(asAda.onboarding.importPreview(preview())).rejects.toMatchObject({
      message: 'alreadyOnboarded',
    });
    expect((await readUserData(harness.db, ada.userId)).settings?.currency).toBe('EUR');
  });
});
