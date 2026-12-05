'use client';

import type { OverviewSection } from '../../../src/features/accounts/accountsSections';
import { AmountText } from '../../../src/ui/AmountText';
import { Sparkline } from '../../../src/ui/charts/Sparkline';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/** Where the amount goes in the translated sentence. */
const MARKER = '\u0000';

/**
 * The head of the list card (mockup `worthCard(dv, 'mini')`): «Patrimonio complessivo», its change over the line,
 * the net-worth sparkline, and «Totale spendibile» under them.
 */
export function WorthBlock({ overview }: { overview: OverviewSection }) {
  const { t, plural, currency, locale, major } = useAccounts();
  const { trend } = overview;
  const change = trend.change;
  // «+1.240 in 7 mesi»: the amount is coloured, the rest of the sentence stays muted.
  const [before = '', after = ''] = plural('accounts.netWorthChange', trend.months - 1, {
    amount: MARKER,
  }).split(MARKER);
  return (
    <section className={styles.worth} aria-label={t('accounts.netWorth')}>
      <div className={styles.worthFigure}>
        <span className={styles.label}>{t('accounts.netWorth')}</span>
        <AmountText minor={overview.netWorth} currency={currency} locale={locale} size="large" />
        {trend.months < 2 ? null : (
          <span className={styles.worthChange}>
            {before}
            <span className={change < 0 ? styles.over : change > 0 ? styles.pos : undefined}>
              {major(change, 'always')}
            </span>
            {after}
          </span>
        )}
      </div>
      <div className={styles.worthSpark}>
        <Sparkline series={trend.points} width={96} height={32} tone="ink" />
      </div>
      <div className={styles.spendable}>
        <span className={styles.spendableLabel}>{t('accounts.spendable')}</span>
        <AmountText
          minor={overview.spendable}
          currency={currency}
          locale={locale}
          size="headline"
        />
        <span className={styles.note}>{t('accounts.spendableNote')}</span>
      </div>
    </section>
  );
}
