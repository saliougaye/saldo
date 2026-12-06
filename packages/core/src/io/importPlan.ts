import { isLocalDate, type LocalDate } from '../dates';
import type { Account, Category, Tag } from '../entities';
import { normalizeText } from '../filters';
import { type CurrencyCode, getCurrency, type MinorUnits, parseDecimalAmount } from '../money';
import { transactionFingerprint } from './fingerprint';
import type { DateFormat, ImportMapping } from './importMapping';

/** Colour and icon new categories get (§11.3). */
export const IMPORTED_CATEGORY_COLOR = 9;
export const IMPORTED_CATEGORY_ICON = 'tag';

export type ImportedKind = 'expense' | 'income';

export interface PlannedTransaction {
  /** 1-based, header excluded: what the error list and the preview count. */
  rowNumber: number;
  date: LocalDate;
  kind: ImportedKind;
  /** Always positive; the kind carries the sign. */
  amount: MinorUnits;
  accountName: string;
  /** The existing account the row lands in; null when the import creates `accountName`. */
  accountId: string | null;
  categoryName: string;
  /** The existing category of the row; null when the import creates `categoryName`. */
  categoryId: string | null;
  description: string;
  note: string | null;
  tagNames: string[];
  /** `excludeFromTotals` (§4): our own export writes it (§11.2), so a round trip keeps it. */
  excluded: boolean;
  fingerprint: string;
}

export type ImportErrorReason =
  | 'date'
  | 'amount'
  | 'type'
  | 'currency'
  | 'account'
  | 'category'
  | 'columns';

export interface ImportRowError {
  rowNumber: number;
  reason: ImportErrorReason;
  /** The offending cell, so the preview can show what it choked on. */
  value: string;
}

export interface ImportPlan {
  transactions: PlannedTransaction[];
  duplicates: number;
  errors: ImportRowError[];
  newAccounts: string[];
  newCategories: { name: string; direction: ImportedKind }[];
  newTags: string[];
}

/** What the user chose for one value of the file (redesign 3.6, «Valori nel file»). */
export type ImportMatchTarget = { kind: 'existing'; id: string } | { kind: 'new' };

/**
 * The choices of «Valori nel file», by `normalizeText` of the file value (the `key` of `importFileValues`). A value
 * without a choice keeps the automatic match: the existing row with the same name, else a new one.
 */
export interface ImportValueMatches {
  accounts: ReadonlyMap<string, ImportMatchTarget>;
  categories: Record<ImportedKind, ReadonlyMap<string, ImportMatchTarget>>;
}

export interface ImportContext {
  currency: CurrencyCode;
  accounts: readonly Account[];
  categories: readonly Category[];
  tags: readonly Tag[];
  /** Fingerprints already in the database, so a second run of the same file adds nothing. */
  existingFingerprints: ReadonlySet<string>;
  /** The choices of «Valori nel file» (redesign 3.6). Absent: every value keeps the automatic match. */
  matches?: ImportValueMatches;
}

function cell(row: readonly string[], index: number | null): string | null {
  if (index === null) return null;
  const value = row[index];
  return value === undefined ? null : value.trim();
}

function pad(value: string): string {
  return value.padStart(2, '0');
}

/**
 * An ISO timestamp carries its own offset, so its first ten characters are already the local date
 * in that offset (§11.3). Converting to the device's zone would move an evening transaction to the
 * next day, which is not what the person who wrote it meant.
 */
function readDate(raw: string, format: DateFormat): LocalDate | null {
  if (format === 'iso') {
    const candidate = raw.slice(0, 10);
    return isLocalDate(candidate) ? candidate : null;
  }
  const parts = raw.split(format === 'dmy-dots' ? '.' : '/');
  if (parts.length !== 3) return null;
  const [first = '', second = '', third = ''] = parts;
  const year = third.length === 2 ? `20${third}` : third;
  const candidate =
    format === 'mdy'
      ? `${year}-${pad(first)}-${pad(second)}`
      : `${year}-${pad(second)}-${pad(first)}`;
  return isLocalDate(candidate) ? candidate : null;
}

function readKind(
  typeCell: string | null,
  amount: MinorUnits,
  mapping: ImportMapping,
): ImportedKind | null {
  if (mapping.signConvention === 'negative-is-expense' || typeCell === null || typeCell === '') {
    return amount < 0 ? 'expense' : 'income';
  }
  const value = normalizeText(typeCell);
  if (mapping.typeValues.expense.some((name) => normalizeText(name) === value)) return 'expense';
  if (mapping.typeValues.income.some((name) => normalizeText(name) === value)) return 'income';
  // Spendee's `Transfer` lands here: the sample had none, so it is reported rather than guessed.
  return null;
}

