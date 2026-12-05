import { describe, expect, it } from 'vitest';
import type { Account, Category } from '../entities';
import type { ImportMapping } from './importMapping';
import { type ImportContext, planImport } from './importPlan';
import {
  checkImportLimits,
  IMPORT_LIMITS,
  importFileValues,
  importMatchCandidates,
} from './importValues';

const META = {
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '000000000000001-0000-dev',
  deletedAt: null,
};

function account(id: string, name: string, patch: Partial<Account> = {}): Account {
  return {
    ...META,
    id,
    name,
    type: 'checking',
    institution: null,
    openingBalance: 0,
    includeInSpendable: true,
    colorIndex: 0,
    icon: 'landmark',
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
    archivedAt: null,
    sortOrder: 0,
    ...patch,
  };
}

function category(
  id: string,
  name: string,
  direction: 'expense' | 'income',
  patch: Partial<Category> = {},
): Category {
  return {
    ...META,
    id,
    name,
    direction,
    parentId: null,
    colorIndex: 1,
    icon: 'tag',
    archivedAt: null,
    sortOrder: 0,
    ...patch,
  };
}

const MAPPING: ImportMapping = {
  columns: {
    date: 0,
    amount: 1,
    type: null,
    account: 2,
    category: 3,
    description: 4,
    note: null,
    tags: null,
    currency: null,
    excluded: null,
  },
  dateFormat: 'iso',
  decimalSeparator: '.',
  signConvention: 'negative-is-expense',
  typeValues: { expense: [], income: [] },
  tagSeparator: ',',
  defaultAccountName: null,
  defaultCategoryName: null,
};
const ROWS = [
  ['2026-09-01', '-12.50', 'Conto BPM', 'Spesa', 'Esselunga'],
  ['2026-09-02', '-8.00', 'conto bpm', 'Bar', 'Caffè'],
  ['2026-09-03', '-30.00', 'Contanti', 'Spesa', 'Mercato'],
  ['2026-09-04', '1500.00', 'Conto BPM', 'Stipendio', 'Settembre'],
];
const CHECKING = account('acc-main', 'Conto corrente');
const CASH = account('acc-cash', 'Contanti');
const OLD = account('acc-old', 'Vecchio', { archivedAt: '2026-01-01T10:00:00.000Z' });
const GROCERIES = category('cat-groceries', 'Spesa', 'expense');
const FOOD = category('cat-food', 'Cibo', 'expense');
const SALARY = category('cat-salary', 'Stipendio', 'income');
const context = (patch: Partial<ImportContext> = {}): ImportContext => ({
  currency: 'EUR',
  accounts: [CHECKING, CASH, OLD],
  categories: [GROCERIES, FOOD, SALARY],
  tags: [],
  existingFingerprints: new Set(),
  ...patch,
});

describe('importFileValues (redesign 3.6)', () => {
  it('lists each value of the file once, the most used first, with its automatic match', () => {
    expect(importFileValues(ROWS, MAPPING, context())).toEqual({
      accounts: [
        { key: 'conto bpm', name: 'Conto BPM', rows: 3, match: null },
        { key: 'contanti', name: 'Contanti', rows: 1, match: 'acc-cash' },
      ],
      categories: {
        expense: [
          { key: 'spesa', name: 'Spesa', rows: 2, match: 'cat-groceries' },
          { key: 'bar', name: 'Bar', rows: 1, match: null },
        ],
        income: [{ key: 'stipendio', name: 'Stipendio', rows: 1, match: 'cat-salary' }],
      },
    });
  });
});

describe('planImport with the choices of «Valori nel file»', () => {
  const matches = {
    accounts: new Map([['conto bpm', { kind: 'existing' as const, id: 'acc-main' }]]),
    categories: {
      expense: new Map([
        ['bar', { kind: 'existing' as const, id: 'cat-food' }],
        ['spesa', { kind: 'new' as const }],
      ]),
      income: new Map(),
    },
  };

  it('points a value at the chosen row, and makes a new row when the user asks for one', () => {
    const plan = planImport(ROWS, MAPPING, context({ matches }));
    expect(
      plan.transactions.map((row) => [
        row.accountId,
        row.accountName,
        row.categoryId,
        row.categoryName,
      ]),
    ).toEqual([
      ['acc-main', 'Conto corrente', null, 'Spesa'],
      ['acc-main', 'Conto corrente', 'cat-food', 'Cibo'],
      ['acc-cash', 'Contanti', null, 'Spesa'],
      ['acc-main', 'Conto corrente', 'cat-salary', 'Stipendio'],
    ]);
    expect(plan.newAccounts).toEqual([]);
    expect(plan.newCategories).toEqual([{ name: 'Spesa', direction: 'expense' }]);
  });

  it('finds the rows already in the chosen account, so a second run adds nothing', () => {
    const first = planImport(ROWS, MAPPING, context({ matches }));
    const second = planImport(
      ROWS,
      MAPPING,
      context({
        matches,
        existingFingerprints: new Set(first.transactions.map((row) => row.fingerprint)),
      }),
    );
    expect(second.transactions).toEqual([]);
    expect(second.duplicates).toBe(4);
  });

  it('ignores a choice of an archived account or of a category of the other direction', () => {
    const plan = planImport(
      ROWS,
      MAPPING,
      context({
        matches: {
          accounts: new Map([['conto bpm', { kind: 'existing' as const, id: 'acc-old' }]]),
          categories: {
            expense: new Map([['bar', { kind: 'existing' as const, id: 'cat-salary' }]]),
            income: new Map(),
          },
        },
      }),
    );
    expect(plan.transactions[0]).toMatchObject({ accountId: null, accountName: 'Conto BPM' });
    expect(plan.transactions[1]).toMatchObject({ categoryId: null, categoryName: 'Bar' });
  });
});

describe('importMatchCandidates', () => {
  it('offers live accounts that are not goals, and live categories of each direction', () => {
    const goal = account('acc-goal', 'Viaggio', { type: 'pocket' });
    const candidates = importMatchCandidates(context({ accounts: [CHECKING, OLD, goal] }));
    expect(candidates.accounts).toEqual([{ id: 'acc-main', name: 'Conto corrente' }]);
    expect(candidates.categories.income).toEqual([
      { id: 'cat-salary', name: 'Stipendio', parentId: null },
    ]);
  });
});

describe('checkImportLimits (§18)', () => {
  const parsed = (rows: string[][]) => ({ delimiter: ',' as const, rows });

  it('names the first limit the file breaks', () => {
    expect(checkImportLimits(parsed([['a']]), IMPORT_LIMITS.bytes + 1)).toBe('bytes');
    const many = Array.from({ length: IMPORT_LIMITS.rows + 2 }, () => ['x']);
    expect(checkImportLimits(parsed(many), 10)).toBe('rows');
    expect(
      checkImportLimits(parsed([Array.from({ length: IMPORT_LIMITS.columns + 1 }, () => '')]), 10),
    ).toBe('columns');
    expect(checkImportLimits(parsed([['x'.repeat(IMPORT_LIMITS.cellLength + 1)]]), 10)).toBe(
      'cell',
    );
    expect(
      checkImportLimits(
        parsed([['Date'], ...Array.from({ length: IMPORT_LIMITS.rows }, () => ['x'])]),
        10,
      ),
    ).toBeNull();
  });
});
