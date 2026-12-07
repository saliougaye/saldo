'use client';

import {
  type Category,
  type CategoryListRow,
  type CategoryListView,
  categoryParentCandidates,
  getCurrency,
  minorToAmountBuffer,
  movableTargets,
} from '@saldo/core';
import { formatMoneyParts } from '@saldo/i18n/format';
import { categoryIconGroups, FORM_SWATCH_INDEXES, type IconName, withCurrent } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import type { inferRouterOutputs } from '@trpc/server';
import { useLayoutEffect, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import type { CategoriesState } from '../../../../src/features/categories/categoriesUrl';
import { categoryWriteErrors } from '../../../../src/features/categories/writeErrors';
import { reasonOf } from '../../../../src/features/transactions/useTransactionForm';
import type { AppRouter } from '../../../../src/server/trpc/router';
import { Alert } from '../../../../src/ui/Alert';
import { AmountField } from '../../../../src/ui/AmountField';
import { ConfirmDialog } from '../../../../src/ui/ConfirmDialog';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { AppearancePicker } from '../../../../src/ui/form/AppearancePicker';
import { ChipGroup } from '../../../../src/ui/form/ChipGroup';
import { Field, TextInput } from '../../../../src/ui/form/Field';
import { FormFrame } from '../../../../src/ui/form/FormFrame';
import formStyles from '../../../../src/ui/form/form.module.css';
import { Icon } from '../../../../src/ui/Icon';
import { IconBox } from '../../../../src/ui/IconBox';
import profileStyles from '../../../../src/ui/profile/profile.module.css';
import { Segmented } from '../../../../src/ui/Segmented';
import { useToast } from '../../../../src/ui/ToastProvider';
import { appearanceName, swatch } from '../../accounts/AccountFormCard';
import styles from './categories.module.css';
import { useCategories } from './categoriesContext';

type ListData = inferRouterOutputs<AppRouter>['profile']['categories']['list'];
type FormState = Extract<CategoriesState, { kind: 'new' } | { kind: 'edit' }>;

const ICONS: readonly IconName[] = categoryIconGroups.flatMap((group) => [...group.icons]);
/** The «Nessuna, è principale» chip. A category id is never empty. */
const MAIN = '';

function findRow(view: CategoryListView, id: string): CategoryListRow | null {
  for (const row of [...view.expense, ...view.income]) {
    if (row.category.id === id) return row;
    const child = row.children.find((each) => each.category.id === id);
    if (child !== undefined) return child;
  }
  return null;
}

/** «‹ Categorie» (C17): back to the list without a navigation. */
export function CategoriesCrumb({ rowKey }: { rowKey: string | null }) {
  const { t, close } = useCategories();
  return (
    <button type="button" className={profileStyles.crumb} onClick={() => close(rowKey)}>
      <Icon name="chevL" size={16} />
      {t('categories.title')}
    </button>
  );
}

/** «Nuova categoria», «Modifica categoria», «Modifica sottocategoria» (mockup `cfForm`), in place of the list. */
export function CategoryFormCard({ state }: { state: FormState }) {
  const { t } = useCategories();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.profile.categories.list.queryOptions());
  if (state.kind === 'new') {
    return <CategoryForm data={data} existing={null} initialDirection={state.direction} />;
  }
  const existing = data.categories.find((row) => row.id === state.id && row.archivedAt === null);
  if (existing === undefined) {
    return (
      <div className={styles.page}>
        <CategoriesCrumb rowKey={null} />
        <EmptyState title={t('web.categories.error_notFound')} />
      </div>
    );
  }
  return <CategoryForm data={data} existing={existing} initialDirection={existing.direction} />;
}

