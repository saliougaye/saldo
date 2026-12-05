import {
  applyGoalPreset,
  emergencyFundTarget,
  type GoalFormValues,
  getCurrency,
  goalPrefill,
  goalPresetOf,
  goalPresets,
  newGoalForm,
  pocketParentCandidates,
} from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingScreen } from '../../src/components/LoadingScreen';
import { useAccountsQuery, useSettings, useTransactionsInRangeQuery } from '../../src/db/hooks';
import { GoalSheet } from '../../src/features/goals/GoalSheet';
import { goalPresetText } from '../../src/features/goals/goalPresetText';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';
import { usePeriod } from '../../src/features/period/PeriodProvider';

/**
 * «Nuovo obiettivo» (redesign 3.5, §6.37). `?preset=` (a preset of Conti's empty «Obiettivi») opens the sheet with
 * that preset applied; `?name=` and `?target=` still fill a link written before 3.5. Anything else is ignored.
 */
export default function NewGoal() {
  const router = useRouter();
  const { t } = useTranslation();
  const settings = useSettings();
  const { today, def } = usePeriod();
  const { minorDigits } = getCurrency(settings?.currency ?? 'EUR');
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery('1970-01-01', today);
  const loaded = accountsLoaded && rowsLoaded;
  const params = useLocalSearchParams();
  const emergency = useMemo(
    () => (loaded ? emergencyFundTarget({ txs: rows, def, today }) : null),
    [loaded, rows, def, today],
  );

  const start = () => {
    const candidates = pocketParentCandidates(accounts);
    const key = goalPresetOf(params);
    const preset = goalPresets({ text: goalPresetText(t), emergency }).find(
      (option) => option.key === key,
    );
    const base = newGoalForm(today, candidates);
    const withPreset: GoalFormValues =
      preset === undefined
        ? base
        : applyGoalPreset(base, preset, { today, minorDigits, candidates });
    return {
      initial: { ...withPreset, ...goalPrefill(params, minorDigits) },
      startPreset: preset?.key ?? null,
    };
  };

  return (
    <>
      {/* The sheet reads the accounts once, for its first account and the preset: it waits for them. */}
      {loaded ? (
        <GoalSheet
          mode="new"
          view={null}
          accounts={accounts}
          rows={rows}
          {...start()}
          emergency={emergency}
          onDone={() => router.back()}
        />
      ) : (
        <LoadingScreen />
      )}
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
