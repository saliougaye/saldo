'use client';

import type { CategoryListRow, CurrencyCode } from '@saldo/core';
import { type AppLocale, formatMoney } from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useFinanceInvalidation, useProfileInvalidation } from '../../../../src/client/invalidate';
import { useTRPC } from '../../../../src/client/trpc';
import { categoriesUrl } from '../../../../src/features/categories/categoriesUrl';
import { useInPlaceUrl } from '../../../../src/features/categories/useInPlaceUrl';
import type { CategoryMessages } from '../../../../src/i18n/categoryMessages';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { Icon } from '../../../../src/ui/Icon';
import { ListRow } from '../../../../src/ui/ListRow';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { useToast } from '../../../../src/ui/ToastProvider';
import { ArchivedCategories } from './ArchivedCategories';
import { CategoryFormCard } from './CategoryFormCard';
import styles from './categories.module.css';
import { CategoriesContext, type CategoriesEnv, useCategories } from './categoriesContext';

/** The focus target of a closed form without a row: «+ Nuova» of Uscite. */
export const NEW_ROW = 'new-expense';

/** Profilo → Categorie (redesign 3.6): the two cards, a form in place of them, or the archived list. */
export function CategoriesView({
  locale,
  messages,
}: {
  locale: AppLocale;
  messages: CategoryMessages;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const { state, select } = useInPlaceUrl(categoriesUrl);
  const pendingFocus = useRef(false);
  const returnTo = useRef<string | null>(null);

  const env = useMemo(
    (): CategoriesEnv => ({
      t,
      plural: (key, count, vars) => plural(t, locale, key, count, vars),
      locale,
      open: (next) => {
        pendingFocus.current = true;
        select(next);
      },
      close: (rowKey) => {
        returnTo.current = rowKey ?? NEW_ROW;
        select({ kind: 'list' });
      },
      takeFocus: () => {
        const waiting = pendingFocus.current;
        pendingFocus.current = false;
        return waiting;
      },
      sectionStrings: { sectionError: t('web.status.sectionError'), retry: t('common.retry') },
      messages,
    }),
    [t, locale, select, messages],
  );

  return (
    <CategoriesContext.Provider value={env}>
      <AsyncSection
        key={state.kind === 'edit' ? `edit:${state.id}` : state.kind}
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={env.sectionStrings}
      >
        {state.kind === 'list' ? (
          <CategoriesList returnTo={returnTo} />
        ) : state.kind === 'archived' ? (
          <ArchivedCategories />
        ) : (
          <CategoryFormCard state={state} />
        )}
      </AsyncSection>
    </CategoriesContext.Provider>
  );
}

function CategoriesList({ returnTo }: { returnTo: { current: string | null } }) {
  const { t, open } = useCategories();
  const trpc = useTRPC();
  const { data, isFetching } = useSuspenseQuery(trpc.profile.categories.list.queryOptions());
  const list = useRef<HTMLDivElement>(null);

  // A closed form gives the focus back to its row, or to «+ Nuova» (WCAG 2.4.3). A new row comes with the refetch
  // of the list: wait for it while the list is fetching.
  useEffect(() => {
    const key = returnTo.current;
    if (key === null) return;
    const holder = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`);
    const target = holder?.querySelector<HTMLElement>('button') ?? holder;
    if (target === null || target === undefined) {
      if (isFetching) return;
      list.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
    } else {
      target.focus();
    }
    returnTo.current = null;
  }, [returnTo, isFetching]);

  return (
    <div ref={list} className={styles.page}>
      <DirectionCard direction="expense" rows={data.view.expense} currency={data.currency} />
      <DirectionCard direction="income" rows={data.view.income} currency={data.currency} />
      {data.view.archivedCount === 0 ? null : (
        <div data-row="archived" className={styles.card}>
          <ListRow
            open
            title={t('categories.archived')}
            trailing={<span className={styles.count}>{data.view.archivedCount}</span>}
            onPress={() => open({ kind: 'archived' })}
          />
        </div>
      )}
    </div>
  );
}

/** «Uscite» or «Entrate»: the top-level rows, each with its children under it (C3). */
function DirectionCard({
  direction,
  rows,
  currency,
}: {
  direction: 'expense' | 'income';
  rows: readonly CategoryListRow[];
  currency: CurrencyCode;
}) {
  const { t, plural: count, locale, open } = useCategories();
  const trpc = useTRPC();
  const toast = useToast();
  const invalidate = useProfileInvalidation();
  const invalidateFinance = useFinanceInvalidation();
  const reorder = useMutation(trpc.profile.categories.reorder.mutationOptions());
  const [reordering, setReordering] = useState(false);
  const headingId = useId();

  const move = async (id: string, by: -1 | 1) => {
    try {
      await reorder.mutateAsync({ id, direction: by });
    } catch {
      toast.show({ message: t('web.categories.error_unexpected') });
      return;
    }
    await Promise.all([invalidate.profile(), invalidateFinance()]);
  };

  const subtitle = (row: CategoryListRow) =>
    [
      count('categories.uses', row.uses),
      row.budget === null
        ? null
        : t('categories.rowBudget', { amount: formatMoney(row.budget, currency, locale) }),
      row.children.length === 0
        ? null
        : count('categories.subcategoriesCount', row.children.length),
    ]
      .filter((part): part is string => part !== null)
      .join(' · ');

  const arrows = (row: CategoryListRow, index: number, size: number) => (
    <span className={styles.arrows}>
      <button
        type="button"
        className={`${styles.arrow} ${styles.up}`}
        aria-label={t('categories.moveUp', { name: row.category.name })}
        disabled={index === 0 || reorder.isPending}
        onClick={() => void move(row.category.id, -1)}
      >
        <Icon name="chevD" size={14} />
      </button>
      <button
        type="button"
        className={styles.arrow}
        aria-label={t('categories.moveDown', { name: row.category.name })}
        disabled={index === size - 1 || reorder.isPending}
        onClick={() => void move(row.category.id, 1)}
      >
        <Icon name="chevD" size={14} />
      </button>
    </span>
  );

  /** A top-level row: its icon, its name and figures, and a chevron (or the arrows in reorder mode). */
  const line = (row: CategoryListRow, index: number, size: number) => {
    const common = {
      icon: row.category.icon as IconName,
      colorIndex: row.category.colorIndex,
      title: row.category.name,
      subtitle: subtitle(row),
    };
    return (
      <div key={row.category.id} data-row={row.category.id} data-name={row.category.name}>
        {reordering ? (
          <ListRow {...common} trailing={arrows(row, index, size)} />
        ) : (
          <ListRow
            {...common}
            trailing={<Icon name="chevR" size={15} className={styles.chevron} />}
            onPress={() => open({ kind: 'edit', id: row.category.id })}
          />
        )}
      </div>
    );
  };

  /** A child: a compact tree row under its parent, the name only (mockup `.subl`); it shows the parent's look (D5). */
  const childLine = (row: CategoryListRow, index: number, size: number) => (
    <div key={row.category.id} data-row={row.category.id} data-name={row.category.name}>
      {reordering ? (
        <div className={styles.child}>
          <span className={styles.tree} aria-hidden="true" />
          <span className={styles.childName}>{row.category.name}</span>
          {arrows(row, index, size)}
        </div>
      ) : (
        <button
          type="button"
          className={`${styles.child} ${styles.childButton}`}
          onClick={() => open({ kind: 'edit', id: row.category.id })}
        >
          <span className={styles.tree} aria-hidden="true" />
          <span className={styles.childName}>{row.category.name}</span>
          <Icon name="chevR" size={15} className={styles.chevron} />
        </button>
      )}
    </div>
  );

  const canReorder = rows.length > 1 || rows.some((row) => row.children.length > 1);
  const total = rows.reduce((sum, row) => sum + 1 + row.children.length, 0);
  return (
    <SettingsCard
      title={t(direction === 'expense' ? 'categories.expenses' : 'categories.income')}
      headingId={headingId}
      action={
        <span className={styles.headTail}>
          {total === 0 ? null : <span className={styles.meta}>{total}</span>}
          <span className={styles.actions}>
            {canReorder ? (
              <button
                type="button"
                className={profileCss.link}
                onClick={() => setReordering((value) => !value)}
              >
                {t(reordering ? 'common.done' : 'categories.reorder')}
              </button>
            ) : null}
            <button
              type="button"
              className={profileCss.link}
              data-row={`new-${direction}`}
              onClick={() => open({ kind: 'new', direction })}
            >
              <Icon name="plus" size={14} />
              {t('categories.newShort')}
            </button>
          </span>
        </span>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title={t('categories.empty')} />
      ) : (
        rows.map((row, index) => (
          <div key={row.category.id}>
            {line(row, index, rows.length)}
            {row.children.length === 0 ? null : (
              // biome-ignore lint/a11y/useSemanticElements: the rows of one parent, not a fieldset of inputs.
              <div
                role="group"
                aria-label={t('categories.inParent', { name: row.category.name })}
                className={styles.children}
              >
                {row.children.map((child, childIndex) =>
                  childLine(child, childIndex, row.children.length),
                )}
              </div>
            )}
          </div>
        ))
      )}
    </SettingsCard>
  );
}