function CategoryForm({
  data,
  existing,
  initialDirection,
}: {
  data: ListData;
  existing: Category | null;
  initialDirection: Category['direction'];
}) {
  const { t, plural: count, locale, close, takeFocus, messages } = useCategories();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const save = useMutation(trpc.profile.categories.save.mutationOptions());
  const archive = useMutation(trpc.profile.categories.archive.mutationOptions());
  const undoArchive = useMutation(trpc.profile.categories.undoArchive.mutationOptions());
  const heading = useRef<HTMLHeadingElement>(null);

  const { minorDigits } = getCurrency(data.currency);
  const parts = formatMoneyParts(0, data.currency, locale, 'never');
  const row = existing === null ? null : findRow(data.view, existing.id);
  const [direction, setDirection] = useState(initialDirection);
  const [name, setName] = useState(existing?.name ?? '');
  const [parentId, setParentId] = useState<string | null>(existing?.parentId ?? null);
  const [icon, setIcon] = useState<IconName>((existing?.icon ?? ICONS[0] ?? 'cart') as IconName);
  const [colorIndex, setColorIndex] = useState<number>(
    existing?.colorIndex ?? FORM_SWATCH_INDEXES[0],
  );
  const [budgetBuffer, setBudgetBuffer] = useState(
    row === null || row.budget === null ? '' : minorToAmountBuffer(row.budget, minorDigits),
  );
  const [missingName, setMissingName] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (takeFocus()) heading.current?.focus();
  }, [takeFocus]);

  const editing = existing !== null;
  const hasChildren =
    existing !== null && data.categories.some((each) => each.parentId === existing.id);
  const candidates = categoryParentCandidates(data.categories, direction, existing?.id ?? null);
  const parent =
    parentId === null ? null : (data.categories.find((each) => each.id === parentId) ?? null);
  const parents =
    parent !== null && !candidates.some((each) => each.id === parent.id)
      ? [...candidates, parent]
      : candidates;
  const hasBudget = direction === 'expense' && parentId === null;
  const errors = categoryWriteErrors(messages.web.categories, 'save');
  const errorOf = (failure: unknown) => {
    const reason = reasonOf(failure);
    return reason !== null && reason in errors
      ? (errors[reason as keyof typeof errors] ?? errors.unexpected)
      : errors.unexpected;
  };
  const refresh = () => Promise.all([invalidate.profile(), invalidateFinance()]);

  const submit = async () => {
    if (name.trim() === '') {
      setMissingName(true);
      return;
    }
    setError(null);
    let saved: { id: string };
    try {
      saved = await save.mutateAsync({
        id: existing?.id ?? null,
        name: name.trim(),
        direction,
        parentId,
        icon,
        colorIndex,
        budgetBuffer: hasBudget ? budgetBuffer : '',
        ...(existing === null ? {} : { expectedUpdatedAt: existing.updatedAt }),
      });
    } catch (failure) {
      setError(errorOf(failure));
      return;
    }
    await refresh();
    close(saved.id);
    toast.show({
      message: editing
        ? t('transactions.changesSaved')
        : t('categories.createdToast', { name: name.trim() }),
    });
  };

  // C4, 3.6i U5: a category that anything uses needs a target; an unused one is archived as it is. The counts are
  // core's: the category and its live children, so the toast count is the count of the confirm.
  const uses = row?.archive ?? { transactions: 0, recurrences: 0, budgets: 0 };
  const used = uses.transactions + uses.recurrences + uses.budgets > 0;
  const usesLine = [
    uses.transactions > 0 ? count('transactions.periodCount', uses.transactions) : null,
    uses.recurrences > 0 ? count('recurrence.count', uses.recurrences) : null,
    uses.budgets > 0 ? count('categories.usesBudgets', uses.budgets) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');
  const targets = existing === null ? [] : movableTargets(data.categories, existing);
  const confirmArchive = async () => {
    if (existing === null) return;
    let archived: Awaited<ReturnType<typeof archive.mutateAsync>>;
    try {
      archived = await archive.mutateAsync({
        id: existing.id,
        moveToId: used ? target : null,
        expectedUpdatedAt: existing.updatedAt,
      });
    } catch (failure) {
      setArchiveError(errorOf(failure));
      return;
    }
    await refresh();
    setArchiving(false);
    close(null);
    const token = archived.undo;
    toast.show({
      message:
        archived.moved > 0
          ? count('categories.movedArchivedToast', archived.moved, { name: existing.name })
          : t('categories.archivedToast', { name: existing.name }),
      ...(token === null
        ? {}
        : {
            undo: {
              label: t('common.undo'),
              onUndo: () => {
                undoArchive
                  .mutateAsync(token)
                  .then(refresh, () => toast.show({ message: t('common.undoFailed') }))
                  .catch(() => undefined);
              },
            },
          }),
    });
  };

  const title = !editing
    ? t('categories.newCategory')
    : existing.parentId === null
      ? t('categories.editCategory')
      : t('categories.editSubcategory');
  const back = existing?.id ?? null;

  return (
    <div className={styles.page}>
      <CategoriesCrumb rowKey={back} />
      <div className={styles.formCard}>
        <FormFrame
          title={title}
          submitLabel={t(editing ? 'common.save' : 'common.create')}
          onSubmit={() => void submit()}
          onCancel={() => close(back)}
          busy={save.isPending}
          headingRef={heading}
          strings={{
            close: t('common.close'),
            back: t('common.back'),
            cancel: t('common.cancel'),
            escHint: t('web.form.escHint'),
          }}
          {...(editing
            ? {
                danger: (
                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => {
                      setTarget(null);
                      setArchiveError(null);
                      setArchiving(true);
                    }}
                  >
                    <Icon name="trash" size={14} />
                    {t('categories.archive')}
                  </button>
                ),
              }
            : {})}
        >
          <div className={styles.preview} aria-hidden="true">
            <IconBox
              name={(parent?.icon ?? icon) as IconName}
              colorIndex={parent?.colorIndex ?? colorIndex}
            />
            <span className={styles.previewText}>
              <span className={styles.previewName}>
                {name.trim() === '' ? t(`categories.namePlaceholder_${direction}`) : name.trim()}
              </span>
              <span className={styles.previewMeta}>
                {parent === null
                  ? t(`kinds.${direction}`)
                  : t('categories.inParent', { name: parent.name })}
              </span>
            </span>
          </div>
          {editing ? null : (
            <Segmented
              label={t('web.categories.directionLabel')}
              value={direction}
              options={[
                { value: 'expense', label: t('categories.expenses') },
                { value: 'income', label: t('categories.income') },
              ]}
              onChange={(next) => {
                setDirection(next);
                setParentId(null);
              }}
            />
          )}
          <Field label={t('categories.name')}>
            {(id) => (
              <TextInput
                id={id}
                value={name}
                maxLength={40}
                placeholder={t(`categories.namePlaceholder_${direction}`)}
                aria-invalid={missingName}
                onChange={(event) => {
                  setName(event.target.value);
                  setMissingName(false);
                }}
              />
            )}
          </Field>
          {missingName ? <Alert body={t('categories.missing_name')} /> : null}
          {hasChildren ? null : (
            <div className={formStyles.field}>
              {/* The visible label; the group is named by the same words (`aria-label`). */}
              <span className={formStyles.label} aria-hidden="true">
                {t('categories.inside')}
              </span>
              <ChipGroup
                label={t('categories.inside')}
                options={[
                  { value: MAIN, label: t('categories.noParentMain') },
                  ...parents.map((each) => ({
                    value: each.id,
                    label: each.name,
                    colour: swatch(each.colorIndex),
                  })),
                ]}
                selected={[parentId ?? MAIN]}
                onToggle={(value) => setParentId(value === MAIN ? null : value)}
              />
            </div>
          )}
          {parent === null ? (
            <AppearancePicker<string, IconName>
              colours={withCurrent<number>(FORM_SWATCH_INDEXES, colorIndex).map((index) => ({
                value: String(index),
                css: swatch(index),
              }))}
              colour={String(colorIndex)}
              onColour={(value) => setColorIndex(Number(value))}
              icons={withCurrent<IconName>(ICONS, icon)}
              icon={icon}
              onIcon={setIcon}
              colourLabel={t('categories.colour')}
              iconLabel={t('categories.icon')}
              nameOf={(value) => appearanceName(t, value, ICONS, t('categories.icon'))}
            />
          ) : (
            <p className={styles.hint}>
              {t('categories.subcategoryLookHint', { name: parent.name })}
            </p>
          )}
          {hasBudget ? (
            <AmountField
              label={t('categories.budgetOptional')}
              buffer={budgetBuffer}
              onChange={setBudgetBuffer}
              sign=""
              size="body"
              minorDigits={minorDigits}
              decimalSeparator={parts.decimalSeparator}
              symbol={parts.symbol}
              symbolPosition={parts.symbolPosition}
              placeholder={t('categories.budgetNone')}
            />
          ) : null}
          {error === null ? null : <Alert body={error} />}
        </FormFrame>
      </div>
      {existing === null ? null : (
        <ConfirmDialog
          open={archiving}
          onOpenChange={(next) => {
            if (!archive.isPending) setArchiving(next);
          }}
          title={
            used
              ? t('categories.archiveTitle')
              : t('categories.archiveUnusedTitle', { name: existing.name })
          }
          body={
            used
              ? t('categories.archiveMoveUsesBody', { name: existing.name, uses: usesLine })
              : t('categories.archiveUnusedBody')
          }
          confirmLabel={t(used ? 'categories.moveAndArchive' : 'categories.archive')}
          cancelLabel={t('common.cancel')}
          busy={archive.isPending}
          confirmDisabled={used && target === null}
          {...(archiveError === null ? {} : { error: archiveError })}
          onConfirm={() => void confirmArchive()}
        >
          {used ? (
            <ChipGroup
              label={t('categories.moveTo')}
              options={targets.map((each) => ({
                value: each.id,
                label: each.name,
                icon: each.icon as IconName,
              }))}
              selected={target === null ? [] : [target]}
              onToggle={(value) => setTarget(value)}
            />
          ) : null}
        </ConfirmDialog>
      )}
    </div>
  );
}
