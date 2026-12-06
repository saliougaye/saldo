import {
  ACCOUNT_NAME_MAX,
  type CurrencyCode,
  checkImportLimits,
  IMPORT_LIMITS,
  IMPORTED_CATEGORY_COLOR,
  IMPORTED_CATEGORY_ICON,
  type ImportContext,
  type ImportedKind,
  type ImportFileValues,
  type ImportMapping,
  type ImportMatchCandidates,
  type ImportMatchTarget,
  type ImportPlan,
  type ImportRowError,
  type ImportValueMatches,
  importFileValues,
  importMatchCandidates,
  type LocalDate,
  type MinorUnits,
  newId,
  normalizeText,
  parseCsv,
  planImport,
  transactionFingerprint,
  type UserData,
} from '@saldo/core';
import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { readUserData } from '../userData/read';
import { type EntityWrite, WriteRefused, writeInTransaction } from './writeChanges';

/** How many planned rows and errors the preview gives (§11.3 step 4, as the phone). */
export const PREVIEW_ROWS = 20;

/** `categorySchema` and `tagSchema`: a name has 40 characters at most. */
const CATEGORY_NAME_MAX = 40;

const column = z
  .number()
  .int()
  .min(0)
  .max(IMPORT_LIMITS.columns - 1)
  .nullable();

/** The mapping of «Colonne» (§11.3). The client sends it; every value is checked here. */
export const importMappingSchema = z.object({
  columns: z.object({
    date: column,
    amount: column,
    type: column,
    account: column,
    category: column,
    description: column,
    note: column,
    tags: column,
    currency: column,
    excluded: column,
  }),
  dateFormat: z.enum(['iso', 'dmy', 'mdy', 'dmy-dots']),
  decimalSeparator: z.enum(['.', ',']),
  signConvention: z.enum(['negative-is-expense', 'type-column']),
  typeValues: z.object({
    expense: z.array(z.string().max(CATEGORY_NAME_MAX)).max(20),
    income: z.array(z.string().max(CATEGORY_NAME_MAX)).max(20),
  }),
  tagSeparator: z.string().min(1).max(3),
  defaultAccountName: z.string().trim().min(1).max(ACCOUNT_NAME_MAX).nullable(),
  defaultCategoryName: z.string().trim().min(1).max(CATEGORY_NAME_MAX).nullable(),
}) satisfies z.ZodType<ImportMapping>;

const matchTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('existing'), id: z.string().min(1).max(100) }),
  z.object({ kind: z.literal('new') }),
]) satisfies z.ZodType<ImportMatchTarget>;

/** The most values that «Valori nel file» can change in one group (review 3.6 R5): far more than a real file has. */
const CHOICES_MAX = 2_000;

const choicesSchema = z
  .array(z.object({ key: z.string().max(IMPORT_LIMITS.cellLength), target: matchTargetSchema }))
  .max(CHOICES_MAX);

/** The choices of «Valori nel file» (D15, E5): only the values the user changed. */
export const importMatchesSchema = z.object({
  accounts: choicesSchema,
  categories: z.object({ expense: choicesSchema, income: choicesSchema }),
});

/**
 * One call of the preview or of the apply (D19, E2): the file as text, the mapping, the choices. `max` counts
 * UTF-16 units, which are never more than the UTF-8 bytes: the exact byte check is `readImportFile`'s.
 */
export const importInputSchema = z.object({
  text: z.string().max(IMPORT_LIMITS.bytes),
  mapping: importMappingSchema,
  matches: importMatchesSchema,
});

export type ImportInput = z.infer<typeof importInputSchema>;
export type ImportMatchesInput = z.infer<typeof importMatchesSchema>;

/** Why the server refused a file (E13). `unwrapWrite` gives the reason to the client as `data.reason`. */
export type ImportError =
  | 'invalid'
  | 'conflict'
  | 'notFound'
  | 'empty'
  | 'limit_bytes'
  | 'limit_rows'
  | 'limit_columns'
  | 'limit_cell';

type FileRead = { ok: true; rows: string[][] } | { ok: false; error: ImportError };

/**
 * The file as the server reads it (A9, E2): the byte size before the parse, then the limits of the parsed file,
 * then a header with at least one data row, then a mapping with its two required columns.
 */
export function readImportFile(text: string, mapping: ImportMapping): FileRead {
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > IMPORT_LIMITS.bytes) return { ok: false, error: 'limit_bytes' };
  const parsed = parseCsv(text);
  const limit = checkImportLimits(parsed, bytes);
  if (limit !== null) return { ok: false, error: `limit_${limit}` };
  const [header, ...rows] = parsed.rows;
  if (header === undefined || rows.length === 0) return { ok: false, error: 'empty' };
  if (mapping.columns.date === null || mapping.columns.amount === null) {
    return { ok: false, error: 'invalid' };
  }
  return { ok: true, rows };
}

