// apps/web/app/(app)/stats/FigureCards.tsx
'use client';

import { sharePercent } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n/format';
import { plural } from '@saldo/i18n/translate';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Fragment, type ReactNode } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import { FigureAmount, FigureCard, type FigureTone } from '../../../src/ui/FigureCard';
import { Rich } from '../../../src/ui/Rich';
import styles from './stats.module.css';
import { useStats } from './statsContext';

/** Where a translated line puts its amount, so that the amount can carry its own colour. */
const SLOT = '\u0001';

/** A translated line with a node in place of its amount. */
function withSlot(text: string, node: ReactNode): ReactNode {
  const [before = '', after = ''] = text.split(SLOT);
  return (
    <>
      {before}
      {node}
      {after}
    </>
  );
}

/** Above the usual is the `over` colour, below it the `positive` one. */
function gapClass(gap: number): string | undefined {
  return gap > 0 ? styles.over : styles.pos;
}

/**
 * The four cards of the left column (mockup `kpiCards`): «Uscite», «Entrate», «A fine periodo» or «Restano», and
 * «Spese fisse». A forecast period has its own four, all estimates.
 */
export function FigureCards() {
  const { t, locale, currency, input, money, toggleList } = useStats();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.stats.figures.queryOptions(input));
  const hero = (minor: number, options: { sign?: 'always'; prefix?: string } = {}) => (
    <FigureAmount
      minor={minor}
      currency={currency}
      locale={locale}
      sign={options.sign}
      prefix={options.prefix}
    />
  );

  if (data.kind === 'forecast') {
    const negative = data.net < 0;
    return (
      <div className={styles.cards}>
        <FigureCard
          icon="arrowDL"
          label={t('stats.expensesAbout')}
          value={hero(data.spent, { prefix: '≈' })}
          lines={[
            t('stats.usuallyBetween', {
              min: money(data.spread.min),
              max: money(data.spread.max),
            }),
          ]}
        />
        <FigureCard
          icon="arrowUR"
          tone="positive"
          label={t('stats.incomeAbout')}
          value={hero(data.income, { prefix: '≈' })}
          lines={[t('stats.fromRecurrencesSet')]}
        />
        <FigureCard
          icon="wallet"
          tone={negative ? 'accent' : 'positive'}
          label={t('stats.leftAbout')}
          value={
            <span className={negative ? styles.over : styles.pos}>
              {hero(data.net, { sign: 'always', prefix: '≈' })}
            </span>
          }
          lines={[t('stats.ofIncome', { amount: money(data.income) })]}
        />
        <FixedCard label={t('stats.fixedCostsForecast')} fixed={data.fixed} />
      </div>
    );
  }

  const running = data.kind === 'running';
  const spentLines: ReactNode[] = [
    data.gap === null
      ? t('stats.usualLater')
      : withSlot(
          t(running ? 'stats.gapToday' : 'stats.gapEnd', { amount: SLOT }),
          <span className={`${styles.gapAmount} ${gapClass(data.gap)}`}>
            {money(data.gap, 'always')}
          </span>,
        ),
  ];
  if (data.explains.length > 0) {
    spentLines.push(
      <span className={styles.mostly}>
        {t('stats.mostly')}{' '}
        {data.explains.map((row, index) => (
          <Fragment key={row.category.id}>
            <span className={styles.mostlyItem}>
              <button
                type="button"
                className={styles.inlineLink}
                aria-label={`${row.category.name}, ${money(row.gap, 'always')}`}
                onClick={(event) =>
                  toggleList({ kind: 'category', id: row.category.id }, event.currentTarget)
                }
              >
                {row.category.name}
              </button>{' '}
              <span className={`${styles.gapAmount} ${gapClass(row.gap)}`} aria-hidden="true">
                {money(row.gap, 'always')}
              </span>
            </span>
            {/* Outside the unbreakable item: the line may wrap between two categories (1024 px). */}
            {index < data.explains.length - 1 ? ', ' : null}
          </Fragment>
        ))}
      </span>,
    );
  }

  let third: ReactNode;
  if (data.end !== null) {
    const end = data.end;
    const tone: FigureTone = end.balance < 0 ? 'accent' : end.overUsual ? 'muted' : 'positive';
    const valueClass = end.balance < 0 ? styles.over : end.overUsual ? '' : styles.pos;
    const vars = { date: formatDayMonth(end.until, locale) };
    third = (
      <FigureCard
        icon="wallet"
        tone={tone}
        label={t('stats.atPeriodEnd')}
        value={
          <span className={valueClass}>{hero(end.balance, { sign: 'always', prefix: '≈' })}</span>
        }
        lines={[
          plural(t, locale, 'stats.leftTodayLine', end.daysLeft, { amount: money(end.net) }),
          end.perDay === null ? (
            t('stats.perDayNone')
          ) : (
            <Rich
              key="advice"
              text={t(end.perDay.kind === 'usual' ? 'stats.perDayUsual' : 'stats.perDayEven', {
                ...vars,
                amount: money(end.perDay.amount),
              })}
            />
          ),
        ]}
      />
    );
  } else {
    const negative = data.net < 0;
    third = (
      <FigureCard
        icon="wallet"
        tone={negative ? 'accent' : 'positive'}
        label={t(running ? 'stats.leftToday' : 'stats.left')}
        value={
          <span className={negative ? styles.over : styles.pos}>
            {hero(data.net, { sign: 'always' })}
          </span>
        }
        lines={
          data.income === 0
            ? []
            : [t('stats.shareOfIncome', { pct: sharePercent(data.net, data.income) })]
        }
      />
    );
  }

  return (
    <div className={styles.cards}>
      <FigureCard
        icon="arrowDL"
        label={t(running ? 'stats.spentSoFar' : 'stats.expenses')}
        value={hero(data.spent)}
        lines={spentLines}
      />
      <FigureCard
        icon="arrowUR"
        tone="positive"
        label={t('stats.income')}
        value={hero(data.income)}
        lines={
          data.incomeExcluded === 0
            ? []
            : [plural(t, locale, 'stats.incomeExcluded', data.incomeExcluded)]
        }
      />
      {third}
      <FixedCard label={t('stats.fixedCosts')} fixed={data.fixed} />
    </div>
  );
}

