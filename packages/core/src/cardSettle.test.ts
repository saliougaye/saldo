import { describe, expect, it } from 'vitest';
import { tx } from './__tests__/fixtures';
import {
  type CardSettleAccount,
  cardSettlePromptKey,
  cardSettlePrompts,
  needsCardSettleChoice,
} from './cardSettle';

/** The Visa of the spec's figures: it closes on the 28th and the bank charges it on the 15th. */
const VISA: CardSettleAccount = {
  id: 'card-visa',
  type: 'credit_card',
  openingBalance: 0,
  includeInSpendable: false,
  archivedAt: null,
  creditCloseDay: 28,
  creditChargeDay: 15,
  creditPaymentAccountId: 'acc-checking',
  sortOrder: 1,
};
const CHECKING: CardSettleAccount = {
  id: 'acc-checking',
  type: 'checking',
  openingBalance: 120840,
  includeInSpendable: true,
  archivedAt: null,
  creditCloseDay: null,
  creditChargeDay: null,
  creditPaymentAccountId: null,
  sortOrder: 0,
};
const ACCOUNTS = [CHECKING, VISA];

/** The statement that closed on 28 November: 412,30 €. */
const CLOSE = '2026-11-28';
const CHARGE = '2026-12-15';
const KEY = cardSettlePromptKey(VISA.id, CLOSE);
const spend = (date: string, amount: number, accountId = VISA.id) =>
  tx({ date, amount, accountId });
const pay = (date: string, amount: number, toAccountId = VISA.id) =>
  tx({
    date,
    amount,
    kind: 'transfer',
    accountId: CHECKING.id,
    toAccountId,
    categoryId: null,
  });
/** 412,30 € in the closed statement, then 118,40 € after the close: 530,70 € on the whole card. */
const ROWS = [spend('2026-11-10', 41230), spend('2026-12-01', 11840)];

const days = (today: string, rows = ROWS, accounts = ACCOUNTS, asked = {}) =>
  cardSettlePrompts(accounts, rows, today, asked).map((prompt) => prompt.day);

