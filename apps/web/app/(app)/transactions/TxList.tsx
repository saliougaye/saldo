'use client';

import type { TransactionFilters } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import { useEffect, useState } from 'react';
import type { DayView } from '../../../src/features/transactions/listView';
import { Icon } from '../../../src/ui/Icon';
import { kindKey } from './Facets';
import { RowEditor } from './RowEditor';
import { TxRow } from './TxRow';
import styles from './transactions.module.css';
import { useTransactions, useTransactionsList } from './transactionsContext';
import { usePhone } from './usePhone';

interface Token {
  key: string;
  label: string;
  /** The filters without this one. */
  without: Partial<TransactionFilters>;
}

/** One token for each active filter (mockup `activeChips`): the kind, the category, the account, each tag. */
function useTokens(): Token[] {
  const { t, filters } = useTransactions();
  const { options } = useTransactionsList();
  const tokens: Token[] = [];
  if (filters.direction !== 'all') {
    tokens.push({
      key: 'direction',
      label: t(kindKey(filters.direction)),
      without: { direction: 'all' },
    });
  }
  if (filters.categoryId !== null) {
    const category = options.categories.find((item) => item.id === filters.categoryId);
    tokens.push({ key: 'category', label: category?.name ?? '', without: { categoryId: null } });
  }
  if (filters.accountId !== null) {
    const account = options.accounts.find((item) => item.id === filters.accountId);
    tokens.push({ key: 'account', label: account?.name ?? '', without: { accountId: null } });
  }
  for (const tagId of filters.tagIds) {
    const tag = options.tags.find((item) => item.id === tagId);
    tokens.push({
      key: `tag:${tagId}`,
      label: `#${tag?.name ?? ''}`,
      without: { tagIds: filters.tagIds.filter((id) => id !== tagId) },
    });
  }
  if (filters.onlyExcluded) {
    tokens.push({
      key: 'excluded',
      label: t('transactions.onlyExcluded'),
      without: { onlyExcluded: false },
    });
  }
  return tokens;
}

/** The active filters as tokens, each with its ✕, and «Azzera» (mockup `tokX`). */
export function FilterTokens({ withReset }: { withReset: boolean }) {
  const { t, filters, setFilters, resetFilters } = useTransactions();
  const tokens = useTokens();
  if (tokens.length === 0 && (!withReset || filters.query === '')) return null;
  return (
    <>
      {tokens.map((token) => (
        <span key={token.key} className={styles.token}>
          {token.label}
          <button
            type="button"
            className={styles.tokenRemove}
            aria-label={t('transactions.removeFilter', { name: token.label })}
            onClick={() => setFilters(token.without)}
          >
            <Icon name="x" size={12} />
          </button>
        </span>
      ))}
      {withReset ? (
        <button type="button" className={styles.link} onClick={resetFilters}>
          {t('common.reset')}
        </button>
      ) : null}
    </>
  );
}

/** How many filters are on: the badge of «Filtri». The search is not one: it has its own field. */
export function useActiveCount(): number {
  return useTokens().length;
}

/** Placeholders that no translation holds: where the two amounts go in the translated sentence. */
const SPENT_MARK = '\u0001';
const INCOME_MARK = '\u0002';

/** The summary line (mockup `sumTxt`): the count, the expenses, the income, then the tokens. */
export function SummaryLine() {
  const { t, locale, money } = useTransactions();
  const { model } = useTransactionsList();
  const { totals } = model;
  const sentence = plural(
    t,
    locale,
    totals.income > 0 ? 'transactions.filteredTotalMixed' : 'transactions.filteredTotal',
    totals.count,
    { spent: SPENT_MARK, income: INCOME_MARK },
  );
  // The mockup sets the amounts in bold, and the income in green. The sentence stays one translation.
  const parts = sentence.split(new RegExp(`(${SPENT_MARK}|${INCOME_MARK})`));
  return (
    <div className={styles.sumline}>
      <span>
        {parts.map((part, index) => {
          if (part === SPENT_MARK) {
            // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one sentence, in a fixed order
            return <b key={index}>{money(totals.expense)}</b>;
          }
          if (part === INCOME_MARK) {
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one sentence, in a fixed order
              <b key={index} className={styles.sumIncome}>
                {money(totals.income)}
              </b>
            );
          }
          return part;
        })}
      </span>
      <span className={styles.sumActs}>
        <FilterTokens withReset />
      </span>
    </div>
  );
}