/** «Spese fisse» (mockup `fixed`): the share, a bar of two parts, and the two amounts. A row on the phone. */
function FixedCard({
  label,
  fixed,
}: {
  label: string;
  fixed: { amount: number; variable: number; share: number };
}) {
  const { t, money } = useStats();
  return (
    <FigureCard
      icon="lock"
      tone="muted"
      compact="phone"
      label={label}
      value={
        <>
          {fixed.share}% <span className={styles.valueNote}>{t('stats.ofSpending')}</span>
        </>
      }
    >
      <div className={styles.split} aria-hidden="true">
        <i className={styles.splitFixed} style={{ flexGrow: Math.max(0, fixed.amount) }} />
        <i className={styles.splitVariable} style={{ flexGrow: Math.max(1, fixed.variable) }} />
      </div>
      <div className={styles.splitLegend}>
        <span>{t('stats.fixedAmount', { amount: money(fixed.amount) })}</span>
        <span>{t('stats.variableAmount', { amount: money(fixed.variable) })}</span>
      </div>
    </FigureCard>
  );
}

const SKELETON_CARDS = [
  { key: 'spent', tall: true },
  { key: 'income', tall: true },
  { key: 'left', tall: true },
  { key: 'fixed', tall: false },
];

/** Four cards of the real size, while the figures load (mockup «Caricamento»). */
export function FigureCardsSkeleton() {
  return (
    <div className={styles.cards} aria-hidden="true">
      {SKELETON_CARDS.map((card) => (
        <div
          key={card.key}
          className={`${styles.skeletonCard} ${card.tall ? styles.skeletonTall : ''}`}
        >
          <span className={styles.sk} style={{ height: 12, width: '45%' }} />
          <span className={styles.sk} style={{ height: card.tall ? 26 : 14, width: '60%' }} />
          <span className={styles.sk} style={{ height: 10, width: '80%' }} />
        </div>
      ))}
    </div>
  );
}
