import {
  type ImportPlan,
  importOpeningBalances,
  type LocalDate,
  type MinorUnits,
} from '@saldo/core';
import type { Repositories } from '../../db/repositories';
import type { RepositoryDatabase } from '../../db/repositories/support';
import { type SeedInput, seedFromOnboarding } from '../../db/seed';
import { writeImport } from '../../io/importService';

export interface ImportSeedInput extends Omit<SeedInput, 'account' | 'selectedCategoryKeys'> {
  plan: ImportPlan;
  /** What the user says each imported account holds now, by the name the plan gave it. */
  currentBalances: ReadonlyMap<string, MinorUnits>;
  today: LocalDate;
}

/**
 * "Inizia" on the import path of onboarding (§6.29): settings, the hidden seed categories and the
 * import, in one transaction — an onboarding that stopped halfway would leave an account with
 * settings and half a history.
 *
 * Each account's opening balance comes from `importOpeningBalances` (core, review 3.7 finding 6): the entered
 * balance minus what its imported history adds up to, as the web computes it.
 *
 * Returns false and writes nothing when a sync already delivered the account's settings, as
 * `seedFromOnboarding` does.
 */
export function seedFromImport(
  db: RepositoryDatabase,
  repos: Repositories,
  input: ImportSeedInput,
): boolean {
  const { plan, currentBalances, today, ...seed } = input;
  const openingBalances = importOpeningBalances(plan, today, currentBalances);
  // The keypad caps the digits and the import caps the rows, so this cannot happen; refuse before any write.
  if (openingBalances === null) throw new RangeError('an opening balance is out of range');
  return db.transaction(() => {
    if (!seedFromOnboarding(repos, { ...seed, account: null, selectedCategoryKeys: [] })) {
      return false;
    }
    writeImport(repos, plan, { openingBalances });
    return true;
  });
}
