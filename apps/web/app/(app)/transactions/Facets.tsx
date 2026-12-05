'use client';

import { NEUTRAL_COLOR_INDEX, type TransactionFilters } from '@saldo/core';
import { plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { type CSSProperties, useId, useState } from 'react';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import styles from './transactions.module.css';
import { useTransactions, useTransactionsList } from './transactionsContext';

/** The categories that show before «Mostra tutte» (mockup `facetsHTML`, `LIM`). */
const CATEGORIES_SHOWN = 5;

const KINDS: readonly TransactionFilters['direction'][] = ['all', 'expense', 'income', 'transfer'];

/** «Tutte», «Uscite», «Entrate», «Trasferimenti»: the words of the facet «Tipo». */
export function kindKey(kind: TransactionFilters['direction']): string {
  if (kind === 'expense') return 'stats.expenses';
  if (kind === 'income') return 'stats.income';
  if (kind === 'transfer') return 'transactions.kindTransfers';
  return 'transactions.kindAll';
}

/**
 * The facets of Transactions (docs/redesign.md 3.2, mockup `facetsHTML`): «Tipo», «Categorie», «Conti»,
 * «Tag» and «Solo escluse». Each group counts the rows that the other filters keep (`transactionFacets`).
 * The same groups fill the column on a wide screen, the popover at 760–1023 px and the sheet on the phone.
 */
export function Facets() {
  const { t, locale, money, filters, setFilters } = useTransactions();
  const { model, options } = useTransactionsList();
  const { facets } = model;
  const name = useId();
  const [allCategories, setAllCategories] = useState(false);

  const categoryOf = new Map(options.categories.map((category) => [category.id, category]));
  const listed: { categoryId: string; amount: number | null }[] = facets.categories.map(
    (entry) => ({ categoryId: entry.categoryId, amount: entry.amount }),
  );
  // The chosen category always shows: with no row left, or a child of a parent (a link of Statistics).
  // `transactionFacets` adds a child into its parent, so the child has no figure of its own: it shows none.
  if (
    filters.categoryId !== null &&
    !listed.some((entry) => entry.categoryId === filters.categoryId)
  ) {
    listed.push({ categoryId: filters.categoryId, amount: null });
  }
  const chosenIndex = listed.findIndex((entry) => entry.categoryId === filters.categoryId);
  // One more row costs less than a «Mostra tutte» that opens one row (mockup: `LIM + 1`).
  const folds = listed.length > CATEGORIES_SHOWN + 1;
  const shown =
    !folds || allCategories
      ? listed
      : [
          ...listed.slice(0, CATEGORIES_SHOWN),
          ...(chosenIndex >= CATEGORIES_SHOWN ? listed.slice(chosenIndex, chosenIndex + 1) : []),
        ];
  const largest = Math.max(1, ...listed.map((entry) => entry.amount ?? 0));

  const accounts = options.accounts.flatMap((account) => {
    const count = facets.accounts.find((entry) => entry.accountId === account.id)?.count ?? 0;
    const chosen = filters.accountId === account.id;
    // An archived account shows only when it has rows here.
    if (account.archived && count === 0 && !chosen) return [];
    return [{ ...account, count, chosen }];
  });

  return (
    <div className={styles.facets}>
      <fieldset className={styles.fsec}>
        <legend className={styles.fsecTitle}>{t('quickAdd.kind')}</legend>
        {KINDS.map((kind) => (
          <label key={kind} className={styles.fopt} data-on={filters.direction === kind}>
            <input
              type="radio"
              className={styles.radio}
              name={name}
              checked={filters.direction === kind}
              onChange={() => setFilters({ direction: kind })}
              data-testid={`facet-kind-${kind}`}
            />
            <span>{t(kindKey(kind))}</span>
            <span className={styles.fcount}>{facets.kinds[kind]}</span>
          </label>
        ))}
      </fieldset>

      <section className={styles.fsec} aria-labelledby={`${name}-categories`}>
        <h3 className={styles.fsecTitle} id={`${name}-categories`}>
          {t('categories.title')}
        </h3>
        {shown.length === 0 ? (
          <p className={styles.fnote}>{t('transactions.facetNoCategories')}</p>
        ) : (
          shown.map((entry) => {
            const category = categoryOf.get(entry.categoryId);
            const colour = `var(--category-${paletteIndex(category?.colorIndex ?? NEUTRAL_COLOR_INDEX)})`;
            const chosen = filters.categoryId === entry.categoryId;
            return (
              <button
                key={entry.categoryId}
                type="button"
                className={`${styles.fopt} ${styles.fcat}`}
                style={{ '--tint-colour': colour } as CSSProperties}
                aria-pressed={chosen}
                data-on={chosen}
                onClick={() => setFilters({ categoryId: chosen ? null : entry.categoryId })}
                data-testid={`facet-category-${entry.categoryId}`}
              >
                <span className={`${styles.dot} ${styles.dotSmall}`}>
                  <Icon name={(category?.icon ?? 'tag') as IconName} size={13} />
                </span>
                <span className={styles.fname}>{category?.name ?? ''}</span>
                <span className={styles.fcount}>
                  {entry.amount === null ? '' : money(entry.amount)}
                </span>
                {entry.amount === null ? null : (
                  <span className={styles.fbar} aria-hidden="true">
                    <i style={{ width: `${(entry.amount / largest) * 100}%` }} />
                  </span>
                )}
              </button>
            );
          })
        )}
        {folds ? (
          <button
            type="button"
            className={styles.fmore}
            aria-expanded={allCategories}
            onClick={() => setAllCategories((current) => !current)}
            data-testid="facet-show-all"
          >
            {allCategories
              ? t('transactions.showLess')
              : t('transactions.showAll', { count: listed.length })}
            <Icon name="chevD" size={13} className={styles.chevron} />
          </button>
        ) : null}
      </section>

      <section className={styles.fsec} aria-labelledby={`${name}-accounts`}>
        <h3 className={styles.fsecTitle} id={`${name}-accounts`}>
          {t('accounts.title')}
        </h3>
        {accounts.map((account) => (
          <button
            key={account.id}
            type="button"
            className={styles.fopt}
            aria-pressed={account.chosen}
            data-on={account.chosen}
            disabled={account.count === 0 && !account.chosen}
            onClick={() => setFilters({ accountId: account.chosen ? null : account.id })}
            data-testid={`facet-account-${account.id}`}
          >
            <Icon name={account.icon as IconName} size={15} className={styles.ficon} />
            <span className={styles.fname}>
              {account.archived ? `${account.name} · ${t('accounts.archivedBadge')}` : account.name}
            </span>
            <span className={styles.fcount}>{account.count}</span>
          </button>
        ))}
      </section>

      {options.tags.length === 0 ? null : (
        <fieldset className={styles.fsec}>
          <legend className={styles.fsecTitle}>{t('transactions.tags')}</legend>
          {options.tags.map((tag) => {
            const count = facets.tags.find((entry) => entry.tagId === tag.id)?.count ?? 0;
            const checked = filters.tagIds.includes(tag.id);
            return (
              <label
                key={tag.id}
                className={styles.fopt}
                data-on={checked}
                data-off={count === 0 && !checked}
              >
                <input
                  type="checkbox"
                  className={styles.check}
                  checked={checked}
                  disabled={count === 0 && !checked}
                  onChange={() =>
                    setFilters({
                      tagIds: checked
                        ? filters.tagIds.filter((id) => id !== tag.id)
                        : [...filters.tagIds, tag.id],
                    })
                  }
                  data-testid={`facet-tag-${tag.id}`}
                />
                <span className={styles.fname}>#{tag.name}</span>
                <span className={styles.fcount}>{count}</span>
              </label>
            );
          })}
        </fieldset>
      )}

      <div className={styles.fsec}>
        <label className={styles.switch} data-off={facets.excluded === 0 && !filters.onlyExcluded}>
          <input
            type="checkbox"
            role="switch"
            aria-checked={filters.onlyExcluded}
            className={styles.switchInput}
            checked={filters.onlyExcluded}
            disabled={facets.excluded === 0 && !filters.onlyExcluded}
            onChange={(event) => setFilters({ onlyExcluded: event.target.checked })}
            data-testid="facet-excluded"
          />
          <span className={styles.switchTrack} aria-hidden="true" />
          <span className={styles.switchText}>
            <b>{t('transactions.onlyExcluded')}</b>
            <span>{plural(t, locale, 'transactions.excludedCount', facets.excluded)}</span>
          </span>
        </label>
      </div>
    </div>
  );
}
