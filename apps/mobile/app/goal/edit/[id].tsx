import { getCurrency, goalFormFrom } from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LoadingScreen } from '../../../src/components/LoadingScreen';
import { NotFoundScreen } from '../../../src/components/NotFoundScreen';
import { useSettings } from '../../../src/db/hooks';
import { GoalSheet } from '../../../src/features/goals/GoalSheet';
import { useGoalViews } from '../../../src/features/goals/useGoalViews';
import { PrivacyOverlay } from '../../../src/features/lock/PrivacyOverlay';

/** «Modifica obiettivo» (redesign 3.5, §6.37): one page; the account never changes (D4, §5.14). */
export default function EditGoal() {
  const router = useRouter();
  const settings = useSettings();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { minorDigits } = getCurrency(settings?.currency ?? 'EUR');
  const { views, accounts, rows, loaded } = useGoalViews();
  // Open goals only: a closed one is history, reopened from its detail.
  const view = views.find((candidate) => candidate.account.id === id);

  const body = () => {
    if (!loaded) return <LoadingScreen />;
    if (view === undefined) return <NotFoundScreen />;
    return (
      <GoalSheet
        mode="edit"
        view={view}
        accounts={accounts}
        rows={rows.filter(
          (tx) => tx.accountId === view.account.id || tx.toAccountId === view.account.id,
        )}
        initial={goalFormFrom(view.account, minorDigits)}
        startPreset={null}
        emergency={null}
        onDone={() => router.back()}
      />
    );
  };

  return (
    <>
      {body()}
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
