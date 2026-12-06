import {
  amountBufferToMinor,
  type DefaultAccountName,
  firstRunAccountName,
  getCurrency,
  type LocalDate,
} from '@saldo/core';
import { accountTypeColorIndex, accountTypeIcons } from '@saldo/ui';
import type { KvStore } from '../../db/kv';
import type { Repositories } from '../../db/repositories';
import type { RepositoryDatabase } from '../../db/repositories/support';
import { seedFromOnboarding } from '../../db/seed';
import { seedFromImport } from './importOnboarding';
import type { OnboardingDraft } from './state';

export interface FinishInput {
  draft: OnboardingDraft;
  /** Resolves a `seed.*` key to the user's language. */
  translate: (key: string) => string;
  /** The «Nome» placeholder of a type (`accounts.namePlaceholder.<type>`): the name of an empty field (A3). */
  defaultName: DefaultAccountName;
  today: LocalDate;
  completedAt: string;
  /** The device's zone (D37), from `systemTimeZone()`. */
  timeZone: string;
}

/**
 * «Inizia» on the permissions step (§6.29): everything the steps collected, written in one go. Nothing before
 * this writes a row. The seeders return false when a sync delivered the account's own settings
 * meanwhile, and those rows win (§8.3).
 *
 * Returns whether it wrote (redesign 3.7, D3): «Tutto pronto» sums up a write, so the caller opens it only then.
 *
 * The lock flag is device state, not account data, so it is set whatever the seeders decided.
 */
export function finishOnboarding(
  db: RepositoryDatabase,
  repos: Repositories,
  kv: Pick<KvStore, 'set'>,
  { draft, translate, defaultName, today, completedAt, timeZone }: FinishInput,
): boolean {
  const { minorDigits } = getCurrency(draft.currency);
  const settings = {
    periodKind: draft.periodKind,
    cycleStartDay: draft.cycleStartDay,
    currency: draft.currency,
    language: 'system',
    theme: 'system',
    translate,
    completedAt,
    timeZone,
  } as const;

  let wrote = false;
  if (draft.path === 'import') {
    // The balances step cannot continue without a plan, so this only guards the type.
    if (draft.importPlan !== null) {
      wrote = seedFromImport(db, repos, {
        ...settings,
        plan: draft.importPlan,
        today,
        currentBalances: new Map(
          Object.entries(draft.importBalanceBuffers).map(([name, buffer]) => [
            name,
            amountBufferToMinor(buffer, minorDigits),
          ]),
        ),
      });
    }
  } else {
    wrote = seedFromOnboarding(repos, {
      ...settings,
      account: {
        name: firstRunAccountName(draft.accountName, draft.accountType, defaultName),
        type: draft.accountType,
        openingBalance: amountBufferToMinor(draft.balanceBuffer, minorDigits),
        icon: accountTypeIcons[draft.accountType],
        colorIndex: accountTypeColorIndex[draft.accountType],
      },
      selectedCategoryKeys: draft.selectedCategoryKeys,
    });
  }

  if (draft.appLock) kv.set('appLockEnabled', 'true');
  return wrote;
}
