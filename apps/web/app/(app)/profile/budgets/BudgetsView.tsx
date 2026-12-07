'use client';

import type { BudgetView, CurrencyCode } from '@saldo/core';
import { type AppLocale, formatMoney } from '@saldo/i18n/format';
import { makeTranslator, plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useId, useMemo, useRef } from 'react';
import { useTRPC } from '../../../../src/client/trpc';
import { budgetColour, budgetLabel } from '../../../../src/features/budgets/budgetText';
import type { BudgetMessages } from '../../../../src/i18n/budgetMessages';
import { AsyncSection } from '../../../../src/ui/AsyncSection';
import { EmptyState } from '../../../../src/ui/EmptyState';
import { Icon } from '../../../../src/ui/Icon';
import { IconBox, paletteIndex } from '../../../../src/ui/IconBox';
import { ListRow } from '../../../../src/ui/ListRow';
import { profileCss } from '../../../../src/ui/profile/profileCss';
import { SettingsCard } from '../../../../src/ui/profile/SettingsCard';
import { BudgetFormCard } from './BudgetFormCard';
import styles from './budgets.module.css';
import { BudgetsContext, type BudgetsEnv, useBudgets } from './budgetsContext';
import { useBudgetsUrl } from './useBudgetsUrl';

/** The value of `data-row` for «Nuovo budget»: a closed form with no budget gives it the focus. */
const NEW_ROW = 'new';

/**
 * Profilo → Budget, redesign 3.5: the list (the rows Home draws, or the suggestions of a first budget, W11) and the
 * redesign v2 form, which opens in place of the list. The island holds the open form (in the URL); the list and the
 * form read their own queries (tRPC spec §04).
 */
