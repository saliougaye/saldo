import {
  ACCOUNT_NAME_MAX,
  amountBufferToMinor,
  CURRENCY_CODES,
  type CurrencyCode,
  CYCLE_START_DAY_MAX,
  FIRST_RUN_ACCOUNT_TYPES,
  firstRunAccountName,
  getCurrency,
  IMPORT_LIMITS,
  importedBalances,
  type MinorUnits,
  newId,
  type OnboardingSeed,
  onboardingSeed,
  periodKindSchema,
  planImport,
  SEED_CATEGORIES,
  SETTINGS_ID,
  sanitizeAmountInput,
  type UserData,
} from '@saldo/core';
import { type AppLocale, catalogs, isTimeZone, makeTranslator } from '@saldo/i18n';
import { accountTypeColorIndex, accountTypeIcons } from '@saldo/ui';
import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { readUserData } from '../userData/read';
import { todayFor } from '../userData/today';
import {
  contextOf,
  type ImportError,
  type ImportPreview,
  importMappingSchema,
  importWrites,
  planWithPreview,
  readImportFile,
} from './import';
import { type EntityWrite, WriteRefused, writeInTransaction } from './writeChanges';

const SEED_KEYS = new Set(SEED_CATEGORIES.map((category) => category.nameKey));

/**
 * A balance as its field holds it: an optional `-` (a card may start in debt), up to 13 integer digits, an optional
 * `.` and up to 3 decimals. Empty is a balance of zero, as on the phone. `bufferToMinor` then holds it to the
 * decimals of the chosen currency.
 */
const balanceBufferSchema = z
  .string()
  .max(32)
  .refine((value) => /^-?(\d{1,13}(\.\d{0,3})?)?$/.test(value), 'Not an amount');

/** What both paths of the first run send (redesign 3.7, E7–E9). */
const firstRunCommon = {
  periodKind: periodKindSchema,
  /** E9: the grid offers 1–28, so the server takes nothing else. */
  cycleStartDay: z.number().int().min(1).max(CYCLE_START_DAY_MAX),
  currency: z.enum(CURRENCY_CODES),
  /** The browser's `Intl` zone (§17.1.5). One that `Intl` here does not know is saved as none. */
  timeZone: z.string().min(1).max(64),
};

/** «Da zero» (E10, E11): an account of one of the four tiles, its balance, the seed tiles kept. */
const firstRunFreshSchema = z.object({
  path: z.literal('fresh'),
  ...firstRunCommon,
  /** As typed: blank takes the default name of the type (3.7a A3). */
  accountName: z.string().max(ACCOUNT_NAME_MAX),
  accountType: z.enum(FIRST_RUN_ACCOUNT_TYPES),
  balanceBuffer: balanceBufferSchema,
  selectedCategoryKeys: z
    .array(z.string().refine((key) => SEED_KEYS.has(key), 'Not a seed category'))
    .max(SEED_CATEGORIES.length),
});

/** «Importa un export» (E13): the file, its mapping, and the balance the user gives each new account. */
const firstRunImportSchema = z.object({
  path: z.literal('import'),
  ...firstRunCommon,
  text: z.string().max(IMPORT_LIMITS.bytes),
  mapping: importMappingSchema,
  /** By the name that the plan gives each new account (C3). A name that the plan does not create is ignored. */
  balances: z
    .array(
      z.object({ name: z.string().max(IMPORT_LIMITS.cellLength), buffer: balanceBufferSchema }),
    )
    .max(IMPORT_LIMITS.rows),
});

/** «Inizia» of the first run (C1). */
export const firstRunInputSchema = z.discriminatedUnion('path', [
  firstRunFreshSchema,
  firstRunImportSchema,
]);
export type FirstRunInput = z.infer<typeof firstRunInputSchema>;

