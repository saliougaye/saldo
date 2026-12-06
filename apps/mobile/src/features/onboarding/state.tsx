import {
  type CurrencyCode,
  FIRST_RUN_DEFAULTS,
  type FirstRunAccountType,
  type FirstRunPath,
  type ImportPlan,
  type PeriodKind,
} from '@saldo/core';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

/** Every numbered step on either path: period, two of the path's own, balance(s), permissions. */
export const ONBOARDING_STEPS = 5;

/** What the onboarding steps collect before anything is written (§6.29). */
export interface OnboardingDraft {
  /** Chosen on the chooser: the fresh steps, or an import in their place (§6.29). */
  path: FirstRunPath;
  /** The accepted import preview, written only by "Inizia". */
  importPlan: ImportPlan | null;
  /** How the user tracks spending (§5.2). */
  periodKind: PeriodKind;
  /** Only meaningful when `periodKind === 'cycle'`, but remembered either way. */
  cycleStartDay: number;
  currency: CurrencyCode;
  /** The name field as typed. Empty means the default name of the type (redesign 3.7, A3). */
  accountName: string;
  /** One of the four tiles (redesign 3.7, E10). A credit card comes later, from «Nuovo conto». */
  accountType: FirstRunAccountType;
  /** Keypad buffer, converted to minor units on save. */
  balanceBuffer: string;
  selectedCategoryKeys: string[];
  /** Import balances step: what each imported account holds now, as keypad buffers by account name. */
  importBalanceBuffers: Record<string, string>;
  /** Permissions step: the biometric lock, turned on after a successful authentication. Device-only (kv). */
  appLock: boolean;
}

export interface OnboardingValue {
  draft: OnboardingDraft;
  setDraft: (patch: Partial<OnboardingDraft>) => void;
}

/** The defaults of both apps come from core (redesign 3.7, E8, E11): the month, day 27, euro, checking, 12 categories. */
const INITIAL: OnboardingDraft = {
  path: 'fresh',
  importPlan: null,
  periodKind: FIRST_RUN_DEFAULTS.periodKind,
  cycleStartDay: FIRST_RUN_DEFAULTS.cycleStartDay,
  currency: FIRST_RUN_DEFAULTS.currency,
  accountName: '',
  accountType: FIRST_RUN_DEFAULTS.accountType,
  balanceBuffer: '',
  selectedCategoryKeys: [...FIRST_RUN_DEFAULTS.selectedCategoryKeys],
  importBalanceBuffers: {},
  appLock: false,
};

const OnboardingContext = createContext<OnboardingValue | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [draft, setState] = useState<OnboardingDraft>(INITIAL);
  const value = useMemo<OnboardingValue>(
    () => ({
      draft,
      setDraft: (patch) => setState((current) => ({ ...current, ...patch })),
    }),
    [draft],
  );
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingValue {
  const value = useContext(OnboardingContext);
  if (value === null) throw new Error('useOnboarding must be used inside an OnboardingProvider');
  return value;
}
