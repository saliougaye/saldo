import { useLocalSearchParams } from 'expo-router';
import { useCategoriesQuery } from '../../src/db/hooks';
import { CategorySheet } from '../../src/features/categories/CategorySheet';
import { PrivacyOverlay } from '../../src/features/lock/PrivacyOverlay';

/**
 * «Nuova categoria» (redesign 3.6). `?direction=income` opens the sheet on «Entrate»; any other value opens it on
 * «Uscite» (F12: a route param is lenient).
 */
export default function NewCategory() {
  const { direction: raw } = useLocalSearchParams<{ direction?: string | string[] }>();
  const direction = raw === 'income' ? 'income' : 'expense';
  const { rows: categories } = useCategoriesQuery();
  return (
    <>
      <CategorySheet category={null} direction={direction} categories={categories} row={null} />
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