/** «Vedi anteprima» of the import path (C2): the file, before any balance. */
export const firstRunPreviewSchema = firstRunImportSchema.pick({
  currency: true,
  timeZone: true,
  text: true,
  mapping: true,
});
export type FirstRunPreviewInput = z.infer<typeof firstRunPreviewSchema>;

export type FirstRunError = 'alreadyOnboarded' | ImportError;

export type FirstRunResult = { ok: true; imported: number } | { ok: false; error: FirstRunError };

export interface FirstRunImportPreview extends ImportPreview {
  /** What each new account adds up to today, by the name the plan gives it: the balance step starts here (C3). */
  balances: { name: string; imported: MinorUnits }[];
}

export type FirstRunPreviewResult =
  | { ok: true; preview: FirstRunImportPreview }
  | { ok: false; error: FirstRunError };

export interface FirstRunOptions {
  /** The language of the seed names. The account has no settings yet, so the router passes the browser's. */
  locale: AppLocale;
  now: Date;
  /** `env().defaultTimeZone`: «today» when the browser's zone is one `Intl` here does not know. */
  defaultTimeZone: string;
}

/**
 * A buffer as minor units of `currency`, or null when the field of that currency could not have typed it (§5.1) or
 * it is not a safe integer.
 */
function bufferToMinor(buffer: string, currency: CurrencyCode): MinorUnits | null {
  const { minorDigits } = getCurrency(currency);
  const minor = amountBufferToMinor(buffer, minorDigits);
  if (
    buffer !== sanitizeAmountInput(buffer, minorDigits, { allowNegative: true }) ||
    !Number.isSafeInteger(minor)
  ) {
    return null;
  }
  return minor;
}

/** The rows of a seed: settings, the account when there is one, the categories with their seed ids. */
function seedWrites(seed: OnboardingSeed, timeZone: string, now: Date): EntityWrite[] {
  const meta = { createdAt: now.toISOString(), deletedAt: null };
  return [
    {
      entity: 'settings',
      id: SETTINGS_ID,
      data: { ...seed.settings, timeZone: isTimeZone(timeZone) ? timeZone : null, ...meta },
    },
    ...(seed.account === null
      ? []
      : [{ entity: 'account' as const, id: newId(), data: { ...seed.account, ...meta } }]),
    ...seed.categories.map((category) => ({
      entity: 'category' as const,
      id: category.id,
      data: { ...category, ...meta },
    })),
  ];
}

type Built = { writes: EntityWrite[]; imported: number } | { error: FirstRunError };

/**
 * One transaction for the whole first run (§17.1.3, E13). An account that already has settings is left alone: a
 * phone may have onboarded it meanwhile, and its rows win (§8.3).
 *
 * The settings check runs inside the write's transaction, but under the epoch's *share* lock, so two tabs finishing
 * at the same instant can both see none. That race is accepted (C18): the second write overwrites `settings` with
 * an equal row, converges on the same seed categories by id, and adds a second first account or a second history.
 */
async function writeFirstRun(
  db: ServerDatabase,
  userId: string,
  now: Date,
  build: (data: UserData) => Built,
): Promise<FirstRunResult> {
  try {
    return await writeInTransaction<FirstRunResult>(db, userId, now, async (tx) => {
      const data = await readUserData(tx, userId);
      if (data.settings !== null) {
        return { writes: [], result: { ok: false, error: 'alreadyOnboarded' } };
      }
      const built = build(data);
      if ('error' in built) return { writes: [], result: { ok: false, error: built.error } };
      return { writes: built.writes, result: { ok: true, imported: built.imported } };
    });
  } catch (error) {
    if (error instanceof WriteRefused) return { ok: false, error: error.reason };
    throw error;
  }
}

/**
 * The import path's preview (C2). It plans with the user's own rows, as the finish does, so the two agree; on a
 * first run they are empty. It writes nothing.
 */
