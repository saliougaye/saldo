// apps/web/app/(app)/stats/ExpenseList.tsx
'use client';

import { UNCATEGORIZED } from '@saldo/core';
import { formatDayMonth, formatWeekday, upperFirst } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { type CSSProperties, useId } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { rowHref } from '../../../src/features/transactions/listParams';
import { AppLink } from '../../../src/ui/AppLink';
import { Icon } from '../../../src/ui/Icon';
import { IconBox, paletteIndex } from '../../../src/ui/IconBox';
import styles from './stats.module.css';
import { type OpenList, useStats } from './statsContext';

/**
 * The expenses under a chart (mockup `drillBody`): of a day (with the category filter, of that category only),
 * or of a category. The largest first, each row a link to the row in Transactions.
 */
export function ExpenseList({ list }: { list: OpenList }) {
  const { t, locale, def, today, input, category, money, short, closeList, transactionsHref } =
    useStats();
  const trpc = useTRPC();
  const titleId = useId();
  const query =
    list.kind === 'day'
      ? { ...input, day: list.date, categoryId: category }
      : { ...input, categoryId: list.id };
  const { data } = useSuspenseQuery(trpc.stats.expenses.queryOptions(query));
  const largest = Math.max(1, ...data.rows.map((row) => row.amount));
  const title =
    list.kind === 'day'
      ? upperFirst(
          `${formatWeekday(list.date, locale)} ${formatDayMonth(list.date, locale)}`,
          locale,
        )
      : (data.category?.name ?? '');
  const note =
    data.note === null
      ? null
      : data.note.kind === 'spike'
        ? t('stats.daySpike', {
            ratio: new Intl.NumberFormat(locale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }).format(data.note.ratio),
            amount: short(data.note.average),
          })
        : `${t('stats.vsUsual', { delta: money(data.note.gap, 'always') })} · ${t('stats.usualIs', {
            amount: short(data.note.usual),
          })}`;
  const listCategory = list.kind === 'category' ? list.id : category;
  // Transactions has no filter for «no category» (core `filterTransactions`): the uncategorised list opens the
  // period unfiltered, not a filter that matches nothing.
  const openHref = transactionsHref(
    listCategory === null || listCategory === UNCATEGORIZED ? {} : { category: listCategory },
  );

  return (
    <section className={styles.drill} aria-labelledby={titleId}>
      <div className={styles.drillHead}>
        {list.kind === 'day' || data.category === null ? (
          <span className={styles.drillDay} aria-hidden="true">
            <Icon name="cal" size={15} />
          </span>
        ) : (
          <IconBox name={data.category.icon as IconName} colorIndex={data.category.colorIndex} />
        )}
        <div className={styles.drillTitle}>
          <h3 id={titleId}>{title}</h3>
          <span>
            {plural(t, locale, 'stats.amountItems', data.rows.length, {
              amount: money(data.total),
            })}
          </span>
        </div>
        <button
          type="button"
          className={styles.iconButton}
          aria-label={t('common.close')}
          onClick={closeList}
        >
          <Icon name="x" size={16} />
        </button>
      </div>
      {note === null ? null : <p className={styles.drillNote}>{note}</p>}
      {data.rows.length === 0 ? (
        <p className={styles.drillEmpty}>{t('stats.noExpenses')}</p>
      ) : (
        <ul className={styles.drillRows}>
          {data.rows.map((row) => (
            <li key={row.id}>
              <AppLink
                className={styles.drillRow}
                href={rowHref(row, def, today)}
                aria-label={`${row.title}, ${row.subtitle}, ${money(row.amount)}`}
                style={
                  {
                    '--row-colour':
                      row.category === null
                        ? 'var(--color-text-muted)'
                        : `var(--category-${paletteIndex(row.category.colorIndex)})`,
                  } as CSSProperties
                }
              >
                {row.category === null ? (
                  <IconBox name="tag" />
                ) : (
                  <IconBox
                    name={row.category.icon as IconName}
                    colorIndex={row.category.colorIndex}
                  />
                )}
                <span className={styles.drillText}>
                  <span className={styles.drillName}>
                    {row.title}
                    {row.recurring ? (
                      <span className={styles.drillRecurring} aria-hidden="true">
                        <Icon name="repeat" size={12} />
                      </span>
                    ) : null}
                  </span>
                  <span className={styles.drillSub}>{row.subtitle}</span>
                </span>
                <span className={styles.drillBar} aria-hidden="true">
                  <i style={{ width: `${(row.amount / largest) * 100}%` }} />
                </span>
                <span className={styles.drillAmount}>{money(row.amount)}</span>
              </AppLink>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.drillFoot}>
        <AppLink className={styles.textButton} href={openHref}>
          {t('stats.openInTransactions')}
          <Icon name="chevR" size={14} />
        </AppLink>
      </div>
    </section>
  );
}

/** The list while it loads: its head and three rows. */
export function ExpenseListSkeleton() {
  return (
    <div className={styles.drill} aria-hidden="true">
      <div className={styles.drillHead}>
        <span className={styles.sk} style={{ height: 32, width: 32 }} />
        <span className={styles.sk} style={{ height: 14, width: '40%' }} />
      </div>
      <div className={styles.drillRows}>
        {[0, 1, 2].map((slot) => (
          <span key={slot} className={styles.sk} style={{ height: 34, margin: '6px 10px' }} />
        ))}
      </div>
    </div>
  );
}