/**
 * The fingerprints of the rows that exist (§11.3). A transfer has no importable equivalent: the importer makes only
 * expenses and income.
 *
 * A STAND-IN, not the rule's home: the phone has the same rule (`existingFingerprints` in
 * `apps/mobile/src/io/importService.ts`), and «no rule in two apps» puts it in `@saldo/core` io. When core exports
 * it, delete this function and call core's in `contextOf`, the one caller.
 */
function knownFingerprints(data: UserData): Set<string> {
  const accountName = new Map(data.accounts.map((account) => [account.id, account.name]));
  const fingerprints = new Set<string>();
  for (const row of data.transactions) {
    if (row.kind === 'transfer') continue;
    fingerprints.add(
      transactionFingerprint({
        date: row.date,
        amount: row.amount,
        kind: row.kind,
        description: row.description,
        accountName: accountName.get(row.accountId) ?? '',
      }),
    );
  }
  return fingerprints;
}

function matchesOf(input: ImportMatchesInput): ImportValueMatches {
  const map = (choices: ImportMatchesInput['accounts']) =>
    new Map(choices.map((choice) => [choice.key, choice.target]));
  return {
    accounts: map(input.accounts),
    categories: {
      expense: map(input.categories.expense),
      income: map(input.categories.income),
    },
  };
}

/**
 * The context of the plan: the session user's own rows only (A8). A choice outside them is ignored by core. The
 * first run plans with it too, over rows that are still empty (redesign 3.7c, C2).
 */
export function contextOf(
  data: UserData,
  currency: CurrencyCode,
  matches: ImportMatchesInput | undefined,
): ImportContext {
  return {
    currency,
    accounts: data.accounts,
    categories: data.categories,
    tags: data.tags,
    existingFingerprints: knownFingerprints(data),
    matches: matches === undefined ? undefined : matchesOf(matches),
  };
}

export interface ImportPreviewRow {
  rowNumber: number;
  date: LocalDate;
  kind: ImportedKind;
  amount: MinorUnits;
  accountName: string;
  categoryName: string;
  description: string;
}

export interface ImportPreview {
  summary: { imported: number; duplicates: number; errors: number };
  newAccounts: string[];
  newCategories: ImportPlan['newCategories'];
  newTags: string[];
  /** The first `PREVIEW_ROWS` errors. */
  errors: ImportRowError[];
  /** The first `PREVIEW_ROWS` planned rows. */
  rows: ImportPreviewRow[];
  /** «Valori nel file», with the automatic match of each value. */
  values: ImportFileValues;
  /** What a value of the file can point at. */
  candidates: ImportMatchCandidates;
}

export type PreviewResult =
  | { ok: true; preview: ImportPreview }
  | { ok: false; error: ImportError };

/** The plan of a file over the user's rows, and its preview (§11.3 step 4). It writes nothing. */
export function planWithPreview(
  rows: string[][],
  mapping: ImportMapping,
  data: UserData,
  currency: CurrencyCode,
  matches: ImportMatchesInput | undefined,
): { plan: ImportPlan; preview: ImportPreview } {
  const context = contextOf(data, currency, matches);
  const plan = planImport(rows, mapping, context);
  return {
    plan,
    preview: {
      summary: {
        imported: plan.transactions.length,
        duplicates: plan.duplicates,
        errors: plan.errors.length,
      },
      newAccounts: plan.newAccounts,
      newCategories: plan.newCategories,
      newTags: plan.newTags,
      errors: plan.errors.slice(0, PREVIEW_ROWS),
      rows: plan.transactions.slice(0, PREVIEW_ROWS).map((row) => ({
        rowNumber: row.rowNumber,
        date: row.date,
        kind: row.kind,
        amount: row.amount,
        accountName: row.accountName,
        categoryName: row.categoryName,
        description: row.description,
      })),
      values: importFileValues(rows, mapping, context),
      candidates: importMatchCandidates(data),
    },
  };
}

/** «Anteprima» (§11.3 step 4): the plan of the file with the user's choices. It writes nothing. */
export async function previewImport(
  db: ServerDatabase,
  userId: string,
  input: ImportInput,
): Promise<PreviewResult> {
  const file = readImportFile(input.text, input.mapping);
  if (!file.ok) return file;
  const data = await readUserData(db, userId);
  if (data.settings === null) return { ok: false, error: 'notFound' };
  const { preview } = planWithPreview(
    file.rows,
    input.mapping,
    data,
    data.settings.currency,
    input.matches,
  );
  return { ok: true, preview };
}

