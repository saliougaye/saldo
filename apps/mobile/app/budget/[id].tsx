import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { LoadingScreen } from '../../src/components/LoadingScreen';
import { NotFoundScreen } from '../../src/components/NotFoundScreen';
import { useRepositories } from '../../src/db/DatabaseProvider';
import { useBudgetsQuery, useCategoriesQuery } from '../../src/db/hooks';
import { BudgetSheet } from '../../src/features/budgets/BudgetSheet';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';

/** «Modifica budget» (redesign 3.5): the budget sheet on the stored budget, with «Elimina budget». */
export default function EditBudget() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const repos = useRepositories();
  const { rows: categories, loaded: categoriesLoaded } = useCategoriesQuery();
  const { rows: budgets, loaded: budgetsLoaded } = useBudgetsQuery();
  // Read once: the sheet edits the budget as it opened.
  const [budget] = useState(() => (typeof id === 'string' ? repos.budgets.byId(id) : null));

  const body = () => {
    if (!categoriesLoaded || !budgetsLoaded) return <LoadingScreen />;
    if (budget === null || budget.deletedAt !== null) return <NotFoundScreen />;
    return (
      <BudgetSheet
        budget={budget}
        categories={categories}
        budgets={budgets}
        startCategory={null}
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
