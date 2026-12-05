import type { Account, Category } from '../entities';
import { normalizeText } from '../filters';
import type { ParsedCsv } from './csvParse';
import type { ImportMapping } from './importMapping';
import { type ImportContext, type ImportedKind, planImport } from './importPlan';

/** One value of the file in «Valori nel file» (redesign 3.6). */
export interface ImportFileValue {
  /** `normalizeText` of the value: the key of `ImportValueMatches`. */
  key: string;
  /** The value as the import would write it: the existing name when it matches one, else the file's. */
  name: string;
  /** The rows of the file that carry it, duplicates and refused rows left out. */
  rows: number;
  /** The existing row it matches by name, or null: the import would create it. */
  match: string | null;
}

export interface ImportFileValues {
  accounts: ImportFileValue[];
  categories: Record<ImportedKind, ImportFileValue[]>;
}

function collect(rows: readonly { name: string; id: string | null }[]): ImportFileValue[] {
  const values = new Map<string, ImportFileValue>();
  for (const row of rows) {
    const key = normalizeText(row.name);
    const value = values.get(key) ?? { key, name: row.name, rows: 0, match: row.id };
    value.rows += 1;
    values.set(key, value);
  }
  return [...values.values()].sort((a, b) => b.rows - a.rows || a.name.localeCompare(b.name));
}

/**
 * «Valori nel file» (redesign 3.6, §11.3): the accounts and the categories that the file names, each with the row
 * it matches automatically. The most used first. It reads the plan without the choices of the user, so a value
 * keeps its automatic match here whatever the user picked.
 */
export function importFileValues(
  rows: readonly (readonly string[])[],
  mapping: ImportMapping,
  context: ImportContext,
): ImportFileValues {
  const plan = planImport(rows, mapping, { ...context, matches: undefined });
  const of = (kind: ImportedKind) =>
    collect(
      plan.transactions
        .filter((row) => row.kind === kind)
        .map((row) => ({ name: row.categoryName, id: row.categoryId })),
    );
  return {
    accounts: collect(
      plan.transactions.map((row) => ({ name: row.accountName, id: row.accountId })),
    ),
    categories: { expense: of('expense'), income: of('income') },
  };
}

export interface ImportMatchCandidates {
  accounts: Pick<Account, 'id' | 'name'>[];
  categories: Record<ImportedKind, Pick<Category, 'id' | 'name' | 'parentId'>[]>;
}

/** The rows a value of the file can point at: live accounts that are not goals, live categories of each direction. */
export function importMatchCandidates(
  context: Pick<ImportContext, 'accounts' | 'categories'>,
): ImportMatchCandidates {
  const live = <T extends { archivedAt: string | null; deletedAt: string | null }>(row: T) =>
    row.archivedAt === null && row.deletedAt === null;
  const categories = (direction: ImportedKind) =>
    context.categories
      .filter((row) => live(row) && row.direction === direction)
      .map(({ id, name, parentId }) => ({ id, name, parentId }));
  return {
    accounts: context.accounts
      .filter((row) => live(row) && row.type !== 'pocket')
      .map(({ id, name }) => ({ id, name })),
    categories: { expense: categories('expense'), income: categories('income') },
  };
}

/**
 * The limits of one CSV import (redesign 3.6, §11.3 and §18). The web server checks `bytes` before it parses the
 * upload; both apps check the rest on the parsed file, before the preview.
 */
export const IMPORT_LIMITS = {
  bytes: 2_000_000,
  rows: 20_000,
  columns: 40,
  cellLength: 1_000,
} as const;

export type ImportLimit = 'bytes' | 'rows' | 'columns' | 'cell';

/** The first limit the file breaks, or null. `rows` counts the data rows: the header is not one. */
export function checkImportLimits(parsed: ParsedCsv, byteLength: number): ImportLimit | null {
  if (byteLength > IMPORT_LIMITS.bytes) return 'bytes';
  if (parsed.rows.length - 1 > IMPORT_LIMITS.rows) return 'rows';
  if (parsed.rows.some((row) => row.length > IMPORT_LIMITS.columns)) return 'columns';
  if (parsed.rows.some((row) => row.some((cell) => cell.length > IMPORT_LIMITS.cellLength))) {
    return 'cell';
  }
  return null;
}
