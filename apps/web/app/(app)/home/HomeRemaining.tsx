// apps/web/app/(app)/home/HomeRemaining.tsx
'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { AmountText } from '../../../src/ui/AmountText';
import styles from './home.module.css';
import { useHome } from './homeContext';

/** A share of a bar, as a CSS width: 0 to 100%. */
function percent(ratio: number): string {
  return `${Math.min(Math.max(ratio, 0), 1) * 100}%`;
}

/**
 * «Rimasto da spendere» (mockup `.a2-sum`): the figure, the bar of what is spent with the tick of the pace,
 * and the gap to the usual. No income gives what is spent; no row gives a faint zero.
 */
export function HomeRemaining() {
  const { t, input, currency, locale, money, period } = useHome();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.home.remaining.queryOptions(input));

  if (data.state === 'noIncome') {
    return (
      <div className={styles.sum}>
        <span className={styles.label}>{t('home.spentInPeriod')}</span>
        <div className={styles.figure} data-testid="home-remaining">
          <AmountText
            minor={data.spent}
            currency={currency}
            locale={locale}
            size="heroCard"
            faintCents
          />
        </div>
        <p className={styles.note}>{t('home.noIncomeNote')}</p>
      </div>
    );
  }

  if (data.state === 'empty') {
    return (
      <div className={styles.sum}>
        <span className={styles.label}>{t('home.remaining')}</span>
        <div className={`${styles.figure} ${styles.figureFaint}`} data-testid="home-remaining">
          {/* Small cents and symbol, as every other state of the figure (mockup, home G12). */}
          <AmountText minor={0} currency={currency} locale={locale} size="heroCard" faintCents />
        </div>
        <p className={styles.note}>{t('home.noMovementNote')}</p>
      </div>
    );
  }

  const gap = data.usualGap;
  return (
    <div className={styles.sum}>
      <span className={styles.label}>
        {period.isCurrent ? t('home.remaining') : t('home.leftover')}
      </span>
      <div
        className={`${styles.figure} ${data.remaining < 0 ? styles.figureOver : ''}`}
        data-testid="home-remaining"
      >
        <AmountText
          minor={data.remaining}
          currency={currency}
          locale={locale}
          size="heroCard"
          faintCents
        />
      </div>
      <div className={styles.pace} aria-hidden="true">
        <span className={styles.paceFill} style={{ width: percent(data.ratio) }} />
        {data.pace === null ? null : (
          <span className={styles.paceTick} style={{ left: percent(data.pace) }} />
        )}
      </div>
      <div className={styles.paceCap}>
        <span>
          {t('home.expenses')} {money(data.spent)}
        </span>
        {gap === null ? null : (
          <span className={gap > 0 ? styles.attention : styles.positive}>
            {t('home.vsUsualShort', { amount: money(gap, 'always') })}
          </span>
        )}
      </div>
    </div>
  );
}