/**
 * The rows of one plan (E3): every name that the plan creates, then every transaction. A planned row points at its
 * existing account and category by id, or at the row that this batch creates for its name. The batch never
 * matches by name again: that would undo a «Crea nuovo» (A8).
 */
export function importWrites(
  data: UserData,
  plan: ImportPlan,
  now: Date,
  /**
   * The opening balance of each new account, by the name the plan gives it (the first run, redesign 3.7c, C3).
   * Without it, or without a name, an account opens at 0, as the profile import does.
   */
  options: { openingBalances?: ReadonlyMap<string, MinorUnits> } = {},
): EntityWrite[] {
  const meta = { createdAt: now.toISOString(), deletedAt: null };
  const writes: EntityWrite[] = [];

  const accounts = new Map<string, string>();
  plan.newAccounts.forEach((name, index) => {
    const id = newId();
    accounts.set(normalizeText(name), id);
    writes.push({
      entity: 'account',
      id,
      basis: null,
      data: {
        id,
        name,
        type: 'checking',
        institution: null,
        openingBalance: options.openingBalances?.get(name) ?? 0,
        includeInSpendable: true,
        colorIndex: 0,
        icon: 'landmark',
        creditCloseDay: null,
        creditChargeDay: null,
        creditPaymentAccountId: null,
        archivedAt: null,
        sortOrder: data.accounts.length + index,
        ...meta,
      },
    });
  });

  const categories = new Map<string, string>();
  plan.newCategories.forEach(({ name, direction }, index) => {
    const id = newId();
    categories.set(`${direction}:${normalizeText(name)}`, id);
    writes.push({
      entity: 'category',
      id,
      basis: null,
      data: {
        id,
        name,
        direction,
        parentId: null,
        icon: IMPORTED_CATEGORY_ICON,
        colorIndex: IMPORTED_CATEGORY_COLOR,
        archivedAt: null,
        sortOrder: data.categories.length + index,
        ...meta,
      },
    });
  });

  // Tags stay automatic (D15): a planned tag name is an existing tag's name or one of `newTags`.
  const tags = new Map(data.tags.map((tag) => [normalizeText(tag.name), tag.id]));
  for (const name of plan.newTags) {
    const id = newId();
    tags.set(normalizeText(name), id);
    writes.push({ entity: 'tag', id, basis: null, data: { id, name, ...meta } });
  }

  for (const row of plan.transactions) {
    const accountId = row.accountId ?? accounts.get(normalizeText(row.accountName));
    const categoryId =
      row.categoryId ?? categories.get(`${row.kind}:${normalizeText(row.categoryName)}`);
    // Unreachable: the plan lists every name that it did not resolve to a row.
    if (accountId === undefined || categoryId === undefined) {
      throw new Error(`import row ${row.rowNumber} has no account or category`);
    }
    const tagIds = [
      ...new Set(
        row.tagNames
          .map((name) => tags.get(normalizeText(name)))
          .filter((id): id is string => id !== undefined),
      ),
    ];
    const id = newId();
    writes.push({
      entity: 'transaction',
      id,
      basis: null,
      data: {
        id,
        kind: row.kind,
        amount: row.amount,
        date: row.date,
        accountId,
        toAccountId: null,
        categoryId,
        description: row.description,
        note: row.note,
        tagIds,
        excludeFromTotals: row.excluded,
        recurrenceId: null,
        ...meta,
      },
    });
  }
  return writes;
}

export type ApplyResult =
  | { ok: true; imported: number; duplicates: number; errors: number }
  | { ok: false; error: ImportError };

/**
 * «Importa» (§11.3 step 5, D19): the server plans again from the file, the mapping and the choices, inside the
 * transaction that writes, so the plan and the write see the same rows. One batch: half an import is worse than
 * none.
 */
export async function applyImport(
  db: ServerDatabase,
  userId: string,
  input: ImportInput,
  now: Date,
): Promise<ApplyResult> {
  const file = readImportFile(input.text, input.mapping);
  if (!file.ok) return file;
  try {
    return await writeInTransaction<ApplyResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      if (data.settings === null) return { writes: [], result: { ok: false, error: 'notFound' } };
      const plan = planImport(
        file.rows,
        input.mapping,
        contextOf(data, data.settings.currency, input.matches),
      );
      return {
        writes: importWrites(data, plan, now),
        result: {
          ok: true,
          imported: plan.transactions.length,
          duplicates: plan.duplicates,
          errors: plan.errors.length,
        },
      };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}