/**
 * Our export writes `true`/`false` (§11.2); the rest is for a column mapped by hand. Anything
 * unrecognised — an empty cell included — counts in the totals, since that is what a new transaction does.
 */
const EXCLUDED_VALUES = new Set(['true', '1', 'yes', 'si']);

function readExcluded(raw: string | null): boolean {
  return raw !== null && EXCLUDED_VALUES.has(normalizeText(raw));
}

interface Resolved {
  name: string;
  id: string | null;
}

/**
 * Matches an existing name case- and accent-insensitively, and remembers what it has invented. A choice of «Valori
 * nel file» wins over the name: `existing` points the value at that row, `new` makes a row under the file's name.
 * A choice that points at a row outside `targets` (archived, a pocket, the other direction) is ignored.
 */
class NameRegistry {
  private readonly known = new Map<string, Resolved>();
  /** The values that the user forced to «Crea nuovo»: their rows are new, not copies of stored rows (R4). */
  private readonly forcedNew = new Set<string>();
  readonly created: string[] = [];

  constructor(
    existing: readonly { id: string; name: string }[],
    targets: readonly { id: string; name: string }[] = existing,
    matches: ReadonlyMap<string, ImportMatchTarget> = new Map(),
  ) {
    for (const row of existing)
      this.known.set(normalizeText(row.name), { name: row.name, id: row.id });
    for (const [key, target] of matches) {
      if (target.kind === 'new') {
        this.forcedNew.add(key);
        this.known.delete(key);
        continue;
      }
      const row = targets.find((candidate) => candidate.id === target.id);
      if (row !== undefined) this.known.set(key, { name: row.name, id: row.id });
    }
  }

  /** The name a value resolves to, without registering anything. */
  peek(name: string): string {
    return this.known.get(normalizeText(name))?.name ?? name;
  }

  /** True for a value that the user forced to «Crea nuovo». */
  isForcedNew(name: string): boolean {
    return this.forcedNew.has(normalizeText(name));
  }

  resolve(name: string): Resolved {
    const key = normalizeText(name);
    const found = this.known.get(key);
    if (found !== undefined) return found;
    const created = { name, id: null };
    this.known.set(key, created);
    this.created.push(name);
    return created;
  }
}

/**
 * §11.3. Decides everything and writes nothing: the preview and the import read the same answer,
 * so what the user confirmed is what happens.
 *
 * Rows are processed in order, and the fingerprints of the rows already planned join the existing
 * ones — two identical lines in the same file are one transaction and one duplicate. A value forced to «Crea nuovo»
 * is not compared with the stored rows.
 */
