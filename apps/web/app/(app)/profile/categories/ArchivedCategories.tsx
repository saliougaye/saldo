'use client';

import { type Category, canRestoreCategory } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useId, useLayoutEffect } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { categoryWriteErrors } from '../../../../src/features/categories/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { ListRow } from '../../../../src/ui/ListRow';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { useToast } from '../../../../src/ui/ToastProvider';
import { CategoriesCrumb } from './CategoryFormCard';
import styles from './categories.module.css';
import { useCategories } from './categoriesContext';

/** «Categorie archiviate» in place of the list (C13). A child comes back only under a live parent. */
export function ArchivedCategories() {
  const { t, takeFocus, messages } = useCategories();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const { data } = useSuspenseQuery(trpc.profile.categories.list.queryOptions());
  const restore = useMutation(trpc.profile.categories.restore.mutationOptions());
  const headingId = useId();

  useLayoutEffect(() => {
    if (takeFocus()) document.getElementById(headingId)?.focus();
  }, [takeFocus, headingId]);

  const errors = categoryWriteErrors(messages.web.categories, 'restore');
  const archived = data.categories
    .filter((row) => row.archivedAt !== null)
    .sort((a, b) => a.name.localeCompare(b.name));

  const onRestore = async (category: Category) => {
    try {
      await restore.mutateAsync({ id: category.id, expectedUpdatedAt: category.updatedAt });
    } catch (failure) {
      const reason = reasonOf(failure);
      toast.show({
        message:
          reason !== null && reason in errors
            ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
            : errors.unexpected,
      });
      return;
    }
    await Promise.all([invalidate.profile(), invalidateFinance()]);
    toast.show({ message: t('categories.restored', { name: category.name }) });
  };

  return (
    <div className={styles.page}>
      <CategoriesCrumb rowKey="archived" />
      <SettingsCard
        title={t('categories.archived')}
        lead={t('categories.archivedNote')}
        headingId={headingId}
      >
        {archived.length === 0 ? (
          <EmptyState title={t('categories.archivedEmpty')} />
        ) : (
          archived.map((category) => {
            const parent =
              category.parentId === null
                ? null
                : (data.categories.find((row) => row.id === category.parentId) ?? null);
            return (
              <div key={category.id} data-row={category.id} data-name={category.name}>
                <ListRow
                  icon={category.icon as IconName}
                  colorIndex={category.colorIndex}
                  title={category.name}
                  {...(parent === null
                    ? {}
                    : { subtitle: t('categories.inParent', { name: parent.name }) })}
                  trailing={
                    <button
                      type="button"
                      className={styles.action}
                      disabled={!canRestoreCategory(category, data.categories) || restore.isPending}
                      onClick={() => void onRestore(category)}
                    >
                      {t('common.restore')}
                    </button>
                  }
                />
              </div>
            );
          })
        )}
      </SettingsCard>
    </div>
  );
}
