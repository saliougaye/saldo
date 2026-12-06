import { type ArchiveCategoryUndo, archiveMovedCount, type CategoryListRow } from '@saldo/core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingScreen } from '../../../src/components/LoadingScreen';
import { NotFoundScreen } from '../../../src/components/NotFoundScreen';
import { useToast } from '../../../src/components/Toast';
import { undoArchiveCategory } from '../../../src/db/adminService';
import { db } from '../../../src/db/client';
import { useRepositories } from '../../../src/db/DatabaseProvider';
import { useCategoriesQuery } from '../../../src/db/hooks';
import { CategorySheet } from '../../../src/features/categories/CategorySheet';
import { useCategoryList } from '../../../src/features/categories/useCategoryList';
import { PrivacyOverlay } from '../../../src/features/lock/PrivacyOverlay';
import { useLeaveGone } from '../../../src/navigation/leave';

/** The row of a category in the list: a top-level row, or a child row under its parent. */
function findRow(rows: readonly CategoryListRow[], id: string): CategoryListRow | null {
  for (const row of rows) {
    if (row.category.id === id) return row;
    const child = row.children.find((each) => each.category.id === id);
    if (child !== undefined) return child;
  }
  return null;
}

/**
 * «Modifica categoria» (redesign 3.6, F5). A missing, unknown or archived id shows `NotFoundScreen` (a route param
 * is lenient). «Archivia» leaves every screen of the category and its children, with «Annulla» in the toast (D4).
 */
export default function EditCategory() {
  const { t } = useTranslation();
  const toast = useToast();
  const leaveGone = useLeaveGone();
  const repos = useRepositories();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const { rows: categories } = useCategoriesQuery();
  const { view, loaded } = useCategoryList();
  // Read once: after «Archivia» the live row is archived, and the sheet must not turn into «not found» while it goes.
  const [category] = useState(() => (typeof id === 'string' ? repos.categories.byId(id) : null));

  if (category === null || category.deletedAt !== null || category.archivedAt !== null) {
    return <NotFoundScreen />;
  }

  const onArchived = (undo: ArchiveCategoryUndo | null) => {
    if (undo === null) return;
    // The children are archived with it: their screens go too.
    leaveGone({ kind: 'category', ids: undo.archivedCategoryIds });
    const target = categories.find((row) => row.id === undo.moveToId);
    toast.show(
      target === undefined
        ? t('categories.archivedToast', { name: category.name })
        : t('categories.movedArchivedToast', {
            name: category.name,
            count: archiveMovedCount(undo.moves),
          }),
      {
        label: t('common.undo'),
        onPress: () => {
          if (!undoArchiveCategory(db, repos, undo, Date.now())) {
            toast.show(t('common.undoFailed'));
          }
        },
      },
    );
  };

  return (
    <>
      {/* The sheet reads the budget and the counts once: it waits for the list. */}
      {loaded ? (
        <CategorySheet
          category={category}
          direction={category.direction}
          categories={categories}
          row={findRow([...view.expense, ...view.income], category.id)}
          onArchived={onArchived}
        />
      ) : (
        <LoadingScreen />
      )}
      {/* A modal route is its own native window, which the root layout's cover cannot reach. */}
      <PrivacyOverlay />
    </>
  );
}
