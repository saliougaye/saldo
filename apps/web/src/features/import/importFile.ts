import {
  checkImportLimits,
  detectPreset,
  type ImportedKind,
  type ImportLimit,
  type ImportMapping,
  type ImportMatchTarget,
  mappingFor,
  type PresetName,
  parseCsv,
} from '@saldo/core';

/** The value of a column picker with no column, and of a value picker on «Crea nuovo». */
export const NO_COLUMN = 'none';
export const NEW_VALUE = 'new';

/** How many data rows «Colonne» keeps for its samples. */
const SAMPLE_ROWS = 20;

export interface LoadedImportFile {
  name: string;
  /** The file as text: preview and apply send it, and the server reads it again (D19). */
  text: string;
  headers: string[];
  samples: string[][];
  rowCount: number;
  preset: PresetName;
}

export type LoadResult =
  | { ok: true; file: LoadedImportFile; mapping: ImportMapping }
  | { ok: false; error: ImportLimit | 'empty' };

/**
 * Reads a picked file for «Colonne» only (E2): its headers, a few rows, its preset and the mapping of that preset.
 * The limits are those of the server (A9), so a file the server would refuse never leaves the page.
 */
export function loadImportFile(name: string, text: string): LoadResult {
  const parsed = parseCsv(text);
  const limit = checkImportLimits(parsed, new TextEncoder().encode(text).length);
  if (limit !== null) return { ok: false, error: limit };
  const [headers, ...rows] = parsed.rows;
  if (headers === undefined || rows.length === 0) return { ok: false, error: 'empty' };
  const preset = detectPreset(headers);
  return {
    ok: true,
    file: {
      name,
      text,
      headers,
      samples: rows.slice(0, SAMPLE_ROWS),
      rowCount: rows.length,
      preset,
    },
    mapping: mappingFor(headers, preset),
  };
}

/** The first two non-empty cells of a column: the samples of «Colonne». */
export function sampleValues(file: LoadedImportFile, column: number): string[] {
  const values: string[] = [];
  for (const row of file.samples) {
    const cell = row[column]?.trim() ?? '';
    if (cell !== '') values.push(cell);
    if (values.length === 2) break;
  }
  return values;
}

export type ImportChoiceGroup = 'accounts' | ImportedKind;

/** The choices of «Valori nel file», by group, then by the `key` of the value. */
export type ImportChoices = Record<ImportChoiceGroup, Record<string, ImportMatchTarget>>;

export const NO_CHOICES: ImportChoices = { accounts: {}, expense: {}, income: {} };

/** The choices as the server takes them (E5): only the values that the user changed. */
export function matchesOf(choices: ImportChoices) {
  const list = (group: ImportChoiceGroup) =>
    Object.entries(choices[group]).map(([key, target]) => ({ key, target }));
  return {
    accounts: list('accounts'),
    categories: { expense: list('expense'), income: list('income') },
  };
}

/** The value of a value picker: the user's choice, else the automatic match, else «Crea nuovo». */
export function pickerValue(choice: ImportMatchTarget | undefined, match: string | null): string {
  if (choice === undefined) return match ?? NEW_VALUE;
  return choice.kind === 'new' ? NEW_VALUE : choice.id;
}

export function targetOf(value: string): ImportMatchTarget {
  return value === NEW_VALUE ? { kind: 'new' } : { kind: 'existing', id: value };
}
