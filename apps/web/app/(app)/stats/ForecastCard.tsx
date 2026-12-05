// apps/web/app/(app)/stats/ForecastCard.tsx
'use client';

import { plural } from '@saldo/i18n/translate';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { IconBox } from '../../../src/ui/IconBox';
import { GhostChart, StatsCard } from './StatsCard';
import styles from './stats.module.css';
import { useStats } from './statsContext';

/**
 * «Ricorrenze attese» of a forecast period (mockup `forecastCard`): the recurring rows the period will hold, and
 * how the forecast is calculated.
 */
export function ForecastCard() {
  const { t, locale, input, period, money, rangeLabel } = useStats();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.stats.forecast.queryOptions(input));
  return (
    <StatsCard
      title={t('stats.forecastRecurrences')}
      meta={rangeLabel({ start: period.start, end: period.end })}
    >
      {data.rows.length === 0 ? (
        <div className={styles.cardBody}>
          <GhostChart>{t('stats.forecastNoRecurrences')}</GhostChart>
        </div>
      ) : (
        <ul className={styles.forecastRows}>
          {data.rows.map((row) => (
            <li key={row.id} className={styles.forecastRow}>
              {row.category === null ? (
                <IconBox name="repeat" />
              ) : (
                <IconBox
                  name={row.category.icon as IconName}
                  colorIndex={row.category.colorIndex}
                />
              )}
              <span className={styles.drillText}>
                <span className={styles.drillName}>{row.title}</span>
                <span className={styles.drillSub}>
                  {plural(t, locale, 'stats.forecastTimes', row.count)}
                </span>
              </span>
              <span
                className={`${styles.forecastAmount} ${row.kind === 'income' ? styles.pos : ''}`}
              >
                {money(row.kind === 'income' ? row.total : -row.total, 'always')}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.forecastHow}>
        <b>{t('stats.forecastHowTitle')}</b> {t('stats.forecastHow')}
      </p>
    </StatsCard>
  );
}
