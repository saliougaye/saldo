import { type ArchiveCategoryUndo, type Category, movableTargets } from '@saldo/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ChipGroup } from '../../components/form';
import { archiveCategory } from '../../db/adminService';
import { db } from '../../db/client';
import { useRepositories } from '../../db/DatabaseProvider';

export interface ArchiveCategoryConfirmProps {
  visible: boolean;
  category: Category;
  /** The live categories: the targets of the move. */
  categories: readonly Category[];
  /** The category's own transactions: the rows that the move takes (its children are archived with theirs). */
  uses: number;
  onCancel: () => void;
  onArchived: (undo: ArchiveCategoryUndo | null) => void;
}

/**
 * «Archivia» of the category sheet (§5.11, redesign 3.6, F9). A category with transactions cannot be archived
 * without a move: the confirm stays off until a target is chosen. A category without transactions archives at once.
 */
export function ArchiveCategoryConfirm({
  visible,
  category,
  categories,
  uses,
  onCancel,
  onArchived,
}: ArchiveCategoryConfirmProps) {
  const { t } = useTranslation();
  const repos = useRepositories();
  const [targetId, setTargetId] = useState<string | null>(null);
  const targets = movableTargets(categories, category);
  const moving = uses > 0;
  const moveToId = moving && targets.some((row) => row.id === targetId) ? targetId : null;

  const confirm = () => {
    if (moving && moveToId === null) return;
    // One instant for every archived row: the undo compares each one with it (A1).
    const undo = archiveCategory(db, repos, {
      categoryId: category.id,
      moveToId,
      nowIso: new Date().toISOString(),
    });
    onArchived(undo);
  };

  return (
    <ConfirmDialog
      visible={visible}
      title={
        moving
          ? t('categories.archiveTitle')
          : t('categories.archiveUnusedTitle', { name: category.name })
      }
      body={
        moving
          ? t('categories.archiveMoveBody', { count: uses, name: category.name })
          : t('categories.archiveUnusedBody')
      }
      confirmLabel={moving ? t('categories.moveAndArchive') : t('common.archive')}
      cancelLabel={t('common.cancel')}
      confirmDisabled={moving && moveToId === null}
      confirmTestID="category-archive-confirm"
      onConfirm={confirm}
      onCancel={onCancel}
    >
      {moving ? (
        <ChipGroup
          options={targets.map((row) => ({ value: row.id, label: row.name }))}
          selected={moveToId === null ? [] : [moveToId]}
          onToggle={setTargetId}
        />
      ) : null}
    </ConfirmDialog>
  );
}
