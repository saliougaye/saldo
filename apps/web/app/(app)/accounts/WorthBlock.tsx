'use client';

import { formatMonthLong, formatPeriodTick } from '@saldo/i18n/format';
import type { OverviewSection } from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { BalanceLine } from '../../../src/ui/charts/BalanceLine';
import { Sparkline } from '../../../src/ui/charts/Sparkline';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/** Where the amount goes in the translated sentence. */
const MARKER = '\u0000';

/**
 * The head of the list card (mockup `worthCard(dv, 'mini')`): «Patrimonio complessivo», its change over the line,
 * the net-worth sparkline, and «Totale spendibile» under them. On the phone width the sparkline gives way to the
 * whole line with its months (mockup `worthCard`, 390 px).
 */
export function WorthBlock({ overview }: { overview: OverviewSection }) {
  const { t, plural, currency, locale, whole } = useAccounts();
  const { trend } = overview;
  const change = trend.change;
  // «+1.240 € in 7 mesi»: the amount is coloured, the rest of the sentence stays muted.
  const [before = '', after = ''] = plural('accounts.netWorthChange', trend.months - 1, {
    amount: MARKER,
  }).split(MARKER);
  return (
    <section className={styles.worth} aria-label={t('accounts.netWorth')}>
      <div className={styles.worthFigure}>
        <span className={styles.label}>{t('accounts.netWorth')}</span>
        <AmountText
          minor={overview.netWorth}
          currency={currency}
          locale={locale}
          size="large"
          faintCents
        />
        {trend.months < 2 ? null : (
          <span className={styles.worthChange}>
            {before}
            <span className={change < 0 ? styles.over : change > 0 ? styles.pos : undefined}>
              {whole(change, 'always')}
            </span>
            {after}
          </span>
        )}
      </div>
      <div className={styles.worthSpark}>
        <Sparkline series={trend.points} width={96} height={32} tone="ink" />
      </div>
      {trend.points.length < 2 ? null : <WorthLine overview={overview} />}
      <div className={styles.spendable}>
        <span className={styles.spendableLabel}>{t('accounts.spendable')}</span>
        <b className={styles.spendableAmount}>
          <AmountText
            minor={overview.spendable}
            currency={currency}
            locale={locale}
            size="headline"
          />
        </b>
        <span className={styles.note}>{t('accounts.spendableNote')}</span>
      </div>
    </section>
  );
}

/** The 8-month line of the net worth, as the account detail draws its own (`AccountDetail` `Trend`). */
function WorthLine({ overview }: { overview: OverviewSection }) {
  const { t, plural, locale, money, major, minorDigits } = useAccounts();
  const { points, monthDates } = overview.trend;
  return (
    <div className={styles.worthLine}>
      <BalanceLine
        points={points}
        monthLabels={monthDates.map((month) => formatPeriodTick(month, 'month', locale))}
        colour="var(--color-text)"
        label={plural('accounts.trendLabel', points.length)}
        minorDigits={minorDigits}
        format={{
          axis: (minor) => major(minor, 'negative'),
          money: (minor) => money(minor),
          signed: (minor) => money(minor, 'always'),
        }}
        strings={{
          title: (index) => {
            const month = monthDates[index];
            return month === undefined
              ? ''
              : t('accounts.monthEnd', { month: formatMonthLong(month, locale) });
          },
          balance: t('accounts.netWorth'),
          vsPrevious: t('accounts.vsPreviousMonth'),
          month: t('home.calendarMonth'),
        }}
      />
    </div>
  );
}