export function BudgetsView({
  locale,
  currency,
  messages,
}: {
  locale: AppLocale;
  currency: CurrencyCode;
  messages: BudgetMessages;
}) {
  const t = useMemo(() => makeTranslator(messages), [messages]);
  const url = useBudgetsUrl();
  const pendingFocus = useRef(false);
  // The row that takes the focus when the list comes back.
  const returnTo = useRef<string | null>(null);
  const { select } = url;

  const env = useMemo(
    (): BudgetsEnv => ({
      t,
      plural: (key, count, vars) => plural(t, locale, key, count, vars),
      locale,
      currency,
      money: (minor) => formatMoney(minor, currency, locale),
      url,
      openForm: (next) => {
        pendingFocus.current = true;
        select(next);
      },
      closeForm: (budgetId) => {
        returnTo.current = budgetId ?? NEW_ROW;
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
    [t, locale, currency, url, select, messages],
  );

  const { state } = url;
  return (
    <BudgetsContext.Provider value={env}>
      <AsyncSection
        key={state.kind === 'list' ? 'list' : 'form'}
        skeleton={<div className={styles.skeleton} aria-hidden="true" />}
        strings={env.sectionStrings}
      >
        {state.kind === 'list' ? (
          <BudgetsList returnTo={returnTo} />
        ) : (
          <div className={styles.formCard}>
            <BudgetFormCard state={state} />
          </div>
        )}
      </AsyncSection>
    </BudgetsContext.Provider>
  );
}

function BudgetsList({ returnTo }: { returnTo: { current: string | null } }) {
  const { t, plural: count, money, openForm } = useBudgets();
  const trpc = useTRPC();
  const { data, isFetching } = useSuspenseQuery(trpc.budgets.list.queryOptions());
  const list = useRef<HTMLDivElement>(null);
  const suggestTitle = useId();
  const headingId = useId();

  // A closed form gives the focus back to the row it came from, or to «Nuovo budget» (WCAG 2.4.3). A new budget's
  // row comes with the refetch of the list: wait for it while the list is fetching.
  useEffect(() => {
    const key = returnTo.current;
    if (key === null) return;
    const row = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"] button`);
    if (row === null || row === undefined) {
      if (key !== NEW_ROW && isFetching) return;
      list.current?.querySelector<HTMLElement>(`[data-row="${NEW_ROW}"]`)?.focus();
    } else {
      row.focus();
    }
    returnTo.current = null;
  }, [returnTo, isFetching]);

  const row = (item: BudgetView) => {
    const status = item.overLimit
      ? t('targets.overLimitMeta')
      : item.overPace
        ? t('targets.overPaceMeta')
        : t('targets.inLine');
    const colour = budgetColour(item, data.categories);
    const calm = !item.overLimit && !item.overPace;
    return (
      <button
        type="button"
        className={styles.row}
        aria-label={budgetLabel(item, { t, money })}
        onClick={() => openForm({ kind: 'edit', id: item.budget.id })}
      >
        <IconBox name={item.budget.icon as IconName} colorIndex={colour} />
        <span className={styles.rowText} aria-hidden="true">
          <span className={styles.rowName}>{item.budget.name}</span>
          <span className={styles.rowMeta}>
            {t('targets.spentOf', { amount: money(item.spent), limit: money(item.limit) })} ·{' '}
            <span className={calm ? undefined : styles.rowAlert}>{status}</span>
          </span>
          <span className={styles.bar}>
            <span
              className={styles.barFill}
              style={{
                inlineSize: `${Math.min(1, Math.max(0, item.ratio)) * 100}%`,
                background: calm
                  ? `var(--category-${paletteIndex(colour)})`
                  : 'var(--color-accent)',
              }}
            />
          </span>
        </span>
        <Icon name="chevR" size={15} className={styles.chevron} />
      </button>
    );
  };

  return (
    <div ref={list}>
      <SettingsCard
        title={t('budgets.title')}
        headingId={headingId}
        action={
          <button
            type="button"
            className={profileCss.link}
            data-row={NEW_ROW}
            onClick={() => openForm({ kind: 'new', category: null, amount: null })}
          >
            <Icon name="plus" size={14} />
            {t('budgets.newBudget')}
          </button>
        }
      >
        {/* W11: with no budget, the suggestions are the block; otherwise the rows, or the empty text. */}
        {data.items.length > 0 || data.suggestions.length === 0 ? (
          data.items.length === 0 ? (
            <EmptyState title={t('budgets.empty')} body={t('budgets.emptyBody')} />
          ) : (
            <div className={styles.rows}>
              {data.items.map((item) => (
                <div key={item.budget.id} data-row={item.budget.id}>
                  {row(item)}
                </div>
              ))}
            </div>
          )
        ) : (
          <section className={styles.suggest} aria-labelledby={suggestTitle}>
            <div className={styles.suggestHead}>
              <h3 id={suggestTitle} className={styles.suggestTitle}>
                {t('budgets.suggestTitle')}
              </h3>
              <span className={styles.suggestNote}>
                {t(`budgets.suggestNote_${data.periodKind}`)}
              </span>
            </div>
            <p className={styles.suggestLead}>{t('budgets.suggestLead')}</p>
            {data.suggestions.map((suggestion) => {
              const category = data.categories.find((row) => row.id === suggestion.categoryId);
              return (
                <ListRow
                  key={suggestion.categoryId}
                  open
                  icon={category?.icon as IconName | undefined}
                  colorIndex={category?.colorIndex}
                  title={category?.name ?? t('common.missing')}
                  subtitle={count('transactions.periodCount', suggestion.txCount)}
                  trailing={
                    <span className={styles.suggestTrailing}>
                      <span className={styles.suggestAmount}>
                        {t(`budgets.suggestAmount_${data.periodKind}`, {
                          amount: money(suggestion.amount),
                        })}
                      </span>
                      <button
                        type="button"
                        className={styles.newBudget}
                        onClick={() =>
                          openForm({
                            kind: 'new',
                            category: suggestion.categoryId,
                            amount: String(suggestion.amount),
                          })
                        }
                      >
                        {t('budgets.create')}
                      </button>
                    </span>
                  }
                />
              );
            })}
          </section>
        )}
      </SettingsCard>
    </div>
  );
}
