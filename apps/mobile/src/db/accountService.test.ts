import { accountFormFrom, emptyAccountForm } from '@saldo/core';
import { saveAccount } from './accountService';
import { createGoal } from './goalService';
import { createRepositories } from './repositories';
import { createTestDatabase } from './testing';

const NOW = '2026-11-19T10:00:00.000Z';
const TODAY = '2026-11-19';

function setup() {
  const db = createTestDatabase();
  const repos = createRepositories(db, () => NOW);
  return { db, repos };
}

const cash = { ...emptyAccountForm(), name: 'Contanti', type: 'cash' as const, buffer: '50' };
const base = { initialBuffer: null, minorDigits: 2 as const, today: TODAY };

describe('saveAccount (redesign 3.5)', () => {
  it('creates an account with its typed balance as the opening balance', () => {
    const { db, repos } = setup();
    const account = saveAccount(db, repos, { ...base, id: null, values: cash });
    expect(account).toMatchObject({ name: 'Contanti', type: 'cash', openingBalance: 5000 });
  });

  it('refuses a new type on an edit (D10)', () => {
    const { db, repos } = setup();
    const account = saveAccount(db, repos, { ...base, id: null, values: cash });
    expect(() =>
      saveAccount(db, repos, {
        ...base,
        id: account.id,
        values: { ...cash, type: 'savings' },
        initialBuffer: '50',
      }),
    ).toThrow();
    expect(repos.accounts.byId(account.id)?.type).toBe('cash');
  });

  it('keeps the opening balance when the balance field did not change (§6.22)', () => {
    const { db, repos } = setup();
    const account = saveAccount(db, repos, { ...base, id: null, values: cash });
    // A row that arrived after the sheet opened: recomputing from the old balance would shift the opening balance.
    repos.transactions.create({
      kind: 'income',
      amount: 1000,
      date: TODAY,
      accountId: account.id,
      toAccountId: null,
      // The schema needs a category on an income; the table has no foreign key, so an id is enough.
      categoryId: 'salary',
      description: '',
      note: null,
      tagIds: [],
      excludeFromTotals: false,
      recurrenceId: null,
    });
    const edited = saveAccount(db, repos, {
      ...base,
      id: account.id,
      values: { ...cash, name: 'Portafoglio' },
      initialBuffer: '50',
    });
    expect(edited).toMatchObject({ name: 'Portafoglio', openingBalance: 5000 });
  });

  it('refuses a paying account that cannot pay a card', () => {
    const { db, repos } = setup();
    const card = { ...emptyAccountForm(), name: 'Visa', type: 'credit_card' as const };
    const other = saveAccount(db, repos, {
      ...base,
      id: null,
      values: { ...card, name: 'Amex', creditPaymentAccountId: null },
    });
    expect(() =>
      saveAccount(db, repos, {
        ...base,
        id: null,
        values: { ...card, creditPaymentAccountId: other.id },
      }),
    ).toThrow(/paying account/);
  });

  it('gives the default days to a card stored without them, on an edit of its name (review 3.5, regression)', () => {
    const { db, repos } = setup();
    // A card of the old form, the MCP tool or an import: no close day, no charge day.
    const card = repos.accounts.create({
      name: 'Amex',
      type: 'credit_card',
      institution: null,
      openingBalance: -12000,
      includeInSpendable: true,
      colorIndex: 7,
      icon: 'card',
      creditCloseDay: null,
      creditChargeDay: null,
      creditPaymentAccountId: null,
      archivedAt: null,
      sortOrder: 0,
    });
    // The sheet opens on `accountFormFrom`, and the user only renames the card.
    const initial = accountFormFrom(card, -12000, 2);
    const edited = saveAccount(db, repos, {
      ...base,
      id: card.id,
      values: { ...initial, name: 'Amex Gold' },
      initialBuffer: initial.buffer,
    });
    expect(edited).toMatchObject({ name: 'Amex Gold', creditCloseDay: 28, creditChargeDay: 15 });
    expect(repos.accounts.byId(card.id)).toMatchObject({ creditCloseDay: 28, creditChargeDay: 15 });
  });

  it('reads «Saldo di oggi» as the bank balance, goal money included (regression: the phone form left it out)', () => {
    const { db, repos } = setup();
    const savings = {
      ...emptyAccountForm(),
      name: 'Risparmi',
      type: 'savings' as const,
      buffer: '1000',
    };
    const account = saveAccount(db, repos, { ...base, id: null, values: savings });
    // 200.00 of the 1000.00 go to a goal: the list shows 1000.00, and so does the form.
    createGoal(db, repos, {
      name: 'Viaggio',
      icon: 'plane',
      colorIndex: 3,
      parentAccountId: account.id,
      goalTarget: 50000,
      goalDeadline: null,
      alreadySaved: 20000,
      today: TODAY,
      sortOrder: 1,
    });
    const edited = saveAccount(db, repos, {
      ...base,
      id: account.id,
      values: { ...savings, buffer: '1100' },
      initialBuffer: '1000',
    });
    // The bank balance becomes 1100.00: the goal keeps its 200.00, the account's own part is 900.00.
    expect(edited.openingBalance).toBe(110000);
  });
});