export async function previewFirstRunImport(
  db: ServerDatabase,
  userId: string,
  input: FirstRunPreviewInput,
  options: Pick<FirstRunOptions, 'now' | 'defaultTimeZone'>,
): Promise<FirstRunPreviewResult> {
  const file = readImportFile(input.text, input.mapping);
  if (!file.ok) return file;
  const data = await readUserData(db, userId);
  if (data.settings !== null) return { ok: false, error: 'alreadyOnboarded' };
  const { plan, preview } = planWithPreview(
    file.rows,
    input.mapping,
    data,
    input.currency,
    undefined,
  );
  const { today } = todayFor({ timeZone: input.timeZone }, options.defaultTimeZone, options.now);
  const imported = importedBalances(plan, today);
  return {
    ok: true,
    preview: {
      ...preview,
      balances: plan.newAccounts.map((name) => ({ name, imported: imported.get(name) ?? 0 })),
    },
  };
}

/**
 * «Inizia» on the web (§17.1.3, §6.29, redesign 3.7c C1). The fresh path writes settings, the first account and the
 * §4.2 seed, built by the same `onboardingSeed` the phone calls, so the seed categories carry the ids every device
 * gives them. The import path writes settings, the hidden seed rows and the file, planned again here from the file
 * and the mapping (never a plan from the client), with each new account opened at the balance the user gave (C3).
 */
export async function finishWebOnboarding(
  db: ServerDatabase,
  userId: string,
  input: FirstRunInput,
  options: FirstRunOptions,
): Promise<FirstRunResult> {
  const t = makeTranslator(catalogs[options.locale]);
  const base = {
    periodKind: input.periodKind,
    cycleStartDay: input.cycleStartDay,
    currency: input.currency,
    language: 'system' as const,
    theme: 'system' as const,
    completedAt: options.now.toISOString(),
    timeZone: input.timeZone,
    translate: (key: string) => t(`seed.${key}`),
  };

  if (input.path === 'fresh') {
    const openingBalance = bufferToMinor(input.balanceBuffer, input.currency);
    if (openingBalance === null) return { ok: false, error: 'invalid' };
    const seed = onboardingSeed({
      ...base,
      account: {
        name: firstRunAccountName(input.accountName, input.accountType, (type) =>
          t(`accounts.namePlaceholder.${type}`),
        ),
        type: input.accountType,
        openingBalance,
        icon: accountTypeIcons[input.accountType],
        colorIndex: accountTypeColorIndex[input.accountType],
      },
      selectedCategoryKeys: input.selectedCategoryKeys,
    });
    const writes = seedWrites(seed, input.timeZone, options.now);
    return writeFirstRun(db, userId, options.now, () => ({ writes, imported: 0 }));
  }

  const file = readImportFile(input.text, input.mapping);
  if (!file.ok) return file;
  const entered = new Map<string, MinorUnits>();
  for (const row of input.balances) {
    const minor = bufferToMinor(row.buffer, input.currency);
    if (minor === null) return { ok: false, error: 'invalid' };
    entered.set(row.name, minor);
  }
  const { today } = todayFor({ timeZone: input.timeZone }, options.defaultTimeZone, options.now);
  const seed = onboardingSeed({ ...base, account: null, selectedCategoryKeys: [] });
  return writeFirstRun(db, userId, options.now, (data) => {
    const plan = planImport(file.rows, input.mapping, contextOf(data, input.currency, undefined));
    if (plan.transactions.length === 0) return { error: 'empty' };
    const imported = importedBalances(plan, today);
    const openingBalances = new Map<string, MinorUnits>();
    for (const name of plan.newAccounts) {
      const history = imported.get(name) ?? 0;
      const opening = (entered.get(name) ?? history) - history;
      if (!Number.isSafeInteger(opening)) return { error: 'invalid' };
      openingBalances.set(name, opening);
    }
    return {
      writes: [
        ...seedWrites(seed, input.timeZone, options.now),
        ...importWrites(data, plan, options.now, { openingBalances }),
      ],
      imported: plan.transactions.length,
    };
  });
}