/** «In arrivo», folded (mockup `upBlock`): the rows after today that the filters keep. */
function UpcomingFold() {
  const { t, locale, money, openId } = useTransactions();
  const { model } = useTransactionsList();
  const [open, setOpen] = useState(false);
  // `?t=` on a row after today (a link of Home's «In arrivo»): the fold opens on it.
  const holdsOpenRow =
    openId !== null && model.upcomingDays.some((day) => day.rows.some((row) => row.id === openId));
  useEffect(() => {
    if (holdsOpenRow) setOpen(true);
  }, [holdsOpenRow]);
  if (model.upcoming.count === 0) return null;
  return (
    <div className={styles.upcoming}>
      <button
        type="button"
        className={styles.upcomingToggle}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name="chevD" size={14} className={styles.chevron} />
        <b>{t('transactions.upcoming')}</b>
        <span>{plural(t, locale, 'transactions.upcomingCount', model.upcoming.count)}</span>
        <span className={styles.net}>{money(model.upcoming.net, 'always')}</span>
      </button>
      {open ? (
        <ul className={`${styles.rows} ${styles.upcomingRows}`}>
          {/* The soonest first: what comes next is what the fold is for. */}
          {[...model.upcomingDays]
            .reverse()
            .flatMap((day) => day.rows.map((row) => <RowItem key={row.id} row={row} upcoming />))}
        </ul>
      ) : null}
    </div>
  );
}

/** A row, or its edit form when it is open (on the phone the form is a sheet, and the row stays). */
function RowItem({ row, upcoming }: { row: DayView['rows'][number]; upcoming: boolean }) {
  const { openId } = useTransactions();
  const phone = usePhone();
  if (openId === row.id && !phone) {
    return (
      <li className={styles.inline} data-row-slot={row.id}>
        <RowEditor id={row.id} />
      </li>
    );
  }
  return (
    <li data-row-slot={row.id}>
      <TxRow row={row} upcoming={upcoming} />
    </li>
  );
}

function DayGroup({ day }: { day: DayView }) {
  const { dayTitle, locale, money } = useTransactions();
  const title = dayTitle(day.date);
  const date = formatDayMonth(day.date, locale);
  // Two Mondays of a month have the same title: the name of the section carries the date too.
  return (
    <section className={styles.group} aria-label={`${title} · ${date}`}>
      <div className={styles.groupHead}>
        <b>{title}</b>
        <span>{date}</span>
        <span className={styles.net}>{day.net === 0 ? '' : money(day.net, 'always')}</span>
      </div>
      <ul className={styles.rows}>
        {day.rows.map((row) => (
          <RowItem key={row.id} row={row} upcoming={false} />
        ))}
      </ul>
    </section>
  );
}

/**
 * The list box under the composer (mockup `listBody`, `view`): the summary line, «In arrivo», and one group
 * for each day, newest first.
 */
export function TxList() {
  const { t } = useTransactions();
  const { model } = useTransactionsList();
  return (
    <>
      <SummaryLine />
      <UpcomingFold />
      <div className={styles.feed}>
        {model.days.length === 0 ? (
          <p className={styles.nothing}>{t('transactions.nothingSoFar')}</p>
        ) : (
          model.days.map((day) => <DayGroup key={day.date} day={day} />)
        )}
      </div>
    </>
  );
}