export function planImport(
  rows: readonly (readonly string[])[],
  mapping: ImportMapping,
  context: ImportContext,
): ImportPlan {
  const { minorDigits } = getCurrency(context.currency);
  // A pocket is a goal, not a wallet (§5.14): an imported row never lands in one.
  const wallets = context.accounts.filter((account) => account.type !== 'pocket');
  const accounts = new NameRegistry(
    wallets,
    wallets.filter((account) => account.archivedAt === null && account.deletedAt === null),
    context.matches?.accounts,
  );
  const tags = new NameRegistry(context.tags);
  // Categories live in two namespaces: "Money Back" as income and as expense are different rows.
  const categoriesOf = (direction: ImportedKind) => {
    const rows = context.categories.filter((row) => row.direction === direction);
    return new NameRegistry(
      rows,
      rows.filter((row) => row.archivedAt === null && row.deletedAt === null),
      context.matches?.categories[direction],
    );
  };
  const categories = { expense: categoriesOf('expense'), income: categoriesOf('income') };

  const plan: ImportPlan = {
    transactions: [],
    duplicates: 0,
    errors: [],
    newAccounts: [],
    newCategories: [],
    newTags: [],
  };
  // The rows already planned. A row is a duplicate of one of them, or of a stored row, except a row of a value
  // forced to «Crea nuovo»: it goes to a new account, so a stored row of a same-named account is not a copy (R4).
  const seen = new Set<string>();

  rows.forEach((row, index) => {
    const rowNumber = index + 1;
    const fail = (reason: ImportErrorReason, value: string) => {
      plan.errors.push({ rowNumber, reason, value });
    };

    const rawDate = cell(row, mapping.columns.date);
    const rawAmount = cell(row, mapping.columns.amount);
    if (rawDate === null || rawAmount === null) {
      fail('columns', row.join(','));
      return;
    }

    const date = readDate(rawDate, mapping.dateFormat);
    if (date === null) {
      fail('date', rawDate);
      return;
    }

    const signed = parseDecimalAmount(rawAmount, mapping.decimalSeparator, minorDigits);
    if (signed === null || signed === 0) {
      fail('amount', rawAmount);
      return;
    }

    const kind = readKind(cell(row, mapping.columns.type), signed, mapping);
    if (kind === null) {
      fail('type', cell(row, mapping.columns.type) ?? '');
      return;
    }

    const currency = cell(row, mapping.columns.currency);
    // No conversion (§11.3): a row in another currency is reported, not silently taken at par.
    if (currency !== null && currency !== '' && currency.toUpperCase() !== context.currency) {
      fail('currency', currency);
      return;
    }

    const rawAccount = cell(row, mapping.columns.account);
    const accountName =
      rawAccount !== null && rawAccount !== '' ? rawAccount : mapping.defaultAccountName;
    if (accountName === null || accountName === '') {
      fail('account', rawAccount ?? '');
      return;
    }

    const rawCategory = cell(row, mapping.columns.category);
    const categoryName =
      rawCategory !== null && rawCategory !== '' ? rawCategory : mapping.defaultCategoryName;
    // Every expense and income has a category (§4), so an empty cell with no fallback is a row
    // the importer cannot write — saying so beats inventing a category nobody asked for.
    if (categoryName === null || categoryName === '') {
      fail('category', rawCategory ?? '');
      return;
    }

    const description = cell(row, mapping.columns.description) ?? '';
    const amount = Math.abs(signed);
    // The fingerprint is computed *before* anything is registered as "to create": resolving a
    // name normalises it the same way, so a duplicate row must not leave an unused account or
    // category behind in the plan.
    // It uses the account the value resolves to: a value pointed at an existing account must find the rows
    // already in it.
    const fingerprint = transactionFingerprint({
      date,
      amount,
      kind,
      description,
      accountName: accounts.peek(accountName),
    });
    const stored =
      !accounts.isForcedNew(accountName) && context.existingFingerprints.has(fingerprint);
    if (stored || seen.has(fingerprint)) {
      plan.duplicates += 1;
      return;
    }
    seen.add(fingerprint);

    const rawTags = cell(row, mapping.columns.tags);
    const note = cell(row, mapping.columns.note);

    const account = accounts.resolve(accountName);
    const category = categories[kind].resolve(categoryName);
    plan.transactions.push({
      rowNumber,
      date,
      kind,
      amount,
      accountName: account.name,
      accountId: account.id,
      categoryName: category.name,
      categoryId: category.id,
      description,
      note: note === null || note === '' ? null : note,
      tagNames:
        rawTags === null || rawTags === ''
          ? []
          : rawTags
              .split(mapping.tagSeparator)
              .map((name) => name.trim())
              .filter((name) => name !== '')
              .map((name) => tags.resolve(name).name),
      excluded: readExcluded(cell(row, mapping.columns.excluded)),
      fingerprint,
    });
  });

  plan.newAccounts = accounts.created;
  plan.newTags = tags.created;
  plan.newCategories = [
    ...categories.expense.created.map((name) => ({ name, direction: 'expense' as const })),
    ...categories.income.created.map((name) => ({ name, direction: 'income' as const })),
  ];
  return plan;
}

/**
 * What each new account's balance would be if the import were its whole history: §5.3 with an
 * opening balance of 0. Onboarding shows it as the starting balance, and subtracts it from the
 * balance the user enters to get the opening balance (§6.22).
 */
export function importedBalances(plan: ImportPlan, today: LocalDate): Map<string, MinorUnits> {
  const balances = new Map<string, MinorUnits>(plan.newAccounts.map((name) => [name, 0]));
  for (const row of plan.transactions) {
    if (row.date > today) continue;
    const signed = row.kind === 'income' ? row.amount : -row.amount;
    balances.set(row.accountName, (balances.get(row.accountName) ?? 0) + signed);
  }
  return balances;
}

/**
 * The opening balance of each new account of an import (§6.22, §6.29): the balance that the user says the account
 * holds today, minus what its imported history adds up to. So the history stays as the file has it, and today's
 * balance is the one the bank shows. A name without a typed balance keeps its history as its balance: its opening
 * balance is 0. Null when a result is not a safe integer. The web and the phone first run use it (review 3.7,
 * finding 6).
 */
export function importOpeningBalances(
  plan: ImportPlan,
  today: LocalDate,
  current: ReadonlyMap<string, MinorUnits>,
): Map<string, MinorUnits> | null {
  const imported = importedBalances(plan, today);
  const openings = new Map<string, MinorUnits>();
  for (const name of plan.newAccounts) {
    const history = imported.get(name) ?? 0;
    const opening = (current.get(name) ?? history) - history;
    if (!Number.isSafeInteger(opening)) return null;
    openings.set(name, opening);
  }
  return openings;
}
