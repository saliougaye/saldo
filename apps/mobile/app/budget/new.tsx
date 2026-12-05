import { useLocalSearchParams, useRouter } from 'expo-router';
import { LoadingScreen } from '../../src/components/LoadingScreen';
import { useBudgetsQuery, useCategoriesQuery } from '../../src/db/hooks';
import { BudgetSheet } from '../../src/features/budgets/BudgetSheet';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';

/**
 * «Nuovo budget» (redesign 3.5). `?category=` opens the sheet on that category: «Imposta» beside a suggestion of
 * Home's «Nessun budget». A category that is not a free top-level expense category is ignored.
 */
export default function NewBudget() {
  const router = useRouter();
  const { rows: categories, loaded: categoriesLoaded } = useCategoriesQuery();
  const { rows: budgets, loaded: budgetsLoaded } = useBudgetsQuery();
  const { category } = useLocalSearchParams<{ category?: string | string[] }>();

  return (
    <>
      {/* The sheet checks `?category=` against the budgets once: it waits for them. */}
      {categoriesLoaded && budgetsLoaded ? (
        <BudgetSheet
          budget={null}
          categories={categories}
          budgets={budgets}
          startCategory={typeof category === 'string' ? category : null}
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
