import { describe, expect, it } from 'vitest';
import { type AccountRef, accountBalances } from '../accounts';
import { accountSchema } from '../entities';
import {
  accountDraftTotals,
  accountFormBalance,
  accountFormForType,
  accountFormFrom,
  accountFormMissing,
  accountTypeChangeAllowed,
  balanceEntryOf,
  bufferOfDebt,
  debtOfBuffer,
  emptyAccountForm,
  openingBalanceForBank,
  openingBalanceFrom,
} from './accountForm';

const account = (patch: Record<string, unknown> = {}) =>
  accountSchema.parse({
    id: 'a1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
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

describe('a negative balance', () => {
  const card = account({ id: 'acc-card', type: 'credit_card', includeInSpendable: false });

  it('keeps its sign when an account is opened for editing', () => {
    expect(accountFormFrom(card, -41235, 2).buffer).toBe('-412.35');
  });

  it('is stored below zero on a new account', () => {
    const values = { ...emptyAccountForm(), buffer: '-412.35' };
    expect(
      openingBalanceFrom(values, 2, {
        accountId: null,
        accounts: [],
        txs: [],
        today: '2026-09-17',
      }),
    ).toBe(-41235);
  });
});

describe('account form', () => {
  it('shows the current balance and stores the opening one', () => {
    const values = accountFormFrom(account(), 4200, 2);
    expect(values.buffer).toBe('42');
    const txs = [
      {
        id: 't1',
        kind: 'income' as const,
        amount: 500,
        date: '2026-02-01',
        accountId: 'a1',
        toAccountId: null,
        categoryId: null,
        description: '',
        tagIds: [],
        excludeFromTotals: false,
        recurrenceId: null,
      },
    ];
    // current 42.00 = opening + 5.00 income  ->  opening 37.00
    expect(
      openingBalanceFrom(values, 2, { accountId: 'a1', accounts: [], txs, today: '2026-03-01' }),
    ).toBe(3700);
    expect(
      openingBalanceFrom(values, 2, { accountId: null, accounts: [], txs, today: '2026-03-01' }),
    ).toBe(4200);
  });
});

describe('accountFormForType', () => {
  const look = { icon: 'card', colorIndex: 7 };
  const accounts = [
    account({ id: 'dep', type: 'savings', includeInSpendable: false }),
    account({ id: 'main', type: 'checking' }),
  ];

  it('gives a card the default days and the first spending account (D13)', () => {
    expect(
      accountFormForType(emptyAccountForm(), 'credit_card', look, accounts, null),
    ).toMatchObject({
      type: 'credit_card',
      icon: 'card',
      colorIndex: 7,
      includeInSpendable: true,
      creditCloseDay: 28,
      creditChargeDay: 15,
      creditPaymentAccountId: 'main',
    });
  });

  it('keeps savings and investments out of the spendable total (§4.1)', () => {
    const savings = accountFormForType(emptyAccountForm(), 'savings', look, accounts, null);
    expect(savings.includeInSpendable).toBe(false);
    expect(savings.creditPaymentAccountId).toBeNull();
  });

  it('empties the balance when the card changes to another type, or back', () => {
    const typed = { ...emptyAccountForm(), buffer: '500' };
    expect(accountFormForType(typed, 'credit_card', look, accounts, null).buffer).toBe('');
    expect(accountFormForType(typed, 'cash', look, accounts, null).buffer).toBe('500');
  });
});

describe('the credit card debt (D12)', () => {
  it('is typed as a positive amount and stored below zero', () => {
    expect(debtOfBuffer('-120.5')).toBe('120.5');
    expect(bufferOfDebt('120.5')).toBe('-120.5');
    expect(bufferOfDebt('')).toBe('');
    expect(bufferOfDebt('0')).toBe('0');
  });

  it('keeps the sign tile for a card in credit', () => {
    expect(balanceEntryOf({ type: 'credit_card', buffer: '-50' }, 2)).toBe('debt');
    expect(balanceEntryOf({ type: 'credit_card', buffer: '' }, 2)).toBe('debt');
    expect(balanceEntryOf({ type: 'credit_card', buffer: '20' }, 2)).toBe('signed');
    expect(balanceEntryOf({ type: 'checking', buffer: '-20' }, 2)).toBe('signed');
  });
});

describe('accountTypeChangeAllowed (D10)', () => {
  it('lets a new account take any type, and an edit keep its own only', () => {
    expect(accountTypeChangeAllowed(null, 'credit_card')).toBe(true);
    expect(accountTypeChangeAllowed('checking', 'checking')).toBe(true);
    expect(accountTypeChangeAllowed('checking', 'savings')).toBe(false);
  });
});

describe('accountFormMissing', () => {
  it('asks for a name, then for the paying account of a card while one exists', () => {
    expect(accountFormMissing({ ...emptyAccountForm(), name: ' ' }, 1)).toBe('name');
    const card = { ...emptyAccountForm(), name: 'Visa', type: 'credit_card' as const };
    expect(accountFormMissing(card, 1)).toBe('payment');
    expect(accountFormMissing(card, 0)).toBeNull();
    expect(accountFormMissing({ ...card, creditPaymentAccountId: 'main' }, 1)).toBeNull();
  });
});

describe('accountDraftTotals', () => {
  const ref = (id: string, includeInSpendable: boolean): AccountRef => ({
    id,
    type: includeInSpendable ? 'checking' : 'savings',
    openingBalance: 0,
    includeInSpendable,
    archivedAt: null,
    creditCloseDay: null,
    creditChargeDay: null,
  });
  const accounts = [ref('main', true), ref('dep', false)];
  const balances = new Map([
    ['main', 100000],
    ['dep', 50000],
  ]);
  const totals = (id: string | null, buffer: string, includeInSpendable: boolean) =>
    accountDraftTotals({
      accounts,
      balances,
      id,
      values: { buffer, includeInSpendable },
      minorDigits: 2,
    });

  it('adds a new account to the totals it counts in', () => {
    expect(totals(null, '200', true)).toEqual({
      included: true,
      spendable: { before: 100000, after: 120000 },
      netWorth: { before: 150000, after: 170000 },
    });
    expect(totals(null, '200', false).spendable).toEqual({ before: 100000, after: 100000 });
  });

  it('replaces the edited account, it does not add it twice', () => {
    expect(totals('main', '800', true).spendable).toEqual({ before: 100000, after: 80000 });
    expect(totals('main', '800', false).spendable).toEqual({ before: 100000, after: 0 });
    expect(totals('main', '800', true).netWorth).toEqual({ before: 150000, after: 130000 });
  });
});

describe('accountFormFrom of a card with no days (review 3.5, regression)', () => {
  it('shows and saves the default days, so the card gets a statement cycle', () => {
    const card = account({ type: 'credit_card', creditCloseDay: null, creditChargeDay: null });
    expect(accountFormFrom(card, 0, 2)).toMatchObject({ creditCloseDay: 28, creditChargeDay: 15 });
  });

  it('keeps the stored days, and no days on another type', () => {
    const card = account({ type: 'credit_card', creditCloseDay: 20, creditChargeDay: 5 });
    expect(accountFormFrom(card, 0, 2)).toMatchObject({ creditCloseDay: 20, creditChargeDay: 5 });
    expect(accountFormFrom(account(), 0, 2)).toMatchObject({
      creditCloseDay: null,
      creditChargeDay: null,
    });
  });
});

describe('«Saldo di oggi» of an account that holds goals (regression: the form left out the goal money)', () => {
  const ref = (
    id: string,
    openingBalance: number,
    patch: Partial<AccountRef & { parentAccountId: string | null }> = {},
  ) => ({
    id,
    type: 'savings' as const,
    openingBalance,
    includeInSpendable: false,
    archivedAt: null,
    creditCloseDay: null,
    creditChargeDay: null,
    parentAccountId: null,
    ...patch,
  });
  // «Risparmi» shows 6.000 € in the list: 3.300 € of its own and 2.700 € in two open goals.
  const accounts = [
    ref('sav', 330000),
    ref('g1', 200000, { type: 'pocket', parentAccountId: 'sav' }),
    ref('g2', 70000, { type: 'pocket', parentAccountId: 'sav' }),
    ref('closed', 0, { type: 'pocket', parentAccountId: 'sav', archivedAt: '2026-05-01' }),
    ref('main', 100000, { type: 'checking', includeInSpendable: true }),
  ];
  const balances = accountBalances(accounts, [], '2026-12-07');

  it('shows the balance of the account list, goals included', () => {
    expect(accountFormBalance(accounts, balances, 'sav')).toBe(600000);
    expect(accountFormBalance(accounts, balances, 'main')).toBe(100000);
  });

  it('stores an unchanged balance as the same opening balance', () => {
    const values = { buffer: '6000' };
    expect(
      openingBalanceFrom(values, 2, { accountId: 'sav', accounts, txs: [], today: '2026-12-07' }),
    ).toBe(330000);
  });

  it('keeps the goal money when the user types a new bank balance', () => {
    expect(
      openingBalanceForBank({
        accountId: 'sav',
        accounts,
        currentBalance: 650000,
        txs: [],
        today: '2026-12-07',
      }),
    ).toBe(380000);
  });

  it('counts the typed bank balance once in the live totals', () => {
    const totals = accountDraftTotals({
      accounts,
      balances,
      id: 'sav',
      values: { buffer: '6500', includeInSpendable: false },
      minorDigits: 2,
    });
    expect(totals.netWorth).toEqual({ before: 700000, after: 750000 });
  });
});
