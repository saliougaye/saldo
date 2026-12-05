import { accountBalances, minorToAmountBuffer } from '@saldo/core';
import { describe, expect, it } from 'vitest';
import { ACCOUNT, ACCOUNT_2, account, dataWith, tx } from '../test/fixtures';
import { formView } from './formView';

const TODAY = '2026-09-20';

const POCKET = account({
  id: 'p1',
  name: 'Vacanze',
  type: 'pocket',
  includeInSpendable: false,
  parentAccountId: ACCOUNT.id,
  goalTarget: 100000,
  goalStartDate: '2026-01-01',
  sortOrder: 2,
});

const ARCHIVED = account({
  id: 'a3',
  name: 'Vecchio',
  archivedAt: '2026-05-01T00:00:00.000Z',
  sortOrder: 3,
});

describe('formView', () => {
  it('lists the accounts in the chips’ order, pockets flagged, balances without the edited row', () => {
    const edited = tx({ id: 't1', amount: 500, date: '2026-09-10' });
    const other = tx({ id: 't2', amount: 200, date: '2026-09-11' });
    const data = dataWith([edited, other], { accounts: [ACCOUNT, ACCOUNT_2, POCKET, ARCHIVED] });
    const view = formView({ data, today: TODAY, currency: 'EUR', mode: 'edit', id: 't1' });
    const balances = accountBalances(data.accounts, [other], TODAY);
    expect(view?.accounts.map((a) => [a.id, a.pocket, a.archived, a.balance])).toEqual([
      [ACCOUNT.id, false, false, balances.get(ACCOUNT.id)],
      [POCKET.id, true, false, balances.get(POCKET.id)],
      [ACCOUNT_2.id, false, false, balances.get(ACCOUNT_2.id)],
    ]);
    expect(view?.accounts[0]?.balance).toBe(-200);
  });

  it('carries the balance with the edited row too, the `now` of the transfer preview', () => {
    const edited = tx({ id: 't1', amount: 500, date: '2026-09-10' });
    const other = tx({ id: 't2', amount: 200, date: '2026-09-11' });
    const data = dataWith([edited, other], { accounts: [ACCOUNT] });
    const view = formView({ data, today: TODAY, currency: 'EUR', mode: 'edit', id: 't1' });
    expect(view?.accounts[0]?.balanceNow).toBe(-700);
    expect(view?.accounts[0]?.balance).toBe(-200);
    const fresh = formView({ data, today: TODAY, currency: 'EUR', mode: 'new', id: null });
    expect(fresh?.accounts[0]?.balanceNow).toBe(-700);
    expect(fresh?.accounts[0]?.balance).toBe(-700);
  });
});

describe('formView prefill', () => {
  const CARD = account({ id: 'c1', name: 'Carta', type: 'credit_card', sortOrder: 4 });
  const data = dataWith([], { accounts: [ACCOUNT, ACCOUNT_2, CARD] });
  const fresh = (prefill: Parameters<typeof formView>[0]['prefill']) =>
    formView({ data, today: TODAY, currency: 'EUR', mode: 'new', id: null, prefill })?.initial;

  it('opens an expense on the account of «Nuova transazione» (redesign 3.4)', () => {
    expect(fresh({ from: ACCOUNT.id, kind: 'expense' })).toMatchObject({
      kind: 'expense',
      accountId: ACCOUNT.id,
      toAccountId: null,
    });
  });

  it('opens a transfer from the account of «Trasferisci», with no destination', () => {
    expect(fresh({ from: ACCOUNT.id, kind: 'transfer' })).toMatchObject({
      kind: 'transfer',
      accountId: ACCOUNT.id,
      toAccountId: null,
    });
  });

  it('fills the amount and the date of «Salda carta»', () => {
    expect(
      fresh({
        from: ACCOUNT.id,
        to: CARD.id,
        kind: 'transfer',
        amount: '30000',
        date: '2026-10-05',
      }),
    ).toMatchObject({
      kind: 'transfer',
      accountId: ACCOUNT.id,
      toAccountId: CARD.id,
      buffer: minorToAmountBuffer(30000, 2),
      date: '2026-10-05',
    });
  });

  it('ignores an amount and a date that are not valid, and stays a transfer without a kind', () => {
    expect(fresh({ from: ACCOUNT.id, amount: '-5', date: 'tomorrow' })).toMatchObject({
      kind: 'transfer',
      buffer: '',
      date: TODAY,
    });
  });

  // Review 3.4, fix 2: each value of a link is checked on its own; a bad one is ignored.
  it('ignores a date with a time, and a kind it does not know', () => {
    expect(
      fresh({ from: ACCOUNT.id, kind: 'refund', date: '2026-10-05T10:00', amount: '1200' }),
    ).toMatchObject({ kind: 'transfer', date: TODAY, buffer: minorToAmountBuffer(1200, 2) });
  });

  it('reads the amount as plain digits of minor units only (core `parseMinorUnits`)', () => {
    for (const amount of ['1e5', '0x1F', '+5', ' 5', '1.5', '0', '999999999999999']) {
      expect(fresh({ from: ACCOUNT.id, amount })).toMatchObject({ buffer: '' });
    }
    const goal = account({
      id: 'g1',
      name: 'Bici',
      type: 'pocket',
      parentAccountId: ACCOUNT.id,
      goalTarget: 30000,
      goalStartDate: TODAY,
      includeInSpendable: false,
    });
    const withGoal = dataWith([], { accounts: [ACCOUNT, goal] });
    const close = (amount: string) =>
      formView({
        data: withGoal,
        today: TODAY,
        currency: 'EUR',
        mode: 'new',
        id: null,
        prefill: { closeGoal: goal.id, amount },
      })?.initial.buffer;
    expect(close('12000')).toBe(minorToAmountBuffer(12000, 2));
    expect(close('1e5')).toBe('');
  });
});