describe('cardSettlePrompts', () => {
  it('asks on the charge day and on the two days after it, never before or after', () => {
    expect(days('2026-12-14')).toEqual([]);
    expect(days(CHARGE)).toEqual([0]);
    expect(days('2026-12-16')).toEqual([1]);
    expect(days('2026-12-17')).toEqual([2]);
    expect(days('2026-12-18')).toEqual([]);
  });

  it('carries the statement, the whole card and the paying account at the end of today', () => {
    expect(cardSettlePrompts(ACCOUNTS, ROWS, CHARGE, {})).toEqual([
      {
        accountId: VISA.id,
        key: 'card-visa:2026-11-28',
        closeDate: CLOSE,
        chargeDate: CHARGE,
        day: 0,
        amount: 41230,
        balanceAmount: 53070,
        payment: { accountId: CHECKING.id, balance: 120840 },
      },
    ]);
  });

  it('works when the close and the charge fall in different months (28 November, 15 December)', () => {
    const [prompt] = cardSettlePrompts(ACCOUNTS, ROWS, '2026-12-16', {});
    expect(prompt).toMatchObject({ closeDate: CLOSE, chargeDate: CHARGE, day: 1 });
  });

  it('asks at most once a day: shown today means not again today, shown yesterday means again', () => {
    expect(days('2026-12-16', ROWS, ACCOUNTS, { [KEY]: '2026-12-16' })).toEqual([]);
    expect(days('2026-12-16', ROWS, ACCOUNTS, { [KEY]: CHARGE })).toEqual([1]);
    // An answer for another statement does not count.
    expect(days(CHARGE, ROWS, ACCOUNTS, { 'card-visa:2026-10-28': CHARGE })).toEqual([0]);
  });

  it('stops once the statement is paid in full', () => {
    expect(days('2026-12-16', [...ROWS, pay(CHARGE, 41230)])).toEqual([]);
  });

  it('asks for the rest of a statement paid in part', () => {
    const [prompt] = cardSettlePrompts(ACCOUNTS, [...ROWS, pay(CHARGE, 20000)], '2026-12-16', {});
    expect(prompt?.amount).toBe(21230);
  });

  it('counts the payment account balance at the end of the window, scheduled rows included', () => {
    // Two days in the window, one after it: only the first two count.
    const rows = [
      ...ROWS,
      spend('2026-12-15', 5000, CHECKING.id),
      spend('2026-12-17', 1000, CHECKING.id),
      spend('2026-12-20', 7000, CHECKING.id),
    ];
    expect(cardSettlePrompts(ACCOUNTS, rows, '2026-12-16', {})[0]?.payment).toEqual({
      accountId: CHECKING.id,
      balance: 114840,
    });
  });

  it('subtracts a part-payment scheduled for day 2: 796,10 € left, not 996,10 €', () => {
    const [prompt] = cardSettlePrompts(ACCOUNTS, [...ROWS, pay('2026-12-17', 20000)], CHARGE, {});
    if (prompt === undefined || prompt.payment === null)
      throw new Error('expected a prompt with a payment');
    expect(prompt.amount).toBe(21230);
    // 1.208,40 € − 200 € scheduled for day 2 − 212,30 € still due.
    expect(prompt.payment.balance - prompt.amount).toBe(79610);
  });

  it('stops when a payment scheduled after today, inside the window, settles the statement', () => {
    expect(days(CHARGE, [...ROWS, pay('2026-12-17', 41230)])).toEqual([]);
  });

  it('skips a card with no close day, no charge day, or an archived card', () => {
    const withCard = (patch: Partial<CardSettleAccount>) => [CHECKING, { ...VISA, ...patch }];
    expect(days(CHARGE, ROWS, withCard({ creditCloseDay: null }))).toEqual([]);
    expect(days(CHARGE, ROWS, withCard({ creditChargeDay: null }))).toEqual([]);
    expect(days(CHARGE, ROWS, withCard({ archivedAt: '2026-12-01T10:00:00.000Z' }))).toEqual([]);
  });

  it('skips an account that is not a credit card, even with card days', () => {
    const debit = { ...VISA, type: 'debit_card' as const };
    expect(days(CHARGE, ROWS, [CHECKING, debit])).toEqual([]);
  });

  it('has no payment account when the paying account is archived or missing', () => {
    const archived = [{ ...CHECKING, archivedAt: '2026-12-01T10:00:00.000Z' }, VISA];
    expect(cardSettlePrompts(archived, ROWS, CHARGE, {})[0]?.payment).toBeNull();
    const missing = [CHECKING, { ...VISA, creditPaymentAccountId: 'acc-gone' }];
    expect(cardSettlePrompts(missing, ROWS, CHARGE, {})[0]?.payment).toBeNull();
    const none = [CHECKING, { ...VISA, creditPaymentAccountId: null }];
    expect(cardSettlePrompts(none, ROWS, CHARGE, {})[0]?.payment).toBeNull();
  });

  it('known limit: no prompt when the close day is the charge day (the next statement takes over)', () => {
    const sameDay = [CHECKING, { ...VISA, creditCloseDay: 15, creditChargeDay: 15 }];
    const rows = [spend('2026-11-10', 41230)];
    for (const today of ['2026-12-14', CHARGE, '2026-12-16', '2026-12-17']) {
      expect(days(today, rows, sameDay)).toEqual([]);
    }
  });

  it('known limit: a close day two days after the charge day cuts the window to days 0 and 1', () => {
    const closeLater = [CHECKING, { ...VISA, creditCloseDay: 17, creditChargeDay: 15 }];
    const rows = [spend('2026-11-10', 41230)];
    expect(days(CHARGE, rows, closeLater)).toEqual([0]);
    expect(days('2026-12-16', rows, closeLater)).toEqual([1]);
    expect(days('2026-12-17', rows, closeLater)).toEqual([]);
  });

  it('lists two cards of the same day in the order of the accounts list', () => {
    const amex: CardSettleAccount = { ...VISA, id: 'card-amex', sortOrder: 0 };
    const rows = [...ROWS, spend('2026-11-12', 8990, amex.id)];
    const ids = cardSettlePrompts([CHECKING, VISA, amex], rows, CHARGE, {}).map(
      (prompt) => prompt.accountId,
    );
    expect(ids).toEqual(['card-amex', 'card-visa']);
  });
});

describe('needsCardSettleChoice', () => {
  it('asks while the choice is missing and a live card has a charge day', () => {
    expect(needsCardSettleChoice({ cardSettlePrompt: null }, ACCOUNTS)).toBe(true);
    expect(needsCardSettleChoice({}, ACCOUNTS)).toBe(true);
  });

  it('never asks again once the user answered', () => {
    expect(needsCardSettleChoice({ cardSettlePrompt: true }, ACCOUNTS)).toBe(false);
    expect(needsCardSettleChoice({ cardSettlePrompt: false }, ACCOUNTS)).toBe(false);
  });

  it('waits for a live credit card with a charge day', () => {
    expect(needsCardSettleChoice({}, [CHECKING])).toBe(false);
    expect(needsCardSettleChoice({}, [CHECKING, { ...VISA, creditChargeDay: null }])).toBe(false);
    const archived = { ...VISA, archivedAt: '2026-12-01T10:00:00.000Z' };
    expect(needsCardSettleChoice({}, [CHECKING, archived])).toBe(false);
  });
});
