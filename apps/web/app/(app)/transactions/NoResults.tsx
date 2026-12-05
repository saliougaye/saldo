'use client';

import type { TransactionFilters } from '@saldo/core';
import { NEUTRAL_COLOR_INDEX } from '@saldo/core';
import { formatDayMonth, formatPeriodRange } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type CSSProperties, useEffect, useState } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { periodHref } from '../../../src/features/period/periodParams';
import { SELECTION_PARAM, searchFromFilters } from '../../../src/features/transactions/listParams';
import { AmountText } from '../../../src/ui/AmountText';
import { AppLink } from '../../../src/ui/AppLink';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import styles from './transactions.module.css';
import { useTransactions } from './transactionsContext';

const PATH = '/transactions';

/** The other periods wait for a pause in the typing: each answer reads the whole ledger. */
const OTHERS_DELAY_MS = 300;

/** The filters, once they have stayed the same for `OTHERS_DELAY_MS`. */
function useSettled(filters: TransactionFilters): TransactionFilters {
  const [settled, setSettled] = useState(filters);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(filters), OTHERS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [filters]);
  return settled;
}

/**
 * No row matches (mockup `noResults`, W11): the period and «Azzera filtri». With a search, the periods where the
 * same filters match, each a link to that period with the filters kept, and its first rows.
 */
export function NoResults() {
  const { t, locale, currency, today, def, input, filters, periodLabel, resetFilters } =
    useTransactions();
  const trpc = useTRPC();
  const searching = filters.query.trim() !== '';
  const asked = useSettled(filters);
  const { data: others = [] } = useQuery({
    ...trpc.transactions.otherPeriods.queryOptions({
      period: input.period,
      filters: { ...asked, tagIds: [...asked.tagIds] },
    }),
    enabled: asked.query.trim() !== '',
    // The last answer stays while the next one loads: the list does not flash empty at each key.
    placeholderData: keepPreviousData,
  });
  return (
    <div className={styles.noResults}>
      <div className={styles.noResultsHead}>
        <b>
          {searching
            ? t('transactions.noResultsIn', { period: periodLabel })
            : t('transactions.noResults')}
        </b>
        <span>{t('transactions.noResultsBody')}</span>
        <button
          type="button"
          className={`${styles.button} ${styles.buttonGhost}`}
          onClick={resetFilters}
        >
          {t('transactions.resetFilters')}
        </button>
      </div>
      {searching && others.length > 0 ? (
        <div className={styles.others}>
          <p className={styles.othersLead}>
            {t('transactions.otherPeriods', { query: asked.query.trim() })}
          </p>
          {others.map((entry) => {
            const there = (extra: Record<string, string> = {}) =>
              periodHref(PATH, entry.range, def, today, {
                ...searchFromFilters(asked),
                ...extra,
              });
            return (
              <section key={entry.range.start} className={styles.other}>
                <AppLink className={styles.otherHead} href={there()}>
                  <b>{formatPeriodRange(entry.range, locale, today)}</b>
                  <span>{plural(t, locale, 'transactions.periodCount', entry.count)}</span>
                  <Icon name="chevR" size={14} />
                </AppLink>
                <ul className={styles.rows}>
                  {entry.rows.map((row) => (
                    <li key={row.id}>
                      <AppLink className={styles.row} href={there({ [SELECTION_PARAM]: row.id })}>
                        <span
                          className={styles.dot}
                          style={
                            {
                              '--tint-colour': `var(--category-${paletteIndex(row.colorIndex ?? NEUTRAL_COLOR_INDEX)})`,
                            } as CSSProperties
                          }
                        >
                          <Icon name={row.icon as IconName} size={16} />
                        </span>
                        <span className={styles.rowText}>
                          <span className={styles.rowTitle}>{row.title}</span>
                          <span className={styles.rowSub}>
                            {formatDayMonth(row.date, locale)} · {row.subtitle}
                          </span>
                        </span>
                        <span className={styles.amount}>
                          <AmountText
                            minor={row.amount.minor}
                            currency={currency}
                            locale={locale}
                            sign={row.amount.signDisplay}
                            muted={row.amount.muted}
                            size="footnote"
                          />
                        </span>
                      </AppLink>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
